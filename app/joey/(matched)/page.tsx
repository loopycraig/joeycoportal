import { Suspense } from "react";
import { PageHeader } from "@/components/page-parts";
import { HomeGrid } from "@/components/home/home-grid";
import { JourneyBar } from "@/components/application/journey-bar";
import { StageStatus, journeySteps, withStepLinks } from "@/components/application/journey";
import { JoeyPastStep, type StepParams } from "@/components/application/joey-step-view";
import { getJoeyHome } from "@/lib/home";
import { PRE_MOVE_IN_STAGES, getApplicationBundle } from "@/lib/joey/queries";

export default function JoeyHomePage({ searchParams }: { searchParams: Promise<StepParams> }) {
  return (
    <>
      <PageHeader title="Home" className="sticky top-0 z-30 bg-background" />
      <Suspense>
        <JoeyHome searchParams={searchParams} />
      </Suspense>
    </>
  );
}

// Until move-in, Home leads with the journey: signing the agreements, then preparing to move in.
// Earlier steps in the bar open here (?step=), as on the application page.
async function JoeyHome({ searchParams }: { searchParams: Promise<StepParams> }) {
  const [cards, { stages, events, currentStage }, params] = await Promise.all([
    getJoeyHome(),
    getApplicationBundle(),
    searchParams,
  ]);
  const beforeMoveIn = PRE_MOVE_IN_STAGES.includes(currentStage.key);
  const { steps, viewing } = withStepLinks(journeySteps(stages, events, currentStage), "/joey", params.step);
  if (beforeMoveIn && viewing) {
    return (
      <>
        <JourneyBar steps={steps} />
        <JoeyPastStep viewing={viewing} answersKey={steps[0].key} nowHref="/joey" params={params} />
      </>
    );
  }
  return (
    <>
      {beforeMoveIn && (
        <>
          <JourneyBar steps={steps} />
          <StageStatus stages={stages} currentStage={currentStage} />
        </>
      )}
      <HomeGrid cards={cards} />
    </>
  );
}
