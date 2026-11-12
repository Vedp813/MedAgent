import Link from "next/link";
import { titleClass } from "@/components/ui/PageTitle";

// Shared shell for /terms and /privacy. Optional NEXT_PUBLIC_CONTACT_EMAIL is shown as the contact address.
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || null;
export const LEGAL_UPDATED = "October 26, 2026";

export default function LegalPage({ title, intro, children }: { title: string; intro: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <main className="container pt-(--space-2xl) pb-(--section-gap-s)">
        <div className="max-w-3xl">
          <header className="space-y-(--space-md) pb-(--space-md)">
            <h1 className={titleClass}>{title}</h1>
            <p className="text-sm text-muted">
              Last updated <time>{LEGAL_UPDATED}</time>
            </p>
            <div className="prose-serif lead text-ink">{intro}</div>
          </header>
          <div className="legal mt-(--space-xl) space-y-(--space-xl)">{children}</div>
        </div>
      </main>
    </>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-(length:--text-title) text-ink">{title}</h2>
      <div className="prose-serif space-y-3 text-base leading-7 text-ink [&_a]:font-semibold [&_a]:text-brand-ink [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:max-w-[65ch] [&_ul]:space-y-2 [&_p]:max-w-[65ch]">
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
