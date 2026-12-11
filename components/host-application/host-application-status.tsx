import type { HostStage } from "@/lib/host/queries";
import type { ClarifyJoey } from "@/lib/clarify/matches";
import { CandidateJoeys } from "@/components/host-application/candidate-joeys";

/**
 * The current step, once they've applied: where things stand, and the Joeys proposed for them
 * (while JoeyCo is finding their Joey). Photos of their home are under Your Home. While they're still at Getting Started,
 * their answers are here too (`answers`); later they're under Getting Started in the journey bar.
 */
export function HostApplicationStatus({
  currentStage,
  candidates,
  todo,
  answers,
}: {
  currentStage: HostStage;
  candidates: { joeys: ClarifyJoey[]; note: string | null };
  /** Something the Host needs to do now, shown first under where things stand. */
  todo?: React.ReactNode;
  answers?: React.ReactNode;
}) {
  const justApplied = currentStage.key === "in_review";

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      {justApplied ? (
        <>
          <h2 className="text-3xl font-semibold tracking-tight">Hosting looks good on you!</h2>
          <p className="mt-3 text-xl leading-relaxed text-muted-foreground">
            You&apos;re all set. We&apos;ll reach out soon.
          </p>
        </>
      ) : (
        <>
          {currentStage.step && currentStage.step.toLowerCase() !== currentStage.title.toLowerCase() && (
            <p className="text-base font-medium text-muted-foreground">{currentStage.step}</p>
          )}
          <h2 className="text-3xl font-semibold tracking-tight">{currentStage.title}</h2>
          <p className="mt-3 text-xl leading-relaxed text-muted-foreground">{currentStage.host_message}</p>
        </>
      )}

      {todo}

      <CandidateJoeys joeys={candidates.joeys} note={candidates.note} />

      {answers}
    </div>
  );
}
