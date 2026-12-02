import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/profile";
import { syncHostOnVisit } from "@/lib/clarify/host-sync";
import { getCandidateJoeys, getHomePhotos, getHostApplicationBundle, hostHasMatch } from "@/lib/host/queries";
import { HOST_EDITABLE_FIELDS, type HostApplicationDraft } from "@/lib/host/application";
import { JourneyBar, type JourneyStep } from "@/components/application/journey-bar";
import { BackToNow, PastStep, PastStepHeading, journeySteps, withStepLinks } from "@/components/application/journey";
import { HostApplicationForm } from "@/components/host-application/host-application-form";
import { HostApplicationStatus } from "@/components/host-application/host-application-status";
import { HomeAmenities, HostAnswers } from "@/components/host-application/host-answers";
import { HomePhotos } from "@/components/host-application/home-photos";

const BASE = "/host/application";

/** Your Home's key in the bar and in ?step=. It's a portal step, not a stage, so it can't clash. */
const HOME_STEP = "home";

/** Adds a query param to a href that may already have some. */
const withParam = (href: string, param: string) => `${href}${href.includes("?") ? "&" : "?"}${param}`;

/** The stage that starts Getting to Know You, which Your Home comes right after. */
const GETTING_TO_KNOW_YOU = "discovery";

/**
 * Adds Your Home after Getting to Know You: what their home has, and photos of it. It isn't a
 * Clarify stage, so it never holds the current step. It opens once they've reached Getting to Know
 * You and reads as done from then on, with how many photos they've added in place of a date.
 */
function withYourHome(steps: JourneyStep[], photoCount: number): JourneyStep[] {
  const at = steps.findIndex((s) => s.key === GETTING_TO_KNOW_YOU);
  const after = at >= 0 ? at : 0;
  const open = steps[after].state !== "upcoming";
  const home: JourneyStep = {
    key: HOME_STEP,
    title: "Your Home",
    ownerLabel: "You",
    typicalDuration: null,
    state: open ? "done" : "upcoming",
    reachedOn: null,
    statusText: !open
      ? "Opens after Getting to Know You"
      : photoCount === 0
        ? "Add photos any time"
        : `${photoCount} ${photoCount === 1 ? "photo" : "photos"} added`,
  };
  return [...steps.slice(0, after + 1), home, ...steps.slice(after + 1)];
}

type Search = Promise<{ step?: string; edit?: string; saved?: string }>;

// A Host's one page before they're matched. The steps run across the top; the steps reached so far
// are links, and the content below is the step picked (the current one unless ?step= says otherwise):
//   draft             the sign-up questions
//   Getting Started   their answers, with Edit (?edit=1: the same questions, saved all at once)
//   Your Home         what their home has (Edit: ?edit=1, that one question) and photos of it
//                     (not a stage: see withYourHome)
//   current step      where things stand, candidate Joeys
//   other past steps  what the step was and when it was done
export default function HostApplicationPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      {/* No header row: the journey bar is pinned at the top instead. */}
      <h1 className="sr-only">Getting Started</h1>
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

  const applied = application.status === "submitted";
  const homePhotos = applied ? await getHomePhotos() : [];
  const { steps, viewing } = withStepLinks(
    withYourHome(journeySteps(stages, events, currentStage), homePhotos.length),
    BASE,
    params.step,
  );
  const bar = <JourneyBar steps={steps} large underHeader={false} />;

  if (!applied) {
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

  if (viewing?.key === HOME_STEP) {
    const homeHref = viewing.href ?? BASE;
    if (params.edit === "1") {
      return (
        <>
          {bar}
          <HostApplicationForm initial={answers} email={profile.email} mode="edit" only="home" doneHref={homeHref} />
        </>
      );
    }
    return (
      <>
        {bar}
        <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
          <PastStepHeading step={viewing} large />
          <HomeAmenities
            amenities={application.amenities}
            editHref={withParam(homeHref, "edit=1")}
            justSaved={params.saved === "1"}
          />
          <HomePhotos hostId={application.host_id} initial={homePhotos} className="mt-12" />
          <div className="mt-10">
            <BackToNow href={BASE} large />
          </div>
        </div>
      </>
    );
  }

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
        currentStage={currentStage}
        candidates={candidates}
        answers={showingAnswers ? answersView : undefined}
      />
    </>
  );
}
