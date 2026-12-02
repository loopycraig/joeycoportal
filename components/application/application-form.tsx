"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ChoiceChips, Field, SelectInput, TextArea, TextInput } from "@/components/application/fields";
import { ReferencesEditor } from "@/components/application/references-editor";
import { CityPicker } from "@/components/application/city-picker";
import { DisclosureSigner, type SignInput } from "@/components/application/disclosure-signer";
import type { DisclosureId } from "@/lib/joey/disclosures";
import { saveApplicationDraft, submitApplication, updateSubmittedApplication } from "@/lib/joey/actions";
import Link from "next/link";
import { HeadshotPicker, type Headshot } from "@/components/application/headshot-picker";
import {
  HEARD_ABOUT_OPTIONS,
  HOST_PREFERENCE_OPTIONS,
  MISSING_LABELS,
  SECTIONS,
  SERVICE_OPTIONS,
  WORK_AUTH_OPTIONS,
  missingFields,
  sectionProgress,
  todayPacific,
  type ApplicationDraft,
  type Reference,
  type SectionId,
} from "@/lib/joey/application";

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved"; at: string } | { kind: "error"; message: string };

export function ApplicationForm({
  initial,
  email,
  references,
  headshot,
  disclosuresSignedAt,
  mode = "apply",
  doneHref = "/joey/application",
}: {
  initial: ApplicationDraft;
  email: string;
  references: Reference[];
  headshot: { joeyId: string; current: Headshot };
  /** Stamped by the database when each disclosure was signed. */
  disclosuresSignedAt: Record<DisclosureId, string | null>;
  /**
   * "edit" changes a submitted application: only the answers (references and signed documents are
   * left out), nothing autosaves, and Save changes saves them all at once.
   */
  mode?: "apply" | "edit";
  /** Edit mode: where Cancel and a save go back to. */
  doneHref?: string;
}) {
  const editing = mode === "edit";
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [refTypes, setRefTypes] = useState(references.map((r) => r.reference_type));
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [showMissing, setShowMissing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [signedAt, setSignedAt] = useState(disclosuresSignedAt);

  // Autosave: batch changes and write them 700ms after the last edit.
  const pending = useRef<Partial<ApplicationDraft>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(async () => {
    if (editing) return true; // saved together with "Save changes"
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const patch = pending.current;
    if (Object.keys(patch).length === 0) return true;
    pending.current = {};
    setSave({ kind: "saving" });
    const res = await saveApplicationDraft(patch);
    if (res.ok) {
      setSave({ kind: "saved", at: res.savedAt });
      return true;
    }
    pending.current = { ...patch, ...pending.current }; // keep for the next try
    setSave({ kind: "error", message: res.error });
    return false;
  }, [editing]);

  const dirty = useRef(false);

  const update = <K extends keyof ApplicationDraft>(key: K, value: ApplicationDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (editing) {
      dirty.current = true;
      return;
    }
    pending.current = { ...pending.current, [key]: value };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 700);
  };

  // Signing a document saves straight away rather than waiting for autosave.
  const signDisclosure = async (id: DisclosureId, input: SignInput) => {
    if (id === "bg") {
      update("bg_disclosure_signature", input.signature);
      update("bg_disclosure_version", input.version);
    } else if (id === "conduct") {
      update("conduct_signature", input.signature);
      update("conduct_version", input.version);
    } else {
      update("ca_disclosure_signature", input.signature);
      update("ca_disclosure_version", input.version);
      update("ca_report_copy_requested", input.copyRequested ?? false);
    }
    const ok = await flush();
    if (ok) setSignedAt((s) => ({ ...s, [id]: new Date().toISOString() }));
    return ok;
  };

  // Don't lose the last few keystrokes when leaving the page.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault(); // unsaved changes in edit mode
        return;
      }
      if (Object.keys(pending.current).length > 0) {
        flush();
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [flush]);

  // In edit mode only the answers on the form count (as in update_my_submitted_application).
  const missing = useMemo(
    () => missingFields(draft, refTypes).filter((k) => !editing || !(k.startsWith("reference_") || k.endsWith("_signature"))),
    [draft, refTypes, editing],
  );
  const sections = sectionProgress(missing).filter((s) => !editing || EDIT_SECTIONS.includes(s.id));
  const done = sections.filter((s) => s.complete).length;
  const miss = (key: string) => showMissing && missing.includes(key);

  const submit = async () => {
    setSubmitError(null);
    if (missing.length > 0) {
      setShowMissing(true);
      const first = sections.find((s) => !s.complete);
      if (first) document.getElementById(first.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setSubmitting(true);
    // The news toggle starts off; saving that explicitly records the choice.
    if (draft.news_opt_in === null) update("news_opt_in", false);
    if (!(await flush())) {
      setSubmitting(false);
      return;
    }
    const res = editing ? await updateSubmittedApplication(draft) : await submitApplication();
    if (!res.ok) {
      setSubmitting(false);
      setSubmitError(res.error);
      if ("missing" in res) setShowMissing(true);
      return;
    }
    if (editing) {
      dirty.current = false;
      router.push(`${doneHref}${doneHref.includes("?") ? "&" : "?"}saved=1`);
      return;
    }
    // The page re-renders as "submitted": journey bar, where things stand, and a summary.
    // ScrollToTop on the submitted view brings them back up, so the Joey sees the confirmation.
    router.refresh();
  };

  return (
    <div className="lg:grid lg:grid-cols-[13rem_1fr]">
      {/* Section list with completion */}
      <nav aria-label="Application sections" className="hidden border-r lg:block">
        <div className="sticky top-[var(--journey-h,0px)] p-4">
          <ol className="space-y-0.5">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <StepDot complete={s.complete} index={i + 1} flagged={showMissing && !s.complete} />
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
          <div className="mt-3 space-y-0.5 border-t px-2 pt-3 text-xs text-muted-foreground">
            {editing ? (
              <p>Changes are saved when you press Save changes.</p>
            ) : (
              <>
                <p className="text-foreground">
                  {done} of {SECTIONS.length} sections complete
                </p>
                <p aria-live="polite">
                  <SaveStatus state={save} />
                </p>
              </>
            )}
          </div>
        </div>
      </nav>

      <div className="min-w-0">
        <Section id="about">
          <div className="mb-6">
            <HeadshotPicker joeyId={headshot.joeyId} initial={headshot.current} />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="First name" missing={miss("first_name")}>
              {(id, d) => (
                <TextInput id={id} aria-describedby={d} autoComplete="given-name" invalid={miss("first_name")}
                  value={draft.first_name ?? ""} onChange={(e) => update("first_name", e.target.value)} />
              )}
            </Field>
            <Field label="Last name" missing={miss("last_name")}>
              {(id, d) => (
                <TextInput id={id} aria-describedby={d} autoComplete="family-name" invalid={miss("last_name")}
                  value={draft.last_name ?? ""} onChange={(e) => update("last_name", e.target.value)} />
              )}
            </Field>
            <Field label="Email" hint="The email you signed in with. We'll use it for every update.">
              {(id, d) => <TextInput id={id} aria-describedby={d} value={email} readOnly disabled />}
            </Field>
            <Field label="Phone" missing={miss("phone")} missingText="Add a phone number with area code">
              {(id, d) => (
                <TextInput id={id} aria-describedby={d} type="tel" autoComplete="tel" invalid={miss("phone")}
                  value={draft.phone ?? ""} onChange={(e) => update("phone", e.target.value)} />
              )}
            </Field>
            <Field
              label="Date of birth"
              hint="Used to confirm you're eligible to work. It isn't shared with Hosts."
              missing={miss("date_of_birth") || missing.includes("under_18")}
              missingText={missing.includes("under_18") ? MISSING_LABELS.under_18 : "Required"}
            >
              {(id, d) => (
                <TextInput id={id} aria-describedby={d} type="date" autoComplete="bday"
                  invalid={miss("date_of_birth") || missing.includes("under_18")}
                  value={draft.date_of_birth ?? ""} onChange={(e) => update("date_of_birth", e.target.value || null)} />
              )}
            </Field>
            <Field label="Are you authorized to work in the U.S.?" missing={miss("work_authorized")}>
              {(id, d) => (
                <SelectInput id={id} describedBy={d} options={WORK_AUTH_OPTIONS} invalid={miss("work_authorized")}
                  value={draft.work_authorized} onChange={(v) => {
                    update("work_authorized", v);
                    if (v !== "Other" && draft.work_auth_explanation) update("work_auth_explanation", null);
                  }} />
              )}
            </Field>
            {draft.work_authorized === "Other" && (
              <Field label="Please explain your work authorization" missing={miss("work_auth_explanation")} className="sm:col-span-2">
                {(id, d) => (
                  <TextInput id={id} aria-describedby={d} invalid={miss("work_auth_explanation")}
                    value={draft.work_auth_explanation ?? ""} onChange={(e) => update("work_auth_explanation", e.target.value)} />
                )}
              </Field>
            )}
            <Field label="School, degree, year" hint="For example, UCLA, BS Nursing, 2027" missing={miss("school_degree")} className="sm:col-span-2">
              {(id, d) => (
                <TextInput id={id} aria-describedby={d} invalid={miss("school_degree")}
                  value={draft.school_degree ?? ""} onChange={(e) => update("school_degree", e.target.value)} />
              )}
            </Field>
          </div>
        </Section>

        <Section id="preferences">
          <div className="space-y-6">
            <CityPicker legend="Preferred cities" hint="Choose every city you'd live in. Not on our list? Type it in."
              value={draft.preferred_cities}
              onChange={(v) => update("preferred_cities", v)} missing={miss("preferred_cities")} />
            <Field label="What's the earliest date you could move in?" hint="Your best guess is fine. You can tell us if it changes."
              missing={miss("move_in_date")} className="sm:max-w-xs">
              {(id, d) => (
                <TextInput id={id} aria-describedby={d} type="date" min={todayPacific()} invalid={miss("move_in_date")}
                  value={draft.move_in_date ?? ""} onChange={(e) => update("move_in_date", e.target.value || null)} />
              )}
            </Field>
            <ChoiceChips legend="I'd be comfortable working with Hosts who are" multiple={false}
              options={HOST_PREFERENCE_OPTIONS} value={draft.host_preference ? [draft.host_preference] : []}
              onChange={(v) => update("host_preference", v[0] ?? null)} missing={miss("host_preference")} />
            <ChoiceChips legend="I'm comfortable helping with" hint="Choose all that apply."
              options={SERVICE_OPTIONS} value={draft.services}
              onChange={(v) => update("services", v)} missing={miss("services")} />
          </div>
        </Section>

        <Section id="story">
          <div className="space-y-5">
            <Field label="Why are you interested in becoming a Joey?" hint="A few sentences is plenty." missing={miss("why_joey")}>
              {(id, d) => (
                <TextArea id={id} aria-describedby={d} rows={5} invalid={miss("why_joey")}
                  value={draft.why_joey ?? ""} onChange={(e) => update("why_joey", e.target.value)} />
              )}
            </Field>
            <Field label="How did you hear about us?" missing={miss("heard_about")} className="sm:max-w-sm">
              {(id, d) => (
                <SelectInput id={id} describedBy={d} options={HEARD_ABOUT_OPTIONS} invalid={miss("heard_about")}
                  value={draft.heard_about} onChange={(v) => update("heard_about", v)} />
              )}
            </Field>
          </div>
        </Section>

        {!editing && (
          <>
            <Section
              id="references"
              intro="We'll need to talk to someone from your school, someone you have lived with, and someone you have worked for. You can come back to this step later, but adding names, how you know them, and contact info now helps move you more quickly to matching."
            >
              <ReferencesEditor initial={references} editable onChange={(refs) => setRefTypes(refs.map((r) => r.reference_type))} showMissing={showMissing} />
            </Section>

            <Section
              id="acknowledgements"
              intro="Before we can run your background check, please read and sign each of these. Each opens on its own page."
            >
              <DisclosureSigner
                printedName={[draft.first_name, draft.last_name].filter(Boolean).join(" ")}
                signatures={{
                  bg: { signature: draft.bg_disclosure_signature, signedAt: signedAt.bg },
                  ca: {
                    signature: draft.ca_disclosure_signature,
                    signedAt: signedAt.ca,
                    copyRequested: draft.ca_report_copy_requested,
                  },
                  conduct: { signature: draft.conduct_signature, signedAt: signedAt.conduct },
                }}
                onSign={signDisclosure}
                missing={{
                  bg: miss("bg_disclosure_signature"),
                  ca: miss("ca_disclosure_signature"),
                  conduct: miss("conduct_signature"),
                }}
              />
            </Section>
          </>
        )}

        {/* Submit bar */}
        <div className="sticky bottom-0 border-t bg-background/95 px-6 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {/* On wide screens the side nav shows these instead; this div still pushes the controls right. */}
            <div className="min-w-0 flex-1 text-sm">
              {!editing && (
                <>
                  <p className="lg:hidden">
                    {done} of {SECTIONS.length} sections complete
                  </p>
                  <p className="text-xs text-muted-foreground lg:hidden" aria-live="polite">
                    <SaveStatus state={save} />
                  </p>
                </>
              )}
            </div>
            <NewsToggle checked={Boolean(draft.news_opt_in)} onChange={(v) => update("news_opt_in", v)} />
            {editing && (
              <Button asChild type="button" variant="ghost">
                <Link href={doneHref}>Cancel</Link>
              </Button>
            )}
            <Button type="button" onClick={submit} disabled={submitting}>
              {editing ? (submitting ? "Saving…" : "Save changes") : submitting ? "Submitting…" : "Submit application"}
            </Button>
          </div>
          {(submitError || (showMissing && missing.length > 0)) && (
            <div role="alert" className="mt-2 text-sm text-destructive">
              {submitError ?? "A few things still need answers:"}{" "}
              {showMissing && missing.length > 0 && (
                <span className="text-muted-foreground">
                  {missing.map((k) => MISSING_LABELS[k] ?? k).join(", ")}.
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** The sections a submitted application's Edit shows. */
const EDIT_SECTIONS: SectionId[] = ["about", "preferences", "story"];

function Section({ id, intro, children }: { id: SectionId; intro?: string; children: React.ReactNode }) {
  const index = SECTIONS.findIndex((s) => s.id === id);
  const title = SECTIONS[index].title;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-[calc(var(--journey-h,0px)+1rem)] border-b px-6 py-8">
      <h2 id={`${id}-title`} className="mb-1 flex items-baseline gap-2 text-base font-medium">
        <span className="tabular-nums text-muted-foreground">{index + 1}</span>
        {title}
      </h2>
      {intro && <p className="mb-5 max-w-prose text-sm text-muted-foreground">{intro}</p>}
      <div className={intro ? undefined : "pt-4"}>{children}</div>
    </section>
  );
}

/** Opt-in for JoeyCo news, beside Submit. Off until the Joey turns it on. */
function NewsToggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
          checked ? "border-foreground bg-foreground" : "bg-muted",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "inline-block size-3.5 rounded-full bg-background shadow transition-transform",
            checked ? "translate-x-4" : "translate-x-0.5",
          )}
        />
      </button>
      Email me JoeyCo news
    </label>
  );
}

function StepDot({ complete, index, flagged }: { complete: boolean; index: number; flagged: boolean }) {
  return (
    <span
      aria-label={complete ? "Complete" : flagged ? "Needs answers" : "Not complete"}
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-full border text-[11px] tabular-nums",
        complete && "border-emerald-500 bg-emerald-500 text-white",
        !complete && flagged && "border-destructive text-destructive",
        !complete && !flagged && "text-muted-foreground",
      )}
    >
      {complete ? <Check className="size-3" aria-hidden /> : index}
    </span>
  );
}

function SaveStatus({ state }: { state: SaveState }) {
  switch (state.kind) {
    case "idle":
      return <>Saves automatically</>;
    case "saving":
      return <>Saving…</>;
    case "saved":
      return (
        <>Saved at {new Date(state.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</>
      );
    case "error":
      return <span className="text-destructive">{state.message}</span>;
  }
}
