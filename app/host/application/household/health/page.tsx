import { Suspense } from "react";
import { notFound } from "next/navigation";
import { HealthQuestionnaire } from "@/components/host-application/health-questionnaire";
import { requireOpenHostApplication } from "@/lib/host/queries";
import { getHostScreening } from "@/lib/host/screening";

// One person's health questionnaire: ?who=me for the Host, or a household member's id.
export default function HealthPage({ searchParams }: { searchParams: Promise<{ who?: string }> }) {
  return (
    <>
      <h1 className="sr-only">Health questions</h1>
      <Suspense>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ who?: string }> }) {
  await requireOpenHostApplication();
  const [{ who = "me" }, s] = await Promise.all([searchParams, getHostScreening()]);
  const member = who === "me" ? null : s.members.find((m) => m.id === who);
  if (who !== "me" && !member) notFound();
  const memberId = member?.id ?? null;
  const row = s.health.find((h) => h.member_id === memberId);
  return (
    <HealthQuestionnaire
      memberId={memberId}
      who={member ? { self: false, name: member.full_name.split(/\s+/)[0] } : { self: true }}
      initial={row?.answers ?? {}}
      doneHref="/host/application/household"
    />
  );
}
