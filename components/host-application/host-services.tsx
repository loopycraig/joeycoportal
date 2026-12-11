import Link from "next/link";
import { ArrowRight, FileSignature } from "lucide-react";
import type { JourneyStep } from "@/components/application/journey-bar";
import { BackToNow, PastStepHeading } from "@/components/application/journey";
import { HOST_FEES } from "@/lib/host/application";

const buttonClass =
  "inline-flex h-14 items-center justify-center gap-2 rounded-md bg-primary px-6 text-lg font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * The Host's to-do while their Host Services Agreement is ready to sign: what it is, what it costs,
 * and one button. Shown first under where things stand.
 */
export function HostServicesTodo({ href }: { href: string }) {
  return (
    <section aria-labelledby="hsa-todo-title" className="mt-10 rounded-lg border-2 border-primary/40 p-6">
      <p className="text-base font-medium text-muted-foreground">Your next step</p>
      <h3 id="hsa-todo-title" className="mt-1 text-2xl font-semibold">
        Sign your agreement with JoeyCo
      </h3>
      <p className="mt-3 text-lg leading-relaxed">
        This is the Host Services Agreement. It says what JoeyCo does for you and what it costs. Once it&apos;s signed,
        we start looking for your Joey.
      </p>
      <Fees />
      <Link href={href} className={`${buttonClass} mt-6 w-full sm:w-auto`}>
        <FileSignature aria-hidden className="size-5" />
        Read and sign
        <ArrowRight aria-hidden className="size-5" />
      </Link>
      <p className="mt-3 text-base text-muted-foreground">
        Questions first? Use Schedule a call, and we&apos;ll go through it together.
      </p>
    </section>
  );
}

/** A Host Screening to-do (household and health questions, or references), shown like the HSA's. */
export function ScreeningTodo({ href, title, body, button }: { href: string; title: string; body: string; button: string }) {
  return (
    <section aria-labelledby="screening-todo-title" className="mt-10 rounded-lg border-2 border-primary/40 p-6">
      <p className="text-base font-medium text-muted-foreground">Your next step</p>
      <h3 id="screening-todo-title" className="mt-1 text-2xl font-semibold">
        {title}
      </h3>
      <p className="mt-3 text-lg leading-relaxed">{body}</p>
      <Link href={href} className={`${buttonClass} mt-6 w-full sm:w-auto`}>
        {button}
        <ArrowRight aria-hidden className="size-5" />
      </Link>
    </section>
  );
}

/** Your Agreement in the journey bar, once it's signed: what they agreed to, and the agreement itself. */
export function HostServicesStep({
  step,
  agreementHref,
  nowHref,
}: {
  step: JourneyStep;
  agreementHref: string;
  nowHref: string;
}) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <PastStepHeading step={step} large />
      <p className="mt-3 text-xl leading-relaxed text-muted-foreground">
        You signed the Host Services Agreement with JoeyCo. Here&apos;s what it costs, in short.
      </p>
      <Fees />
      <Link
        href={agreementHref}
        className="mt-6 inline-flex items-center gap-2 text-lg font-medium underline underline-offset-4 hover:text-primary"
      >
        Read your signed agreement
        <ArrowRight aria-hidden className="size-5" />
      </Link>
      <div className="mt-10">
        <BackToNow href={nowHref} large />
      </div>
    </div>
  );
}

function Fees() {
  return (
    <dl className="mt-5 space-y-4 rounded-lg bg-muted/50 p-5 text-lg">
      {HOST_FEES.map((f) => (
        <div key={f.name}>
          <dt className="font-semibold">{f.name}</dt>
          <dd>{f.when}</dd>
          <dd className="text-base text-muted-foreground">{f.detail}</dd>
        </div>
      ))}
    </dl>
  );
}
