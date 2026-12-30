import Link from "next/link";

// Public pages: no sign-in needed (see lib/supabase/proxy.ts).
export default function FormsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh">
      <header className="flex h-14 items-center px-6 print:hidden">
        <Link href="/" className="rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/joey-logo.png" alt="JoeyCo" className="h-6 w-auto" />
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-6 pb-20 pt-6 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
