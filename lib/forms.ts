// The public copies at /forms of what Hosts and Joeys sign when they sign up. Each points at the
// same text the signing screens use, so a copy always matches the current version. Client-safe.

import { ESIGN_CONSENT, TEMPLATES } from "@/lib/agreements/templates";
import type { Template } from "@/lib/agreements/types";
import { HOST_CONDUCT } from "@/lib/host/conduct-text";
import { DISCLOSURES, type Disclosure, type DisclosureId } from "@/lib/joey/disclosures";

export type PublicForm = {
  slug: string;
  audience: "host" | "joey";
  name: string;
  /** What it is, in plain words. */
  about: string;
  version: string;
} & (
  | { kind: "disclosure"; disclosure: Disclosure }
  | { kind: "agreement"; template: Template }
  | { kind: "text"; text: readonly string[] }
);

const joeyForm = (slug: string, id: DisclosureId, about: string): PublicForm => {
  const disclosure = DISCLOSURES.find((d) => d.id === id)!;
  return { slug, audience: "joey", name: disclosure.name, about, version: disclosure.version, kind: "disclosure", disclosure };
};

export const PUBLIC_FORMS: PublicForm[] = [
  {
    slug: "host-services-agreement",
    audience: "host",
    name: TEMPLATES.host_services.title,
    about: "What JoeyCo does for you, and what it costs.",
    version: TEMPLATES.host_services.version,
    kind: "agreement",
    template: TEMPLATES.host_services,
  },
  {
    slug: "host-electronic-signatures",
    audience: "host",
    name: "Electronic signature consent",
    about: "Your OK to review and sign agreements online.",
    version: ESIGN_CONSENT.version,
    kind: "text",
    text: ESIGN_CONSENT.text,
  },
  {
    slug: "host-code-of-conduct",
    audience: "host",
    name: HOST_CONDUCT.name,
    about: "How everyone in the JoeyCo community treats each other.",
    version: HOST_CONDUCT.version,
    kind: "disclosure",
    disclosure: HOST_CONDUCT,
  },
  joeyForm("joey-background-check", "bg", "Lets JoeyCo get a background check about you."),
  joeyForm("joey-california-background-check", "ca", "Your rights under California law, and how to get a free copy of your report."),
  joeyForm("joey-code-of-conduct", "conduct", "How everyone in the JoeyCo community treats each other."),
];
