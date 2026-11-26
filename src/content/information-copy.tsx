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
              Finding someone interested in an idea is only a start. A useful collaboration also
              needs evidence of ability, a manageable scope, time to do the work, and terms both
              people understand.
            </p>
            <p>
              Foundry brings those details together. Project pages show what exists and what needs
              attention next. Profiles let people present their contributions, tool experience, work
              history, and examples someone else can inspect.
            </p>
            <p>
              Learning, collaboration, forming teams, hiring, finding paid work, and distributing
              free or paid products are all legitimate reasons to use Foundry.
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
              You can own one project and contribute to another with the same account. Foundry
              serves programmers, designers, artists, writers, audio specialists, producers,
              evaluators, and people developing or coordinating AI systems.
            </p>
            <p>
              Solo creators can find a first collaborator. Contributors can look for a clearly
              defined role. Potential cofounders can discuss a longer commitment. Hubs can bring
              people together across projects without making organization membership a requirement.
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
              Foundry does not rank paid members as more credible. Self-reported experience stays
              self-reported, and a confirmed contribution identifies particular work rather than
              certifying an entire skill set.
            </p>
            <p>
              <Link to="/security#proofline">Proofline</Link>, Foundry&apos;s green approval mark,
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
            practice briefs, and build breakdowns with the people and projects involved. Members
            choose what to publish; private applications and conversations do not become public
            lessons automatically.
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
            inspected by <Link to="/security#package-xray">Package X-Ray</Link> before anyone can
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
              requests to {legalContact}. Read the <Link to="/security">Security & Trust</Link>{" "}
              overview, <Link to="/terms">Terms of Service</Link>,{" "}
              <Link to="/privacy">Privacy Policy</Link>, and{" "}
              <Link to="/guidelines">Community Guidelines</Link>.
            </p>
          </>
        )
      }
    ]
  },
  security: {
    title: "Security & Trust",
    intro:
      "How Package X-Ray inspects uploaded files, how Proofline is earned, and how Foundry isolates downloads, processes payments, and protects member accounts and identity verification data.",
    sections: [
      {
        id: "files",
        title: "Automated File Inspection & Isolated Delivery",
        body: (
          <>
            <p>
              Every file uploaded to Foundry, Alloy, Courses, or the Marketplace passes automated
              file inspection and a known-threat check before it becomes downloadable, and each
              Marketplace release file gets a <a href="#package-xray">Package X-Ray</a> summary.
              Files that fail inspection or trigger a threat detection are quarantined and blocked
              from distribution.
            </p>
            <p>
              Approved downloads are served from isolated Cloudflare R2 delivery origins using
              short-lived, signed access links. For ZIP packages where the creator enables preview,
              buyers can inspect the file tree and README directly in the browser via{" "}
              <strong>What’s Inside</strong> before downloading anything to their machine.
            </p>
          </>
        )
      },
      {
        id: "package-xray",
        title: "Package X-Ray",
        body: (
          <>
            <p>
              Package X-Ray inspects every Marketplace release file before anyone can download it.
              It reads files without running them: archives are opened within fixed size and
              file-count limits, and binaries and PDFs are examined as data. Nothing in a package is
              executed.
            </p>
            <p>Each file&apos;s Package X-Ray card shows buyers:</p>
            <ul>
              <li>Whether it holds readable source or compiled binaries, broken down by file extension.</li>
              <li>The public hostnames the package names, so you can see where it may connect.</li>
              <li>The kinds of system access its code refers to, such as files, processes or the network.</li>
              <li>Its SHA-256 checksum, so a download can be checked against it.</li>
              <li>A Files &amp; README preview of the package, when the seller turns it on.</li>
            </ul>
            <p>
              Package X-Ray never shows a seller&apos;s source code, file contents, names or secrets;
              it reports counts, categories and hostnames only. It is an automated static summary,
              not a guarantee that a file is safe. Review a package before you run it, and report
              anything suspicious from its listing.
            </p>
          </>
        )
      },
      {
        id: "proofline",
        title: "Proofline",
        body: (
          <>
            <p>
              The green Proofline mark appears on a member&apos;s Profile, Storefront and Package
              X-Ray cards when Foundry&apos;s records show all four milestones:
            </p>
            <ol>
              <li>
                <strong>Verified identity.</strong> Government-ID verification through Didit.
              </li>
              <li>
                <strong>Shipped work.</strong> At least one listed Marketplace product, with its
                files cleared by Package X-Ray, or a published course.
              </li>
              <li>
                <strong>Real traction.</strong> 5 unique members across your work through
                purchases, free claims, downloads or course enrollments, or 1 accepted team role on a
                public project.
              </li>
              <li>
                <strong>Complete profile in good standing.</strong> A profile photo and bio, and no
                active restriction on the account.
              </li>
            </ol>
            <p>
              Proofline is computed automatically from platform activity each time it is shown. It
              cannot be bought, requested or edited by hand, and it is removed on its own if a
              milestone stops holding, such as when an account&apos;s standing changes. Track your
              progress in <Link to="/workspace/settings?tab=profile">Profile Settings</Link>.
            </p>
          </>
        )
      },
      {
        id: "payments",
        title: "Direct Stripe Payments & Zero Payout Holds",
        body: (
          <>
            <p>
              All paid memberships and Marketplace transactions are processed by Stripe. Foundry
              never sees or stores full credit card numbers or bank account credentials.
            </p>
            <p>
              Paid Marketplace sales run as direct charges on the seller’s own Stripe Connected
              Account. Sellers receive payouts directly on Stripe’s schedule rather than waiting on
              Foundry to hold or manually release funds.
            </p>
          </>
        )
      },
      {
        id: "accounts",
        title: "Account Protection & Abuse Prevention",
        body: (
          <>
            <p>
              Passwords are stored as salted hashes, application sessions use HTTP-only cookies, and
              members can enable TOTP multi-factor authentication (MFA) and review or revoke
              signed-in devices from Account & Sign-In settings.
            </p>
            <p>
              Authentication endpoints and anonymous free downloads are protected by Cloudflare
              Turnstile and rate limiting to block automated credential stuffing and download abuse.
            </p>
          </>
        )
      },
      {
        id: "identity",
        title: "Privacy-First Identity Verification",
        body: (
          <p>
            Paid selling requires government-ID verification handled by Didit. Foundry receives only
            the verification decision and check references, never your ID images, selfie, or face
            data. Didit destroys captured verification images and biometric data within 30 days. See
            the{" "}
            <Link to="/biometric-data-policy" target="_blank" rel="noopener noreferrer">
              Biometric Data Policy
            </Link>{" "}
            for full details. A verified identity is also the first{" "}
            <a href="#proofline">Proofline</a> milestone.
          </p>
        )
      },
      {
        id: "status",
        title: "Live Uptime & Service Status",
        body: (
          <p>
            Check live availability and incident history for Foundry Web, Foundry API, and Alloy
            Workspaces anytime at{" "}
            <a href="https://status.joinfoundry.xyz" target="_blank" rel="noopener noreferrer">
              status.joinfoundry.xyz
            </a>
            .
          </p>
        )
      },
      {
        id: "reporting",
        title: "Reporting Vulnerabilities or Malicious Files",
        body: (
          <p>
            If you discover a security issue, suspicious package, or rights violation, report it
            directly from the listing or email {legalContact} (or {contact} for general account
            support).
          </p>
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
  "how-it-works": {
    title: "How It Works",
    intro:
      "Ship and sell inspected packages, build with your team and coding agents in Alloy, and earn proof of work nobody can type in.",
    sections: [
      {
        id: "sell",
        title: "Ship & Sell With Package X-Ray",
        body: (
          <>
            <p className="how-it-works-step-lead">
              Sell tools, agent hooks, MCPs, templates, games and assets, and get paid directly.
            </p>
            <ul className="how-it-works-points">
              <li>
                Payouts go straight to your own Stripe account. Foundry&apos;s platform fee is 1% to 5%
                of each paid sale, depending on your membership; payment processing and taxes are
                separate.
              </li>
              <li>
                Every upload is inspected before anyone can download it. Nothing in a package is
                executed, and files that need review stay private.
              </li>
              <li>
                Package X-Ray gives buyers a static summary of each file: readable source or
                binaries, the public hosts it names and the system areas it touches.
              </li>
              <li>
                When the seller turns it on, buyers preview a package&apos;s file list and README, and
                every release file shows its SHA-256 so a download can be checked.
              </li>
            </ul>
            <div className="how-it-works-links">
              <Link className="button small" to="/marketplace">
                Visit Marketplace
              </Link>
              <Link className="button subtle small" to="/marketplace/sell">
                Start Selling
              </Link>
            </div>
          </>
        )
      },
      {
        id: "build",
        title: "Build Together in Alloy (Humans + Coding Agents)",
        body: (
          <>
            <p className="how-it-works-step-lead">
              Find the right people, agree the work, then build it with your team and your coding
              agents.
            </p>
            <ul className="how-it-works-points">
              <li>
                Find collaborators on People and Projects. Apply with relevant work; owners shortlist,
                discuss and offer terms. Applying requires sign-in and verified email.
              </li>
              <li>
                Agree scope, responsibilities and compensation before work starts. Accepting an offer
                records that exact revision and your team membership.
              </li>
              <li>
                Alloy Hubs and Rooms hold the conversation. The Kanban Board tracks the work, and file
                Scope Locks show who is changing which files.
              </li>
              <li>
                The Workbench gathers builds and iterations for review, with observations pinned to
                the exact spot or moment.
              </li>
              <li>
                Session Capsules hand work from one session to the next. Foundry&apos;s MCP server lets
                Claude, ChatGPT, Claude Code, Codex and Cursor read team context, claim file scope and
                post capsules, only in the areas you allow.{" "}
                <Link to="/developers/mcp">Connect an AI agent</Link>.
              </li>
              <li>
                Amity AI helps inside Alloy. People stay responsible for decisions, review and
                permissions.
              </li>
            </ul>
            <div className="how-it-works-links">
              <Link className="button small" to="/people">
                Find Collaborators
              </Link>
              <Link className="button subtle small" to="/projects">
                Explore Projects
              </Link>
            </div>
          </>
        )
      },
      {
        id: "proofline",
        title: "Earn Your Proofline",
        body: (
          <>
            <p className="how-it-works-step-lead">
              Your profile shows proof of work Foundry counts from its own records, so nobody can
              type it in.
            </p>
            <ul className="how-it-works-points">
              <li>
                Shipped products and courses, acquisitions, enrollments, team roles and Alloy activity
                appear on your profile automatically.
              </li>
              <li>
                Public projects show a Project Pulse: how recently the team closed tasks, shipped
                builds or posted updates.
              </li>
              <li>
                Proofline Approved takes four milestones: a verified identity, shipped work, real
                traction (5 unique members across your work, or an accepted team role) and a complete
                profile in good standing.
              </li>
              <li>
                The badge shows on your Profile, Storefront and Package X-Ray cards, and leaves on its
                own if a milestone stops holding. Track your progress on your Workspace profile.
              </li>
            </ul>
            <div className="how-it-works-links">
              <Link className="button small" to="/workspace/settings">
                Edit Your Profile
              </Link>
              <Link className="button subtle small" to="/projects/new">
                Start a Project
              </Link>
              <Link className="button subtle small" to="/workspace">
                Open Your Workspace
              </Link>
            </div>
          </>
        )
      },
      {
        id: "learn",
        title: "Teach & Learn Practical Workflows",
        body: (
          <>
            <p className="how-it-works-step-lead">
              Learn from people shipping the work, and teach what you ship.
            </p>
            <ul className="how-it-works-points">
              <li>Self-paced Courses with lessons, tests and downloadable files.</li>
              <li>
                Challenges, and Sprints: weekend game jams and short build sprints where a team builds
                in its own Alloy Hub and submits something people can play.
              </li>
              <li>
                Courses link to their companion Marketplace products and show graduates building in
                public projects.
              </li>
            </ul>
            <div className="how-it-works-links">
              <Link className="button small" to="/learning">
                Explore Learning
              </Link>
            </div>
          </>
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
          Proofline is earned automatically while four milestones hold: a verified identity, shipped
          work, real traction (5 unique members across your work, or an accepted team role on a
          public project) and a complete profile in good standing. It cannot be bought, and it leaves
          on its own if a milestone stops holding. Track your progress in{" "}
          <Link to="/workspace/settings?tab=profile">Profile Settings</Link>.{" "}
          <Link to="/security#proofline">About Proofline</Link>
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
          Selections within a filter match any chosen value; different filter groups apply together.
          Numeric weekly-hour filters match overlapping ranges. Flexible availability is separate
          from an unspecified or numeric commitment. Project discipline and workload filters must
          match the same role.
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
        "What Counts as Meaningful Groundwork?",
        <p>
          Provide a concrete brief, a next milestone, and evidence someone can inspect: a prototype,
          walkthrough, implemented interface, completed assets, or technical/design preparation. A
          cover image alone does not qualify. Research and planning projects still need preparation
          and a specific contributor need.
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
          Check the role and recruitment status. Invite Only projects do not accept unsolicited
          applications. Reviewing Applications, Paused, Filled, and Closed recruitment stop new
          ordinary applications. Open to Interest accepts free interest messages before role
          applications open. Existing membership, an active duplicate application, a block, or an unverified
          email can also prevent submission.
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
          Review the actual revision, including hybrid compensation and any conditions. A
          replacement revision needs fresh acceptance. Accepting the current revision records team
          membership. An accepted offer cannot be silently overwritten with new terms.
        </p>
      ],
      [
        "How Do I Pause Recruitment?",
        <p>
          Open the project’s management settings and change Recruitment Status. Existing
          applications, invitations, offers, and memberships remain. Pausing closes new ordinary
          applications and updates the public listing and role controls.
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
          Use the attachment control in the relevant workflow. Access follows that record’s
          permissions. Public evidence is visible with the public project. Remove references before
          deleting an attachment that is still in use; a downloaded copy cannot be recalled.
        </p>
      ],
      [
        "What Does a Confirmed Contribution Mean?",
        <p>
          A collaborator confirms the particular contribution recorded against a project or
          deliverable. It does not verify every skill on the person’s profile. Use corrections or
          moderation if the record misrepresents the work.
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
          with a name and address. Complete identity verification and sign the separate Marketplace
          Seller Agreement. Create a draft, add previews and policies, then upload a usable release.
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
          <Link to="/security#package-xray">How Package X-Ray works</Link>
        </p>
      ],
      [
        "How Does Marketplace Membership Work?",
        <p>
          Foundry and Alloy share one membership, including paid-product capacity and Foundry
          platform fee. Free products do not count toward the paid-product limit. Existing seller
          subscriptions and published catalogs are preserved under their legacy terms.{" "}
          <Link to="/pricing#marketplace-plans">Compare memberships and fees</Link>.
        </p>
      ],
      [
        "How Do Updates and Preorders Work?",
        <p>
          Your order preserves its license, update policy and refund terms. The library offers the
          latest covered release. A preorder is not charged until its promised usable product is
          available; cancel before charging from your order. Delays keep the agreed price and
          rights. A demo does not fulfil the full product.
        </p>
      ],
      [
        "Where Do I Request Product Help or a Refund?",
        <p>
          Open the product or its order in <Link to="/workspace/library">Your Library</Link>, then
          choose Product Support to contact the seller. An unanswered ordinary request can escalate
          after seven calendar days. Fraud, safety, security and rights reports can go directly to
          Foundry. For copyright or other legal reports, email {legalContact}. For account or billing
          help, email {contact}. The selected refund policy and mandatory consumer rights apply; provider-pending
          refunds are not completed refunds.
        </p>
      ],
      [
        "Who Can Manage a Storefront?",
        <p>
          One member owns the storefront and its payment recipient. Verified invited staff may
          manage products and support. Payment accounts, subscriptions, billing and financial refund
          decisions remain owner-only. Foundry does not split collaborator payouts.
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
          notifications. Your content’s workflow also determines who can see an attachment,
          application, or conversation.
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
