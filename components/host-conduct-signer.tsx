"use client";

import { useRouter } from "next/navigation";
import { DisclosureDocument } from "@/components/application/disclosure-signer";
import { HOST_CONDUCT } from "@/lib/host/conduct-text";
import { signHostConduct } from "@/lib/host/actions";

/** The Host's JoeyCo Code of Conduct: read and sign, or read what they signed. */
export function HostConductSigner({
  printedName,
  current,
}: {
  printedName: string;
  current: { signature: string | null; signedAt: string | null };
}) {
  const router = useRouter();
  const signed = Boolean(current.signature);
  return (
    <div className="text-base [&_p]:text-base">
      <DisclosureDocument
        disclosure={HOST_CONDUCT}
        current={current}
        printedName={printedName}
        onSign={
          signed
            ? undefined
            : async (input) => {
                const ok = await signHostConduct(input);
                if (ok) router.refresh();
                return ok;
              }
        }
        onClose={() => router.push("/host/agreements")}
      />
    </div>
  );
}
