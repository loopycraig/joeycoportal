// Getting ready: the Host's checklist from signing agreements to their first weekly Look-Ahead
// (Host Binder Steps 3 to 6, and the "Contracting" and "Move in Process" rows of the Host checklist).
// The portal knows some items itself (agreements and the Code of Conduct signed here); the team ticks
// the rest on the Match in Clarify (DEAL_MOVE_IN_PREP). Server only.

import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile";
import { clarifyConfigured, getRecord, isTestEmail } from "@/lib/clarify/client";
import { DEAL_MOVE_IN_PREP as P } from "@/lib/clarify/config";
import { getMyHostConduct, HOST_CONDUCT_HREF } from "@/lib/host/conduct";
import { personName, type Person } from "@/lib/people";
import { formatShort } from "@/lib/timesheets";
import { todayPacific } from "@/lib/agreements/fields";

export type ReadyItem = {
  key: string;
  title: string;
  /** What it means, in a sentence. */
  detail: string;
  /** Whose part it is: the Host's own to-dos are shown one at a time. */
  owner: "you" | "joeyco" | "together";
  done: boolean;
  href?: string;
};

export type GettingReady = {
  joeyName: string;
  moveInOn: string | null;
  items: ReadyItem[];
  /** Clarify couldn't be read: the team's ticks may be missing. */
  note: string | null;
};

/** How long after move-in day the list stays up if items are still open. */
const SHOW_DAYS_AFTER_MOVE_IN = 30;

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/**
 * Move-in day, as public.match_move_in_day() works it out: the rental agreement's early move-in date
 * or its start date. Read from the agreement (signed, or the latest draft) so it shows before signing.
 */
function moveInDay(agreements: { kind: string; status: string; draft_fields: unknown }[]): string | null {
  const license = agreements.find((a) => a.kind === "housing_license" && a.status === "executed") ??
    agreements.find((a) => a.kind === "housing_license");
  const f = (license?.draft_fields ?? {}) as Record<string, unknown>;
  const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  return (f.move_in_mode === "early" ? date(f.early_move_in_date) : null) ?? date(f.term_start);
}

/** The team's ticks on the Clarify Match. Multi-selects come back as { items: [...] } or a list. */
function readMulti(value: unknown): string[] {
  const list = Array.isArray(value) ? value : (value as { items?: unknown[] } | null)?.items ?? [];
  return list
    .map((v) => (typeof v === "string" ? v : (v as { name?: string; value?: string; label?: string })?.name ?? (v as { value?: string }).value ?? (v as { label?: string }).label))
    .filter((v): v is string => typeof v === "string");
}

/**
 * The Host's Getting ready list for their newest match, while it's useful: until a month after
 * move-in day, and only while something on it is still open. Null otherwise.
 */
export async function getGettingReady(): Promise<GettingReady | null> {
  const supabase = await createClient();
  const profile = await getProfile();
  const { data: match, error } = await supabase
    .from("matches")
    .select("id, started_at, ended_at, clarify_deal_id, joey:profiles!matches_joey_id_fkey(full_name, email)")
    .eq("host_id", profile.id)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!match) return null;

  const [agreements, conduct] = await Promise.all([
    supabase
      .from("agreements")
      .select("kind, status, draft_fields")
      .eq("match_id", match.id)
      .in("kind", ["offer_letter", "housing_license"])
      .neq("status", "void"),
    getMyHostConduct(),
  ]);
  if (agreements.error) throw new Error(agreements.error.message);
  const moveInOn = moveInDay(agreements.data ?? []);
  const today = todayPacific();
  if (moveInOn && today > addDays(moveInOn, SHOW_DAYS_AFTER_MOVE_IN)) return null;

  let ticks: string[] = [];
  let note: string | null = null;
  if (match.clarify_deal_id && clarifyConfigured() && !isTestEmail(profile.email)) {
    try {
      ticks = readMulti((await getRecord("deal", match.clarify_deal_id)).attributes[P.field]);
    } catch (e) {
      console.error("[clarify] move-in checklist failed", e);
      note = "We couldn't load everything just now, so some finished steps may not show as done yet.";
    }
  }
  const ticked = (label: string) => ticks.includes(label);
  const signed = (kind: string) => (agreements.data ?? []).some((a) => a.kind === kind && a.status === "executed");
  const joey = match.joey as unknown as Person;
  const joeyName = personName(joey);

  const items: ReadyItem[] = [
    {
      key: "housing_license",
      title: `Sign your rental agreement with ${joeyName}`,
      detail: "The room, the rent, and the house rules that are part of the lease.",
      owner: "you",
      done: signed("housing_license"),
      href: "/host/agreements",
    },
    {
      key: "offer_letter",
      title: `Sign ${joeyName}'s offer letter`,
      detail: "Their hourly pay, the hours you can count on, and what they'll help with.",
      owner: "you",
      done: signed("offer_letter"),
      href: "/host/agreements",
    },
    {
      key: "conduct",
      title: "Sign the JoeyCo Code of Conduct",
      detail: "A short promise everyone in the JoeyCo community makes to treat each other with kindness.",
      owner: "you",
      done: Boolean(conduct),
      href: HOST_CONDUCT_HREF,
    },
    {
      key: "ein",
      title: "Get your employer ID number (EIN)",
      detail: "As your Joey's employer, you need one. It's free from the IRS, and we'll help you apply.",
      owner: "you",
      done: ticked(P.ein),
    },
    {
      key: "edd",
      title: "Register as an employer with California (EDD)",
      detail: "California needs an employer account for payroll taxes. We'll walk you through it.",
      owner: "you",
      done: ticked(P.edd),
    },
    {
      key: "workers_comp",
      title: "Get workers' comp insurance",
      detail: "California requires it for every employer. We'll help you choose a policy that fits.",
      owner: "you",
      done: ticked(P.workersComp),
    },
    {
      key: "payroll",
      title: "Set up payroll",
      detail: "So your Joey is paid on time, with taxes taken care of. We'll set it up with you.",
      owner: "you",
      done: ticked(P.payroll),
    },
    {
      key: "house_manual",
      title: "Write your House Manual",
      detail: "Your house rules and routines, written with us, then finished together with your Joey.",
      owner: "together",
      done: ticked(P.houseManual),
    },
    {
      key: "host_training",
      title: "Your Host training with JoeyCo",
      detail: "How approving hours, payroll, and your weekly Look-Ahead meeting will work.",
      owner: "together",
      done: ticked(P.hostTraining),
    },
    {
      key: "joey_training",
      title: `${joeyName}'s training`,
      detail: "We go over your preferences, safety, and the Code of Conduct with your Joey.",
      owner: "joeyco",
      done: ticked(P.joeyTraining),
    },
    {
      key: "i9_w4",
      title: `Hiring forms with ${joeyName} (I-9 and W-4)`,
      detail: "Your Joey shows their work documents and fills in their tax forms. We do this together at the meeting before move-in.",
      owner: "together",
      done: ticked(P.i9w4),
    },
    {
      key: "pre_move_in",
      title: "Meeting before move-in",
      detail: "You, your Joey and JoeyCo finish the House Manual and the first week's schedule.",
      owner: "together",
      done: ticked(P.preMoveIn),
    },
    {
      key: "moved_in",
      title: moveInOn ? `Move-in day: ${formatShort(moveInOn)}` : "Move-in day",
      detail: "Your Joey moves in. Take the day to settle in; we're a call away.",
      owner: "together",
      done: ticked(P.movedIn),
    },
    {
      key: "first_look_ahead",
      title: "Your first weekly Look-Ahead meeting",
      detail: "You and your Joey plan the week ahead. We'll join the first few.",
      owner: "together",
      done: ticked(P.firstLookAhead),
    },
  ];

  if (items.every((i) => i.done)) return null;
  return { joeyName, moveInOn, items, note };
}
