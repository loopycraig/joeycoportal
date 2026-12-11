import { Suspense } from "react";
import { redirect } from "next/navigation";
import { HostSubPage } from "@/components/host-application/sub-page";
import { PeopleEditor } from "@/components/host-application/people-editor";
import { requireOpenHostApplication } from "@/lib/host/queries";
import { getMyHostServices } from "@/lib/agreements/queries";
import { MIN_HOST_REFERENCES, getHostScreening } from "@/lib/host/screening";
import { addHostReference, removeHostReference } from "@/lib/host/actions";

// References (Host Binder Step 1, Host Screening): people JoeyCo can call about the Host. Opens once
// the Host Services Agreement is signed, when JoeyCo starts its checks.
export default function ReferencesPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}

async function Content() {
  await requireOpenHostApplication();
  const [hsa, s] = await Promise.all([getMyHostServices(), getHostScreening()]);
  if (hsa?.status !== "executed") redirect("/host/application");
  return (
    <HostSubPage
      title="Your references"
      intro={`Please give us ${MIN_HOST_REFERENCES} people who know you well, like a friend, neighbor, or someone from your community. Not family, please. We'll reach out to them briefly, the same way we check every Joey's references.`}
    >
      <div className="mt-8">
        <PeopleEditor
          people={s.references}
          add={addHostReference}
          remove={removeHostReference}
          addLabel="Add a reference"
          emptyText="No references yet."
          relationshipLabel="How do you know them? (for example, neighbor of 10 years)"
          contactHint="An email or a phone number, whichever is easier for them."
        />
      </div>
    </HostSubPage>
  );
}
