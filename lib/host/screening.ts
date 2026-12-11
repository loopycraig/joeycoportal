// The signed-in Host's Screening: who lives with them, their health questionnaire, and references.
// Server only. See lib/host/health.ts for the questionnaire and lib/clarify/host-sync.ts for Clarify.

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { healthComplete, type HealthAnswers } from "@/lib/host/health";

export type HouseholdMember = { id: string; full_name: string; relationship: string; email: string | null; phone: string | null };
export type HostReference = HouseholdMember;
export type HealthRow = { member_id: string | null; answers: HealthAnswers; completed_at: string | null };

/** Hosts list at least this many references (binder: "personal / social reference(s)"). */
export const MIN_HOST_REFERENCES = 2;

export const getHostScreening = cache(async () => {
  const supabase = await createClient();
  const [members, health, refs, app] = await Promise.all([
    supabase.from("host_household_members").select("id, full_name, relationship, email, phone").order("created_at"),
    supabase.from("host_health_answers").select("member_id, answers, completed_at"),
    supabase.from("host_references").select("id, full_name, relationship, email, phone").order("created_at"),
    supabase.from("host_applications").select("household_notes").single(),
  ]);
  for (const r of [members, health, refs, app]) if (r.error) throw new Error(r.error.message);
  const healthRows = (health.data ?? []) as HealthRow[];
  const memberList = (members.data ?? []) as HouseholdMember[];
  const done = (id: string | null) => {
    const row = healthRows.find((h) => h.member_id === id);
    return Boolean(row?.completed_at && healthComplete(row.answers));
  };
  return {
    members: memberList,
    health: healthRows,
    references: (refs.data ?? []) as HostReference[],
    householdNotes: ((app.data as { household_notes: Record<string, string> | null }).household_notes ?? {}) as Record<string, string>,
    /** Everyone's questionnaire finished. */
    healthDone: done(null) && memberList.every((m) => done(m.id)),
    healthDoneFor: done,
  };
});
