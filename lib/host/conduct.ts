// The Host's Code of Conduct signature: reading it, and showing it on Agreements and Home. Server only.
// The text itself is in lib/host/conduct-text.ts.

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { ListItem } from "@/components/agreements/agreement-list";

export const HOST_CONDUCT_HREF = "/host/agreements/conduct";

export type HostConductSignature = { conduct_signature: string; conduct_signed_at: string } | null;

/** The signed-in Host's Code of Conduct signature, if they've signed. */
export const getMyHostConduct = cache(async (): Promise<HostConductSignature> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("host_acknowledgements")
    .select("conduct_signature, conduct_signed_at")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
});

/** The Code of Conduct as a row on Agreements (and Home): pending until signed, then active. */
export function hostConductItem(sig: HostConductSignature): ListItem {
  return sig
    ? {
        key: "conduct",
        href: HOST_CONDUCT_HREF,
        title: "JoeyCo Code of Conduct",
        detail: `with JoeyCo · signed ${new Date(sig.conduct_signed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" })}`,
        status: "Signed",
        tone: "done",
        section: "active",
      }
    : {
        key: "conduct",
        href: HOST_CONDUCT_HREF,
        title: "JoeyCo Code of Conduct",
        detail: "with JoeyCo",
        status: "Needs your signature",
        tone: "waiting",
        action: true,
        section: "pending",
      };
}
