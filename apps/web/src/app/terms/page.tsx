import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LEGAL_CONTACT, LEGAL_OPERATORS, type LegalSection } from "@/components/legal/LegalPage";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Terms of Service - Ittera",
  description: "The terms that apply when you use Ittera.",
};

const mail = <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>;

const SECTIONS: LegalSection[] = [
  {
    id: "who-we-are",
    title: "Who we are",
    body: (
      <>
        <p>
          Ittera is run by its founders, {LEGAL_OPERATORS}, from India. Ittera is not yet an incorporated company.
          In these terms, &quot;Ittera&quot;, &quot;we&quot; and &quot;us&quot; mean the founders acting together,
          and &quot;you&quot; means the person using Ittera.
        </p>
        <p>
          These terms apply to the website at ittera.in, the Ittera app, the demo and the waitlist (together, the
          &quot;service&quot;). By joining the waitlist, creating an account or using the service, you agree to them.
          If you don&apos;t agree, please don&apos;t use the service.
        </p>
      </>
    ),
  },
  {
    id: "early-access",
    title: "Early access",
    body: (
      <>
        <p>
          Ittera is in early access. Accounts are let in from the waitlist in batches, and we decide when each
          account is approved. Joining the waitlist doesn&apos;t guarantee access by any date.
        </p>
        <p>
          Because the product is still being built, features can change, stop working or be removed, and data
          from early versions may need to be reset. We&apos;ll tell you in advance where we reasonably can.
        </p>
        <p>
          Early access is currently free. If we introduce paid plans, we&apos;ll tell you before they start and we
          won&apos;t charge you unless you choose a paid plan.
        </p>
      </>
    ),
  },
  {
    id: "accounts",
    title: "Your account",
    body: (
      <ul>
        <li>You must be at least 18 years old to use Ittera.</li>
        <li>Give accurate details when you sign up, and keep them up to date.</li>
        <li>
          Keep your sign-in details safe. You&apos;re responsible for what happens under your account, so tell us
          straight away at {mail} if you think someone else has used it.
        </li>
        <li>An account is for one person. Don&apos;t share it or sell access to it.</li>
      </ul>
    ),
  },
  {
    id: "connected-platforms",
    title: "Connected platforms",
    body: (
      <>
        <p>
          You can connect accounts on other platforms, such as X, LinkedIn, Instagram, Google Drive and Google
          Calendar. When you do, you allow Ittera to use that platform&apos;s official API, within the permissions
          you approve, to read your posts and their performance, and to publish or save content when you ask it to.
        </p>
        <p>
          Those platforms are run by other companies and their own terms still apply to you. We aren&apos;t
          responsible for their availability, for changes to their APIs, or for action they take on your account.
          You can disconnect a platform at any time in Ittera, or revoke access from the platform&apos;s own settings.
        </p>
      </>
    ),
  },
  {
    id: "your-content",
    title: "Your content",
    body: (
      <>
        <p>
          You own what you bring to Ittera (your posts, notes, answers and drafts) and what Ittera produces for you.
        </p>
        <p>
          You give us a limited permission to store, copy, analyse and transform that content only to run the
          service for you: for example to build your persona, score a post or draft a version for another platform.
          This permission ends when you delete the content or your data, apart from copies in backups that expire
          on their normal schedule.
        </p>
        <p>
          You confirm that you have the right to use the content you add, and that publishing it won&apos;t break
          the law or anyone else&apos;s rights.
        </p>
      </>
    ),
  },
  {
    id: "ai-output",
    title: "AI-generated suggestions",
    body: (
      <>
        <p>
          Ittera uses AI models to analyse content and suggest plans, drafts, hooks and scores. AI output can be
          wrong, incomplete, out of date or similar to output given to other people.
        </p>
        <ul>
          <li>Read and edit every suggestion before you publish it. What you publish is your responsibility.</li>
          <li>
            Scores and forecasts are estimates. We don&apos;t promise any level of reach, engagement, followers or
            income.
          </li>
          <li>Don&apos;t rely on Ittera for legal, financial, medical or other professional advice.</li>
        </ul>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: (
      <>
        <p>Don&apos;t use Ittera to:</p>
        <ul>
          <li>break the law, or create or publish content that is unlawful, hateful, harassing or sexually exploitative;</li>
          <li>infringe anyone&apos;s copyright, trademark, privacy or other rights, or pretend to be someone else;</li>
          <li>send spam, buy or fake engagement, or break the rules of a connected platform;</li>
          <li>run coordinated misinformation or manipulation campaigns;</li>
          <li>
            probe, overload or get around the security, rate limits or access controls of the service, or access
            data that isn&apos;t yours;
          </li>
          <li>copy, scrape, resell or reverse-engineer the service, or use it to build a competing product.</li>
        </ul>
      </>
    ),
  },
  {
    id: "our-property",
    title: "Our service and feedback",
    body: (
      <p>
        The Ittera software, design, name and logo belong to us. These terms don&apos;t give you any rights in them
        beyond using the service. If you send us feedback or ideas, we may use them without owing you anything.
      </p>
    ),
  },
  {
    id: "privacy",
    title: "Privacy",
    body: (
      <p>
        Our <Link href={ROUTES.privacyPolicy}>Privacy Policy</Link> explains what personal data we collect, why,
        who we share it with and the rights you have over it.
      </p>
    ),
  },
  {
    id: "ending",
    title: "Suspending or ending access",
    body: (
      <>
        <p>
          You can stop using Ittera at any time. To delete your account and data, email us at {mail}.
        </p>
        <p>
          We may suspend or close an account if it breaks these terms, puts other people or the service at risk, or
          if we have to by law. Unless there is a good reason not to, we&apos;ll tell you why first. We may also end
          early access or close the service, in which case we&apos;ll give you reasonable notice and a way to export
          your data.
        </p>
      </>
    ),
  },
  {
    id: "disclaimer",
    title: "No warranty",
    body: (
      <p>
        The service is provided &quot;as is&quot; and &quot;as available&quot;. To the extent the law allows, we
        make no promises that it will be uninterrupted, error-free or fit for a particular purpose.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Limits on our liability",
    body: (
      <>
        <p>To the extent the law allows:</p>
        <ul>
          <li>
            we aren&apos;t liable for indirect or consequential losses, such as lost profits, revenue, followers,
            opportunities or data;
          </li>
          <li>
            our total liability to you for all claims about the service is limited to the greater of what you paid
            us in the 12 months before the claim and ₹5,000.
          </li>
        </ul>
        <p>Nothing in these terms limits liability that the law doesn&apos;t allow us to limit.</p>
      </>
    ),
  },
  {
    id: "indemnity",
    title: "Claims about your content",
    body: (
      <p>
        If someone brings a claim against us because of content you published through Ittera or because you broke
        these terms, you agree to cover the reasonable costs and losses that result.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms as the product grows. If a change materially affects you, we&apos;ll tell you by
        email or in the app before it takes effect. If you keep using Ittera after that, the new terms apply. The
        date at the top of this page shows when they last changed.
      </p>
    ),
  },
  {
    id: "law",
    title: "Governing law and disputes",
    body: (
      <p>
        These terms are governed by the laws of India. If something goes wrong, please email us first and
        we&apos;ll try to sort it out informally. If we can&apos;t, the courts of India will have jurisdiction.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        For anything about these terms, write to {LEGAL_OPERATORS} at {mail}.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      label="Terms of Service"
      title="Terms of service"
      intro={
        <p>
          These are the rules for using Ittera during early access. We&apos;ve kept them as plain as we can. The
          summary below is for convenience; the numbered sections are the actual terms.
        </p>
      }
      summary={[
        <>Ittera is in early access. Features can change and access is let in from the waitlist.</>,
        <>You own your content. We use it only to run Ittera for you.</>,
        <>AI suggestions can be wrong. Check everything before you publish.</>,
        <>Don&apos;t misuse the service or the platforms you connect to it.</>,
        <>Indian law applies. Questions go to {LEGAL_CONTACT}.</>,
      ]}
      sections={SECTIONS}
      next={{ href: ROUTES.privacyPolicy, label: "Read the Privacy Policy" }}
    />
  );
}
