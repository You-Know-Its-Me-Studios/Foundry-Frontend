import type { ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import { COMMERCIAL_ACCESS_TITLE } from "../domain/policies";
export const contact = (
  <a href="mailto:youknowitsmestudios@gmail.com">
    youknowitsmestudios@gmail.com
  </a>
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
              Finding someone interested in an idea is only a start. A useful
              collaboration also needs evidence of ability, a manageable scope,
              time to do the work, and terms both people understand.
            </p>
            <p>
              Foundry brings those details together. Project pages show what
              exists and what needs attention next. Profiles let people present
              their contributions, tool experience, work history, and examples
              someone else can inspect.
            </p>
            <p>
              Learning, collaboration, forming teams, hiring, finding paid work,
              and distributing free or paid products are all legitimate reasons
              to use Foundry.
            </p>
          </>
        ),
      },
      {
        id: "people",
        title: "Built Around Individuals",
        body: (
          <>
            <p>
              You can own one project and contribute to another with the same
              account. Foundry serves programmers, designers, artists, writers,
              audio specialists, producers, evaluators, and people developing or
              coordinating AI systems.
            </p>
            <p>
              Solo creators can find a first collaborator. Contributors can look
              for a clearly defined role. Potential cofounders can discuss a longer
              commitment. Hubs can bring people together across
              projects without making organization membership a requirement.
            </p>
          </>
        ),
      },
      {
        id: "ai",
        title: "People Remain Responsible for the Work",
        body: (
          <>
            <p>
              AI can assist with code, assets, research, testing, and
              production. It also introduces questions about provenance,
              reliability, cost, and review. Foundry asks people to explain how
              they use it and what they personally contribute.
            </p>
            <p>
              Critique the work and its evidence, not people solely for their
              methods. AI use does not excuse poor or unverified work, and
              experience does not create an obligation to teach.
            </p>
            <p>
              Hivecoding describes people developing a project together with AI.
              The useful part is the collaboration: deciding what to make,
              dividing responsibility, checking the results, and correcting what
              does not work.
            </p>
          </>
        ),
      },
      {
        id: "arrangements",
        title: "Different Arrangements, Clear Expectations",
        body: (
          <>
            <p>
              A paid contract, a revenue-share role, an equity discussion, skill
              exchange, and an unpaid hobby project carry different
              expectations. Roles and offers keep those arrangements explicit,
              including hours, deliverables, conditions, and proposed credit.
            </p>
            <p>
              Foundry does not rank paid members as more credible. Self-reported
              experience stays self-reported, and a confirmed contribution
              identifies particular work rather than certifying an entire skill
              set.
            </p>
          </>
        ),
      },
      {
        id: "learning",
        title: "Work Can Become Useful Knowledge",
        body: (
          <p>
            <Link to="/learning">Learning</Link> connects practical resources,
            screening templates, practice briefs, and build breakdowns with the
            people and projects involved. Members choose what to publish;
            private applications and conversations do not become public lessons
            automatically.
          </p>
        ),
      },
      {
        id: "marketplace",
        title: "Products from the People Who Make Them",
        body: (
          <p>
            <Link to="/marketplace">Marketplace</Link> connects games, tools,
            assets and other digital products with their creators. Review the
            deliverables, compatibility, license and update terms, then keep
            acquired products in your Library. Creators start with a private
            storefront draft and complete seller setup before publishing.
          </p>
        ),
      },
      {
        id: "operator",
        title: "Who Runs Foundry",
        body: (
          <>
            <p>
              Foundry is operated by You Know Its Me Studios in Saint Augustine,
              Florida, United States.
            </p>
            <p>
              For support, privacy requests, or questions about the service,
              contact {contact}. Read the{" "}
              <Link to="/terms">Terms of Service</Link>,{" "}
              <Link to="/privacy">Privacy Policy</Link>, and{" "}
              <Link to="/guidelines">Community Guidelines</Link>.
            </p>
          </>
        ),
      },
    ],
  },
  "how-it-works": {
    title: "How It Works",
    intro:
      "Show what you can do. Find the people or project you need. Agree on the contribution, then move the work forward together.",
    sections: [
      {
        id: "choose",
        title: "Choose Where to Start",
        body: <p>
          Use the same account to collaborate, recruit, learn, buy or sell.
          Explore <Link to="/learning">Learning</Link> for guides and work samples,
          or <Link to="/marketplace">Marketplace</Link> for products with clear
          delivery and license terms. Your workspace adds management areas as you use them.
        </p>,
      },
      {
        id: "prepare",
        title: "Show Credible Work",
        body: <>
          <p className="how-it-works-step-lead">Give people evidence they can inspect.</p>
          <p>
            On your profile, show your disciplines, tools, experience, selected work
            and actual contribution to team projects. Explain what you and AI
            handled and how you checked the result. Set your hours, working
            preferences and What I’m Open To; these can be acceptable alternatives.
          </p>
          <p>
            Recruiting? Save a draft with a clear purpose, stage, next milestone
            and meaningful evidence: a prototype, walkthrough, completed assets or
            substantive design or technical work. A title and cover alone are not
            enough. Explain what is complete, how AI is used and who reviews it.
            Return to unfinished drafts before publishing.
          </p>
          <div className="how-it-works-links">
            <Link to="/workspace/settings">Edit Your Profile</Link>
            <Link to="/projects/new">Start a Project</Link>
          </div>
        </>,
      },
      {
        id: "find",
        title: "Find Your Collaboration",
        body: <>
          <p className="how-it-works-step-lead">Find a person or role that fits the work and commitment.</p>
          <p>
            Search people by skills, tools, availability, interests and arrangements.
            Check work examples, working windows and commitment before inviting.
            For projects, inspect the evidence, progress, role responsibilities and terms.
            Apply with relevant work, an explanation and your availability.
            Applying requires sign-in and verified email.
          </p>
          <p>
            Track applications in Recruitment. Owners can shortlist, decline,
            discuss or offer terms; invitations start a discussion, not membership.
            Screening questions help compare relevant evidence. A successfully submitted
            proposal uses one project bid. Interest messages, invitations, replies,
            edits, negotiation and existing conversations use no bids.
          </p>
          <div className="how-it-works-links">
            <Link to="/people">Find Collaborators</Link>
            <Link to="/projects">Explore Projects</Link>
          </div>
        </>,
      },
      {
        id: "agreement",
        title: "Agree on the Contribution",
        body: <>
          <p className="how-it-works-step-lead">Set the scope, responsibilities and terms before work starts.</p>
          <p>
            Define disciplines, deliverables, hours or flexibility, duration,
            working setup, the first milestone and any mentoring support. In the
            project conversation, agree access, review, ownership, portfolio use,
            credit and departure arrangements. Keep application or invitation
            choices and recruitment status current.
          </p>
          <p>
            Separate current compensation and its conditions from possible future
            funding or employment. Check every part of hybrid compensation,
            including conditional shares, equity or deferred cash. Accepting the
            current offer revision records that revision and team membership;
            a changed offer needs fresh review. Advertised cash does not mean
            Foundry has collected or guaranteed payment.
          </p>
        </>,
      },
      {
        id: "progress",
        title: "Keep the Work Moving",
        body: <>
          <p className="how-it-works-step-lead">Share progress, confirm contributions and preserve the outcome.</p>
          <p>
            Owners publish updates and manage milestones. Members record contributions
            and request collaborator confirmation. When work ships, pauses or ends,
            keep outcomes, lessons and credit in a wrap-up.
          </p>
          <p>
            Hivecoding means developing together with AI. People remain responsible
            for decisions, review, permissions and commitments.
          </p>
          <div className="how-it-works-links">
            <Link to="/workspace">Open Your Workspace</Link>
          </div>
        </>,
      },
    ],
  },
  guidelines: {
    title: "Community Guidelines",
    intro:
      "These standards apply to profiles, projects, applications, Learning, conversations, and Foundry’s community.",
    sections: [
      {
        id: "respect",
        title: "Treat People with Respect",
        body: (
          <p>
            Discuss the work without personal attacks, threats, harassment,
            discriminatory abuse, sexual harassment, or attempts to intimidate
            someone. Respect a person’s decision to decline, leave, or stop a
            conversation. Do not evade a block or recruit others to target them.
          </p>
        ),
      },
      {
        id: "honesty",
        title: "Represent Work and Experience Honestly",
        body: (
          <>
            <p>
              Use an identity and affiliations you are authorized to represent.
              Do not impersonate a member, staff member, studio, client, or
              credential provider. Do not fabricate employment, releases,
              reviews, contribution confirmations, sales, or availability.
            </p>
            <p>
              Identify your contribution to team work. Describe proficiency as
              your assessment unless an actual review supports a stronger claim.
              Evidence links let people inspect work; they do not make it
              independently verified.
            </p>
          </>
        ),
      },
      {
        id: "ai",
        title: "Disclose Material AI Involvement",
        body: (
          <p>
            Explain relevant AI-generated or AI-assisted work, the
            responsibilities you handled, and how you reviewed the output. Do
            not pass generated material off as someone else’s work, imply a
            human contribution you did not make, or conceal limitations that
            matter to a collaborator. Check accuracy, safety, and usage rights
            before sharing or shipping.
          </p>
        ),
      },
      {
        id: "rights",
        title: "Respect Ownership and Confidentiality",
        body: (
          <>
            <p>
              Share only material you have permission to use. Credit
              contributors and respect licenses, trademarks, contracts, and
              confidentiality obligations. Do not publish private repositories,
              credentials, customer data, another person’s messages, or
              identifying information without an appropriate basis.
            </p>
            <p>
              Get permission before sending another person’s private work to an
              AI service or publishing a build breakdown. Agree on portfolio use
              rather than assume project membership permits it.
            </p>
          </>
        ),
      },
      {
        id: "recruitment",
        title: "Make Recruitment Specific",
        body: (
          <>
            <p>
              Recruit from meaningful preparation, with an inspectable artifact
              and a specific contribution they need. Keep stage, open roles, availability, and
              recruitment status current. Explain the first useful task,
              required tools and costs, expected review, and proposed
              commitment.
            </p>
            <p>
              Separate guaranteed cash from conditional payment, revenue or
              profit share, equity, and potential future employment. State
              unpaid status plainly. Do not describe credit or portfolio
              experience as cash compensation, infer mentorship from unpaid
              work, or expand a trial into substantial unpaid production work
              without agreement.
            </p>
          </>
        ),
      },
      {
        id: "conduct",
        title: "Honor Working Boundaries",
        body: (
          <p>
            Discuss changes to scope, schedule, costs, access, ownership, and
            credit before relying on them. Give specific feedback and
            acknowledge completed contributions even when a project ends. Do not
            use access, private feedback, or a threatened report to pressure
            someone into new terms. Remove access you no longer need and hand
            over agreed work when leaving.
          </p>
        ),
      },
      {
        id: "spam",
        title: "Avoid Spam and Scams",
        body: (
          <p>
            Do not send bulk unsolicited pitches, repeated unwanted invitations,
            deceptive offers, credential requests, malware, or fake payment
            notices. Do not manipulate engagement, reviews, referral records,
            credits, or sponsored delivery. A sponsor or paid placement must be
            identified as such; payment does not establish skill or credibility.
          </p>
        ),
      },
      {
        id: "commercial-conduct",
        title: "Do Not Circumvent Applicable Fees or Workflows",
        body: (
          <>
            <p>
              For a specific commercial opportunity first established through
              Foundry’s website, do not
              deliberately divert the arrangement through DMs, external
              services, direct payments, intermediaries, or a false unpaid label
              to evade an applicable, previously disclosed Foundry fee or a
              required available paid workflow. This basic rule applies to
              everyone, including public-channel users who have not signed the
              optional agreement.
            </p>
            <p>
              The restriction follows that identified opportunity and its agreed
              scope or expressly agreed changes, not every future transaction
              between members. Genuine unpaid collaboration remains free.
              Independently established relationships and unrelated later work
              are not covered merely because both people use Foundry.
            </p>
            <p>
              Use the relevant Foundry listing and available application, offer,
              scope, and delivery controls. A required checkout must be
              available; arranging a direct payment while it is unavailable does
              not itself create a Foundry processing fee. Future fees and
              processing requirements must be available, disclosed, and agreed
              before applying; they are not retroactive. Read the{" "}
              <Link to="/commercial-access-agreement">
                {COMMERCIAL_ACCESS_TITLE}
              </Link>{" "}
              for the optional commercial-access commitments.
            </p>
          </>
        ),
      },
      {
        id: "learning",
        title: "Keep Feedback and Learning Useful",
        body: (
          <p>
            Give feedback about the requested question and available evidence.
            Disclose relevant conflicts of interest. Publish only resources you
            can substantiate and keep unfinished work in draft. Do not promise
            jobs, earnings, credentials, or results a resource or review cannot
            establish.
          </p>
        ),
      },
      {
        id: "reporting",
        title: "Report Concerns Privately",
        body: (
          <>
            <p>
              Use Report on the relevant project or profile. For other
              community concerns, contact support. Include the relevant
              link, what happened, and evidence you are authorized to share.
              Keep unrelated personal information out of the report.
            </p>
            <p>
              You can block someone from their profile and manage blocks in
              Settings. For a rights issue, account concern, privacy request, or
              a review of a moderation decision, contact {contact}. Include the
              case identifier if you have one. Foundry is not an
              emergency-response service.
            </p>
          </>
        ),
      },
      {
        id: "moderation",
        title: "Moderation and Review",
        body: (
          <>
            <p>
              Violations or attempted circumvention may result in removal of
              commercial access, a temporary or permanent ban from Foundry’s
              community, and suspension or permanent deactivation of the
              Foundry account. Moderation does not require proving financial
              loss. Staff review context; reports and automated flags do not
              establish guilt or guarantee an outcome. A suspension persists
              through disconnecting or relinking. Do not retaliate against a
              reporter or submit a knowingly false report.
            </p>
            <p>
              Separately from moderation, You Know Its Me Studios, operating
              Foundry, may pursue civil legal proceedings and legally available
              remedies for recoverable losses caused by a violation, including
              applicable unpaid fees where recoverable. There are no automatic
              fines or guaranteed damages, criminal consequences, or guaranteed
              recovery of legal costs.
            </p>
          </>
        ),
      },
    ],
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
          Create a free account with email and password, Google, or GitHub. You
          must be at least 18. Verify your email before applying, inviting
          people, or publishing. <Link to="/register">Create an Account</Link>
        </p>,
      ],
      [
        "Can I Recruit and Contribute?",
        <p>
          Yes. The same account can own projects and join other teams. Your
          workspace separates owned projects, joined projects, and incoming and
          outgoing recruitment.
        </p>,
      ],
      [
        "What Belongs on My Profile?",
        <p>
          Add relevant work, your contribution to team releases, disciplines,
          tools, experience, and availability. Tool proficiency is
          self-assessed. Choose your arrangements in What I’m Open To.{" "}
          <Link to="/workspace/settings">Profile Settings</Link>
        </p>,
      ],
      [
        "How Do I Recover Access?",
        <p>
          Use <Link to="/forgot-password">Set or Reset Password</Link> to enable
          email sign-in or replace a password. Google, GitHub, and enabled email
          sign-in access the same account. You can also sign in with a connected
          provider and choose Enable Email Sign-In in Account Settings. Link
          an additional provider from Account Settings while signed in. If a
          provider reports an existing account, sign in to that account before
          linking it.
        </p>,
      ],
    ],
  },
  {
    id: "discovery",
    title: "Finding People and Projects",
    items: [
      [
        "How Do Filters Match?",
        <p>
          Selections within a filter match any chosen value; different filter
          groups apply together. Numeric weekly-hour filters match overlapping
          ranges. Flexible availability is separate from an unspecified or
          numeric commitment. Project discipline and workload filters must match
          the same role.
        </p>,
      ],
      [
        "How Should I Evaluate a Match?",
        <p>
          Compare actual evidence, responsibilities, declared skills, available
          hours, working windows, and compensation conditions. A listed timezone
          does not promise call availability. Foundry does not certify a
          member’s abilities or guarantee a project outcome.
        </p>,
      ],
      [
        "Can I Save and Compare Opportunities?",
        <p>
          Use Save on a project or person, then open{" "}
          <Link to="/workspace/saved">Bookmarks</Link>. Saved roles can be
          reviewed in{" "}
          <Link to="/workspace/compare">Opportunity Comparison</Link>, including
          responsibilities, hours, compensation, and mentoring where stated.
        </p>,
      ],
    ],
  },
  {
    id: "projects",
    title: "Publishing and Recruitment",
    items: [
      [
        "What Counts as Meaningful Groundwork?",
        <p>
          Provide a concrete brief, a next milestone, and evidence someone
          can inspect: a prototype, walkthrough, implemented
          interface, completed assets, or technical/design preparation. A cover
          image alone does not qualify. Research and planning projects still
          need preparation and a specific contributor need.
        </p>,
      ],
      [
        "Can I Save an Unfinished Project?",
        <p>
          Yes. <Link to="/projects/new">Create a Draft</Link>, save it, and
          resume from <Link to="/workspace/projects">Your Projects</Link>. The
          publication checklist explains any missing recruitment requirements.
          Keep private supporting evidence distinct from public evidence.
        </p>,
      ],
      [
        "Why Can’t I Apply?",
        <p>
          Check the role and recruitment status. Invite Only projects do not
          accept unsolicited applications. Reviewing Applications, Paused,
          Filled, and Closed recruitment stop new ordinary applications. Open to
          Interest accepts free interest messages before role bids open. Existing
          membership, an active duplicate application, a block, or an unverified
          email can also prevent submission.
        </p>,
      ],
      [
        "What Happens After I Apply?",
        <p>
          Your application appears in{" "}
          <Link to="/workspace/recruitment">Recruitment</Link>. The owner can
          review your examples, shortlist or decline, start a conversation, and
          propose terms. You can withdraw where the application still allows it.
          An invitation starts a conversation; it does not automatically add you
          to the team.
        </p>,
      ],
      [
        "What if an Offer Changes?",
        <p>
          Review the actual revision, including hybrid compensation and any
          conditions. A replacement revision needs fresh acceptance. Accepting
          the current revision records team membership. An accepted offer cannot
          be silently overwritten with new terms.
        </p>,
      ],
      [
        "How Do I Pause Recruitment?",
        <p>
          Open the project’s management settings and change Recruitment Status.
          Existing applications, invitations, offers, and memberships remain.
          Pausing closes new ordinary applications and updates the public
          listing and role controls.
        </p>,
      ],
    ],
  },
  {
    id: "work",
    title: "Communication and Working Together",
    items: [
      [
        "Where Are Conversations and Updates?",
        <p>
          <Link to="/alloy/messages" target="_blank" rel="noopener noreferrer" aria-label="Direct Messages in Alloy (Opens in a New Tab)">Direct Messages</Link> holds direct
          conversation chains between users and private conversations with system
          assistants, including chains with multiple participants. Hub and Room
          conversations are under Hubs. Open project, recruitment, and support
          conversations from their existing authorized contexts. Owners
          publish project updates and manage milestones from project management.
        </p>,
      ],
      [
        "What Should We Agree Before Work Starts?",
        <p>
          Confirm deliverables, hours, review, required tools and usage costs,
          access, compensation conditions, ownership, credit, portfolio use, and
          departure arrangements. Mentoring should name the support actually
          offered. Foundry records collaboration details; it does not replace
          independent advice or an agreement required for your work.
        </p>,
      ],
      [
        "Can I Share Private Attachments?",
        <p>
          Use the attachment control in the relevant workflow. Access follows
          that record’s permissions. Public evidence is visible with the public
          project. Remove references before deleting an attachment that is still
          in use; a downloaded copy cannot be recalled.
        </p>,
      ],
      [
        "What Does a Confirmed Contribution Mean?",
        <p>
          A collaborator confirms the particular contribution recorded against a
          project or deliverable. It does not verify every skill on the person’s
          profile. Use corrections or moderation if the record misrepresents the
          work.
        </p>,
      ],
    ],
  },
  {
    id: "costs",
    title: "Free Access and Payments",
    items: [
      [
        "What Can I Do for Free?",
        <p>
          Register without a card, browse projects and people, publish a
          prepared project, apply to openings, receive invitations, reply, and
          communicate within existing collaborations. Use free guides and work
          samples to prepare. Free includes 10 project bids per month; only successful
          new proposals use bids. Interest messages, invitations, replies and edits are free.
        </p>,
      ],
      [
        "What Happens to Uploads and Listings After a Downgrade?",
        <p>A lower plan starts when your current paid access ends. Additional uploads are blocked while over quota. <Link to="/workspace/files?retention=1">My Files</Link> shows your usage, new limit, exact 30-day deadline and scheduled uploads. Choose eligible files to keep within the allowance, download or delete files, or restore capacity. After the deadline, unselected eligible files are removed oldest first until usage fits. Required completed-sale deliveries and contract records remain protected separately. Excess paid listings become inactive; select which to retain. Existing orders and buyer access remain available.</p>,
      ],
      [
        "What Should I Check Before Paying?",
        <p>
          Review the total, renewal terms, deliverables and cancellation or
          refund conditions before confirming.{" "}
          <Link to="/pricing">Compare Plans and Fees</Link>. An accepted
          collaboration offer does not itself collect money or provide payment
          protection.
        </p>,
      ],
      [
        "Are Revenue Share and Future Employment Guaranteed?",
        <p>
          No. Inspect each arrangement’s conditions, calculation basis, and
          duration. Revenue share, profit share, equity, deferred cash,
          portfolio credit, and a possible future job are distinct from
          guaranteed cash. Discuss those conditions before accepting.
        </p>,
      ],
    ],
  },
  {
    id: "marketplace",
    title: "Marketplace",
    items: [
      [
        "How Do I Get a Product?",
        <p>
          Open <Link to="/marketplace">Marketplace</Link>, review the
          deliverables, license, compatibility, updates and refund policy, then
          add your selection to the cart. Each seller has a separate checkout.
          Free claims require an account and appear in{" "}
          <Link to="/workspace/library">Your Library</Link>.
        </p>,
      ],
      [
        "How Do I Publish a Product?",
        <p>
          Choose <Link to="/marketplace/sell">Start Selling</Link> and create a
          private storefront with a name and address. Complete identity
          verification and sign the separate Marketplace Seller Agreement.
          Create a draft, add previews and policies, then
          upload a usable release. Files stay private until file inspection passes.
          Inspection checks structure and available threat data; it does not guarantee safety. Preorders need an announced date within 180
          days and clearly describe the future deliverable.
        </p>,
      ],
      [
        "How Does Marketplace Membership Work?",
        <p>
          Foundry and Alloy share one membership, including paid-product capacity and Foundry platform fee. Free products do not count toward the paid-product limit. Existing seller subscriptions and published catalogs are preserved under their legacy terms. <Link to="/pricing#marketplace-plans">Compare memberships and fees</Link>.
        </p>,
      ],
      [
        "How Do Updates and Preorders Work?",
        <p>
          Your order preserves its license, update policy and refund terms. The
          library offers the latest covered release. A preorder is not charged
          until its promised usable product is available; cancel before charging
          from your order. Delays keep the agreed price and rights. A demo does
          not fulfil the full product.
        </p>,
      ],
      [
        "Where Do I Request Product Help or a Refund?",
        <p>
          Open the product or its order in{" "}
          <Link to="/workspace/library">Your Library</Link>, then choose Product
          Support to contact the seller. An unanswered ordinary request can
          escalate after seven calendar days. Fraud, safety, security and rights
          reports can go directly to Foundry. The selected refund policy and
          mandatory consumer rights apply; provider-pending refunds are not
          completed refunds.
        </p>,
      ],
      [
        "Who Can Manage a Storefront?",
        <p>
          One member owns the storefront and its payment recipient. Verified
          invited staff may manage products and support. Payment accounts,
          subscriptions, billing and financial refund decisions remain
          owner-only. Foundry does not split collaborator payouts.
        </p>,
      ],
    ],
  },
  {
    id: "identity-agreements",
    title: "Identity and Agreements",
    items: [["How Do Identity Verification and Signing Work?", <p>
      Open Account &amp; Sign-In to verify your identity with Didit. Review the
      privacy disclosure before submitting your ID, liveness, and face match.
      Review the commercial agreement, enter your verified full legal name,
      and select the consent checkbox to sign. Verification alone never signs
      an agreement. Download the current document and your historical signed
      copies from Agreements in Account &amp; Sign-In.
    </p>]],
  },
  {
    id: "privacy",
    title: "Privacy, Reports, and Support",
    items: [
      [
        "How Do I Change Visibility or Notifications?",
        <p>
          Use <Link to="/workspace/settings">Profile Settings</Link> for profile
          visibility and availability, and{" "}
          <Link to="/workspace/account">Account Settings</Link> for email
          notifications. Your content’s workflow also determines who
          can see an attachment, application, or conversation.
        </p>,
      ],
      [
        "How Do I Report or Block Someone?",
        <p>
          Use Report on the relevant project or profile. Describe the concern
          and include its context. Block is available on a person’s profile and
          can be undone in Settings. Reports receive moderator review; they do
          not guarantee a particular enforcement outcome. See the{" "}
          <Link to="/guidelines">Community Guidelines</Link>.
        </p>,
      ],
      [
        "How Do I Request Account Closure or My Data?",
        <p>
          Email {contact} from your account address where possible, with your
          handle and whether you need access, correction, export, deletion, or
          account closure. Requests are handled manually and may require
          ownership confirmation. See the{" "}
          <Link to="/privacy#retention">Privacy Policy</Link> for retention and
          shared records.
        </p>,
      ],
      [
        "How Do I Contact Support?",
        <p>
          Email {contact}. Include the relevant page, what you were trying to
          do, and any visible error. Never include passwords, recovery tokens,
          payment credentials, or unnecessary identity documents.
        </p>,
      ],
    ],
  },
];
