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
      {justSaved && <SavedNote />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="answers-title" className="text-xl font-semibold">
          Your answers
        </h3>
        <EditLink href={editHref} label="Edit" srLabel="your answers" />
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

/**
 * What their home has (the amenities question from Getting Started), on Your Home. Edit opens
 * just that question; saving comes back here.
 */
export function HomeAmenities({
  amenities,
  editHref,
  justSaved,
}: {
  amenities: string[];
  editHref: string;
  justSaved: boolean;
}) {
  return (
    <section aria-labelledby="amenities-title" className="mt-8">
      {justSaved && <SavedNote />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="amenities-title" className="text-xl font-semibold">
          What your home has
        </h3>
        <EditLink href={editHref} label="Edit" srLabel="what your home has" />
      </div>
      <div className="mt-4 rounded-lg border p-5 text-lg">
        {amenities.length ? (
          <ul className="space-y-2">
            {amenities.map((x) => (
              <li key={x} className="flex items-center gap-3">
                <Check aria-hidden className="size-5 shrink-0 text-emerald-600" />
                {x}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">None of these yet.</p>
        )}
      </div>
    </section>
  );
}

function SavedNote() {
  return (
    <p role="status" className="mb-6 flex items-center gap-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-lg">
      <Check aria-hidden className="size-6 shrink-0 text-emerald-600" />
      Your changes are saved.
    </p>
  );
}

function EditLink({ href, label, srLabel }: { href: string; label: string; srLabel: string }) {
  return (
    <Link
      href={href}
      className="inline-flex h-12 items-center gap-2 rounded-lg border-2 px-5 text-lg font-medium hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Pencil aria-hidden className="size-5" />
      {label}
      <span className="sr-only"> {srLabel}</span>
    </Link>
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
