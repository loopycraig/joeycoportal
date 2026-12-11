import { Suspense } from "react";
import { PageHeader } from "@/components/page-parts";
import { HomeGrid } from "@/components/home/home-grid";
import { getHostHome } from "@/lib/home";
import { getGettingReady } from "@/lib/host/getting-ready";
import { HostGettingReady } from "@/components/host-getting-ready";

export default function HostHomePage() {
  return (
    <>
      <PageHeader title="Home" />
      <Suspense>
        <HostHome />
      </Suspense>
    </>
  );
}

async function HostHome() {
  // From signing to the first Look-Ahead meeting, Getting ready comes first (Host Binder Steps 3 to 6).
  const [cards, ready] = await Promise.all([getHostHome(), getGettingReady()]);
  return (
    <>
      {ready && <HostGettingReady ready={ready} />}
      <HomeGrid cards={cards} />
    </>
  );
}
