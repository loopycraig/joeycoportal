import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AgreementDocument } from "@/components/agreements/agreement-document";
import { PrintButton } from "@/components/agreements/print-button";
import { DisclosureDocument } from "@/components/application/disclosure-signer";
import { renderAgreement } from "@/lib/agreements/render";
import { PUBLIC_FORMS, type PublicForm } from "@/lib/forms";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return PUBLIC_FORMS.map((f) => ({ slug: f.slug }));
}

const findForm = async (params: Props["params"]) => {
  const { slug } = await params;
  return PUBLIC_FORMS.find((f) => f.slug === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const form = await findForm(params);
  return form ? { title: `${form.name} | JoeyCo`, description: form.about } : {};
}

// The text of one document, to read or print. No signature lines: signing happens in the portal.
export default async function FormPage({ params }: Props) {
  const form = await findForm(params);
  if (!form) notFound();
  return (
    <>
      <div className="print:hidden">
        <Link href="/forms" className="inline-flex items-center gap-1.5 text-base text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          All forms
        </Link>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">{form.name}</h1>
        <p className="mb-5 mt-3 text-lg leading-relaxed text-muted-foreground">
          This is a copy to read or print. You&apos;ll sign it in your JoeyCo account.
        </p>
        <PrintButton />
      </div>
      <div className="mt-8 rounded-lg border p-5 sm:p-8 print:mt-0 print:border-0 print:p-0">
        <FormBody form={form} />
      </div>
      <p className="mt-4 text-sm text-muted-foreground">Version {form.version}</p>
    </>
  );
}

function FormBody({ form }: { form: PublicForm }) {
  switch (form.kind) {
    case "agreement":
      return (
        <AgreementDocument
          blocks={renderAgreement(form.template, {}).filter((b) => b.t !== "signatures")}
          signatures={[]}
          names={{}}
          highlight={false}
          className="text-base"
        />
      );
    case "disclosure":
      return (
        <div className="[&_p]:text-base">
          <DisclosureDocument disclosure={form.disclosure} current={{ signature: null, signedAt: null }} printedName="" textOnly />
        </div>
      );
    case "text":
      return (
        <div className="space-y-4 text-base leading-relaxed">
          {form.text.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </div>
      );
  }
}
