import Link from "next/link";
import { titleClass } from "@/components/ui/PageTitle";

// Shared shell for /terms and /privacy. Optional NEXT_PUBLIC_CONTACT_EMAIL is shown as the contact address.
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || null;
export const LEGAL_UPDATED = "October 26, 2026";

export default function LegalPage({ title, intro, children }: { title: string; intro: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10">
        <header className="space-y-4 pb-4">
          <p className="text-sm font-medium text-muted">Last updated {LEGAL_UPDATED}</p>
          <h1 className={titleClass}>{title}</h1>
          <div className="prose-serif text-lg leading-7 text-ink">{intro}</div>
        </header>
        <div className="legal mt-8 space-y-8">{children}</div>
      </main>
    </>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl leading-7 font-extrabold tracking-[-0.02em] text-ink">{title}</h2>
      <div className="prose-serif space-y-3 text-[17px] leading-7 text-ink [&_a]:font-medium [&_a]:text-brand-ink [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:space-y-2">
        {children}
      </div>
    </section>
  );
}

export function Contact() {
  return CONTACT_EMAIL ? (
    <p>
      Questions or requests: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
    </p>
  ) : (
    <p>
      To see or delete your data, use <Link href="/account">Account</Link> (download everything, or delete your account and data).
    </p>
  );
}
