import { Suspense } from "react";
import { requireRole } from "@/lib/profile";
import { isMatched } from "@/lib/joey/queries";
import { AppShell, ShellFallback } from "@/components/app-shell";

export default function JoeyLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <JoeyShell>{children}</JoeyShell>
    </Suspense>
  );
}

// Before a match, Joeys have one page, Getting Started: their application, with the journey across
// the top. The rest of the portal shows greyed out, in the same order as the Host's, so they can see
// what unlocks. After a match the full portal opens; the application lives in Agreements.
async function JoeyShell({ children }: { children: React.ReactNode }) {
  const profile = await requireRole("joey");
  const matched = await isMatched();

  const portal = [
    { href: "/joey", label: "Home" },
    { href: "/joey/agreements", label: "Agreements" },
    { href: "/joey/timesheets", label: "Timecards" },
    { href: "/joey/payments", label: "Payments" },
    { href: "/joey/hosts", label: "Matches" },
  ];
  const nav = matched
    ? portal
    : [{ href: "/joey/application", label: "Getting Started" }, ...portal.map((p) => ({ ...p, locked: true }))];

  return (
    <AppShell
      profile={profile}
      portalName="Joey Portal"
      nav={nav}
      lockedNote={matched ? undefined : "Unlocks once you're matched with a Host"}
    >
      {children}
    </AppShell>
  );
}
