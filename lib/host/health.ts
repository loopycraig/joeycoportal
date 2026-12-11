// The Household Health Status questionnaire (JoeyCo's Google Form, as Eileen and Gary Ruppel filled it
// in), asked one question at a time: once for the Host and once for each adult in their home. The
// household-wide questions at the end are asked once. Client-safe.
//
// Answers are stored by question key in host_health_answers.answers, and sent to Clarify in full
// (healthMarkdown) along with cognitive_challenges.

export type HealthAnswers = Record<string, string | string[] | Record<string, string> | undefined>;

export const NEED_SCALE = ["Never", "Rarely", "Sometimes", "Often", "Always"];
export const IADL_SCALE = [...NEED_SCALE, "Would like help"];

export const BADLS = ["Bathing", "Dressing", "Getting in and out of bed or a chair", "Using the toilet", "Grooming", "Eating"];
export const IADLS = [
  "Using the phone",
  "Making meals",
  "Managing money and bills",
  "Taking medications",
  "Laundry",
  "Housework",
  "Shopping",
  "Getting around (driving, rides)",
];

export const MENTAL_HEALTH = [
  "Depression",
  "Bipolar disorder",
  "Anxiety",
  "Panic disorder",
  "PTSD",
  "OCD",
  "Schizophrenia",
  "Borderline personality disorder",
  "Substance use (alcohol, drugs)",
  "Another mental health condition",
  "None of these",
];

export const MEMORY_KINDS = [
  "Mild cognitive impairment",
  "Alzheimer's",
  "Lewy body dementia",
  "Frontotemporal dementia",
  "Vascular dementia",
  "Other",
];

/** Clarify's c_host.cognitive_challenges options, for the answers above. */
const COGNITIVE_IN_CLARIFY: Record<string, string> = {
  "Mild cognitive impairment": "MCI (Mild Cognitive Impairment)",
  "Alzheimer's": "Alzheimer's",
  "Lewy body dementia": "Lewy Body Dementia",
  "Frontotemporal dementia": "Other",
  "Vascular dementia": "Other",
  Other: "Other",
};

export type HealthQuestion =
  | { key: string; kind: "yesno"; ask: (who: Who) => string; hint?: string; showIf?: (a: HealthAnswers) => boolean }
  | { key: string; kind: "text"; ask: (who: Who) => string; hint?: string; optional?: boolean; showIf?: (a: HealthAnswers) => boolean }
  | { key: string; kind: "multi"; ask: (who: Who) => string; options: string[]; hint?: string; showIf?: (a: HealthAnswers) => boolean }
  | { key: string; kind: "grid"; ask: (who: Who) => string; rows: string[]; scale: string[]; hint?: string };

/** Who the questions are about: the Host ("you") or a household member, by first name. */
export type Who = { self: true } | { self: false; name: string };

const you = (w: Who, self: string, other: (n: string) => string) => (w.self ? self : other(w.name));
const yes = (k: string) => (a: HealthAnswers) => a[k] === "Yes";

export const HEALTH_QUESTIONS: HealthQuestion[] = [
  {
    key: "has_conditions",
    kind: "yesno",
    ask: (w) => you(w, "Do you have any health concerns or diagnoses, now or in the past?", (n) => `Does ${n} have any health concerns or diagnoses, now or in the past?`),
  },
  {
    key: "conditions",
    kind: "text",
    ask: (w) => you(w, "Tell us a little about them.", (n) => `Tell us a little about ${n}'s.`),
    showIf: yes("has_conditions"),
  },
  {
    key: "doctor",
    kind: "text",
    ask: (w) => you(w, "Who is your doctor or care team?", (n) => `Who is ${n}'s doctor or care team?`),
    hint: "Their name, practice, and phone number if you have it.",
    optional: true,
  },
  {
    key: "health_plan",
    kind: "text",
    ask: (w) => you(w, "What health plan do you have?", (n) => `What health plan does ${n} have?`),
    hint: "As exactly as you can, for example \"Medicare A & B with AARP UnitedHealthcare Supplement\". This doesn't affect whether you can host.",
    optional: true,
  },
  {
    key: "badl",
    kind: "grid",
    ask: (w) => you(w, "How often do you need help with these?", (n) => `How often does ${n} need help with these?`),
    hint: "Joeys aren't trained in personal care, so they can't help with these. We ask so we understand your support.",
    rows: BADLS,
    scale: NEED_SCALE,
  },
  {
    key: "iadl",
    kind: "grid",
    ask: (w) => you(w, "How often do you need help with these?", (n) => `How often does ${n} need help with these?`),
    hint: "Joeys can help with some of these. They shouldn't handle money or medications.",
    rows: IADLS,
    scale: IADL_SCALE,
  },
  {
    key: "mental_health",
    kind: "multi",
    ask: (w) => you(w, "Have you ever been diagnosed with or had any of these?", (n) => `Has ${n} ever been diagnosed with or had any of these?`),
    options: MENTAL_HEALTH,
  },
  {
    key: "mental_health_context",
    kind: "text",
    ask: () => "Anything you'd like to tell us about that?",
    optional: true,
    showIf: (a) => Array.isArray(a.mental_health) && a.mental_health.some((m) => m !== "None of these"),
  },
  {
    key: "memory",
    kind: "yesno",
    ask: (w) => you(w, "Have you ever had a memory-related health challenge?", (n) => `Has ${n} ever had a memory-related health challenge?`),
    hint: "For example mild cognitive decline, dementia, or Alzheimer's.",
  },
  {
    key: "memory_kinds",
    kind: "multi",
    ask: (w) => you(w, "Which of these have you been told you have?", (n) => `Which of these has ${n} been told they have?`),
    options: MEMORY_KINDS,
    showIf: yes("memory"),
  },
  {
    key: "recognizes_new_people",
    kind: "yesno",
    ask: (w) => you(w, "Can you get to know new people and build new friendships?", (n) => `Can ${n} get to know new people and build new friendships?`),
    showIf: yes("memory"),
  },
  {
    key: "may_forget_joey",
    kind: "yesno",
    ask: (w) => you(w, "Are you worried you might forget who your Joey is?", (n) => `Are you worried ${n} might forget who the Joey is?`),
    showIf: yes("memory"),
  },
  {
    key: "hallucinations",
    kind: "yesno",
    ask: (w) =>
      you(w, "Have you ever had hallucinations or delusions that made you afraid for yourself or others?", (n) => `Has ${n} ever had hallucinations or delusions that made them afraid for themselves or others?`),
    showIf: yes("memory"),
  },
  {
    key: "wandered",
    kind: "yesno",
    ask: (w) => you(w, "Have you recently wandered or gotten lost?", (n) => `Has ${n} recently wandered or gotten lost?`),
    showIf: yes("memory"),
  },
];

/** Asked once, after everyone's questions. Stored on host_applications.household_notes. */
export const HOUSEHOLD_QUESTIONS = [
  { key: "other", ask: "Is there anything else about your household's health we should know?", hint: "For example allergies or diets." },
  { key: "goals", ask: "Looking ahead, what matters most to you about your household's health?", hint: "For example staying social, or staying active." },
] as const;

export function visibleQuestions(a: HealthAnswers) {
  return HEALTH_QUESTIONS.filter((q) => !("showIf" in q) || !q.showIf || q.showIf(a));
}

/** Whether a question has an answer (optional ones always count). */
export function isAnswered(q: HealthQuestion, a: HealthAnswers) {
  const v = a[q.key];
  if (q.kind === "text") return q.optional || (typeof v === "string" && v.trim() !== "");
  if (q.kind === "multi") return Array.isArray(v) && v.length > 0;
  if (q.kind === "grid") return typeof v === "object" && v !== null && !Array.isArray(v) && q.rows.every((r) => (v as Record<string, string>)[r]);
  return v === "Yes" || v === "No";
}

export function healthComplete(a: HealthAnswers) {
  return visibleQuestions(a).every((q) => isAnswered(q, a));
}

/** Clarify's cognitive_challenges for everyone in the home. */
export function cognitiveChallenges(all: HealthAnswers[]): string[] {
  const out = new Set<string>();
  for (const a of all) {
    if (a.memory === "Yes" && Array.isArray(a.memory_kinds)) for (const k of a.memory_kinds) out.add(COGNITIVE_IN_CLARIFY[k] ?? "Other");
  }
  if (out.size === 0 && all.length > 0 && all.every((a) => a.memory === "No")) out.add("None reported");
  return [...out];
}

/** Everyone's answers, as the team reads them in Clarify. */
export function healthMarkdown(people: { name: string; answers: HealthAnswers; completedAt: string | null }[], household: Record<string, string>) {
  const lines: string[] = [];
  for (const p of people) {
    const self: Who = { self: false, name: p.name };
    lines.push(`## ${p.name}${p.completedAt ? "" : " (not finished)"}`, "");
    for (const q of visibleQuestions(p.answers)) {
      const v = p.answers[q.key];
      if (v === undefined || v === "" || (Array.isArray(v) && v.length === 0)) continue;
      if (q.kind === "grid") {
        const grid = v as Record<string, string>;
        lines.push(`**${q.ask(self)}**`, ...q.rows.map((r) => `- ${r}: ${grid[r] ?? "—"}`), "");
      } else {
        lines.push(`**${q.ask(self)}** ${Array.isArray(v) ? v.join(", ") : String(v)}`, "");
      }
    }
  }
  const notes = HOUSEHOLD_QUESTIONS.filter((q) => household[q.key]?.trim());
  if (notes.length) {
    lines.push("## Household", "");
    for (const q of notes) lines.push(`**${q.ask}** ${household[q.key]}`, "");
  }
  return lines.join("\n").trim();
}
