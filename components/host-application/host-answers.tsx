import Link from "next/link";
import { Check, Pencil } from "lucide-react";
import { CHILDCARE, CHILDCARE_LABELS, MEDICAL, OTHER, type HostApplication } from "@/lib/host/application";

/** What the Host sent at Getting Started, with an Edit button (which opens the same questions). */
export function HostAnswers({
  application: a,
  email,
  editHref,
  justSaved,
}: {
  application: HostApplication;
  email: string;
  editHref: string;
  /** Back from saving changes. */
  justSaved: boolean;
}) {
  return (
    <section aria-labelledby="answers-title" className="mt-10">
      {justSaved && (
        <p role="status" className="mb-6 flex items-center gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-lg">
          <Check aria-hidden className="size-6 shrink-0 text-emerald-600" />
          Your changes are saved.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="answers-title" className="text-xl font-semibold">
          Your answers
        </h3>
        <Link
          href={editHref}
          className="inline-flex h-12 items-center gap-2 rounded-lg border-2 px-5 text-lg font-medium hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Pencil aria-hidden className="size-5" />
          Edit<span className="sr-only"> your answers</span>
        </Link>
      </div>
      <dl className="mt-4 space-y-4 rounded-lg border p-5 text-lg">
        {answerRows(a, email).map(([label, value]) => (
          <div key={label}>
            <dt className="text-base text-muted-foreground">{label}</dt>
            <dd className="whitespace-pre-line break-words">{value || "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function answerRows(a: HostApplication, email: string): [string, string | null][] {
  return [
    ["Name", a.full_name],
    ["Phone", a.phone],
    ["Email", email],
    ["Zip code", a.zip_code],
    ["Help you need", a.help_types.join(", ")],
    ...(a.help_types.includes(CHILDCARE)
      ? [["Childcare", a.childcare_need && (CHILDCARE_LABELS[a.childcare_need] ?? a.childcare_need)] as [string, string | null]]
      : []),
    ...(a.help_types.includes(MEDICAL) ? [["Medical help", a.medical_needs] as [string, string | null]] : []),
    ...(a.help_types.includes(OTHER) ? [["Other help", a.help_details] as [string, string | null]] : []),
    ["Hours each week", a.weekly_hours],
    ["Your home has", a.amenities.join(", ") || "None of these yet"],
  ];
}
