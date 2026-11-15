import type { Metadata } from "next";
import Link from "next/link";
import Notice from "@/components/ui/Notice";
import LegalPage, { Contact, Section } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy · MedAgent" };

// Keep this page in step with the code: lib/plan/store.ts, lib/redact.ts, lib/ai/*, lib/services/*, proxy.ts.
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="What MedAgent collects, why, who else sees it, and how to delete it. In short: we collect as little as we can, documents are read on your device, and we don't sell your data or show ads."
    >
      <Notice tone="warning">
        <strong>MedAgent is a free beta and is not covered by HIPAA.</strong> We&apos;re not a health plan or provider, and
        the free services we run on (hosting, database, AI) haven&apos;t signed health-privacy agreements with us. Please use
        sample documents rather than your real EOB, and leave out member IDs and anything you&apos;re not comfortable sharing.
      </Notice>

      <Section title="1. What we collect">
        <ul>
          <li>
            <strong>Account:</strong> your email address and password (stored securely by our login provider), or your basic
            Google profile (name, email) if you sign in with Google.
          </li>
          <li>
            <strong>Your insurance:</strong> the plan details you save, such as plan type and name, deductible,
            out-of-pocket maximum, copays, preferred pharmacy, the tier of drugs you check against your plan&apos;s drug list
            and, only if you enter them, card IDs (member, group, Rx numbers). Your plan&apos;s drug list itself is read on your
            device and never uploaded.
          </li>
          <li>
            <strong>Your EOBs:</strong> for each statement you add, only its date and the deductible and out-of-pocket
            amounts. We don&apos;t keep the document itself.
          </li>
          <li>
            <strong>Price checks:</strong> the drug, quantity, price you were quoted, copay, ZIP code and pharmacy you enter. These
            appear in the page address, so they can stay in your browser history.
          </li>
          <li>
            <strong>Chat:</strong> the messages you send and the assistant&apos;s replies.
          </li>
          <li>
            <strong>Location:</strong> a ZIP code you type, or your device&apos;s location if you tap &ldquo;Use my location&rdquo;
            (only when you allow it, only for that search).
          </li>
          <li>
            <strong>Activity log:</strong> a security record of actions such as saving a plan, reading an EOB, a price check
            or a chat message, with the time. It doesn&apos;t contain the content.
          </li>
          <li>
            <strong>Technical data:</strong> our hosting provider keeps standard server logs (such as IP address and browser
            type) to run and protect the service.
          </li>
        </ul>
      </Section>

      <Section title="2. Documents are read on your device">
        <p>
          When you scan an insurance card or EOB, the reading (text recognition and field matching) happens in your browser.
          <strong> The photo or PDF is never uploaded or stored.</strong> Only the numbers and fields you confirm are saved.
          When you search the FAQ, your question is turned into numbers on your device, and only those numbers are sent.
        </p>
        <p>
          The older &ldquo;upload EOB&rdquo; option sends the PDF to our storage so our server can read it. The file is
          deleted as soon as it has been read, and only the extracted amounts are kept. The raw text is never sent to an AI
          model.
        </p>
      </Section>

      <Section title="3. How we use it">
        <ul>
          <li>to work out what you should pay and why, and to show pharmacies near you;</li>
          <li>to remember your plan and EOBs so you don&apos;t have to enter them again;</li>
          <li>to answer your chat questions;</li>
          <li>to keep the service secure, prevent abuse and enforce limits (such as 30 chat messages a day).</li>
        </ul>
        <p>
          We don&apos;t sell your data, share it for advertising, or use advertising or analytics trackers. The price
          diagnosis itself is a fixed set of rules, not AI.
        </p>
      </Section>

      <Section title="4. How we protect it">
        <ul>
          <li>
            Your saved insurance and EOBs are <strong>encrypted</strong> (AES-256) before they reach the database. If
            you&apos;re not signed in, they&apos;re kept in an encrypted cookie in your browser for that session only.
          </li>
          <li>Database rules make sure each account can only read its own rows.</li>
          <li>Connections are encrypted (HTTPS), with strict browser security headers.</li>
          <li>
            Before a chat message is saved or sent to the AI, we remove things that look like Social Security numbers, emails,
            phone numbers and member or policy IDs.
          </li>
        </ul>
        <p>No system is perfectly secure, so we can&apos;t guarantee absolute security.</p>
      </Section>

      <Section title="5. Who else sees what">
        <p>We use these services to run MedAgent. Each one gets only what it needs:</p>
        <ul>
          <li>
            <strong>Supabase</strong> (database, login, file storage) stores your account and encrypted data.{" "}
            <strong>Vercel</strong> hosts the website.
          </li>
          <li>
            <strong>Google Gemini</strong> (and <strong>Groq</strong> as a backup) power the chat. They receive your chat
            messages (with the details above removed) and, when needed to answer, your plan amounts. They never get card
            IDs or document text. On the free tier, <strong>Google may use what&apos;s sent to improve its products, and
            people may review it</strong>, so don&apos;t put anything private in the chat.
          </li>
          <li>
            <strong>Map and location services</strong> (OpenStreetMap, Nominatim, Photon, Overpass, Zippopotam.us) receive
            your ZIP code or your location rounded to about 1 km, never your account. Map images come from OpenStreetMap,
            which sees your IP address and the area you&apos;re viewing.
          </li>
          <li>
            <strong>Drug data</strong> (the U.S. National Library of Medicine&apos;s RxNorm and CMS&apos;s NADAC) receive drug names
            only.
          </li>
          <li>
            Links you choose to open, such as directions in Google Maps or a drug maker&apos;s copay card site, go to those
            companies under their own privacy policies.
          </li>
        </ul>
        <p>We may also share information if the law requires it.</p>
      </Section>

      <Section title="6. Cookies">
        <p>We use only cookies the site needs to work. There are no ad or tracking cookies.</p>
        <ul>
          <li><strong>Login session:</strong> keeps you signed in.</li>
          <li>
            <strong>Plan and EOB</strong> (<code>ma_plan</code>, <code>ma_eob</code>): only when you&apos;re signed out.
            Encrypted, and cleared when you close the browser.
          </li>
          <li><strong>Sign-in return</strong> (<code>auth_next</code>): remembers which page to return to after signing in, for 1 hour.</li>
          <li><strong>Theme</strong> (<code>theme</code>): your light or dark choice, for 1 year.</li>
        </ul>
      </Section>

      <Section title="7. How long we keep it, and your choices">
        <ul>
          <li>Your account, plan, EOBs and chats stay until you delete them.</li>
          <li>You can delete any saved EOB on the <Link href="/plan">Your plan</Link> page.</li>
          <li>
            In <Link href="/account">Account</Link> you can <strong>download all your data</strong> or{" "}
            <strong>delete your account and data</strong>. Deleting removes your login, plan, EOBs, chats and price checks.
          </li>
          <li>
            The activity log is kept after you delete your account, with your account link removed, as a security record.
          </li>
        </ul>
        <p>
          Depending on where you live (for example California), you may have more rights, such as knowing, correcting or
          deleting your information. The tools above cover most requests.
        </p>
      </Section>

      <Section title="8. Children">
        <p>MedAgent is for adults. Don&apos;t use it if you&apos;re under 18, and don&apos;t enter a child&apos;s information.</p>
      </Section>

      <Section title="9. Changes">
        <p>
          If we change how we handle your information, we&apos;ll update this page and its date. Important changes will be
          shown in the app.
        </p>
      </Section>

      <Section title="10. Contact">
        <Contact />
        <p>
          See also the <Link href="/terms">Terms of Use</Link>.
        </p>
      </Section>
    </LegalPage>
  );
}
