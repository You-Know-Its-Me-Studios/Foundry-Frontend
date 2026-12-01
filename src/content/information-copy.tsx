import type { ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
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
      "Foundry is a community for people making software, games, and other digital work. Show what you build, find collaborators, learn from other builders, and sell what you make.",
    sections: [
      {
        id: "purpose",
        title: "A Better Basis for Choosing Collaborators",
        body: (
          <>
            <p>
              Good collaborations need more than shared interest in an idea. Both sides need proof
              of skill, a realistic scope, enough weekly hours, and clear terms.
            </p>
            <p>
              Foundry brings those details together. Project pages show what exists and what needs
              attention next. Profiles let people present their contributions, tool experience, work
              history, and examples someone else can inspect.
            </p>
            <p>
              People use Foundry to learn, collaborate, form teams, hire, find paid work, and
              release free or paid products.
            </p>
          </>
        )
      },
      {
        id: "people",
        title: "Built Around Individuals",
        body: (
          <>
            <p>
              You can run one project and contribute to another from the same account. Foundry is
              built for programmers, designers, artists, writers, audio creators, producers,
              testers, and AI builders.
            </p>
            <p>
              Solo creators can find their first teammate, contributors can join specific roles, and
              cofounders can team up for the long haul. Hubs group projects and people together
              without forcing everyone into a formal organization.
            </p>
          </>
        )
      },
      {
        id: "ai",
        title: "People Remain Responsible for the Work",
        body: (
          <>
            <p>
              AI can help with code, assets, research, testing, and production. Foundry asks people
              to explain how they use it and what they contributed themselves, so others can judge
              the work by its results.
            </p>
            <p>
              <Link to="/learning/hive-coding">Hive-Coding</Link> means building with AI as a team:
              deciding what to make, dividing responsibility, checking the results, and fixing what
              does not work.
            </p>
          </>
        )
      },
      {
        id: "arrangements",
        title: "Different Arrangements, Clear Expectations",
        body: (
          <>
            <p>
              A paid contract, a revenue-share role, an equity discussion, skill exchange, and an
              unpaid hobby project carry different expectations. Roles and offers keep those
              arrangements explicit, including hours, deliverables, conditions, and proposed credit.
            </p>
            <p>
              Paid memberships do not boost credibility rankings. Self-reported skills are clearly
              labeled as self-reported, and a confirmed contribution verifies that specific piece of
              work rather than someone&apos;s whole resume.
            </p>
            <p>
              <Link to="/help/foundry/security-and-trust#proofline">Proofline</Link>, Foundry&apos;s green approval mark,
              is earned from what the platform records: a verified identity, shipped work, real
              traction and a profile in good standing. It cannot be bought.
            </p>
          </>
        )
      },
      {
        id: "learning",
        title: "Work Can Become Useful Knowledge",
        body: (
          <p>
            <Link to="/learning">Learning</Link> connects practical resources, screening templates,
            practice briefs, and build breakdowns with the people and projects involved. Only
            content you choose to publish appears publicly; your applications and messages stay
            private.
          </p>
        )
      },
      {
        id: "marketplace",
        title: "Products from the People Who Make Them",
        body: (
          <p>
            <Link to="/marketplace">Marketplace</Link> connects games, tools, assets and other
            digital products with their creators. Review the deliverables, compatibility, license
            and update terms, then keep acquired products in your Library. Every release file is
            inspected by <Link to="/help/foundry/security-and-trust#package-xray">Package X-Ray</Link> before anyone can
            download it. Creators start with a private storefront draft and complete seller setup
            before publishing.
          </p>
        )
      },
      {
        id: "operator",
        title: "Who Runs Foundry",
        body: (
          <>
            <p>
              Foundry is operated by You Know Its Me Studios in Saint Augustine, Florida, United
              States. Follow studio updates on{" "}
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
              For support or questions about the service, contact {contact}. Send legal and privacy
              requests to {legalContact}. Read the <Link to="/help/foundry/security-and-trust">Security & Trust</Link>{" "}
              overview, <Link to="/terms">Terms of Service</Link>,{" "}
              <Link to="/privacy">Privacy Policy</Link>, and{" "}
              <Link to="/guidelines">Community Guidelines</Link>.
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
              . That record contains no images and no face
              data.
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
  },
};
export const faq: { id: string; title: string; items: [string, ReactNode][] }[] = [
  {
    id: "accounts",
    title: "Accounts and Profiles",
    items: [
      [
        "How Do I Join?",
        <p>
          Create a free account with email and password, Google, or GitHub. You must be at least 18.
          Verify your email before applying, inviting people, or publishing.{" "}
          <Link to="/register">Create an Account</Link>
        </p>
      ],
      [
        "Can I Recruit and Contribute?",
        <p>
          Yes. The same account can own projects and join other teams. Your workspace separates
          owned projects, joined projects, and incoming and outgoing recruitment.
        </p>
      ],
      [
        "What Belongs on My Profile?",
        <p>
          Add relevant work, your contribution to team releases, disciplines, tools, experience, and
          availability. Tool proficiency is self-assessed. Choose your arrangements in What I’m Open
          To. <Link to="/workspace/settings">Profile Settings</Link>
        </p>
      ],
      [
        "How Do I Earn the Proofline Badge?",
        <p>
          Proofline is awarded automatically once you meet four requirements: a verified identity,
          shipped work, real traction (5 unique members across your work, or an accepted team role
          on a public project), and a complete profile in good standing. It cannot be bought, and it
          is removed automatically if you no longer meet those requirements. Track your progress in{" "}
          <Link to="/workspace/settings?tab=profile">Profile Settings</Link>.{" "}
          <Link to="/help/foundry/security-and-trust#proofline">About Proofline</Link>
        </p>
      ],
      [
        "How Do I Recover Access?",
        <p>
          Choose <Link to="/forgot-password">Forgot password?</Link> to enable email sign-in or
          replace a password. Google, GitHub, and enabled email sign-in access the same account. You
          can also sign in with a connected provider and choose Enable Email Sign-In in Account
          Settings. Link an additional provider from Account Settings while signed in. If a provider
          reports an existing account, sign in to that account before linking it.
        </p>
      ]
    ]
  },
  {
    id: "discovery",
    title: "Finding People and Projects",
    items: [
      [
        "How Do Filters Match?",
        <p>
          Picking multiple options inside one filter matches any of them, while different filters
          narrow results together. Weekly-hour filters match overlapping hour ranges, and flexible
          availability is filtered separately from set hours. Discipline and workload filters must
          match the same project role.
        </p>
      ],
      [
        "How Should I Evaluate a Match?",
        <p>
          Compare actual evidence, responsibilities, declared skills, available hours, working
          windows, and compensation conditions. A listed timezone does not promise call
          availability.
        </p>
      ],
      [
        "Can I Save and Compare Opportunities?",
        <p>
          Use Save on a project or person, then open <Link to="/workspace/saved">Bookmarks</Link>.
          Saved roles can be reviewed in <Link to="/workspace/compare">Opportunity Comparison</Link>
          , including responsibilities, hours, compensation, and mentoring where stated.
        </p>
      ]
    ]
  },
  {
    id: "projects",
    title: "Publishing and Recruitment",
    items: [
      [
        "What Early Work Do I Need Before Publishing?",
        <p>
          Include a clear brief, a next milestone, and something people can inspect, such as a
          prototype, walkthrough, working UI, finished assets, or design docs. A cover image alone
          is not enough, and research or planning projects still need initial notes and a specific
          role to fill.
        </p>
      ],
      [
        "Can I Save an Unfinished Project?",
        <p>
          Yes. <Link to="/projects/new">Create a Draft</Link>, save it, and resume from{" "}
          <Link to="/workspace/projects">Projects</Link>. The publication checklist explains
          any missing recruitment requirements. Keep private supporting evidence distinct from
          public evidence.
        </p>
      ],
      [
        "Why Can’t I Apply?",
        <p>
          Check the role and recruitment status. Invite Only projects do not accept open
          applications, and projects set to Reviewing Applications, Paused, Filled, or Closed are
          not taking new applications. Open to Interest projects accept free interest messages
          before formal applications open. You also cannot apply if you are already on the team,
          have an open application for that role, are blocked, or have not verified your email.
        </p>
      ],
      [
        "What Happens After I Apply?",
        <p>
          Your application appears in <Link to="/workspace/recruitment">Recruitment</Link>. The
          owner can review your examples, shortlist or decline, start a conversation, and propose
          terms. You can withdraw where the application still allows it. An invitation starts a
          conversation; it does not automatically add you to the team.
        </p>
      ],
      [
        "What if an Offer Changes?",
        <p>
          Review the latest offer terms, including any mixed pay or conditions. If the owner sends a
          revised offer, you have to accept the new version before it takes effect. Once you accept
          an offer, you are added to the team and the terms cannot be changed without your
          agreement.
        </p>
      ],
      [
        "How Do I Pause Recruitment?",
        <p>
          Open your project&apos;s management settings and change Recruitment Status. Existing
          applications, invites, offers, and team members stay intact, while new applications are
          paused on the public project page.
        </p>
      ]
    ]
  },
  {
    id: "work",
    title: "Communication and Working Together",
    items: [
      [
        "Where Are Conversations and Updates?",
        <p>
          <Link
            to="/alloy/messages"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Direct Messages in Alloy (Opens in a New Tab)"
          >
            Direct Messages
          </Link>{" "}
          in Alloy holds your one-on-one and group conversations, including private conversations
          with built-in assistants. Hub and Room conversations are under Hubs. Project, recruitment
          and support conversations open from the project, application or support request they
          belong to. Project owners publish updates and manage milestones from project management.
        </p>
      ],
      [
        "What Should We Agree Before Work Starts?",
        <p>
          Confirm deliverables, hours, review, required tools and usage costs, access, compensation
          conditions, ownership, credit, portfolio use, and departure arrangements. Mentoring should
          name the support actually offered.
        </p>
      ],
      [
        "Can I Share Private Attachments?",
        <p>
          Attach files directly inside the project, application, or message where you want to share
          them. Only people who can view that item can open the file, while public project files are
          visible to everyone. Unlink an attachment before deleting it, and keep in mind that anyone
          who already downloaded a file keeps their copy.
        </p>
      ],
      [
        "What Does a Confirmed Contribution Mean?",
        <p>
          A collaborator confirms the specific work listed on a project or deliverable, not every
          skill on someone&apos;s profile. Request a correction or report the entry if it
          misrepresents the work.
        </p>
      ]
    ]
  },
  {
    id: "costs",
    title: "Free Access and Payments",
    items: [
      [
        "What Can I Do for Free?",
        <p>
          Register without a card, browse projects and people, publish a prepared project, apply to
          openings, receive invitations, reply, and communicate within existing collaborations. Use
          free guides and work samples to prepare. Free includes 10 project applications per month;
          only successful new proposals use them. Interest messages, invitations, replies and edits are
          free.
        </p>
      ],
      [
        "What Happens to Uploads and Listings After a Downgrade?",
        <p>
          A lower plan starts when your current paid access ends. While you are over your storage
          limit, new uploads are blocked. <Link to="/workspace/files?retention=1">My Files</Link>{" "}
          shows your usage, your new limit and your 30-day deadline. Choose which files to keep,
          download or delete files, or choose a plan with more storage. After the deadline, the
          oldest files you did not choose to keep are removed until you are within your limit.
          Files buyers need for completed sales and signed records are always kept. Paid listings
          over your new limit become inactive, and you can choose which ones stay active. If you
          do not choose, the listings you picked before stay active first, then your most recently
          published ones. Existing orders and buyer access stay available.
        </p>
      ],
      [
        "What Should I Check Before Paying?",
        <p>
          Review the total, renewal terms, deliverables and cancellation or refund conditions before
          confirming. <Link to="/pricing">Compare Plans and Fees</Link>.
        </p>
      ],
      [
        "Are Revenue Share and Future Employment Guaranteed?",
        <p>
          No. Inspect each arrangement’s conditions, calculation basis, and duration. Revenue share,
          profit share, equity, deferred cash, portfolio credit, and a possible future job are
          distinct from guaranteed cash. Discuss those conditions before accepting.
        </p>
      ]
    ]
  },
  {
    id: "marketplace",
    title: "Marketplace",
    items: [
      [
        "How Do I Get a Product?",
        <p>
          Open <Link to="/marketplace">Marketplace</Link>, review the deliverables, license,
          compatibility, updates and refund policy, then add your selection to the cart. Each seller
          has a separate checkout. Free claims require an account and appear in{" "}
          <Link to="/workspace/library">Your Library</Link>.
        </p>
      ],
      [
        "How Do I Publish a Product?",
        <p>
          Choose <Link to="/marketplace/sell">Start Selling</Link> and create a private storefront
          with a name and address. Free products need a verified email. To sell paid products, also
          complete identity verification, sign the separate Marketplace Seller Agreement and connect
          payments. Create a draft, add previews and policies, then upload a usable release.
          Files stay private until file inspection passes. Inspection checks structure and available
          threat data; it does not guarantee safety. Preorders need an announced date within 180
          days and clearly describe the future deliverable.
        </p>
      ],
      [
        "What Is Package X-Ray?",
        <p>
          Package X-Ray is Foundry&apos;s automated inspection of every Marketplace release file.
          Nothing is executed. Each file&apos;s card shows readable source or binaries, the public
          hosts it names, the system access it refers to and its SHA-256 checksum, without showing
          the seller&apos;s source code. It is a static summary, not a safety guarantee.{" "}
          <Link to="/help/foundry/security-and-trust#package-xray">How Package X-Ray works</Link>
        </p>
      ],
      [
        "How Does Marketplace Membership Work?",
        <p>
          One membership covers both Foundry and Alloy, including how many paid products you can
          list and your Foundry platform fee. Free products do not count toward your paid-product
          limit. Earlier seller plans and published catalogs keep their original terms.{" "}
          <Link to="/pricing#marketplace-plans">Compare memberships and fees</Link>.
        </p>
      ],
      [
        "How Do Updates and Preorders Work?",
        <p>
          Your order keeps the license, update policy, and refund terms you bought under, and your
          Library always shows the latest included release. Preorders are not charged until the full
          product is ready, and you can cancel from your order page before you are charged. If a
          release is delayed, your original price and rights still apply, and a demo does not count
          as the finished product.
        </p>
      ],
      [
        "Where Do I Request Product Help or a Refund?",
        <p>
          Open the product or its order in <Link to="/workspace/library">Your Library</Link>, then
          choose Product Support to contact the seller. If the seller does not reply within seven
          days, you can escalate the request to Foundry. Report fraud, safety, security, or rights
          issues directly to Foundry. For copyright or legal issues, email {legalContact}; for
          account or billing help, email {contact}. Refunds follow the product&apos;s refund policy
          and applicable consumer laws, and a refund is not finished while it is still pending with
          the payment provider.
        </p>
      ],
      [
        "Who Can Manage a Storefront?",
        <p>
          One member owns each storefront and receives its payouts. Invited verified staff can
          manage products and customer support, while payment accounts, plans, billing, and refund
          approvals stay owner-only. Foundry does not split payouts between collaborators.
        </p>
      ]
    ]
  },
  {
    id: "identity-agreements",
    title: "Identity and Agreements",
    items: [
      [
        "How Do Identity Verification and Signing Work?",
        <p>
          Open Security to verify your identity with Didit. Review the privacy disclosure before
          submitting your ID, liveness, and face match. Review the commercial agreement, and select
          the consent checkbox to sign. Verification alone never signs an agreement. Download the
          current document and your historical signed copies from Agreements in Account &amp;
          Sign-In.
        </p>
      ]
    ]
  },
  {
    id: "privacy",
    title: "Privacy, Reports, and Support",
    items: [
      [
        "How Do I Change Visibility or Notifications?",
        <p>
          Use <Link to="/workspace/settings">Profile Settings</Link> for profile visibility and
          availability, and <Link to="/workspace/account">Account Settings</Link> for email
          notifications. Who can see an attachment, application, or conversation also depends on the
          project or message it belongs to.
        </p>
      ],
      [
        "How Do I Report or Block Someone?",
        <p>
          Use Report on the relevant project or profile. Describe the concern and include its
          context. Block is available on a person’s profile and can be undone in Settings. A
          moderator reviews every report. See the{" "}
          <Link to="/guidelines">Community Guidelines</Link>.
        </p>
      ],
      [
        "How Do I Request Account Closure or My Data?",
        <p>
          For account closure assistance, email {contact}. For personal-data access, correction,
          export, or deletion requests, email {legalContact}. Use your account address where possible
          and include your handle. Requests are handled
          manually and may require ownership confirmation. See the{" "}
          <Link to="/privacy#retention">Privacy Policy</Link> for retention and shared records.
        </p>
      ],
      [
        "How Do I Contact Support?",
        <p>
          Email {contact}. Include the relevant page, what you were trying to do, and any visible
          error. Never include passwords, recovery tokens, payment credentials, or unnecessary
          identity documents.
        </p>
      ]
    ]
  }
];
