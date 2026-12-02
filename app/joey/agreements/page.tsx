import { Suspense } from "react";
import { PageHeader } from "@/components/page-parts";
import { AgreementList, type ListItem } from "@/components/agreements/agreement-list";
import { toListItem } from "@/components/agreements/agreement-view";
import { JourneyBar } from "@/components/application/journey-bar";
import { StageStatus, journeySteps, withStepLinks } from "@/components/application/journey";
import { JoeyPastStep, type StepParams } from "@/components/application/joey-step-view";
import { listMyAgreements } from "@/lib/agreements/queries";
import { PRE_MOVE_IN_STAGES, getApplicationBundle } from "@/lib/joey/queries";
import { DISCLOSURES } from "@/lib/joey/disclosures";

export default function JoeyAgreementsPage({ searchParams }: { searchParams: Promise<StepParams> }) {
  return (
    <>
      <PageHeader title="Agreements" className="sticky top-0 z-30 bg-background" />
      <Suspense>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const BASE = "/joey/agreements";

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null;

async function Content({ searchParams }: { searchParams: Promise<StepParams> }) {
  const [agreements, bundle, params] = await Promise.all([listMyAgreements(), getApplicationBundle(), searchParams]);
  const { application: a, stages, events, currentStage } = bundle;
  // Joeys reach this page once matched; until move-in the journey shows here too.
  const showJourney = PRE_MOVE_IN_STAGES.includes(currentStage.key);
  const { steps, viewing } = withStepLinks(journeySteps(stages, events, currentStage), BASE, params.step);

  // An earlier step picked in the bar.
  if (showJourney && viewing) {
    return (
      <>
        <JourneyBar steps={steps} />
        <JoeyPastStep viewing={viewing} answersKey={steps[0].key} nowHref={BASE} params={params} />
      </>
    );
  }

  // What the Joey signed while applying, kept here with everything else they've signed.
  const signedAt = { bg: a.bg_disclosure_signed_at, ca: a.ca_disclosure_signed_at, conduct: a.conduct_signed_at };
  const signature = { bg: a.bg_disclosure_signature, ca: a.ca_disclosure_signature, conduct: a.conduct_signature };
  const onboarding: ListItem[] =
    a.status === "submitted"
      ? [
          {
            key: "application",
            href: "/joey/agreements/application",
            title: "Your application",
            detail: a.submitted_at ? `Submitted ${day(a.submitted_at)}` : undefined,
            status: "Submitted",
            tone: "done",
            section: "active",
          },
          ...DISCLOSURES.filter((d) => signature[d.id]).map(
            (d): ListItem => ({
              key: d.id,
              href: `/joey/agreements/acknowledgements#${d.id}`,
              title: d.name,
              detail: signedAt[d.id] ? `Signed ${day(signedAt[d.id])}` : "Signed",
              status: "Signed",
              tone: "done",
              section: "active",
            }),
          ),
        ]
      : [];

  return (
    <>
      <p className="border-b px-4 py-3 text-sm text-muted-foreground sm:px-6">
        Review and sign agreements here. Some are between you and JoeyCo, others between you and your Host.
      </p>
      {showJourney && (
        <>
          <JourneyBar steps={steps} />
          <StageStatus stages={stages} currentStage={currentStage} />
        </>
      )}
      <AgreementList items={[...agreements.map((x) => toListItem(x, "joey")), ...onboarding]} />
    </>
  );
}
