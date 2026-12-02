import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/profile";
import { syncHostOnVisit } from "@/lib/clarify/host-sync";
import { getCandidateJoeys, getHomePhotos, getHostApplicationBundle, hostHasMatch } from "@/lib/host/queries";
import { HOST_EDITABLE_FIELDS, type HostApplicationDraft } from "@/lib/host/application";
import { PageHeader } from "@/components/app-shell";
import { JourneyBar } from "@/components/application/journey-bar";
import { BackToNow, PastStep, PastStepHeading, journeySteps, withStepLinks } from "@/components/application/journey";
import { HostApplicationForm } from "@/components/host-application/host-application-form";
import { HostApplicationStatus } from "@/components/host-application/host-application-status";
import { HostAnswers } from "@/components/host-application/host-answers";

const BASE = "/host/application";

type Search = Promise<{ step?: string; edit?: string; saved?: string }>;

// A Host's one page before they're matched. The steps run across the top; the steps reached so far
// are links, and the content below is the step picked (the current one unless ?step= says otherwise):
//   draft             the sign-up questions
//   Getting Started   their answers, with Edit (?edit=1: the same questions, saved all at once)
//   current step      where things stand, candidate Joeys, photos of their home
//   other past steps  what the step was and when it was done
export default function HostApplicationPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      {/* Pinned, with the journey bar right under it (the bar sticks at top-12). */}
      <PageHeader title="Getting Started" className="sticky top-0 z-30 bg-background" />
      <Suspense>
        <HostApplicationContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function HostApplicationContent({ searchParams }: { searchParams: Search }) {
  // Matched Hosts use the full portal.
  if (await hostHasMatch()) redirect("/host");
  const [profile, params] = await Promise.all([getProfile(), searchParams]);
  await syncHostOnVisit(profile.id);
  const { application, stages, events, currentStage } = await getHostApplicationBundle();
  const answers = Object.fromEntries(HOST_EDITABLE_FIELDS.map((k) => [k, application[k]])) as HostApplicationDraft;

  const { steps, viewing } = withStepLinks(journeySteps(stages, events, currentStage), BASE, params.step);
  const bar = <JourneyBar steps={steps} large />;

  if (application.status !== "submitted") {
    return (
      <>
        {bar}
        <HostApplicationForm initial={answers} email={profile.email} />
      </>
    );
  }

  // Getting Started holds their answers, whether it's the current step or an earlier one.
  const answersStep = steps[0];
  const answersHref = answersStep.href ?? BASE;
  const withParam = (href: string, param: string) => `${href}${href.includes("?") ? "&" : "?"}${param}`;
  const showingAnswers = viewing ? viewing.key === answersStep.key : answersStep.selected;

  if (showingAnswers && params.edit === "1") {
    return (
      <>
        {bar}
        <HostApplicationForm initial={answers} email={profile.email} mode="edit" doneHref={answersHref} />
      </>
    );
  }

  const answersView = (
    <HostAnswers
      application={application}
      email={profile.email}
      editHref={withParam(answersHref, "edit=1")}
      justSaved={params.saved === "1"}
    />
  );

  if (viewing) {
    return (
      <>
        {bar}
        {showingAnswers ? (
          <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
            <PastStepHeading step={viewing} large />
            {answersView}
            <div className="mt-10">
              <BackToNow href={BASE} large />
            </div>
          </div>
        ) : (
          <PastStep step={viewing} nowHref={BASE} large />
        )}
      </>
    );
  }

  // Candidates are the Joeys on the Host's Match while it's at Search in Clarify.
  const candidates = currentStage.key === "search" ? await getCandidateJoeys(profile.email) : { joeys: [], note: null };
  return (
    <>
      {bar}
      <HostApplicationStatus
        application={application}
        currentStage={currentStage}
        candidates={candidates}
        homePhotos={await getHomePhotos()}
        answers={showingAnswers ? answersView : undefined}
      />
    </>
  );
}
