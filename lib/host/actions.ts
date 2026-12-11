"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clarifyConfigured } from "@/lib/clarify/client";
import { pushHostApplication, pushHostScreening } from "@/lib/clarify/host-sync";
import { HOUSEHOLD_QUESTIONS, healthComplete, type HealthAnswers } from "@/lib/host/health";
import { HOST_EDITABLE_FIELDS, type HostApplicationDraft } from "@/lib/host/application";
import { HOST_CONDUCT } from "@/lib/host/conduct-text";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function currentUserId(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Not signed in");
  return data.user.id;
}

/** Right after someone picks Host: makes their application, so it's waiting for them. */
export async function registerHostSignUp(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("ensure_my_host_application");
  if (error) console.error("couldn't create the host application at sign-up", error.message);
}

/** Autosave. Only whitelisted answer columns are written; RLS rejects edits after submission. */
export async function saveHostApplicationDraft(
  patch: Partial<HostApplicationDraft>,
): Promise<Result<{ savedAt: string }>> {
  const clean: Record<string, unknown> = {};
  for (const key of HOST_EDITABLE_FIELDS) {
    if (!(key in patch)) continue;
    const v = patch[key];
    if (typeof v === "string") clean[key] = v.trim() === "" ? null : v;
    else clean[key] = v;
  }
  if (Object.keys(clean).length === 0) return { ok: true, savedAt: new Date().toISOString() };

  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const { data, error } = await supabase
    .from("host_applications")
    .update(clean)
    .eq("host_id", uid)
    .eq("status", "draft")
    .select("updated_at");
  if (error) return { ok: false, error: "We couldn't save that. Please check your internet connection and try again." };
  if (!data || data.length === 0) {
    return { ok: false, error: "You've already sent us your answers, so they can't be changed here." };
  }
  return { ok: true, savedAt: data[0].updated_at as string };
}

/** Submits, then sends it to Clarify right away. A failed push is retried later, so it never blocks the Host. */
export async function submitHostApplication(): Promise<Result | { ok: false; error: string; missing: string[] }> {
  const supabase = await createClient();
  const uid = await currentUserId(supabase);

  const { data: missing, error } = await supabase.rpc("submit_my_host_application");
  if (error) return { ok: false, error: "We couldn't send your answers. Please try again in a moment." };
  if (Array.isArray(missing) && missing.length > 0) {
    return { ok: false, error: "A few questions still need answers.", missing: missing as string[] };
  }

  if (clarifyConfigured()) {
    try {
      await pushHostApplication(createAdminClient(), uid);
    } catch (e) {
      console.error("[clarify] host push after submit failed", uid, e);
    }
  }
  revalidatePath("/host", "layout");
  return { ok: true };
}

/**
 * Saves changed answers on a submitted application (all at once, no autosave), then sends them to
 * Clarify. The stage isn't touched. If something required was left blank, nothing is saved.
 */
export async function updateSubmittedHostApplication(
  answers: HostApplicationDraft,
): Promise<Result | { ok: false; error: string; missing: string[] }> {
  const payload = Object.fromEntries(HOST_EDITABLE_FIELDS.map((k) => [k, answers[k]]));
  const supabase = await createClient();
  const uid = await currentUserId(supabase);

  const { error } = await supabase.rpc("update_my_submitted_host_application", { p: payload });
  if (error) {
    if (error.message.startsWith("missing:")) {
      return { ok: false, error: "A few questions still need answers.", missing: error.message.slice(8).split(",") };
    }
    return { ok: false, error: "We couldn't save your changes. Please try again in a moment." };
  }

  if (clarifyConfigured()) {
    try {
      await pushHostApplication(createAdminClient(), uid);
    } catch (e) {
      console.error("[clarify] host push after edit failed", uid, e);
    }
  }
  revalidatePath("/host", "layout");
  return { ok: true };
}

/** The Host signs the JoeyCo Code of Conduct (once; signing again changes nothing). */
export async function signHostConduct(input: { signature: string; version: string }): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return false;
  const signature = input.signature.trim();
  if (signature.length < 2 || input.version !== HOST_CONDUCT.version) return false;
  const h = await headers();
  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("role").eq("id", data.user.id).single();
  if (profile?.role !== "host") return false;
  const { error } = await admin.from("host_acknowledgements").upsert(
    {
      host_id: data.user.id,
      conduct_signature: signature,
      conduct_version: input.version,
      conduct_ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null,
      conduct_ua: h.get("user-agent"),
    },
    { onConflict: "host_id", ignoreDuplicates: true },
  );
  if (error) {
    console.error("[host] Code of Conduct signature failed", error.message);
    return false;
  }
  revalidatePath("/host", "layout");
  return true;
}

// ─────────────────────────────────────────────
// Host Screening: household, health questionnaire, references
// ─────────────────────────────────────────────

const clean = (v: string | null | undefined) => (v ?? "").trim() || null;
const validEmail = (v: string | null) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

export type PersonInput = { full_name: string; relationship: string; email: string; phone: string };

function checkPerson(p: PersonInput, needsContact: boolean): string | null {
  if (!clean(p.full_name)) return "Please add their name.";
  if (!clean(p.relationship)) return "Please say how you know them.";
  if (!validEmail(clean(p.email))) return "That email address doesn't look right.";
  if (needsContact && !clean(p.email) && (clean(p.phone) ?? "").replace(/\D/g, "").length < 10)
    return "Please add an email or a phone number so we can reach them.";
  return null;
}

async function afterScreeningChange(uid: string) {
  revalidatePath("/host/application", "layout");
  if (clarifyConfigured()) await pushHostScreening(uid);
}

/** Adds an adult who lives in the Host's home. */
export async function addHouseholdMember(input: PersonInput): Promise<Result<{ id: string }>> {
  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const problem = checkPerson(input, false);
  if (problem) return { ok: false, error: problem };
  const { data, error } = await supabase
    .from("host_household_members")
    .insert({
      host_id: uid,
      full_name: clean(input.full_name),
      relationship: clean(input.relationship),
      email: clean(input.email),
      phone: clean(input.phone),
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: "Couldn't save that. Please try again." };
  await afterScreeningChange(uid);
  return { ok: true, id: data.id };
}

export async function removeHouseholdMember(id: string): Promise<Result> {
  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const { error } = await supabase.from("host_household_members").delete().eq("id", id);
  if (error) return { ok: false, error: "Couldn't remove them. Please try again." };
  await afterScreeningChange(uid);
  return { ok: true };
}

/** Saves health answers for the Host (memberId null) or a household member. `finished` on the last question. */
export async function saveHealthAnswers(memberId: string | null, answers: HealthAnswers, finished: boolean): Promise<Result> {
  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const complete = finished && healthComplete(answers);
  const { error } = await supabase.from("host_health_answers").upsert(
    { host_id: uid, member_id: memberId, answers, completed_at: complete ? new Date().toISOString() : null },
    { onConflict: "host_id,member_id" },
  );
  if (error) {
    console.error("[host] health answers failed", error.message);
    return { ok: false, error: "Couldn't save your answers. Check your connection and try again." };
  }
  if (finished) await afterScreeningChange(uid);
  return { ok: true };
}

/** The household-wide questions at the end of the questionnaire. */
export async function saveHouseholdNotes(notes: Record<string, string>): Promise<Result> {
  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const keep = Object.fromEntries(HOUSEHOLD_QUESTIONS.map((q) => [q.key, (notes[q.key] ?? "").slice(0, 4000)]));
  const { error } = await createAdminClient().from("host_applications").update({ household_notes: keep }).eq("host_id", uid);
  if (error) return { ok: false, error: "Couldn't save that. Please try again." };
  await afterScreeningChange(uid);
  return { ok: true };
}

export async function addHostReference(input: PersonInput): Promise<Result<{ id: string }>> {
  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const problem = checkPerson(input, true);
  if (problem) return { ok: false, error: problem };
  const { data, error } = await supabase
    .from("host_references")
    .insert({
      host_id: uid,
      full_name: clean(input.full_name),
      relationship: clean(input.relationship),
      email: clean(input.email),
      phone: clean(input.phone),
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: "Couldn't save that. Please try again." };
  await afterScreeningChange(uid);
  return { ok: true, id: data.id };
}

export async function removeHostReference(id: string): Promise<Result> {
  const supabase = await createClient();
  const uid = await currentUserId(supabase);
  const { error } = await supabase.from("host_references").delete().eq("id", id);
  if (error) return { ok: false, error: "Couldn't remove them. Please try again." };
  await afterScreeningChange(uid);
  return { ok: true };
}
