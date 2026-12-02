import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getProfile } from "@/lib/profile";
import { syncOnVisit } from "@/lib/clarify/sync";
import { AGREEMENT_STAGES, getApplicationBundle } from "@/lib/joey/queries";
import { EDITABLE_FIELDS, type ApplicationDraft } from "@/lib/joey/application";
import { PageHeader, SectionHeader } from "@/components/app-shell";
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
// with the application while that's still Getting Started), or an earlier step (?step=).
export default function JoeyApplicationPage({ searchParams }: { searchParams: Promise<StepParams> }) {
  return (
    <>
      {/* Pinned, with the journey bar right under it (the bar sticks at top-12). */}
      <PageHeader title="My Application" className="sticky top-0 z-30 bg-background" />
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
  // From Match Ready on, the application lives in Agreements.
  if (application.status === "submitted" && AGREEMENT_STAGES.includes(currentStage.key)) redirect("/joey/agreements");
  const { steps, viewing } = withStepLinks(journeySteps(stages, events, currentStage), BASE, params.step);
  const bar = <JourneyBar steps={steps} />;

  if (application.status === "submitted") {
    if (viewing) {
      return (
        <>
          {bar}
          <JoeyPastStep viewing={viewing} answersKey={steps[0].key} nowHref={BASE} params={params} />
        </>
      );
    }
    // Still at Getting Started: the application belongs with where things stand.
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
