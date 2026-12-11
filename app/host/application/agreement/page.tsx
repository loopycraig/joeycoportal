import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page-parts";
import { AgreementView } from "@/components/agreements/agreement-view";
import { ensureHostServices } from "@/lib/agreements/actions";
import { getProfile } from "@/lib/profile";
import { getHostApplicationBundle, hostHasMatch } from "@/lib/host/queries";
import { hostServicesOpen } from "@/lib/host/application";

// The Host Services Agreement, read and signed from Getting Started (binder Step 1: signed after
// Intake, before JoeyCo starts searching). Matched Hosts have it under Agreements instead.
export default function HostServicesAgreementPage() {
  return (
    <Suspense fallback={<PageHeader title="Host Services Agreement" />}>
      <View />
    </Suspense>
  );
}

async function View() {
  if (await hostHasMatch()) redirect("/host/agreements");
  const [profile, { application, stages }] = await Promise.all([getProfile(), getHostApplicationBundle()]);
  // Ready once they've reached Getting to Know You.
  if (!hostServicesOpen(application, stages)) redirect("/host/application");
  const id = await ensureHostServices();
  if (!id) notFound();
  return (
    <AgreementView
      id={id}
      viewer="host"
      profileId={profile.id}
      back={{ href: "/host/application?step=agreement", label: "Back to Getting Started" }}
    />
  );
}
