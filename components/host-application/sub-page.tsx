import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** A Getting Started page of its own (Your Household, References): back link, title, intro. */
export function HostSubPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <Link href="/host/application" className="inline-flex h-11 items-center gap-1.5 text-lg text-muted-foreground hover:text-foreground">
        <ArrowLeft aria-hidden className="size-5" />
        Back to Getting Started
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{title}</h1>
      <div className="mt-3 text-xl leading-relaxed text-muted-foreground">{intro}</div>
      {children}
    </div>
  );
}
