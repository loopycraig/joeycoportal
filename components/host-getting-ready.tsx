import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { GettingReady, ReadyItem } from "@/lib/host/getting-ready";
import { formatShort } from "@/lib/timesheets";

const OWNER: Record<ReadyItem["owner"], string> = {
  you: "Your part, with our help",
  together: "Together with JoeyCo",
  joeyco: "JoeyCo",
};

/**
 * Getting ready, at the top of the Host's Home from signing to their first Look-Ahead meeting: the
 * one thing to do next, then the whole list with what's done. Large type: Hosts are older adults.
 */
export function HostGettingReady({ ready }: { ready: GettingReady }) {
  const next = ready.items.find((i) => !i.done && i.owner !== "joeyco");
  const doneCount = ready.items.filter((i) => i.done).length;

  return (
    <section aria-labelledby="ready-title" className="border-b px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <h2 id="ready-title" className="text-3xl font-semibold tracking-tight">
          Getting ready for {ready.joeyName}
        </h2>
        <p className="mt-2 text-xl text-muted-foreground">
          {ready.moveInOn ? `Move-in day is ${formatShort(ready.moveInOn)}. ` : ""}
          {doneCount} of {ready.items.length} steps done.
        </p>
        {ready.note && <p className="mt-3 text-base text-muted-foreground">{ready.note}</p>}

        {next && (
          <div className="mt-6 rounded-lg border-2 border-primary/40 p-6">
            <p className="text-base font-medium text-muted-foreground">Your next step</p>
            <h3 className="mt-1 text-2xl font-semibold">{next.title}</h3>
            <p className="mt-2 text-lg leading-relaxed">{next.detail}</p>
            {next.href ? (
              <Link
                href={next.href}
                className="mt-5 inline-flex h-14 items-center gap-2 rounded-md bg-primary px-6 text-lg font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Do this now
                <ArrowRight aria-hidden className="size-5" />
              </Link>
            ) : (
              <p className="mt-4 text-base text-muted-foreground">
                Your JoeyCo coordinator will do this with you. Want to get started sooner? Use Schedule a call.
              </p>
            )}
          </div>
        )}

        <ol className="mt-8 space-y-4">
          {ready.items.map((item) => (
            <li key={item.key} className="flex gap-4">
              <span
                aria-hidden
                className={cn(
                  "mt-1 grid size-7 shrink-0 place-items-center rounded-full border-2",
                  item.done ? "border-emerald-500 bg-emerald-500 text-white" : item === next ? "border-primary" : "border-border",
                )}
              >
                {item.done && <Check className="size-4" />}
              </span>
              <span className="min-w-0">
                <span className={cn("block text-lg", item.done ? "text-muted-foreground" : "font-medium")}>
                  {item.title}
                  <span className="sr-only">{item.done ? " (done)" : item === next ? " (your next step)" : " (not done yet)"}</span>
                </span>
                <span className="block text-base text-muted-foreground">{OWNER[item.owner]}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
