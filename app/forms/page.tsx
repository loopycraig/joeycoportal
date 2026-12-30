import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PUBLIC_FORMS, type PublicForm } from "@/lib/forms";

export const metadata: Metadata = {
  title: "Forms | JoeyCo",
  description: "Copies of the documents Hosts and Joeys sign when they join JoeyCo.",
};

const GROUPS: { audience: PublicForm["audience"]; title: string }[] = [
  { audience: "host", title: "For Hosts" },
  { audience: "joey", title: "For Joeys" },
];

export default function FormsPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Forms</h1>
      <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
        Copies of what you sign when you join JoeyCo, to read or print. You&apos;ll sign them in your JoeyCo account.
      </p>
      {GROUPS.map((g) => (
        <section key={g.audience} aria-labelledby={`${g.audience}-forms`} className="mt-10">
          <h2 id={`${g.audience}-forms`} className="text-xl font-semibold">
            {g.title}
          </h2>
          <ul className="mt-4 divide-y rounded-lg border">
            {PUBLIC_FORMS.filter((f) => f.audience === g.audience).map((f) => (
              <li key={f.slug}>
                <Link
                  href={`/forms/${f.slug}`}
                  className="flex items-center gap-4 px-5 py-4 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-medium">{f.name}</span>
                    <span className="block text-base text-muted-foreground">{f.about}</span>
                  </span>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
