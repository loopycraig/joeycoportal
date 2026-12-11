"use client";

import { useState } from "react";
import { BigButton, BigField, BigTextArea } from "@/components/host-application/big-controls";
import { saveHouseholdNotes } from "@/lib/host/actions";
import { HOUSEHOLD_QUESTIONS } from "@/lib/host/health";

/** The two household-wide questions at the end of the health questionnaire. Optional. */
export function HouseholdNotes({ initial }: { initial: Record<string, string> }) {
  const [notes, setNotes] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | string>("idle");
  const save = async () => {
    setState("saving");
    const res = await saveHouseholdNotes(notes);
    setState(res.ok ? "saved" : res.error);
  };
  return (
    <div className="mt-5 space-y-6">
      {HOUSEHOLD_QUESTIONS.map((q) => (
        <BigField key={q.key} label={q.ask}>
          {(id, d) => (
            <>
              <p className="text-base text-muted-foreground">{q.hint} Optional.</p>
              <BigTextArea
                id={id}
                aria-describedby={d}
                value={notes[q.key] ?? ""}
                onChange={(e) => {
                  setState("idle");
                  setNotes((n) => ({ ...n, [q.key]: e.target.value }));
                }}
              />
            </>
          )}
        </BigField>
      ))}
      <div className="flex flex-wrap items-center gap-4">
        <BigButton onClick={save} disabled={state === "saving"}>
          {state === "saving" ? "Saving…" : "Save"}
        </BigButton>
        <span role="status" className={state !== "idle" && state !== "saving" && state !== "saved" ? "text-base text-destructive" : "text-base text-muted-foreground"}>
          {state === "saved" ? "Saved" : state === "idle" || state === "saving" ? "" : state}
        </span>
      </div>
    </div>
  );
}
