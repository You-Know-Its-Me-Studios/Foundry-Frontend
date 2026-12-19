import { Fragment, type ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import { buildHelpFaq } from "./help-faq";
import { legalContactEmail, supportContactEmail } from "./legal-contact";
export const contact = (
  <a href={`mailto:${supportContactEmail}`}>{supportContactEmail}</a>
);
export const legalContact = (
  <a href={`mailto:${legalContactEmail}`}>{legalContactEmail}</a>
);
export type Section = { id: string; title: string; body: ReactNode };
export type PageCopy = { title: string; intro: string; sections: Section[] };
export const pages: Record<string, PageCopy> = {
  about: {
    title: "About Foundry",
    intro:
      "Foundry brings team collaboration, playtesting, selling, live creator formats, and browser game hosting under one account.",
    sections: [
      {
        id: "why",
        title: "Why Foundry Exists",
        body: (
          <>
            <p>
              Indie developers and small studios often have to split project management, build
              review, playtesting, selling, and game hosting across separate tools.
            </p>
            <p>
              Foundry puts those stages under one account: Build (
              <Link to="/projects">Projects</Link>, <Link to="/alloy">Alloy</Link> Hubs, Kanban,
              and Workbench), Test (<Link to="/testing">human UX testing</Link>), Ship and Sell (
              <Link to="/marketplace">Marketplace</Link>,{" "}
              <Link to="/learning/courses">Courses</Link>, and{" "}
              <Link to="/creator">Foundry Live</Link>), and Play (
              <Link to="/glint">Glint</Link> browser arcade).
            </p>
          </>
        )
      },
      {
        id: "for",
        title: "Who Foundry Is For",
        body: (
          <ul>
            <li>
              Engineers, game developers, artists, designers, and small studios shipping code,
              playable builds, art, audio, or courses.
            </li>
            <li>
              Teams using AI coding agents over <Link to="/mcp">Foundry MCP</Link> while humans
              own the architecture, review diffs, and ship verified work. See{" "}
              <Link to="/help/foundry/hive-coding">What Is Hive-Coding?</Link>
            </li>
            <li>
              Testers running structured passes, capturing repro clips, and earning a merit rank
              for paid test requests.
            </li>
            <li>
              Buyers and sellers who want{" "}
              <Link to="/help/foundry/package-xray">Package X-Ray</Link> static inspection, clear
              license terms, and direct Stripe Connect payouts.
            </li>
          </ul>
        )
      },
      {
        id: "not-for",
        title: "What Foundry Does Not Allow",
        body: (
          <ul>
            <li>
              Unbacked project listings without inspectable work, a clear brief, and written role
              terms.
            </li>
            <li>
              Low-effort or automated playtest submissions. Merit ranking and quality checks keep
              unreliable testers out of paid test pools.
            </li>
            <li>
              Paid verification badges or purchased placement for trust signals. Proofline and
              Tester Rank are earned from activity records and cannot be bought.
            </li>
            <li>
              Unmetered file storage. Shared storage and video allowances scale with your plan.
            </li>
          </ul>
        )
      },
      {
        id: "standards",
        title: "Standards We Enforce",
        body: (
          <>
            <p>
              Project pages show builds, milestones, and written role terms. Every Marketplace
              release, Testing build, and Glint upload is statically inspected by{" "}
              <Link to="/help/foundry/package-xray">Package X-Ray</Link> before download, and
              creators disclose AI involvement plainly so buyers and teammates can judge the work
              on its merits.
            </p>
            <p>
              Paid Marketplace, Course, Glint, and Foundry Live sales pay out through your unified
              Stripe Connect account, and <Link to="/testing">UX Testing</Link> pays approved
              testers directly via Stripe Checkout.{" "}
              <Link to="/help/foundry/profiles-and-proofline">Proofline</Link> and Tester Rank are
              earned from verified identity, shipped work, and member feedback; neither can be
              purchased.
            </p>
          </>
        )
      },
      {
        id: "operator",
        title: "Who Runs Foundry",
        body: (
          <>
            <p>
              Built and operated by You Know Its Me Studios, Inc. in Saint Augustine, Florida.
              Follow studio updates on{" "}
              <a href="https://x.com/_ykims_" target="_blank" rel="noopener noreferrer">
                X (@_ykims_)
              </a>{" "}
              and{" "}
              <a
                href="https://www.reddit.com/user/YouKnowItsMeStudios/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Reddit (u/YouKnowItsMeStudios)
              </a>
              .
            </p>
            <p>
              Support: {contact}. Legal and privacy: {legalContact}. Read the{" "}
              <Link to="/help/foundry/security-and-trust">Security &amp; Trust</Link> overview,{" "}
              <Link to="/terms">Terms of Service</Link>, <Link to="/privacy">Privacy Policy</Link>,
              and <Link to="/guidelines">Community Guidelines</Link>.
            </p>
          </>
        )
      }
    ]
  },
  "biometric-data-policy": {
    title: "Biometric Data Policy",
    intro:
      "How Foundry handles the ID images and face data used for identity verification: what is collected, why, who holds it and when it is destroyed. Effective November 22, 2026.",
    sections: [
      {
        id: "collected",
        title: "What Is Collected and Why",
        body: (
          <>
            <p>
              Some Foundry features require a verified identity, such as signing the Commercial
              Access Agreement and selling paid products. To verify you, our provider Didit takes a
              photo of your government ID and a quick live selfie (liveness check), and compares the
              geometry of your face in the selfie with the photo on your ID. That face data is
              biometric information.
            </p>
            <p>
              It is collected and used for one purpose only: to confirm that you are the person on
              the ID. It is never sold, leased, traded or used for anything else.
            </p>
          </>
        )
      },
      {
        id: "consent",
        title: "Your Consent Comes First",
        body: (
          <p>
            Nothing is captured until you agree. Before verification starts, Foundry shows you what
            will be collected, the purpose, who processes it and when it is destroyed, and asks you
            to tick a box to consent. Foundry records the version of that notice and the time you
            agreed. Verification is optional: without it you can still use everything that does not
            require a verified identity.
          </p>
        )
      },
      {
        id: "holder",
        title: "Who Holds It",
        body: (
          <p>
            Didit collects, processes and stores the ID images, selfie, liveness check data and face
            data for Foundry. Foundry receives the verification result and check references, and
            keeps an encrypted record of them. Foundry never receives or stores your images or
            face data. They are disclosed to no one else unless the law requires it.
          </p>
        )
      },
      {
        id: "schedule",
        title: "Retention and Destruction Schedule",
        body: (
          <>
            <p>
              Foundry has Didit permanently delete each verification, including the ID images,
              selfie, liveness check data, document details and face data, within 30 days after the
              verification decision. If you start a verification and do not finish it, what was
              captured is deleted within 30 days after you started. A verification still under
              review is deleted within 30 days after it is decided.
            </p>
            <p>
              In every case, biometric data is destroyed no later than one year after the purpose
              it was collected for has ended. Deletion is permanent and cannot be undone.
            </p>
            <p>
              After deletion, Foundry keeps only the record that you were verified, the date, and
              the check references, as described in the{" "}
              <Link to="/privacy" target="_blank" rel="noopener noreferrer">
                Privacy Policy
              </Link>
              . That record contains no images and no face data.
            </p>
          </>
        )
      },
      {
        id: "protection",
        title: "How It Is Protected",
        body: (
          <p>
            Biometric data is treated as sensitive information. It is sent over encrypted
            connections, held by Didit under its security controls, and never copied into
            Foundry’s database, logs or backups. Access to Foundry’s verification records is
            limited to you and to authorized administrators.
          </p>
        )
      },
      {
        id: "contact",
        title: "Questions and Requests",
        body: (
          <p>
            To ask a question or make a request about your verification data, email{" "}
            <a href={`mailto:${legalContactEmail}`}>{legalContactEmail}</a> from your account’s
            address. Didit’s own practices are described in the{" "}
            <a href="https://didit.me/terms/privacy-policy/" target="_blank" rel="noopener noreferrer">
              Didit Privacy Policy
            </a>
            .
          </p>
        )
      }
    ]
  }
};

export const faq: { id: string; title: string; items: [string, ReactNode][] }[] = buildHelpFaq(
  supportContactEmail,
  legalContactEmail
).map(group => ({
  id: group.id,
  title: group.title,
  items: group.items.map(item => [
    item.question,
    <p key={item.question}>
      {item.parts.map((part, idx) =>
        typeof part === "string" ? (
          <Fragment key={idx}>{part}</Fragment>
        ) : "to" in part ? (
          <Link key={idx} to={part.to}>
            {part.label}
          </Link>
        ) : (
          <a key={idx} href={part.mailto}>
            {part.label}
          </a>
        )
      )}
    </p>
  ])
}));
