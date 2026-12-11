// The JoeyCo Code of Conduct, as Hosts sign it. The body is the same text Joeys sign (and the same as
// the Code of Conduct Hosts signed on paper); only the sentence they sign under differs, since Hosts
// aren't submitting an application. Bump `version` whenever either changes. Client-safe.

import { DISCLOSURES, type Disclosure } from "@/lib/joey/disclosures";

const joeyConduct = DISCLOSURES.find((d) => d.id === "conduct")!;

export const HOST_CONDUCT: Disclosure = {
  ...joeyConduct,
  version: "conduct-2026-11-host",
  authorization: "By signing below, I am committing to the JoeyCo Code of Conduct.",
};
