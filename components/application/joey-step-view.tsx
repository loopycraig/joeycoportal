import { getProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { getApplicationBundle, isMatched } from "@/lib/joey/queries";
import { myHeadshot } from "@/lib/joey/headshots";
import { CONTACT_EMAIL, EDITABLE_FIELDS, type ApplicationDraft } from "@/lib/joey/application";
import type { JourneyStep } from "@/components/application/journey-bar";
import { BackToNow, PastStep, PastStepHeading } from "@/components/application/journey";
import { ApplicationSummary } from "@/components/application/application-summary";
import { ApplicationForm } from "@/components/application/application-form";

export type StepParams = { step?: string; edit?: string; saved?: string };

/** Adds a query param to a href that may already have some. */
export const withParam = (href: string, param: string) => `${href}${href.includes("?") ? "&" : "?"}${param}`;

/**
 * The Application step's view: the application the Joey sent, with Edit until they're matched
 * (?edit=1 opens the answers on the form; references and signed documents stay as they are).
 * `href` is the Application step's own link in the bar, which Edit, Cancel and Save come back to.
 */
export async function JoeyAnswers({ href, params }: { href: string; params: StepParams }) {
  const [profile, { application, references, currentStage }, matched] = await Promise.all([
    getProfile(),
    getApplicationBundle(),
    isMatched(),
  ]);
  const headshot = await myHeadshot(await createClient(), application.headshot_path);
  const canEdit = application.status === "submitted" && !matched;

  if (canEdit && params.edit === "1") {
    const draft = Object.fromEntries(EDITABLE_FIELDS.map((k) => [k, application[k]])) as ApplicationDraft;
    return (
      <ApplicationForm
        mode="edit"
        doneHref={href}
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
    );
  }

  return (
    <ApplicationSummary
      application={application}
      email={profile.email}
      references={references}
      referencesEditable={currentStage.joey_can_edit_references}
      contactEmail={CONTACT_EMAIL}
      headshot={headshot}
      editHref={canEdit ? withParam(href, "edit=1") : undefined}
      justSaved={params.saved === "1"}
    />
  );
}

/** An earlier step picked in the bar: the Application step shows the application; the rest, what they were. */
export async function JoeyPastStep({
  viewing,
  answersKey,
  nowHref,
  params,
}: {
  viewing: JourneyStep;
  /** The Application step's key (the first step). */
  answersKey: string;
  nowHref: string;
  params: StepParams;
}) {
  if (viewing.key !== answersKey) return <PastStep step={viewing} nowHref={nowHref} />;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b px-6 py-5">
        <div>
          <PastStepHeading step={viewing} />
        </div>
        <BackToNow href={nowHref} />
      </div>
      <JoeyAnswers href={viewing.href ?? nowHref} params={params} />
    </>
  );
}
