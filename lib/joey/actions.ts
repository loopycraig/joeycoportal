"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteReferenceRecord, pushApplication, pushSignUp } from "@/lib/clarify/sync";
import { clarifyConfigured } from "@/lib/clarify/client";
import {
  EDITABLE_FIELDS,
  REFERENCE_SELECT,
  validateReference,
  type ApplicationDraft,
  type Reference,
  type ReferenceInput,
} from "@/lib/joey/application";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function currentUserId(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  return data.user.id;
}

/**
 * Right after someone picks Joey: makes their application and sends them to Clarify at Sign Up.
 * Never fails the sign-up; anything that doesn't reach Clarify is retried by the cron.
 */
export async function registerJoeySignUp(): Promise<void> {
  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const { error } = await supabase.rpc("ensure_my_application");
  if (error) {
    console.error("[clarify] couldn't create the application at sign-up", uid, error.message);
    return;
  }
  if (!clarifyConfigured()) return;
  try {
    await pushSignUp(createAdminClient(), uid);
  } catch (e) {
    console.error("[clarify] sign-up push failed", uid, e);
  }
}

/** Autosave. Only whitelisted answer columns are written; RLS rejects edits after submission. */
export async function saveApplicationDraft(patch: Partial<ApplicationDraft>): Promise<Result<{ savedAt: string }>> {
  const clean: Record<string, unknown> = {};
  for (const key of EDITABLE_FIELDS) {
    if (!(key in patch)) continue;
    const v = patch[key];
    if (typeof v === "string") clean[key] = v.trim() === "" ? null : v;
    else clean[key] = v;
  }
  if (Object.keys(clean).length === 0) return { ok: true, savedAt: new Date().toISOString() };

  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const { data, error } = await supabase
    .from("joey_applications")
    .update(clean)
    .eq("joey_id", uid)
    .eq("status", "draft")
    .select("updated_at");
  if (error) return { ok: false, error: "Couldn't save your changes. Check your connection and try again." };
  if (!data || data.length === 0) {
    return { ok: false, error: "Your application has already been submitted, so answers can't be changed here." };
  }
  return { ok: true, savedAt: data[0].updated_at as string };
}

function cleanReference(r: ReferenceInput): ReferenceInput {
  return {
    full_name: r.full_name.trim(),
    reference_type: r.reference_type,
    relationship: r.relationship.trim(),
    email: r.email.trim().toLowerCase(),
    phone: r.phone.trim(),
    known_for: r.known_for.trim(),
  };
}

const LOCKED_REFS =
  "References are locked now that we've started contacting them. Email us if something needs to change.";

export async function addReference(input: ReferenceInput): Promise<Result<{ reference: Reference }>> {
  const r = cleanReference(input);
  const invalid = validateReference(r);
  if (invalid) return { ok: false, error: invalid };

  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const { data, error } = await supabase
    .from("joey_references")
    .insert({ ...r, joey_id: uid })
    .select(REFERENCE_SELECT)
    .single();
  if (error) {
    if (error.message.includes("up to 5")) return { ok: false, error: "You can list up to 5 references." };
    if (error.code === "42501") return { ok: false, error: LOCKED_REFS };
    return { ok: false, error: "Couldn't add that reference. Check the details and try again." };
  }
  await afterReferenceChange(uid);
  return { ok: true, reference: data as Reference };
}

export async function updateReference(id: string, input: ReferenceInput): Promise<Result<{ reference: Reference }>> {
  const r = cleanReference(input);
  const invalid = validateReference(r);
  if (invalid) return { ok: false, error: invalid };

  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const { data, error } = await supabase.from("joey_references").update(r).eq("id", id).select(REFERENCE_SELECT);
  if (error) return { ok: false, error: "Couldn't save that reference. Check the details and try again." };
  if (!data || data.length === 0) return { ok: false, error: LOCKED_REFS };
  await afterReferenceChange(uid);
  return { ok: true, reference: data[0] as Reference };
}

export async function removeReference(id: string): Promise<Result> {
  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const { data, error } = await supabase
    .from("joey_references")
    .delete()
    .eq("id", id)
    .select("id, clarify_reference_id");
  if (error) return { ok: false, error: "Couldn't remove that reference. Try again." };
  if (!data || data.length === 0) return { ok: false, error: LOCKED_REFS };
  if (data[0].clarify_reference_id) await deleteReferenceRecord(data[0].clarify_reference_id);
  await afterReferenceChange(uid);
  return { ok: true };
}

/** Submits, then pushes to Clarify right away. A failed push is retried later, so it never blocks the Joey. */
export async function submitApplication(): Promise<Result | { ok: false; error: string; missing: string[] }> {
  const supabase = await createClient();
  const uid = await currentUserId(supabase);

  // The disclosure signatures are checked here as well as in SQL, until
  // public.application_missing() includes them (see the migration's TODO).
  const { data: app, error: appError } = await supabase
    .from("joey_applications")
    .select("bg_disclosure_signature, ca_disclosure_signature")
    .eq("joey_id", uid)
    .single();
  if (appError) return { ok: false, error: "Couldn't submit your application. Try again in a moment." };
  const unsigned = (["bg_disclosure_signature", "ca_disclosure_signature"] as const).filter(
    (k) => !app[k]?.trim(),
  );
  if (unsigned.length > 0) {
    return { ok: false, error: "Please read and sign both background check disclosures.", missing: unsigned };
  }

  const { data: missing, error } = await supabase.rpc("submit_my_application");
  if (error) return { ok: false, error: "Couldn't submit your application. Try again in a moment." };
  if (Array.isArray(missing) && missing.length > 0) {
    return { ok: false, error: "A few things still need answers.", missing: missing as string[] };
  }

  await pushToClarify(uid);
  revalidatePath("/joey", "layout");
  return { ok: true };
}

// Edits to references after submission go to Clarify too.
async function afterReferenceChange(uid: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("joey_applications").select("status").eq("joey_id", uid).single();
  if (data?.status === "submitted") await pushToClarify(uid);
}

// The application is already saved in Supabase, so Clarify being unconfigured or down never fails the Joey's action.
// Anything that doesn't reach Clarify now is retried by the cron.
async function pushToClarify(uid: string) {
  if (!clarifyConfigured()) return;
  try {
    await pushApplication(createAdminClient(), uid);
  } catch (e) {
    console.error("[clarify] push after action failed", uid, e);
  }
}

/** The answers a Joey can change after submitting: everything on the form but the signatures. */
const ANSWER_FIELDS = EDITABLE_FIELDS.filter(
  (k) => !/signature|_version$|ca_report_copy_requested/.test(k),
);

/**
 * Saves changed answers on a submitted application (all at once, no autosave), then sends them to
 * Clarify. Not once matched. If something required was left blank, nothing is saved.
 */
export async function updateSubmittedApplication(
  answers: ApplicationDraft,
): Promise<Result | { ok: false; error: string; missing: string[] }> {
  const payload = Object.fromEntries(ANSWER_FIELDS.map((k) => [k, answers[k]]));
  const supabase = await createClient();
  const uid = await currentUserId(supabase);

  const { error } = await supabase.rpc("update_my_submitted_application", { p: payload });
  if (error) {
    if (error.message.startsWith("missing:")) {
      return { ok: false, error: "A few things still need answers.", missing: error.message.slice(8).split(",") };
    }
    if (error.message.startsWith("locked:")) {
      return { ok: false, error: "Your application can't be changed now that you're matched. Email us if something's changed." };
    }
    return { ok: false, error: "Couldn't save your changes. Check your connection and try again." };
  }

  if (clarifyConfigured()) {
    try {
      await pushApplication(createAdminClient(), uid);
    } catch (e) {
      console.error("[clarify] push after application edit failed", uid, e);
    }
  }
  revalidatePath("/joey", "layout");
  return { ok: true };
}
