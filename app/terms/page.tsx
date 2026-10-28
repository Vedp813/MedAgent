import type { Metadata } from "next";
import Link from "next/link";
import Notice from "@/components/ui/Notice";
import LegalPage, { Contact, Section } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Terms of Use · MedAgent" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use" intro="The rules for using MedAgent. Please read them. By using MedAgent you agree to them.">
      <Notice tone="warning">
        <strong>MedAgent gives suggestions, not fixed answers.</strong> Every price, &ldquo;you should pay&rdquo; amount, reason and
        tip is an estimate based on the details you give us and on public data. It is not a quote, a promise or a decision
        about your coverage. Your insurer and your pharmacy decide what you actually pay. Always confirm with them.
      </Notice>

      <Section title="1. What MedAgent is">
        <p>
          MedAgent is a free, early-stage (beta) tool that helps you understand why a prescription costs what it does. It
          compares the price you were quoted with what your plan details suggest you should pay, explains the likely
          reasons, and shows pharmacies near you.
        </p>
        <p>
          MedAgent is <strong>not</strong> a pharmacy, an insurer, a doctor or a licensed advisor. It does not fill
          prescriptions, process claims, or act on your behalf with your insurer or pharmacy.
        </p>
      </Section>

      <Section title="2. Suggestions only: no medical, insurance, legal or financial advice">
        <ul>
          <li>
            <strong>Results are suggestions.</strong> They can be wrong or incomplete. They depend on what you enter, what
            we can read from your documents, and data that may be out of date.
          </li>
          <li>
            <strong>Prices are estimates.</strong> Our &ldquo;fair-price reference&rdquo; comes from the government&apos;s
            NADAC survey of what pharmacies pay for drugs, plus a typical dispensing fee. It is not any pharmacy&apos;s
            price. We don&apos;t have live prices from pharmacies or insurers.
          </li>
          <li>
            <strong>Coverage is decided by your plan.</strong> Formularies, deductibles, prior authorization and network
            rules vary by plan and change over time. Check your plan documents or call your insurer.
          </li>
          <li>
            <strong>Never change, skip or stop a medication because of MedAgent.</strong> Talk to your doctor or pharmacist
            first. In an emergency, call 911.
          </li>
          <li>
            <strong>The chat assistant uses AI</strong> and can make mistakes. Its answers are general information, not
            advice about your situation.
          </li>
        </ul>
      </Section>

      <Section title="3. Information from others">
        <ul>
          <li>
            Pharmacy names, addresses and hours come from OpenStreetMap and may be missing, outdated, or list pharmacies
            that have closed. Call ahead.
          </li>
          <li>
            Manufacturer copay cards are run by the drug makers, not by us. They set who qualifies (they usually exclude
            Medicare and Medicaid), how much they cover, and when the program ends. We aren&apos;t affiliated with them and
            aren&apos;t paid for sending you there.
          </li>
          <li>Links to other websites (drug makers, maps, directions) are governed by those sites&apos; own terms.</li>
        </ul>
      </Section>

      <Section title="4. Your account">
        <ul>
          <li>You must be at least 18 years old to create an account.</li>
          <li>Keep your password safe. You&apos;re responsible for what happens under your account.</li>
          <li>Only enter your own information, or information you have permission to use.</li>
          <li>
            MedAgent is a beta that is not set up for regulated health data (see the <Link href="/privacy">Privacy Policy</Link>).
            Please use sample documents rather than your real EOB, and don&apos;t enter member IDs or other details you&apos;re
            not comfortable sharing.
          </li>
        </ul>
      </Section>

      <Section title="5. Acceptable use">
        <p>Don&apos;t:</p>
        <ul>
          <li>use MedAgent for anything illegal, or to get or share someone else&apos;s information;</li>
          <li>try to get around limits (such as the daily chat limit), security or access controls;</li>
          <li>scrape or bulk-download the service, or overload it or the free services it relies on;</li>
          <li>try to make the chat assistant produce harmful content or reveal other people&apos;s data.</li>
        </ul>
        <p>We may limit, suspend or close accounts that break these rules.</p>
      </Section>

      <Section title="6. The service can change">
        <p>
          MedAgent is free and in beta. Features may change, break, be limited or be removed, and the service may be
          unavailable or shut down, with or without notice. It runs on free third-party services that have their own limits
          and outages.
        </p>
      </Section>

      <Section title="7. No warranty">
        <p>
          MedAgent is provided <strong>&ldquo;as is&rdquo; and &ldquo;as available&rdquo;</strong>, without warranties of any kind,
          including accuracy, completeness, fitness for a particular purpose or uninterrupted access, to the extent the law
          allows.
        </p>
      </Section>

      <Section title="8. Limitation of liability">
        <p>
          To the extent the law allows, MedAgent and the people who build it are not liable for any indirect, incidental or
          consequential losses, or for any decision you make or money you pay based on the service&apos;s suggestions. Because
          the service is free, our total liability for any claim is limited to $0, or the lowest amount the law allows.
          Some places don&apos;t allow these limits, so they may not apply to you.
        </p>
      </Section>

      <Section title="9. Ending your use">
        <p>
          You can stop using MedAgent at any time and delete your account in <Link href="/account">Account</Link>.
          Sections 2, 7 and 8 continue to apply after that.
        </p>
      </Section>

      <Section title="10. Changes to these terms">
        <p>
          We may update these terms. The date at the top shows the latest version. If you keep using MedAgent after a change,
          the new terms apply.
        </p>
      </Section>

      <Section title="11. Contact">
        <Contact />
        <p>
          How we handle your information is described in the <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </Section>
    </LegalPage>
  );
}
