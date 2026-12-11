import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/profile";
import { syncHostOnVisit } from "@/lib/clarify/host-sync";
import { getCandidateJoeys, getHomePhotos, getHostApplicationBundle, hostHasMatch } from "@/lib/host/queries";
import {
  GETTING_TO_KNOW_YOU,
  HOST_EDITABLE_FIELDS,
  hostServicesOpen,
  type HostApplicationDraft,
} from "@/lib/host/application";
import { getMyHostServices } from "@/lib/agreements/queries";
import { HostServicesStep, HostServicesTodo, ScreeningTodo } from "@/components/host-application/host-services";
import { MIN_HOST_REFERENCES, getHostScreening } from "@/lib/host/screening";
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

/** Your Agreement's key in the bar and in ?step=. Also a portal step, not a stage. */
const AGREEMENT_STEP = "agreement";

/** Where the Host reads and signs their Host Services Agreement. */
const AGREEMENT_HREF = `${BASE}/agreement`;

/** Host Screening's pages: who lives with them and their health questionnaire, then references. */
const HOUSEHOLD_STEP = "household";
const HOUSEHOLD_HREF = `${BASE}/household`;
const REFERENCES_STEP = "references";
const REFERENCES_HREF = `${BASE}/references`;

/**
 * Adds a portal step with a page of its own right after `afterKey`. Done once finished; until then
 * it reads as upcoming. Either way it links to its page while it's open (see the href pass below).
 */
function withPageStep(
  steps: JourneyStep[],
  afterKey: string,
  step: { key: string; title: string; open: boolean; done: boolean; openText: string; closedText: string },
): JourneyStep[] {
  const at = steps.findIndex((s) => s.key === afterKey);
  const added: JourneyStep = {
    key: step.key,
    title: step.title,
    ownerLabel: "You",
    typicalDuration: null,
    state: step.done ? "done" : "upcoming",
    reachedOn: null,
    statusText: step.done ? "Done" : step.open ? step.openText : step.closedText,
  };
  return [...steps.slice(0, at + 1), added, ...steps.slice(at + 1)];
}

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

const signedOn = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Los_Angeles" });

/**
 * Adds Your Agreement after Your Home: the Host Services Agreement, signed before JoeyCo starts
 * searching (binder Step 1). Like Your Home it isn't a Clarify stage. Done once signed; until then it
 * links straight to the agreement while it's open to sign (see hostServicesOpen).
 */
function withYourAgreement(
  steps: JourneyStep[],
  hsa: { executed_at: string | null; status: string } | null,
  open: boolean,
): JourneyStep[] {
  const at = steps.findIndex((s) => s.key === HOME_STEP);
  const signed = hsa?.status === "executed";
  const agreement: JourneyStep = {
    key: AGREEMENT_STEP,
    title: "Your Agreement",
    ownerLabel: "You",
    typicalDuration: null,
    state: signed ? "done" : "upcoming",
    reachedOn: null,
    statusText: signed
      ? `Signed${hsa?.executed_at ? ` · ${signedOn(hsa.executed_at)}` : ""}`
      : open
        ? "Ready for you to sign"
        : "Opens after Getting to Know You",
  };
  return [...steps.slice(0, at + 1), agreement, ...steps.slice(at + 1)];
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
  const [homePhotos, hsa, screening] = applied
    ? await Promise.all([getHomePhotos(), getMyHostServices(), getHostScreening()])
    : [[], null, null];
  const hsaOpen = hostServicesOpen(application, stages);
  const hsaSigned = hsa?.status === "executed";
  const householdDone = Boolean(screening?.healthDone);
  const referencesDone = (screening?.references.length ?? 0) >= MIN_HOST_REFERENCES;

  let journey = withYourHome(journeySteps(stages, events, currentStage), homePhotos.length);
  journey = withYourAgreement(journey, hsa, hsaOpen);
  journey = withPageStep(journey, HOME_STEP, {
    key: HOUSEHOLD_STEP,
    title: "Your Household",
    open: hsaOpen,
    done: householdDone,
    openText: "Ready for you",
    closedText: "Opens after Getting to Know You",
  });
  journey = withPageStep(journey, AGREEMENT_STEP, {
    key: REFERENCES_STEP,
    title: "References",
    open: hsaOpen && hsaSigned,
    done: hsaSigned && referencesDone,
    openText: "Ready for you",
    closedText: "Opens after your agreement",
  });
  const linked = withStepLinks(journey, BASE, params.step);
  const { viewing } = linked;
  // Steps with pages of their own link there while open. Your Agreement, once signed, opens its view.
  const steps = linked.steps.map((s) =>
    s.key === AGREEMENT_STEP && !hsaSigned
      ? { ...s, href: hsaOpen ? AGREEMENT_HREF : undefined }
      : s.key === HOUSEHOLD_STEP
        ? { ...s, href: hsaOpen ? HOUSEHOLD_HREF : undefined, selected: false }
        : s.key === REFERENCES_STEP
          ? { ...s, href: hsaOpen && hsaSigned ? REFERENCES_HREF : undefined, selected: false }
          : s,
  );
  // The Host's next step, one at a time, in the binder's order: household and health questions,
  // then the Host Services Agreement, then references.
  const todo = !hsaOpen ? undefined : !householdDone ? (
    <ScreeningTodo
      href={HOUSEHOLD_HREF}
      title="Tell us about your household"
      body="Who lives with you, and a few questions about everyone's health. It takes about 15 minutes, and helps us find the right Joey."
      button="Get started"
    />
  ) : !hsaSigned ? (
    <HostServicesTodo href={AGREEMENT_HREF} />
  ) : !referencesDone ? (
    <ScreeningTodo
      href={REFERENCES_HREF}
      title="Add your references"
      body={`${MIN_HOST_REFERENCES} people who know you well, like a friend or neighbor. We check references for every Host and every Joey.`}
      button="Add references"
    />
  ) : undefined;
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

  if (viewing?.key === AGREEMENT_STEP) {
    return (
      <>
        {bar}
        <HostServicesStep step={viewing} agreementHref={AGREEMENT_HREF} nowHref={BASE} />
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
        todo={todo}
        answers={showingAnswers ? answersView : undefined}
      />
    </>
  );
}
