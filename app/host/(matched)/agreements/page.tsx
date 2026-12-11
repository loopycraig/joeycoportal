import { Suspense } from "react";
import { PageHeader } from "@/components/page-parts";
import { AgreementList } from "@/components/agreements/agreement-list";
import { NewAgreementButton } from "@/components/agreements/new-agreement";
import { toListItem } from "@/components/agreements/agreement-view";
import { activeMatchesForHost, listMyAgreements } from "@/lib/agreements/queries";
import { ensureHostServices } from "@/lib/agreements/actions";
import { getMyHostConduct, hostConductItem } from "@/lib/host/conduct";

export default function HostAgreementsPage() {
  return (
    <Suspense fallback={<PageHeader title="Agreements" />}>
      <HostAgreements />
    </Suspense>
  );
}

async function HostAgreements() {
  // Every Host has a Host Services Agreement to sign; make sure it's in the list.
  await ensureHostServices();
  const [agreements, matches, conduct] = await Promise.all([listMyAgreements(), activeMatchesForHost(), getMyHostConduct()]);
  return (
    <>
      <PageHeader title="Agreements" actions={<NewAgreementButton matches={matches} />} />
      <p className="border-b px-4 py-3 text-sm text-muted-foreground sm:px-6">
        Fill in, send and sign agreements here. Some are between you and JoeyCo, others between you and your Joey. To change
        a Joey&apos;s hourly rate or rent later, send an amendment.
      </p>
      {/* The Code of Conduct sits with the Joey agreements: Hosts sign it at the same time. */}
      <AgreementList items={[...agreements.map((a) => toListItem(a, "host")), hostConductItem(conduct)]} />
    </>
  );
}
