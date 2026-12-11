import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-parts";
import { HostConductSigner } from "@/components/host-conduct-signer";
import { getMyHostConduct } from "@/lib/host/conduct";
import { getProfile } from "@/lib/profile";

// The JoeyCo Code of Conduct, signed by the Host alongside their Joey agreements (Host Binder Step 3).
export default function HostConductPage() {
  return (
    <>
      <PageHeader title="JoeyCo Code of Conduct" />
      <div className="border-b px-4 py-2 sm:px-6">
        <Link href="/host/agreements" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          All agreements
        </Link>
      </div>
      <Suspense>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  const [profile, sig] = await Promise.all([getProfile(), getMyHostConduct()]);
  return (
    <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <p className="mb-6 text-lg leading-relaxed text-muted-foreground">
        Everyone in the JoeyCo community signs this: Hosts and Joeys alike. It&apos;s a promise to treat each other with
        kindness and respect.
      </p>
      <HostConductSigner
        printedName={profile.full_name ?? ""}
        current={{ signature: sig?.conduct_signature ?? null, signedAt: sig?.conduct_signed_at ?? null }}
      />
    </section>
  );
}
