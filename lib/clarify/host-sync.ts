// Host applications ↔ Clarify. Mirrors the Joey sync in lib/clarify/sync.ts:
//   Portal → Clarify: on submit, the Host's Person record and a c_host record at Assignment, with the
//   same fields the Tally handler (api/host-apply.js) sends. Retried by the cron if it fails.
//   Clarify → portal: the c_host stage, read when the Host opens their page and polled by the cron.
//
// Hosts who filled in the Tally form before signing up already have a c_host record. That record is
// found by email and updated instead of making a second one, and its stage is left alone, except that
// a Meta lead ad Host still at Lead moves to Assignment.
//
// All functions here take the service-role client (lib/supabase/admin.ts).

import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { HOST, HOST_INITIAL_STAGE, HOST_LEAD_STAGE, HOST_REFERENCE_LINK, REFERENCE } from "@/lib/clarify/config";
import { cognitiveChallenges, healthComplete, healthMarkdown, type HealthAnswers } from "@/lib/host/health";
import { emailsOf } from "@/lib/clarify/matches";
import {
  clarifyConfigured,
  createRecord,
  isTestEmail,
  TEST_ACCOUNT_SKIP,
  getRecord,
  listResources,
  listUpdatedAfter,
  readSelect,
  readUpdatedAt,
  updateRecord,
  upsertPersonByEmail,
  type ClarifyRecord,
} from "@/lib/clarify/client";
import { CHILDCARE, MEDICAL, OTHER } from "@/lib/host/application";
import { lookupZip } from "@/lib/host/zips";

type Admin = SupabaseClient;

const items = (values: string[]) => ({ items: values });

/** Leave out empty values so a push never blanks a field the team filled in. */
function dropEmpty(attributes: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(attributes).filter(([, v]) => v !== null && v !== undefined && v !== ""));
}

/** Clarify date fields take the calendar date; JoeyCo is in California. */
function pacificDate(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(iso));
}

function splitName(full: string) {
  const [first, ...rest] = full.trim().split(/\s+/);
  return { first_name: first, last_name: rest.join(" ") || null };
}

/** The c_host record already in Clarify for this email (from the Tally form or the team), if any. */
async function findHostRecord(email: string): Promise<string | null> {
  const address = email.trim().toLowerCase();
  const res = await listResources(HOST.object, { [`filter[${HOST.email}][Contains]`]: address }, 10);
  return res.data.find((h) => emailsOf(h.attributes[HOST.email]).includes(address))?.id ?? null;
}

// ─────────────────────────────────────────────
// Portal → Clarify
// ─────────────────────────────────────────────

export async function pushHostApplication(admin: Admin, hostId: string): Promise<{ ok: boolean; error?: string }> {
  if (!clarifyConfigured()) return { ok: false, error: "Clarify isn't configured" };
  const startedAt = new Date().toISOString();

  try {
    const [{ data: app, error: appErr }, { data: profile, error: profErr }, { data: hsa, error: hsaErr }] =
      await Promise.all([
        admin.from("host_applications").select("*").eq("host_id", hostId).single(),
        admin.from("profiles").select("email, clarify_person_id").eq("id", hostId).single(),
        admin
          .from("agreements")
          .select("executed_at, draft_fields")
          .eq("host_id", hostId)
          .eq("kind", "host_services")
          .eq("status", "executed")
          .maybeSingle(),
      ]);
    if (appErr) throw appErr;
    if (profErr) throw profErr;
    if (hsaErr) throw hsaErr;
    const screening = await loadScreening(admin, hostId);
    if (app.status !== "submitted") return { ok: false, error: "Application isn't submitted" };
    if (isTestEmail(profile.email)) return { ok: false, error: TEST_ACCOUNT_SKIP };

    // 1. Person (matched on email)
    const person = await upsertPersonByEmail(
      dropEmpty({
        name: dropEmpty(splitName(app.full_name ?? "")),
        email_addresses: items([profile.email]),
        phone_numbers: items(app.phone ? [app.phone] : []),
      }),
    );
    if (person.id !== profile.clarify_person_id) {
      const { error } = await admin.from("profiles").update({ clarify_person_id: person.id }).eq("id", hostId);
      if (error) throw error;
    }

    // 2. Host record: the same fields as the Tally handler
    const helpTypes = (app.help_types ?? []) as string[];
    const location = lookupZip(app.zip_code);
    if (app.zip_code && !location) console.warn(`[clarify] zip "${app.zip_code}" isn't in the lookup; host saved without coordinates`);
    const helpDetails = helpTypes.includes(OTHER) ? app.help_details : null;
    const attributes = dropEmpty({
      [HOST.name]: app.full_name,
      [HOST.email]: profile.email,
      [HOST.phone]: app.phone,
      [HOST.zip]: location?.zip ?? app.zip_code,
      [HOST.latitude]: location?.lat,
      [HOST.longitude]: location?.lng,
      [HOST.helpTypes]: helpTypes.length ? items(helpTypes) : null,
      [HOST.weeklyHours]: app.weekly_hours,
      [HOST.childcare]: helpTypes.includes(CHILDCARE) ? app.childcare_need : null,
      [HOST.medical]: helpTypes.includes(MEDICAL) ? app.medical_needs : null,
      // Tally sends the "Other" answer to both fields.
      [HOST.otherHelp]: helpDetails,
      [HOST.helpDetails]: helpDetails,
      [HOST.amenities]: items(app.amenities ?? []),
      // Once they've signed the Host Services Agreement in the portal.
      [HOST.hsaSignedDate]: hsa?.executed_at ? pacificDate(hsa.executed_at) : null,
      [HOST.streetAddress]: hsa ? (hsa.draft_fields as Record<string, unknown> | null)?.host_address : null,
      ...screeningAttributes(app, screening),
    });

    let recordId = (app.clarify_host_id as string | null) ?? (await findHostRecord(profile.email));
    if (recordId) {
      // Already in Clarify: answers are updated. A Meta lead still at Lead moves to Assignment, like a
      // new application; any other stage is the team's and stays as it is.
      const current = readSelect((await getRecord(HOST.object, recordId)).attributes[HOST.stage]);
      const promote = current === HOST_LEAD_STAGE ? { [HOST.stage]: HOST_INITIAL_STAGE } : {};
      await updateRecord(HOST.object, recordId, { ...attributes, ...promote });
    } else {
      const created = await createRecord(
        HOST.object,
        { ...attributes, [HOST.stage]: HOST_INITIAL_STAGE },
        [{ field: HOST.personLink, entity: "person", id: person.id }],
      );
      recordId = created.id;
    }

    await pushHouseholdAndReferences(admin, recordId!, screening);

    // A change made while this ran has a later requested_at, so it stays pending.
    const { error } = await admin
      .from("host_applications")
      .update({ clarify_host_id: recordId, clarify_synced_at: startedAt, clarify_sync_error: null })
      .eq("host_id", hostId);
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error("[clarify] host push failed", hostId, error);
    await admin.from("host_applications").update({ clarify_sync_error: error.slice(0, 1000) }).eq("host_id", hostId);
    return { ok: false, error };
  }
}

// ─────────────────────────────────────────────
// Host Screening: household, health questionnaire, references
// ─────────────────────────────────────────────

type Screening = Awaited<ReturnType<typeof loadScreening>>;

async function loadScreening(admin: Admin, hostId: string) {
  const [members, health, refs] = await Promise.all([
    admin.from("host_household_members").select("*").eq("host_id", hostId).order("created_at"),
    admin.from("host_health_answers").select("member_id, answers, completed_at").eq("host_id", hostId),
    admin.from("host_references").select("*").eq("host_id", hostId).order("created_at"),
  ]);
  for (const r of [members, health, refs]) if (r.error) throw r.error;
  return {
    members: (members.data ?? []) as { id: string; full_name: string; relationship: string; email: string | null; phone: string | null; clarify_person_id: string | null }[],
    health: (health.data ?? []) as { member_id: string | null; answers: HealthAnswers; completed_at: string | null }[],
    refs: (refs.data ?? []) as { id: string; full_name: string; relationship: string; email: string | null; phone: string | null; clarify_reference_id: string | null }[],
  };
}

/** The questionnaire in full, cognitive challenges, and household type. Nothing until there's an answer. */
function screeningAttributes(app: { full_name: string | null; household_notes: Record<string, string> | null }, s: Screening) {
  const people = [
    { id: null as string | null, name: app.full_name || "Host" },
    ...s.members.map((m) => ({ id: m.id as string | null, name: `${m.full_name} (${m.relationship})` })),
  ]
    .map((p) => ({ ...p, row: s.health.find((h) => h.member_id === p.id) }))
    .filter((p) => p.row);
  const attributes: Record<string, unknown> = {
    [HOST.householdType]: s.members.length > 0 ? "Multiple" : null,
  };
  if (people.length) {
    const everyoneDone = people.length === s.members.length + 1 && people.every((p) => p.row!.completed_at && healthComplete(p.row!.answers));
    attributes[HOST.healthQuestionnaire] = healthMarkdown(
      people.map((p) => ({ name: p.name, answers: p.row!.answers, completedAt: p.row!.completed_at })),
      app.household_notes ?? {},
    );
    const cognitive = cognitiveChallenges(people.map((p) => p.row!.answers));
    if (cognitive.length) attributes[HOST.cognitive] = items(cognitive);
    if (everyoneDone) {
      const last = people.map((p) => p.row!.completed_at!).sort().at(-1)!;
      attributes[HOST.healthCompleted] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(last));
    }
  }
  return attributes;
}

/**
 * Household members with an email become People linked to the Host's Household; references become
 * Reference records linked to the Host (and to a Person when there's an email). Removing one in the
 * portal leaves Clarify as it is, for the team.
 */
async function pushHouseholdAndReferences(admin: Admin, hostRecordId: string, s: Screening) {
  for (const m of s.members) {
    if (!m.email) continue;
    const person = await upsertPersonByEmail(
      dropEmpty({
        name: dropEmpty(splitName(m.full_name)),
        email_addresses: items([m.email]),
        phone_numbers: items(m.phone ? [m.phone] : []),
      }),
    );
    if (person.id === m.clarify_person_id) continue;
    await updateRecord(HOST.object, hostRecordId, {}, [{ field: HOST.household, entity: "person", id: person.id }]);
    const { error } = await admin.from("host_household_members").update({ clarify_person_id: person.id }).eq("id", m.id);
    if (error) throw error;
  }

  for (const r of s.refs) {
    const attributes = dropEmpty({
      [REFERENCE.name]: r.full_name,
      [REFERENCE.type]: "Personal",
      [REFERENCE.email]: r.email,
      [REFERENCE.phone]: r.phone,
      [REFERENCE.bio]: r.relationship,
    });
    if (r.clarify_reference_id) {
      await updateRecord(REFERENCE.object, r.clarify_reference_id, attributes);
      continue;
    }
    const links: { field: string; entity: string; id: string }[] = [{ field: HOST_REFERENCE_LINK, entity: HOST.object, id: hostRecordId }];
    if (r.email) {
      const person = await upsertPersonByEmail(
        dropEmpty({ name: dropEmpty(splitName(r.full_name)), email_addresses: items([r.email]), phone_numbers: items(r.phone ? [r.phone] : []) }),
      );
      links.push({ field: REFERENCE.personLink, entity: "person", id: person.id });
    }
    const created = await createRecord(REFERENCE.object, attributes, links);
    const { error } = await admin.from("host_references").update({ clarify_reference_id: created.id }).eq("id", r.id);
    if (error) throw error;
  }
}

/** After a Screening change: mark the Host's application pending and push it. Never throws. */
export async function pushHostScreening(hostId: string) {
  return pushHostServicesSigned(hostId);
}

/** Retries every submitted Host application Clarify hasn't received yet. */
export async function pushPendingHostApplications(admin: Admin) {
  const { data, error } = await admin
    .from("host_applications")
    .select("host_id, clarify_sync_requested_at, clarify_synced_at")
    .eq("status", "submitted")
    .not("clarify_sync_requested_at", "is", null)
    .limit(500);
  if (error) throw error;

  const pending = (data ?? []).filter((a) => !a.clarify_synced_at || a.clarify_sync_requested_at > a.clarify_synced_at);
  const results = { pushed: 0, failed: 0 };
  for (const a of pending) {
    const r = await pushHostApplication(admin, a.host_id);
    if (r.ok) results.pushed++;
    else results.failed++;
  }
  return results;
}

// ─────────────────────────────────────────────
// Clarify → portal: stage
// ─────────────────────────────────────────────

async function applyHostStage(admin: Admin, hostId: string, record: ClarifyRecord) {
  const value = readSelect(record.attributes[HOST.stage]);
  if (!value) return "empty";
  const { data, error } = await admin.rpc("apply_clarify_host_stage", {
    p_host: hostId,
    p_clarify_value: value,
    p_at: readUpdatedAt(record) ?? new Date().toISOString(),
  });
  if (error) throw error;
  if (data === "unmapped") console.warn(`[clarify] host stage "${value}" isn't in host_application_stages.clarify_values`);
  return data as string;
}

/** Reads one Host's stage from Clarify, at most once per maxAgeMs. */
export async function refreshHostStage(admin: Admin, hostId: string, maxAgeMs = 2 * 60_000) {
  const { data: app } = await admin
    .from("host_applications")
    .select("status, clarify_host_id, clarify_stage_checked_at")
    .eq("host_id", hostId)
    .maybeSingle();
  if (!app || app.status !== "submitted" || !app.clarify_host_id) return "skipped";
  if (app.clarify_stage_checked_at && Date.now() - Date.parse(app.clarify_stage_checked_at) < maxAgeMs) return "fresh";

  await admin
    .from("host_applications")
    .update({ clarify_stage_checked_at: new Date().toISOString() })
    .eq("host_id", hostId);
  return applyHostStage(admin, hostId, await getRecord(HOST.object, app.clarify_host_id));
}

/** Catches up on every Host record changed in Clarify since the last poll. */
export async function pollHostStages(admin: Admin) {
  if (!clarifyConfigured()) return { skipped: "not_configured" };

  const pollStartedAt = new Date().toISOString();
  const { data: cursorRow } = await admin.from("sync_state").select("value").eq("key", "clarify_host_stage_cursor").maybeSingle();
  // Overlap by a minute so edits made during the last poll aren't missed.
  const since = cursorRow?.value
    ? new Date(Date.parse(cursorRow.value) - 60_000).toISOString()
    : new Date(Date.now() - 7 * 24 * 3600_000).toISOString();

  const counts: Record<string, number> = {};
  for (let offset = 0; offset < 10_000; offset += 100) {
    const { records, hasMore } = await listUpdatedAfter(HOST.object, since, offset);
    if (records.length > 0) {
      const { data: apps, error } = await admin
        .from("host_applications")
        .select("host_id, clarify_host_id")
        .in("clarify_host_id", records.map((r) => r.id));
      if (error) throw error;
      const byRecord = new Map((apps ?? []).map((a) => [a.clarify_host_id as string, a.host_id as string]));
      for (const r of records) {
        const hostId = byRecord.get(r.id);
        // Most Hosts in Clarify have no portal application.
        if (!hostId) continue;
        const result = await applyHostStage(admin, hostId, r);
        counts[result] = (counts[result] ?? 0) + 1;
      }
    }
    if (!hasMore) break;
  }

  await admin
    .from("sync_state")
    .upsert({ key: "clarify_host_stage_cursor", value: pollStartedAt, updated_at: pollStartedAt });
  return counts;
}

/** When a Host opens their application: retry their push if it's pending, then read their latest stage. */
export async function syncHostOnVisit(hostId: string) {
  if (!clarifyConfigured()) return;
  try {
    const admin = createAdminClient();
    const { data: app } = await admin
      .from("host_applications")
      .select("status, clarify_sync_requested_at, clarify_synced_at")
      .eq("host_id", hostId)
      .maybeSingle();
    if (!app || app.status !== "submitted") return;
    if (app.clarify_sync_requested_at && (!app.clarify_synced_at || app.clarify_sync_requested_at > app.clarify_synced_at)) {
      await pushHostApplication(admin, hostId);
    }
    await refreshHostStage(admin, hostId);
  } catch (e) {
    // Never block the page on Clarify.
    console.error("[clarify] host sync on visit failed", hostId, e);
  }
}

/**
 * After a Host signs their Host Services Agreement: send the date and their address to Clarify. Marked
 * pending first, so the cron retries if this push fails. Never throws.
 */
export async function pushHostServicesSigned(hostId: string) {
  try {
    const admin = createAdminClient();
    const { error } = await admin
      .from("host_applications")
      .update({ clarify_sync_requested_at: new Date().toISOString() })
      .eq("host_id", hostId)
      .eq("status", "submitted");
    if (error) throw error;
    await pushHostApplication(admin, hostId);
  } catch (e) {
    console.error("[clarify] HSA push failed", hostId, e);
  }
}
