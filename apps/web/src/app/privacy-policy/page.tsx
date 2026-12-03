import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { LEGAL_CONTACT, LEGAL_OPERATORS, type LegalSection } from "@/components/legal/LegalPage";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Privacy Policy - Ittera",
  description: "What personal data Ittera collects, why, who it is shared with and the rights you have.",
};

const mail = <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>;

/* Keep this list in step with the code: if a new kind of data or a new provider
   is added, update the matching section here before it ships. */
const SECTIONS: LegalSection[] = [
  {
    id: "who-we-are",
    title: "Who is responsible",
    body: (
      <>
        <p>
          Ittera is run by its founders, {LEGAL_OPERATORS}, from India. We decide how and why your personal data
          is used, which makes us the &quot;Data Fiduciary&quot; under India&apos;s Digital Personal Data Protection
          Act, 2023 (the &quot;DPDP Act&quot;).
        </p>
        <p>This policy covers the website at ittera.in, the Ittera app, the demo and the waitlist.</p>
      </>
    ),
  },
  {
    id: "what-we-collect",
    title: "What we collect",
    body: (
      <>
        <p>
          <strong>When you join the waitlist:</strong> your email address and, if you give them, your name and
          profession.
        </p>
        <p>
          <strong>When you create an account:</strong> your name and email address. If you sign in with Google or
          LinkedIn, we receive your name, email address and profile picture from them. Passwords are handled by our
          sign-in provider, Supabase, and we never see them.
        </p>
        <p>
          <strong>When you set up your persona and workspace:</strong> the answers you give about your goals,
          audience and niche, the profile links you add, and the public posts we read from those profiles.
        </p>
        <p>
          <strong>When you connect a platform</strong> such as X, LinkedIn or Instagram: your username, your posts
          and their performance figures (views, likes, comments, shares), and the access tokens that let Ittera act
          within the permissions you approved.
        </p>
        <p>
          {/* Explicit space: the compiler drops a leading space in a text run that holds an entity. */}
          <strong>When you connect Google Drive or Google Calendar:</strong>{" "}access limited to the files Ittera
          creates in your Drive and to calendar events for your scheduled content. We can&apos;t see your other
          files.
        </p>
        <p>
          <strong>What you create in Ittera:</strong> drafts, calendars, notes and settings, plus
          what Ittera works out from them, such as your persona, brand profile and post scores.
        </p>
        <p>
          <strong>Technical data:</strong> your IP address, browser details, the pages and API addresses you
          request, timestamps and error reports. We use these to keep the service running and secure.
        </p>
        <p>We don&apos;t ask for sensitive information such as health, financial or government ID details.</p>
      </>
    ),
  },
  {
    id: "how-we-use",
    title: "How we use it",
    body: (
      <ul>
        <li>to run your waitlist place, approve access and send you emails about it;</li>
        <li>to sign you in and keep your account secure;</li>
        <li>
          to build your persona and brand profile, analyse your posts, and generate plans and drafts for you;
        </li>
        <li>to publish, save or schedule content when you ask Ittera to;</li>
        <li>to prevent abuse, for example by limiting how many requests one address can make;</li>
        <li>to fix bugs and improve the product;</li>
        <li>to meet legal obligations and respond to lawful requests.</li>
      </ul>
    ),
  },
  {
    id: "consent",
    title: "Your consent",
    body: (
      <>
        <p>
          We use your personal data on the basis of your consent: you give it when you join the waitlist, create an
          account or connect a platform, and you can withdraw it at any time. Where the DPDP Act allows, we may also
          use data without consent for legitimate uses such as complying with the law.
        </p>
        <p>
          Withdrawing consent doesn&apos;t affect what we did before, but we may no longer be able to provide the
          parts of Ittera that need that data.
        </p>
      </>
    ),
  },
  {
    id: "ai",
    title: "AI processing",
    body: (
      <>
        <p>
          To analyse your content and generate suggestions, we send the relevant text (for example a draft, your
          persona or a set of posts) to AI model providers. We currently use AI/ML API, and may use OpenAI or
          Anthropic. They process it to return a result to us.
        </p>
        <p>
          We don&apos;t train AI models on your content and we don&apos;t sell it. Analysis results are suggestions
          for you; we don&apos;t use them to make decisions about you with legal or similar effects.
        </p>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Who we share it with",
    body: (
      <>
        <p>
          We don&apos;t sell your personal data and we don&apos;t share it for advertising. We share it only with the
          service providers that run Ittera for us, each for its own job:
        </p>
        <ul>
          <li>Supabase: database and sign-in;</li>
          <li>Render: the Ittera API servers;</li>
          <li>Vercel: the website;</li>
          <li>Resend: sending emails;</li>
          <li>AI model providers, as described above.</li>
        </ul>
        <p>
          When you connect a platform, data also passes between Ittera and that platform (X, LinkedIn, Instagram or
          Google), under that platform&apos;s own privacy policy.
        </p>
        <p>
          We may also disclose data when the law requires it, to protect people&apos;s safety or our rights, or to
          a successor if Ittera becomes part of a company or changes hands. In that case, we&apos;ll tell you first.
        </p>
        <p>
          The waitlist section on our home page shows two-letter initials taken from the email addresses of the
          most recent sign-ups. It never shows full names or addresses.
        </p>
      </>
    ),
  },
  {
    id: "transfers",
    title: "Where your data is stored",
    body: (
      <p>
        Some of our providers store or process data outside India, for example in the United States or the European
        Union. When that happens, we rely on their contractual and security commitments, and we don&apos;t transfer
        data to any country the Indian government restricts.
      </p>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <ul>
        <li>Waitlist details: until you get access, or until you ask us to remove you.</li>
        <li>
          Account data, connected-platform data and content: while your account is active, or until you delete it.
        </li>
        <li>
          Access tokens: disconnecting a platform stops Ittera using it straight away. The stored tokens are deleted
          with your account, or sooner if you ask us.
        </li>
        <li>Server logs: for a short period, then they are deleted by our hosting providers.</li>
      </ul>
    ),
  },
  {
    id: "security",
    title: "How we protect it",
    body: (
      <>
        <ul>
          <li>All traffic to Ittera is encrypted with HTTPS.</li>
          <li>Access tokens for connected platforms are encrypted in our database.</li>
          <li>
            Every account can only reach its own data, and the app is open only to approved accounts.
          </li>
          <li>Secrets are removed from our logs, and repeated requests from one address are rate-limited.</li>
        </ul>
        <p>
          No system is perfectly secure. If a breach affects your personal data, we&apos;ll tell you and the Data
          Protection Board of India as the law requires.
        </p>
      </>
    ),
  },
  {
    id: "storage",
    title: "Browser storage and cookies",
    body: (
      <p>
        Ittera stores your sign-in session and your light or dark theme choice in your browser&apos;s local storage,
        and a few short-lived flags in session storage. These are needed for the site to work. We don&apos;t use
        advertising cookies or third-party analytics trackers.
      </p>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>Under the DPDP Act you can:</p>
        <ul>
          <li>ask what personal data we hold about you and how we use it, and who we have shared it with;</li>
          <li>have inaccurate or incomplete data corrected or updated;</li>
          <li>have your data erased when it is no longer needed or you withdraw consent;</li>
          <li>withdraw your consent at any time;</li>
          <li>nominate someone to exercise these rights for you if you die or become unable to;</li>
          <li>raise a grievance with us, and then with the Data Protection Board of India.</li>
        </ul>
        <p>
          Signed-in users can export a copy of their data and remove the files Ittera created in their Google Drive
          from <Link href="/privacy">privacy settings</Link>, and disconnect platforms at any time. To delete your
          account and everything we hold about you, or for any other request, email {mail}. We may need to confirm
          it&apos;s you first, and we&apos;ll complete the request within 30 days.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        Ittera is for people aged 18 and over. We don&apos;t knowingly collect data from anyone younger. If you
        think a child has given us their data, email us and we&apos;ll delete it.
      </p>
    ),
  },
  {
    id: "grievances",
    title: "Grievances",
    body: (
      <>
        <p>
          For any question or complaint about your personal data, contact our grievance officers, {LEGAL_OPERATORS},
          at {mail}. We&apos;ll acknowledge your message and aim to resolve it within 30 days.
        </p>
        <p>
          If you&apos;re not satisfied with our answer, you can complain to the Data Protection Board of India.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        We&apos;ll update this policy when the product or the law changes. If a change materially affects how we
        use your data, we&apos;ll tell you by email or in the app before it takes effect, and ask for your consent
        again where needed. The date at the top shows when it last changed.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      label="Privacy Policy"
      title="Privacy policy"
      intro={
        <p>
          This policy explains what personal data Ittera collects, why, who it&apos;s shared with and how to control
          it. It&apos;s written for people, not lawyers. The summary below is a quick read; the numbered sections are
          the full policy.
        </p>
      }
      summary={[
        <>We collect what you give us, what you connect, and basic technical data. Nothing sensitive.</>,
        <>We use it to run Ittera for you. We never sell it, use it for ads, or train AI models on it.</>,
        <>A few providers help us run the service: Supabase, Render, Vercel, Resend and AI model providers.</>,
        <>You can export, correct or delete your data, and disconnect platforms whenever you like.</>,
        <>Questions or complaints go to {LEGAL_CONTACT}.</>,
      ]}
      sections={SECTIONS}
      next={{ href: ROUTES.terms, label: "Read the Terms of Service" }}
    />
  );
}
