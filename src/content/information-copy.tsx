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
      "Foundry is an AI-first community for people making software, games, and other digital work. AI-assisted and conventional development are both welcome.",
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
              AI can assist with code, assets, research, testing, and production. It also introduces
              questions about provenance, reliability, cost, and review. Foundry asks people to
              explain how they use it and what they personally contribute.
            </p>
            <p>
              Critique the work and its evidence, not people solely for their methods. AI use does
              not excuse poor or unverified work, and experience does not create an obligation to
              teach.
            </p>
            <p>
              <Link to="/learning/hive-coding">Hive-Coding</Link> is building with AI as a team,
              taken seriously, with real effort put into what gets built. The useful part is the
              collaboration: deciding what to make, dividing responsibility, checking the results,
              and correcting what does not work.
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
            and update terms, then keep acquired products in your Library. Creators start with a
            private storefront draft and complete seller setup before publishing.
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
      "How Foundry inspects uploaded files, isolates downloads, processes payments, and protects member accounts and identity verification data.",
    sections: [
      {
        id: "files",
        title: "Automated File Inspection & Isolated Delivery",
        body: (
          <>
            <p>
              Every file uploaded to Foundry, Alloy, Courses, or the Marketplace passes automated
              file inspection and ClamAV malware scanning before it becomes downloadable. Files that
              fail inspection or trigger a threat detection are quarantined and blocked from
              distribution.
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
            for full details.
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
      "Show what you can do. Find the people or project you need. Agree on the contribution, then move the work forward together.",
    sections: [
      {
        id: "choose",
        title: "Choose Where to Start",
        body: (
          <p>
            Use the same account to collaborate, recruit, learn, buy or sell. Explore{" "}
            <Link to="/learning">Learning</Link> for guides and work samples, or{" "}
            <Link to="/marketplace">Marketplace</Link> for products with clear delivery and license
            terms. Your workspace adds management areas as you use them.
          </p>
        )
      },
      {
        id: "prepare",
        title: "Show Credible Work",
        body: (
          <>
            <p className="how-it-works-step-lead">Give people evidence they can inspect.</p>
            <p>
              On your profile, show your disciplines, tools, experience, selected work and actual
              contribution to team projects. Explain what you and AI handled and how you checked the
              result. Set your hours, working preferences and What I’m Open To; these can be
              acceptable alternatives.
            </p>
            <p>
              Recruiting? Save a draft with a clear purpose, stage, next milestone and meaningful
              evidence: a prototype, walkthrough, completed assets or substantive design or
              technical work. A title and cover alone are not enough. Explain what is complete, how
              AI is used and who reviews it. Return to unfinished drafts before publishing.
            </p>
            <div className="how-it-works-links">
              <Link className="button small" to="/workspace/settings">
                Edit Your Profile
              </Link>
              <Link className="button subtle small" to="/projects/new">
                Start a Project
              </Link>
            </div>
          </>
        )
      },
      {
        id: "find",
        title: "Find Your Collaboration",
        body: (
          <>
            <p className="how-it-works-step-lead">
              Find a person or role that fits the work and commitment.
            </p>
            <p>
              Search people by skills, tools, availability, interests and arrangements. Check work
              examples, working windows and commitment before inviting. For projects, inspect the
              evidence, progress, role responsibilities and terms. Apply with relevant work, an
              explanation and your availability. Applying requires sign-in and verified email.
            </p>
            <p>
              Track applications in Recruitment. Owners can shortlist, decline, discuss or offer
              terms; invitations start a discussion, not membership. Screening questions help
              compare relevant evidence. A successfully submitted proposal uses one project bid.
              Interest messages, invitations, replies, edits, negotiation and existing conversations
              use no bids.
            </p>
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
        id: "agreement",
        title: "Agree on the Contribution",
        body: (
          <>
            <p className="how-it-works-step-lead">
              Set the scope, responsibilities and terms before work starts.
            </p>
            <p>
              Define disciplines, deliverables, hours or flexibility, duration, working setup, the
              first milestone and any mentoring support. In the project conversation, agree access,
              review, ownership, portfolio use, credit and departure arrangements. Keep application
              or invitation choices and recruitment status current.
            </p>
            <p>
              Separate current compensation and its conditions from possible future funding or
              employment. Check every part of hybrid compensation, including conditional shares,
              equity or deferred cash. Accepting the current offer revision records that revision
              and team membership; a changed offer needs fresh review. Advertised cash does not mean
              Foundry has collected or guaranteed payment.
            </p>
          </>
        )
      },
      {
        id: "progress",
        title: "Keep the Work Moving",
        body: (
          <>
            <p className="how-it-works-step-lead">
              Share progress, confirm contributions and preserve the outcome.
            </p>
            <p>
              Owners publish updates and manage milestones. Members record contributions and request
              collaborator confirmation. When work ships, pauses or ends, keep outcomes, lessons and
              credit in a wrap-up.
            </p>
            <p>
              Hive-Coding means building with AI as a team. People remain responsible for decisions,
              review, permissions and commitments.
            </p>
            <div className="how-it-works-links">
              <Link className="button small" to="/workspace">
                Open Your Workspace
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
        "How Do I Recover Access?",
        <p>
          Use <Link to="/forgot-password">Set or Reset Password</Link> to enable email sign-in or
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
          availability. Foundry does not certify a member’s abilities or guarantee a project
          outcome.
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
          ordinary applications. Open to Interest accepts free interest messages before role bids
          open. Existing membership, an active duplicate application, a block, or an unverified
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
          holds direct conversation chains between users and private conversations with system
          assistants, including chains with multiple participants. Hub and Room conversations are
          under Hubs. Open project, recruitment, and support conversations from their existing
          authorized contexts. Owners publish project updates and manage milestones from project
          management.
        </p>
      ],
      [
        "What Should We Agree Before Work Starts?",
        <p>
          Confirm deliverables, hours, review, required tools and usage costs, access, compensation
          conditions, ownership, credit, portfolio use, and departure arrangements. Mentoring should
          name the support actually offered. Foundry records collaboration details; it does not
          replace independent advice or an agreement required for your work.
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
          free guides and work samples to prepare. Free includes 10 project bids per month; only
          successful new proposals use bids. Interest messages, invitations, replies and edits are
          free.
        </p>
      ],
      [
        "What Happens to Uploads and Listings After a Downgrade?",
        <p>
          A lower plan starts when your current paid access ends. Additional uploads are blocked
          while over quota. <Link to="/workspace/files?retention=1">My Files</Link> shows your
          usage, new limit, exact 30-day deadline and scheduled uploads. Choose eligible files to
          keep within the allowance, download or delete files, or restore capacity. After the
          deadline, unselected eligible files are removed oldest first until usage fits: by creation
          date, then by file key when two files were created at the same moment. Required
          completed-sale deliveries and contract records remain protected separately. Excess paid
          listings become inactive; select which to retain. If you do not choose, listings you
          selected earlier are kept first, then the most recently published, with the listing ID
          breaking ties. Existing orders and buyer access remain available.
        </p>
      ],
      [
        "What Should I Check Before Paying?",
        <p>
          Review the total, renewal terms, deliverables and cancellation or refund conditions before
          confirming. <Link to="/pricing">Compare Plans and Fees</Link>. An accepted collaboration
          offer does not itself collect money or provide payment protection.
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
          context. Block is available on a person’s profile and can be undone in Settings. Reports
          receive moderator review; they do not guarantee a particular enforcement outcome. See the{" "}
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
