"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Pause } from "lucide-react";
import { cn } from "@/lib/utils";
import { stepStatus } from "@/components/application/step-status";

export type StepState = "done" | "current" | "paused" | "upcoming";

export type JourneyStep = {
  key: string;
  title: string;
  ownerLabel: string;
  typicalDuration: string | null;
  state: StepState;
  /** Formatted date the Joey reached this step, if they have. */
  reachedOn: string | null;
  /** Replaces the usual "Done · Nov 5" line, for steps that aren't stages (the Host's Your Home). */
  statusText?: string;
  /** Steps reached so far open their own view of the page (see withStepLinks). */
  href?: string;
  /** The step whose view is showing. */
  selected?: boolean;
};

/**
 * The whole process across the top of the onboarding page. Steps reached so far are links: one
 * click shows that step below (what was sent then, or where things stand now). Upcoming steps open
 * a short brief instead: who handles them and the typical timing.
 * `large` is for Hosts: bigger markers and type, and the compact (phone) layout up to md.
 * `underHeader` (the default) pins it under the page header; false pins it to the top of the page.
 */
export function JourneyBar({
  steps,
  large = false,
  underHeader = true,
}: {
  steps: JourneyStep[];
  large?: boolean;
  underHeader?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);

  // The bar sticks just under the pinned page header (h-12), if there is one. Publish the combined
  // height as --journey-h so other sticky things (the form's section list) and anchor jumps sit below.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const header = underHeader ? "3rem" : "0px";
    const set = () => root.style.setProperty("--journey-h", `calc(${header} + ${el.offsetHeight}px)`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--journey-h");
    };
  }, [underHeader]);

  return (
    <nav ref={ref} aria-label="Your journey" className={cn("sticky z-30 border-b bg-card", underHeader ? "top-12" : "top-0")}>
      <WideBar steps={steps} large={large} />
      <CompactBar steps={steps} large={large} />
    </nav>
  );
}

function WideBar({ steps, large }: { steps: JourneyStep[]; large: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const ref = useRef<HTMLOListElement>(null);

  // Close the brief on an outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <ol
      ref={ref}
      // A grid of auto columns: each starts as wide as its longest word, and spare room goes to the
      // steps that need it, so names sit on one line when the bar has room and wrap only when not.
      className={cn("hidden grid-flow-col items-start px-4 sm:px-6", large ? "py-4 md:grid" : "py-3 sm:grid")}
    >
      {steps.map((s, i) => {
        const isOpen = open === s.key;
        // Keep the brief on-screen at the ends of the bar.
        const align = i === 0 ? "left-0" : i === steps.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2";
        const inner = (
          <>
            <Marker state={s.state} n={i + 1} large={large} />
            <span
              className={cn(
                "line-clamp-2 w-full text-balance text-center leading-tight underline-offset-4",
                large ? "text-base" : "text-xs",
                s.state === "upcoming" ? "text-muted-foreground group-hover:text-foreground" : "font-medium",
                s.state === "current" && "text-foreground",
                s.selected ? "underline decoration-2" : s.href && "group-hover:underline",
              )}
            >
              {s.title}
            </span>
          </>
        );
        const itemClass =
          "group relative z-10 flex w-full min-w-0 flex-col items-center gap-1.5 rounded-md px-1 py-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";
        return (
          // Steps differ in width, so each draws its own half of the line on either side of its
          // marker; the halves meet at the edges between steps.
          <li key={s.key} className="relative flex flex-col items-center" aria-current={s.state === "current" ? "step" : undefined}>
            {i > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute left-0 right-1/2 h-px",
                  large ? "top-[1.375rem]" : "top-4",
                  s.state === "upcoming" ? "bg-border" : "bg-emerald-500/60",
                )}
              />
            )}
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute left-1/2 right-0 h-px",
                  large ? "top-[1.375rem]" : "top-4",
                  steps[i + 1].state === "upcoming" ? "bg-border" : "bg-emerald-500/60",
                )}
              />
            )}
            {s.href ? (
              <Link href={s.href} aria-current={s.selected ? "page" : undefined} className={itemClass}>
                {inner}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : s.key)}
                aria-expanded={isOpen}
                aria-controls={`step-brief-${s.key}`}
                className={itemClass}
              >
                {inner}
              </button>
            )}
            {isOpen && (
              <div
                id={`step-brief-${s.key}`}
                role="dialog"
                aria-label={s.title}
                className={cn("absolute top-full z-20 mt-1 rounded-lg border bg-popover p-4 text-left shadow-md", large ? "w-80" : "w-72", align)}
              >
                <StepBrief step={s} large={large} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Phones: the step showing, with a progress strip, and the full list on tap. */
function CompactBar({ steps, large }: { steps: JourneyStep[]; large: boolean }) {
  const details = useRef<HTMLDetailsElement>(null);
  const current = Math.max(0, steps.findIndex((s) => s.state === "current" || s.state === "paused"));
  const selected = steps.findIndex((s) => s.selected);
  const idx = selected >= 0 ? selected : current;
  const here = steps[idx];
  return (
    <details ref={details} className={cn("group px-4 py-3", large ? "md:hidden" : "sm:hidden")}>
      <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1">
          <p className={cn("text-muted-foreground", large ? "text-base" : "text-xs")}>
            Step {idx + 1} of {steps.length}
            {here.state === "paused" && <span className="text-amber-600"> · Paused</span>}
            {here.state === "done" && " · Done"}
          </p>
          <p className={cn("truncate font-medium", large ? "text-lg" : "text-sm")}>{here.title}</p>
          <div aria-hidden className={cn("mt-2 flex gap-1", large && "gap-1.5")}>
            {steps.map((s) => (
              <span
                key={s.key}
                className={cn(
                  "flex-1 rounded-full",
                  large ? "h-1.5" : "h-1",
                  s.state === "done" && "bg-emerald-500",
                  s.state === "current" && "bg-foreground",
                  s.state === "paused" && "bg-amber-500",
                  s.state === "upcoming" && "bg-border",
                )}
              />
            ))}
          </div>
        </div>
        <ChevronDown aria-hidden className={cn("shrink-0 text-muted-foreground transition-transform group-open:rotate-180", large ? "size-6" : "size-4")} />
        <span className="sr-only">Show all steps</span>
      </summary>
      <ol className="mt-4 max-h-[65svh] space-y-2 overflow-y-auto border-t pt-4">
        {steps.map((s, i) => {
          const row = (
            <>
              <Marker state={s.state} n={i + 1} large={large} />
              <div className="min-w-0 flex-1">
                <StepBrief step={s} large={large} />
              </div>
            </>
          );
          return (
            <li key={s.key}>
              {s.href ? (
                <Link
                  href={s.href}
                  aria-current={s.selected ? "page" : undefined}
                  // Client navigation keeps this open; close it so the step's view is in sight.
                  onClick={() => details.current?.removeAttribute("open")}
                  className={cn(
                    "-mx-2 flex gap-3 rounded-md p-2 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    s.selected && "bg-accent/60",
                  )}
                >
                  {row}
                </Link>
              ) : (
                <div className="-mx-2 flex gap-3 p-2">{row}</div>
              )}
            </li>
          );
        })}
      </ol>
    </details>
  );
}

function StepBrief({ step: s, large = false }: { step: JourneyStep; large?: boolean }) {
  return (
    <>
      <p className={cn("font-medium", large ? "text-lg" : "text-sm")}>{s.title}</p>
      <p className={cn("mt-0.5 text-muted-foreground", large ? "text-base" : "text-xs")}>
        {s.ownerLabel} ·{" "}
        <span className={cn(s.state === "current" && "font-medium text-foreground", s.state === "paused" && "text-amber-600")}>
          {stepStatus(s)}
        </span>
      </p>
    </>
  );
}

function Marker({ state, n, large = false }: { state: StepState; n: number; large?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative grid shrink-0 place-items-center rounded-full border tabular-nums",
        large ? "size-9 border-2 text-base" : "size-6 text-xs",
        state === "done" && "border-emerald-500 bg-emerald-500 text-white",
        state === "current" && "border-foreground bg-foreground text-background ring-4 ring-foreground/10",
        state === "paused" && "border-amber-500 bg-background text-amber-600",
        state === "upcoming" && "bg-background text-muted-foreground",
      )}
    >
      {state === "done" ? (
        <Check className={large ? "size-5" : "size-3.5"} />
      ) : state === "paused" ? (
        <Pause className={large ? "size-4" : "size-3"} />
      ) : (
        n
      )}
    </span>
  );
}
