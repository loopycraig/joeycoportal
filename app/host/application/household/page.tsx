import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { HostSubPage } from "@/components/host-application/sub-page";
import { PeopleEditor } from "@/components/host-application/people-editor";
import { HouseholdNotes } from "@/components/host-application/household-notes";
import { requireOpenHostApplication } from "@/lib/host/queries";
import { getHostScreening } from "@/lib/host/screening";
import { addHouseholdMember, removeHouseholdMember } from "@/lib/host/actions";

// Your Household (Host Binder Step 1, Host Screening): the other adults in the home, and the
// Household Health questionnaire for each person, then two questions about the whole household.
export default function HouseholdPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireOpenHostApplication();
  const s = await getHostScreening();
  const people = [
    { key: "me", name: "You", memberId: null as string | null },
    ...s.members.map((m) => ({ key: m.id, name: m.full_name, memberId: m.id as string | null })),
  ];
  const started = (id: string | null) => s.health.some((h) => h.member_id === id);

  return (
    <HostSubPage
      title="Your household"
      intro="Who lives with you, and a few questions about everyone's health. It helps us find a Joey who's a good fit, and takes about 15 minutes."
    >
      <section aria-labelledby="who-title" className="mt-10">
        <h2 id="who-title" className="text-2xl font-semibold">
          Who else lives with you?
        </h2>
        <p className="mt-2 text-lg text-muted-foreground">
          Adults only. Like you, each of them will have a background check before your Joey moves in.
        </p>
        <div className="mt-5">
          <PeopleEditor
            people={s.members}
            add={addHouseholdMember}
            remove={removeHouseholdMember}
            addLabel="Add someone who lives with you"
            emptyText="Just you so far. If you live alone, there's nothing to add here."
            relationshipLabel="How are they related to you? (for example, spouse)"
            contactHint="We'll use their email to send their background check. A phone number is optional."
          />
        </div>
      </section>

      <section aria-labelledby="health-title" className="mt-12">
        <h2 id="health-title" className="text-2xl font-semibold">
          Health questions
        </h2>
        <p className="mt-2 text-lg text-muted-foreground">
          Joeys aren&apos;t health care workers, but they can be an extra set of hands, eyes and ears. These answers help us
          understand the support around you. Only the JoeyCo team sees them.
        </p>
        <ul className="mt-5 space-y-3">
          {people.map((p) => {
            const done = s.healthDoneFor(p.memberId);
            return (
              <li key={p.key}>
                <Link
                  href={`/host/application/household/health?who=${p.key}`}
                  className="flex min-h-16 items-center justify-between gap-4 rounded-lg border-2 px-5 py-3 text-lg hover:border-foreground/40"
                >
                  <span className="flex items-center gap-3">
                    <span
                      aria-hidden
                      className={
                        done
                          ? "grid size-7 place-items-center rounded-full bg-emerald-500 text-white"
                          : "size-7 rounded-full border-2 border-border"
                      }
                    >
                      {done && <Check className="size-4" />}
                    </span>
                    <span className="font-medium">{p.memberId ? `Questions about ${p.name}` : "Questions about you"}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-base text-muted-foreground">
                    {done ? "Done · Change" : started(p.memberId) ? "Continue" : "Start"}
                    <ArrowRight aria-hidden className="size-4" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="notes-title" className="mt-12">
        <h2 id="notes-title" className="text-2xl font-semibold">
          About your household
        </h2>
        <HouseholdNotes initial={s.householdNotes} />
      </section>
    </HostSubPage>
  );
}
