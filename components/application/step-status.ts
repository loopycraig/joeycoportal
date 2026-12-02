// Shared by the journey bar (client) and step views (server).
import type { JourneyStep } from "@/components/application/journey-bar";

/** "Done · Nov 5", "Happening now", "Paused here", or the typical timing of an upcoming step. */
export function stepStatus(s: Pick<JourneyStep, "state" | "reachedOn" | "typicalDuration" | "statusText">) {
  if (s.statusText) return s.statusText;
  return s.state === "done"
    ? `Done${s.reachedOn ? ` · ${s.reachedOn}` : ""}`
    : s.state === "current"
      ? "Happening now"
      : s.state === "paused"
        ? "Paused here"
        : s.typicalDuration
          ? `Typical timing: ${s.typicalDuration.charAt(0).toLowerCase()}${s.typicalDuration.slice(1)}`
          : "Coming up";
}
