"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { JoeyAvatar } from "@/components/host-joeys";
import { Modal } from "@/components/modal";
import type { ClarifyJoey } from "@/lib/clarify/matches";

/**
 * While JoeyCo is finding a Host's Joey: the candidates on their Match in Clarify, one full-width
 * card each, with the start of their bio. A card opens the Joey's full profile in a modal.
 */
export function CandidateJoeys({ joeys, note }: { joeys: ClarifyJoey[]; note: string | null }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = joeys.find((j) => j.id === openId) ?? null;
  if (joeys.length === 0 && !note) return null;

  return (
    <section aria-labelledby="candidates-title" className="mt-12">
      <h3 id="candidates-title" className="text-xl font-semibold">
        {joeys.length === 1 ? "A Joey we'd like you to meet" : "Joeys we'd like you to meet"}
      </h3>
      {note ? (
        <p className="mt-3 text-lg text-muted-foreground">{note}</p>
      ) : (
        <>
          <p className="mt-2 text-lg text-muted-foreground">Tap a Joey to read more about them.</p>
          <ul className="mt-5 space-y-4">
            {joeys.map((j) => (
              <li key={j.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(j.id)}
                  aria-haspopup="dialog"
                  className="group flex w-full flex-col gap-4 rounded-lg border bg-card p-5 text-left transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <div className="flex w-full items-center gap-4">
                    <JoeyAvatar name={j.name} photoUrl={j.photoUrl} className="size-16 text-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xl font-semibold">{j.name}</p>
                      {j.school && <p className="text-base text-muted-foreground">{j.school}</p>}
                    </div>
                    <ChevronRight aria-hidden className="size-6 shrink-0 text-muted-foreground group-hover:text-foreground" />
                  </div>
                  {j.bio ? (
                    <p className="line-clamp-4 whitespace-pre-line text-lg leading-relaxed">{j.bio}</p>
                  ) : (
                    <p className="text-lg italic text-muted-foreground">Their bio is on its way.</p>
                  )}
                  <span className="text-base font-medium underline underline-offset-4">
                    Read more about {firstName(j.name)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <Modal open={open !== null} onClose={() => setOpenId(null)} title={open?.name ?? ""} size="lg" large closeOnBackdrop>
        {open && <JoeyProfile joey={open} />}
      </Modal>
    </section>
  );
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** c_joey.host_preference, as a Host would say it. */
const LIVE_WITH: Record<string, string> = {
  "Older adults": "An older adult",
  "Families with children": "A family with children",
  Both: "An older adult or a family",
};

/** A candidate's full profile: bio, the facts a Host asks about, and tasks. Meeting them is Schedule a call, in the nav. */
function JoeyProfile({ joey }: { joey: ClarifyJoey }) {
  const first = firstName(joey.name);
  const facts: [string, string | null][] = [
    ["School", joey.school],
    ["Cities they'd like to live in", joey.cities.join(", ") || null],
    ["Can move in", joey.moveIn],
    ["Would like to live with", joey.hostPreference && (LIVE_WITH[joey.hostPreference] ?? joey.hostPreference)],
  ];

  return (
    <div>
      <div className="flex items-center gap-5">
        <JoeyAvatar name={joey.name} photoUrl={joey.photoUrl} className="size-28 text-2xl" />
        <p className="text-lg text-muted-foreground">Proposed by the JoeyCo team</p>
      </div>

      <section className="mt-8">
        <h3 className="text-xl font-semibold">About {first}</h3>
        {joey.bio ? (
          <div className="mt-3 space-y-4">
            {joey.bio.split(/\n\s*\n/).map((para, i) => (
              <p key={i} className="whitespace-pre-line text-xl leading-relaxed">
                {para}
              </p>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xl text-muted-foreground">Their bio is on its way.</p>
        )}
      </section>

      {facts.some(([, v]) => v) && (
        <dl className="mt-8 space-y-4 rounded-lg border p-5 text-lg">
          {facts
            .filter(([, v]) => v)
            .map(([label, value]) => (
              <div key={label}>
                <dt className="text-base text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
      )}

      {joey.tasks.length > 0 && (
        <section className="mt-8">
          <h3 className="text-xl font-semibold">Happy to help with</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {joey.tasks.map((t) => (
              <li key={t} className="rounded-full bg-muted px-4 py-2 text-base">
                {t}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-8 text-lg leading-relaxed text-muted-foreground">
        Would you like to meet {first}? Use <span className="font-medium text-foreground">Schedule a call</span> to let us
        know, and we&apos;ll set up an introduction.
      </p>
    </div>
  );
}
