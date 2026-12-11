"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { BigButton, BigField, BigTextArea, ChoiceList } from "@/components/host-application/big-controls";
import { saveHealthAnswers } from "@/lib/host/actions";
import { isAnswered, visibleQuestions, type HealthAnswers, type HealthQuestion, type Who } from "@/lib/host/health";

/**
 * The Household Health questionnaire for one person, one question per screen. Answers save on each
 * Next; the last one marks it finished and goes back to Your Household.
 */
export function HealthQuestionnaire({
  memberId,
  who,
  initial,
  doneHref,
}: {
  memberId: string | null;
  who: Who;
  initial: HealthAnswers;
  doneHref: string;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<HealthAnswers>(initial);
  const questions = useMemo(() => visibleQuestions(answers), [answers]);
  const [index, setIndex] = useState(() => {
    const first = visibleQuestions(initial).findIndex((q) => !isAnswered(q, initial));
    return first < 0 ? 0 : first;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMissing, setShowMissing] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const q = questions[Math.min(index, questions.length - 1)];
  const last = index >= questions.length - 1;

  useEffect(() => headingRef.current?.focus(), [index]);

  const set = (v: HealthAnswers[string]) => {
    setShowMissing(false);
    setAnswers((a) => ({ ...a, [q.key]: v }));
  };

  const next = async () => {
    if (!isAnswered(q, answers)) return setShowMissing(true);
    setBusy(true);
    setError(null);
    const res = await saveHealthAnswers(memberId, answers, last);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    if (last) {
      router.push(doneHref);
      router.refresh();
    } else setIndex((i) => i + 1);
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <div className="flex items-center justify-between gap-4 text-lg text-muted-foreground">
        {index > 0 ? (
          <button type="button" onClick={() => setIndex((i) => i - 1)} className="inline-flex h-11 items-center gap-1 hover:text-foreground">
            <ChevronLeft aria-hidden className="size-5" />
            Back
          </button>
        ) : (
          <span />
        )}
        <span>
          Question {index + 1} of {questions.length}
        </span>
      </div>

      <h2 ref={headingRef} tabIndex={-1} className="mt-6 text-2xl font-semibold leading-snug tracking-tight focus:outline-none sm:text-3xl">
        {q.ask(who)}
      </h2>
      {q.hint && <p className="mt-3 text-lg leading-relaxed text-muted-foreground">{q.hint}</p>}

      <div className="mt-6">
        <Question q={q} value={answers[q.key]} onChange={set} missing={showMissing} />
      </div>

      {error && (
        <p role="alert" className="mt-4 text-base text-destructive">
          {error}
        </p>
      )}
      <div className="mt-8">
        <BigButton onClick={next} disabled={busy}>
          {busy ? "Saving…" : last ? "Finish" : "Next"}
        </BigButton>
      </div>
    </div>
  );
}

function Question({
  q,
  value,
  onChange,
  missing,
}: {
  q: HealthQuestion;
  value: HealthAnswers[string];
  onChange: (v: HealthAnswers[string]) => void;
  missing: boolean;
}) {
  if (q.kind === "yesno") {
    return (
      <ChoiceList
        legend="Choose one"
        options={["Yes", "No"]}
        value={typeof value === "string" ? [value] : []}
        onChange={(v) => onChange(v[0])}
        multiple={false}
        error={missing ? "Please choose one." : undefined}
      />
    );
  }
  if (q.kind === "multi") {
    const list = Array.isArray(value) ? value : [];
    return (
      <ChoiceList
        legend="Choose all that apply"
        options={q.options}
        value={list}
        // "None of these" can't sit with the others.
        onChange={(v) => {
          const added = v.find((x) => !list.includes(x));
          onChange(added === "None of these" ? [added] : v.filter((x) => x !== "None of these"));
        }}
        error={missing ? "Please choose at least one." : undefined}
      />
    );
  }
  if (q.kind === "text") {
    return (
      <BigField label={q.optional ? "Your answer (optional)" : "Your answer"} error={missing ? "Please add a short answer." : undefined}>
        {(id, d) => <BigTextArea id={id} aria-describedby={d} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)} />}
      </BigField>
    );
  }
  const grid = (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, string>;
  return (
    <div className="space-y-8">
      {q.rows.map((row) => (
        <fieldset key={row}>
          <legend className="text-xl font-medium">{row}</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {q.scale.map((s) => {
              const on = grid[row] === s;
              return (
                <label
                  key={s}
                  className={cn(
                    "inline-flex min-h-12 cursor-pointer items-center rounded-lg border-2 px-4 text-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                    on ? "border-foreground bg-accent font-medium" : "border-input hover:border-foreground/40",
                  )}
                >
                  <input type="radio" name={`${q.key}-${row}`} className="sr-only" checked={on} onChange={() => onChange({ ...grid, [row]: s })} />
                  {s}
                </label>
              );
            })}
          </div>
          {missing && !grid[row] && <p className="mt-2 text-base text-destructive">Please choose one.</p>}
        </fieldset>
      ))}
    </div>
  );
}
