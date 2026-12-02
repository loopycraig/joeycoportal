import { Suspense } from "react";
import { requireMatchedJoey } from "@/lib/joey/queries";

// Agreements opens once matched. Before that, Joeys stay on Getting Started.
export default function JoeyAgreementsLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <Guard>{children}</Guard>
    </Suspense>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  await requireMatchedJoey();
  return <>{children}</>;
}
