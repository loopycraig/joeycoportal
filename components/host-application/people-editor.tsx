"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { BigButton, BigField, BigInput } from "@/components/host-application/big-controls";
import type { PersonInput } from "@/lib/host/actions";

type Person = { id: string; full_name: string; relationship: string; email: string | null; phone: string | null };
type Result = { ok: true } | { ok: false; error: string };

const EMPTY: PersonInput = { full_name: "", relationship: "", email: "", phone: "" };

/**
 * A short list of people with Add and Remove: the adults in a Host's home, or their references. One
 * person's form at a time, in large type.
 */
export function PeopleEditor({
  people,
  add,
  remove,
  addLabel,
  emptyText,
  relationshipLabel,
  contactHint,
}: {
  people: Person[];
  add: (p: PersonInput) => Promise<Result>;
  remove: (id: string) => Promise<Result>;
  addLabel: string;
  emptyText: string;
  relationshipLabel: string;
  contactHint: string;
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<PersonInput>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof PersonInput, v: string) => setDraft((d) => ({ ...d, [k]: v }));

  const save = async () => {
    setBusy(true);
    setError(null);
    const res = await add(draft);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setDraft(EMPTY);
    setAdding(false);
    router.refresh();
  };

  const drop = async (p: Person) => {
    if (!confirm(`Remove ${p.full_name}?`)) return;
    const res = await remove(p.id);
    if (!res.ok) return setError(res.error);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {people.length === 0 && !adding && (
        <p className="rounded-lg border-2 border-dashed px-5 py-6 text-lg text-muted-foreground">{emptyText}</p>
      )}
      {people.length > 0 && (
        <ul className="divide-y rounded-lg border text-lg">
          {people.map((p) => (
            <li key={p.id} className="flex items-start justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <p className="font-medium">{p.full_name}</p>
                <p className="text-base text-muted-foreground">
                  {[p.relationship, p.email, p.phone].filter(Boolean).join(" · ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => drop(p)}
                className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3 text-base text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Trash2 aria-hidden className="size-4" />
                Remove<span className="sr-only"> {p.full_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <div className="space-y-5 rounded-lg border-2 p-5">
          <BigField label="Their full name">
            {(id, d) => <BigInput id={id} aria-describedby={d} autoComplete="off" value={draft.full_name} onChange={(e) => set("full_name", e.target.value)} />}
          </BigField>
          <BigField label={relationshipLabel}>
            {(id, d) => <BigInput id={id} aria-describedby={d} value={draft.relationship} onChange={(e) => set("relationship", e.target.value)} />}
          </BigField>
          <p className="text-base text-muted-foreground">{contactHint}</p>
          <BigField label="Their email">
            {(id, d) => <BigInput id={id} aria-describedby={d} type="email" inputMode="email" value={draft.email} onChange={(e) => set("email", e.target.value)} />}
          </BigField>
          <BigField label="Their phone number">
            {(id, d) => <BigInput id={id} aria-describedby={d} type="tel" inputMode="tel" value={draft.phone} onChange={(e) => set("phone", e.target.value)} />}
          </BigField>
          {error && (
            <p role="alert" className="text-base text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <BigButton onClick={save} disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </BigButton>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setError(null);
              }}
              className="h-14 px-4 text-lg text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          {error && (
            <p role="alert" className="text-base text-destructive">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex h-14 items-center gap-2 rounded-lg border-2 px-5 text-lg font-medium hover:bg-accent"
          >
            <Plus aria-hidden className="size-5" />
            {addLabel}
          </button>
        </>
      )}
    </div>
  );
}
