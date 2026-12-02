import { Suspense } from "react";
import { requireRole } from "@/lib/profile";
import { hostHasMatch } from "@/lib/host/queries";
import { CalendarDays } from "lucide-react";
import { AppShell, ShellFallback } from "@/components/app-shell";
import { CALENDLY_URL } from "@/lib/host/application";

export default function HostLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <HostShell>{children}</HostShell>
    </Suspense>
  );
}

// Before a match, Hosts have one page: Getting Started (their application, then where things
// stand). The rest of the portal shows greyed out so they can see what unlocks.
async function HostShell({ children }: { children: React.ReactNode }) {
  const profile = await requireRole("host");
  const matched = await hostHasMatch();

  const portal = [
    { href: "/host", label: "Home" },
    { href: "/host/agreements", label: "Agreements" },
    { href: "/host/timesheets", label: "Timecards" },
    { href: "/host/payments", label: "Payments" },
    { href: "/host/joeys", label: "Matches" },
  ];
  const nav = matched
    ? portal
    : [{ href: "/host/application", label: "Getting Started" }, ...portal.map((p) => ({ ...p, locked: true }))];

  return (
    <AppShell
      profile={profile}
      portalName="Host Portal"
      nav={nav}
      lockedNote={matched ? undefined : "Unlocks once you're matched with a Joey"}
      action={<ScheduleCall />}
    >
      {children}
    </AppShell>
  );
}

/** Talking to JoeyCo is always one tap away, matched or not. */
function ScheduleCall() {
  return (
    <a
      href={CALENDLY_URL}
      target="_blank"
      rel="noreferrer"
      className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-highlight px-3 text-base font-semibold text-highlight-foreground shadow-sm hover:bg-highlight/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CalendarDays aria-hidden className="size-5" />
      Schedule a call
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
