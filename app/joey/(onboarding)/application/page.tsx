import { Suspense } from "react";
import { getProfile } from "@/lib/profile";
import { syncOnVisit } from "@/lib/clarify/sync";
import { getApplicationBundle } from "@/lib/joey/queries";
import { EDITABLE_FIELDS, type ApplicationDraft } from "@/lib/joey/application";
import { SectionHeader } from "@/components/app-shell";
import { ApplicationForm } from "@/components/application/application-form";
import { JourneyBar } from "@/components/application/journey-bar";
import { StageStatus, journeySteps, withStepLinks } from "@/components/application/journey";
import { JoeyAnswers, JoeyPastStep, type StepParams } from "@/components/application/joey-step-view";
import { ScrollToTop } from "@/components/scroll-to-top";
import { createClient } from "@/lib/supabase/server";
import { myHeadshot } from "@/lib/joey/headshots";

const BASE = "/joey/application";

// The one onboarding page: the whole journey across the top. Steps reached so far are links, and
// below is the step picked: the application form (draft), where things stand (the current step,
// with the application while that's still the Application step), or an earlier step (?step=).
export default function JoeyApplicationPage({ searchParams }: { searchParams: Promise<StepParams> }) {
  return (
    <>
      {/* No header row: the journey bar is pinned at the top instead. */}
      <h1 className="sr-only">Getting Started</h1>
      <Suspense>
        <ApplicationContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ApplicationContent({ searchParams }: { searchParams: Promise<StepParams> }) {
  const [profile, params] = await Promise.all([getProfile(), searchParams]);
  await syncOnVisit(profile.id);
  const { application, references, stages, events, currentStage } = await getApplicationBundle();
  const { steps, viewing } = withStepLinks(journeySteps(stages, events, currentStage), BASE, params.step);
  const bar = <JourneyBar steps={steps} underHeader={false} />;

  if (application.status === "submitted") {
    if (viewing) {
      return (
        <>
          {bar}
          <JoeyPastStep viewing={viewing} answersKey={steps[0].key} nowHref={BASE} params={params} />
        </>
      );
    }
    // Still at the Application step: the application belongs with where things stand.
    const atGettingStarted = steps[0].selected;
    if (atGettingStarted && params.edit === "1") {
      return (
        <>
          {bar}
          <JoeyAnswers href={BASE} params={params} />
        </>
      );
    }
    return (
      <>
        <ScrollToTop />
        {bar}
        <StageStatus stages={stages} currentStage={currentStage} />
        {atGettingStarted && (
          <>
            <SectionHeader>Your application</SectionHeader>
            <JoeyAnswers href={BASE} params={params} />
          </>
        )}
      </>
    );
  }

  const headshot = await myHeadshot(await createClient(), application.headshot_path);
  const draft = Object.fromEntries(EDITABLE_FIELDS.map((k) => [k, application[k]])) as ApplicationDraft;
  return (
    <>
      {bar}
      <ApplicationForm
        initial={draft}
        email={profile.email}
        references={references}
        headshot={{ joeyId: application.joey_id, current: headshot }}
        disclosuresSignedAt={{
          bg: application.bg_disclosure_signed_at,
          ca: application.ca_disclosure_signed_at,
          conduct: application.conduct_signed_at,
        }}
      />
    </>
  );
}
