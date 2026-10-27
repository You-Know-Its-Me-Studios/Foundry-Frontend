import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PageHead } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { useExpansion } from "../app/expansion";
import { isDemoSite, isDemoMode } from "../services/api";
import { policyClient } from "../services/policies";
import type { PolicySection } from "../domain/policies";
import {
  POLICY_TITLES,
  COMMERCIAL_ACCESS_TITLE,
  policyDate,
  type PolicyKind,
} from "../domain/policies";
const contact = (
  <a href="mailto:youknowitsmestudios@gmail.com">
    youknowitsmestudios@gmail.com
  </a>
);
type Section = { id: string; title: string; body: ReactNode };
type PageCopy = { title: string; intro: string; sections: Section[] };
const pages: Record<string, PageCopy> = {
  about: {
    title: "About Foundry",
    intro:
      "Foundry is a professional community for people making software, games, and other digital work with AI.",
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
              for a bounded role. Potential cofounders can discuss a longer
              commitment. Crews and studios can bring people together across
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
      "Start with the work you can show and the collaboration you need. Foundry supports people looking for contributors and people looking for a project to join.",
    sections: [
      {
        id: "choose",
        title: "Choose Where to Start",
        body: (
          <p>
            You can collaborate, recruit, learn, buy or sell with the same
            account. <Link to="/learning">Learning</Link> has guides for your
            first project and work sample.{" "}
            <Link to="/marketplace">Marketplace</Link> offers products with
            clear delivery and license terms. Your workspace adds management
            areas as you use them.
          </p>
        ),
      },

      {
        id: "prepare",
        title: "Prepare a Project People Can Evaluate",
        body: (
          <>
            <p>
              Create a project draft with a clear purpose, current stage, and
              next milestone. Add meaningful evidence: a prototype, walkthrough,
              implemented interface, completed assets, or substantive design or
              technical preparation. A title and cover image are not enough to
              recruit.
            </p>
            <p>
              Explain what is complete, how AI is used, and who reviews its
              output. You can save an incomplete draft and return before
              publishing.
            </p>
            <Link className="text-link" to="/projects/new">
              Start a Project
            </Link>
          </>
        ),
      },
      {
        id: "define",
        title: "Describe the Contribution",
        body: (
          <>
            <p>
              Add roles with responsibilities, disciplines, weekly hours or a
              flexible arrangement, expected duration, and deliverables. State
              the current compensation and any conditions separately from
              possibilities such as future funding or employment.
            </p>
            <p>
              Include the working setup, first useful contribution, milestone,
              and mentoring support where relevant. Choose whether to accept
              open applications or invitations, and keep recruitment status
              current.
            </p>
          </>
        ),
      },
      {
        id: "find",
        title: "Find and Review People",
        body: (
          <>
            <p>
              Search people by discipline, skills, tools, availability,
              interests, and acceptable arrangements. Read their work examples
              and their actual contribution to team projects. Check working
              windows and commitment before inviting someone.
            </p>
            <p>
              A proactive introduction to a new person uses the allowance shown
              before sending. Replies, applications, and existing collaboration
              conversations remain free. Use recruitment screening questions to
              compare the evidence relevant to your role.
            </p>
            <Link className="text-link" to="/people">
              Find Collaborators
            </Link>
          </>
        ),
      },
      {
        id: "profile",
        title: "Show What You Can Contribute",
        body: (
          <>
            <p>
              Build a profile with disciplines, tools, experience, and selected
              work. Describe your role in shipped team projects and, where
              useful, what AI handled, what you handled, and how you verified
              the result.
            </p>
            <p>
              Set your available hours, working preferences, and What I’m Open
              To selections. These can be acceptable alternatives; choosing paid
              work and equity does not require every opportunity to provide
              both.
            </p>
            <Link className="text-link" to="/workspace/settings">
              Edit Your Profile
            </Link>
          </>
        ),
      },
      {
        id: "apply",
        title: "Choose a Project and Apply",
        body: (
          <>
            <p>
              Filter projects, inspect their evidence and progress, and open a
              role to review its responsibilities and terms. Apply with a
              relevant explanation, work examples, and your availability. You
              will need a signed-in account and verified email.
            </p>
            <p>
              Track the application in Recruitment. An owner can shortlist,
              decline, begin a conversation, or propose explicit terms.
              Invitations begin a discussion; they do not add you to a team
              automatically.
            </p>
            <Link className="text-link" to="/projects">
              Explore Projects
            </Link>
          </>
        ),
      },
      {
        id: "agreement",
        title: "Agree Before Beginning",
        body: (
          <>
            <p>
              Resolve scope, hours, access, review, ownership, portfolio use,
              credit, and departure arrangements in the project conversation.
              Review each component of hybrid compensation, including conditions
              attached to shares, equity, or deferred cash.
            </p>
            <p>
              Accepting the current offer revision adds the contributor to the
              team and records that revision. Changes proposed before acceptance
              require another review. A role advertising cash does not mean
              Foundry has collected or guaranteed payment.
            </p>
          </>
        ),
      },
      {
        id: "progress",
        title: "Keep the Collaboration Current",
        body: (
          <>
            <p>
              Owners can publish updates and manage milestones. Members can
              record contributions and request collaborator confirmation. When
              work ships, pauses, or ends, a wrap-up can preserve outcomes,
              lessons, and credit.
            </p>
            <p>
              Hivecoding is collaborative development with AI. People still own
              the decisions, review, permissions, and commitments that make it
              workable.
            </p>
            <Link className="text-link" to="/workspace">
              Open Your Workspace
            </Link>
          </>
        ),
      },
    ],
  },
  guidelines: {
    title: "Community Guidelines",
    intro:
      "These standards apply to profiles, projects, applications, Learning, conversations, and Foundry’s Discord community.",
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
              and a bounded need. Keep stage, open roles, availability, and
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
              Foundry’s website or connected Discord community, do not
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
        id: "discord",
        title: "Use Discord for the Right Part of the Conversation",
        body: (
          <>
            <p>
              Discussion, demonstrations, and discovery are welcome in the
              configured Foundry server. Paid-service offers and requests must
              link through the relevant Foundry listing. Use its actual
              application, scope, delivery, and purchase controls where
              available. Do not claim Foundry payment protection or ask for
              sensitive payment credentials in chat.
            </p>
            <p>
              Only the bot or staff create paid-opportunity listing posts and
              threads. Eligible Agreement Signed members can discuss them in
              threads. Complete membership screening before receiving access. Do
              not use unsolicited DMs or payment-diversion pitches to bypass the
              community’s listing process.
            </p>
            <p>
              The bot cannot inspect member-to-member DMs. You can voluntarily
              provide a message link and relevant evidence in a private report.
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
              Use Report on the relevant project or profile. For server
              concerns, use Private Discord Report in Account Settings or
              /foundry report in the configured server. Include the relevant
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
              Discord server, and suspension or permanent deactivation of the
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
const faq: { id: string; title: string; items: [string, ReactNode][] }[] = [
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
          Use <Link to="/forgot-password">Reset Password</Link> for an email
          account, or sign in with your connected Google or GitHub account. Link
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
          Provide a concrete brief, work already completed, a next milestone,
          and substantive evidence: a prototype, walkthrough, implemented
          interface, completed assets, or technical/design preparation. A cover
          image alone does not qualify. Research and planning projects still
          need preparation and a specific contributor need.
        </p>,
      ],
      [
        "Can I Save an Unfinished Project?",
        <p>
          Yes. <Link to="/projects/new">Create a draft</Link>, save it, and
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
          Interest accepts introductions instead of role applications. Existing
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
          <Link to="/workspace/messages">Messages</Link> holds project and
          recruitment conversations. Only participants can read a thread. Owners
          publish project updates and manage milestones from project management;
          followed project updates appear in{" "}
          <Link to="/workspace/updates">Following</Link>.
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
          samples to prepare. New proactive introductions use the allowance
          shown before sending.
        </p>,
      ],
      [
        "What Should I Check Before Paying?",
        <p>
          Review the total, renewal terms, deliverables and cancellation or
          refund conditions before confirming.{" "}
          <Link to="/pricing">Compare plans and fees</Link>. An accepted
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
          Discord is optional. Create a draft, add previews and policies, then
          upload a usable release. Files stay quarantined until validation and
          malware scanning pass. Preorders need an announced date within 180
          days and clearly describe the future deliverable.
        </p>,
      ],
      [
        "What Are the Seller Plans?",
        <p>
          Standard has no listing fee, unlimited paid releases and 10%
          commission. Paid Marketplace plans reduce commission to 5% while
          active. Their annual paid-release allowances and extra slots are
          separate from monthly billing and Foundry Plus.{" "}
          <Link to="/pricing#marketplace-plans">Compare Seller Plans</Link>.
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
    id: "discord",
    title: "Discord",
    items: [
      [
        "How Do I Connect Discord?",
        <p>
          Sign in and open <Link to="/workspace/account">Account Settings</Link>
          , then Connect Discord. Authorize account linking and joining the
          server. Complete Discord’s Onboarding and rules screening.
        </p>,
      ],
      [
        "Which Discord Access Can I Choose?",
        <p>
          Continue Without Signing gives an eligible, screened member Foundry
          Linked for public channels, without identity verification. Verify your
          identity with Didit, then review and electronically sign the{" "}
          <Link to="/commercial-access-agreement">
            {COMMERCIAL_ACCESS_TITLE}
          </Link>{" "}
          to also receive Agreement Signed for paid-opportunities and
          find-collaborators. You can sign later in Account Settings. Genuine
          unpaid collaboration remains free. Verification alone does not sign
          the agreement.
        </p>,
      ],
      [
        "How Do Identity Verification and Signing Work?",
        <p>
          In Account & Sign-In, enter your full legal name, review the privacy
          disclosure, and complete Didit’s hosted ID, liveness, face-match, and
          device/IP checks. Correct a name mismatch before signing. Review and
          download the current agreement, select its electronic-signature
          consent checkbox, then choose Sign Agreement. Your private signed copy
          and receipt remain in Account Settings, including after disconnecting
          Discord. Your verified identity is shared across Foundry; Marketplace
          selling does not require Discord. The page updates when verification
          completes. Signing remains a separate action for each agreement. Do
          not email ID photographs or selfies; use the support contact for a
          name review.
        </p>,
      ],
      [
        "Why Is a Discord Role Still Pending?",
        <p>
          Account Settings shows membership, screening, and role-sync status.
          Complete screening in Discord; access updates automatically. Use Retry
          Joining after a failed server join. Commercial suspensions require
          staff review and remain in place after reconnecting.
        </p>,
      ],
      [
        "How Do Paid Listings Reach Discord?",
        <p>
          An eligible owner can use Share to Discord on a public, published
          cash-paid opening. The bot maintains one listing card and discussion
          thread. Private, unpublished, and demo listings are excluded.
          Discussion can happen there; applications and formal scope should use
          the linked Foundry page. Listing terms must accurately reflect the
          available purchase workflow.
        </p>,
      ],
      [
        "How Do I Report a Discord Concern?",
        <p>
          Use /foundry report in the configured server or Private Discord Report
          in Account Settings. Reports go to staff. Include a relevant message
          link and only evidence you choose to share. The bot cannot read
          private member-to-member DMs.
        </p>,
      ],
    ],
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
          notifications and Discord. Your content’s workflow also determines who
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
function SectionList({
  sections,
  nested = false,
}: {
  sections: Section[];
  nested?: boolean;
}) {
  return (
    <div className="prose-sections">
      {sections.map((s, i) => (
        <section key={s.id} id={s.id}>
          <span className="section-number" aria-hidden="true">
            {String(i + 1).padStart(2, "0")}
          </span>
          <div>
            {nested ? (
              <h3>{s.title}</h3>
            ) : (
              <h2>
                {s.title === "Foundry and These Terms"
                  ? "About These Terms"
                  : s.title}
              </h2>
            )}
            {s.body}
          </div>
        </section>
      ))}
    </div>
  );
}
function Contents({ sections }: { sections: { id: string; title: string }[] }) {
  return (
    <nav className="information-contents" aria-label="On This Page">
      {sections.map((s) => (
        <a key={s.id} href={`#${s.id}`}>
          {s.title === "Foundry and These Terms"
            ? "About These Terms"
            : s.title}
        </a>
      ))}
    </nav>
  );
}
function orderedPolicySections(kind: PolicyKind, sections: PolicySection[]) {
  if (kind === "commercial-access") return sections;
  const result = sections.filter((s) => s.id !== "marketplace"),
    marketplace = sections.find((s) => s.id === "marketplace");
  if (marketplace) {
    const anchor = result.findIndex(
      (s) => s.id === (kind === "terms" ? "commercial" : "payments"),
    );
    result.splice(anchor < 0 ? result.length : anchor + 1, 0, marketplace);
  }
  return result;
}
function PolicyPage({ kind }: { kind: PolicyKind }) {
  const [params] = useSearchParams(),
    version = params.get("version") || undefined,
    state = useExpansion(`policy:${kind}:${version}`, () =>
      policyClient.get(kind, version),
    );
  const p = state.data;
  return (
    <div className="container prose-page section">
      <PageHead title={POLICY_TITLES[kind]} />
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {p && (
          <>
            <p className="policy-version">
              Effective {policyDate(p.effectiveAt)} · Version{" "}
              {p.publicVersion || p.version}
            </p>
            <Contents sections={orderedPolicySections(kind, p.sections)} />
            <SectionList
              sections={orderedPolicySections(kind, p.sections).map(
                (s: PolicySection) => ({
                  ...s,
                  body: s.paragraphs.map((text, i) => (
                    <p key={i}>
                      {text.includes(p.operator.contact)
                        ? text.split(p.operator.contact).map((part, j, all) => (
                            <span key={j}>
                              {part}
                              {j < all.length - 1 && (
                                <a href={`mailto:${p.operator.contact}`}>
                                  {p.operator.contact}
                                </a>
                              )}
                            </span>
                          ))
                        : text}
                    </p>
                  )),
                }),
              )}
            />
            <div className="actions">
              <Link
                className="text-link"
                to={kind === "terms" ? "/privacy" : "/terms"}
              >
                {kind === "terms" ? "Privacy Policy" : "Terms of Service"}
              </Link>
              <Link className="text-link" to="/guidelines">
                Community Guidelines
              </Link>
              <Link className="text-link" to="/marketplace/seller-agreement">
                Marketplace Seller Agreement
              </Link>
              {kind !== "commercial-access" && (
                <Link className="text-link" to="/commercial-access-agreement">
                  {COMMERCIAL_ACCESS_TITLE}
                </Link>
              )}
              {kind === "commercial-access" && (
                <Link className="text-link" to="/privacy">
                  Privacy Policy
                </Link>
              )}
              <Link className="text-link" to="/help">
                Help & FAQ
              </Link>
            </div>
          </>
        )}
      </DataState>
    </div>
  );
}
function HelpPage() {
  return (
    <div className="container prose-page section">
      <PageHead
        title="Help & FAQ"
        body="Practical answers for accounts, recruitment, collaboration, and support."
      />
      <Contents
        sections={faq.filter((group) => !isDemoSite || group.id !== "discord")}
      />
      {isDemoSite && (
        <aside className="demo-note">
          <strong>Demo Environment</strong>
          <p>
            Sample personas share a separate dataset. Recruitment, messages,
            purchases and payouts are simulations. Discord is unavailable here.
            Do not enter private information.{" "}
            <Link to="/preview">Preview Controls</Link>
          </p>
        </aside>
      )}
      <div className="faq-list">
        {faq
          .filter((group) => !isDemoSite || group.id !== "discord")
          .map((group) => (
            <section id={group.id} key={group.id}>
              <h2>{group.title}</h2>
              {group.items.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  {a}
                </details>
              ))}
            </section>
          ))}
      </div>
      <div className="actions">
        <Link className="button subtle" to="/how-it-works">
          How It Works
        </Link>
        <a className="text-link" href="mailto:youknowitsmestudios@gmail.com">
          Contact Support
        </a>
      </div>
    </div>
  );
}
export function LiveInformation({ page }: { page: string }) {
  if (page === "commercial-access-agreement")
    return <PolicyPage kind="commercial-access" />;
  if (page === "terms" || page === "privacy") return <PolicyPage kind={page} />;
  if (page === "help") return <HelpPage />;
  const c = pages[page] || pages.about;
  if (!isDemoMode && page === "how-it-works") {
    const groups = [
      {
        id: "creators",
        title: "For Project Creators",
        sections: c.sections.filter((s) =>
          ["prepare", "define", "find"].includes(s.id),
        ),
      },
      {
        id: "contributors",
        title: "For Contributors",
        sections: c.sections.filter((s) => ["profile", "apply"].includes(s.id)),
      },
      {
        id: "collaboration",
        title: "Once You Agree to Work Together",
        sections: c.sections.filter((s) =>
          ["agreement", "progress"].includes(s.id),
        ),
      },
    ];
    return (
      <div className="container prose-page section">
        <PageHead title={c.title} body={c.intro} />
        <Contents sections={groups} />
        <SectionList sections={c.sections.filter((s) => s.id === "choose")} />
        {groups.map((group) => (
          <section className="how-it-works-path" id={group.id} key={group.id}>
            <h2>{group.title}</h2>
            <SectionList sections={group.sections} nested />
          </section>
        ))}
      </div>
    );
  }
  return (
    <div className="container prose-page section">
      <PageHead title={c.title} body={c.intro} />
      <Contents sections={c.sections} />
      <SectionList sections={c.sections} />
      <div className="actions">
        <Link className="button" to="/projects">
          Explore Projects
        </Link>
        <Link className="text-link" to="/people">
          Find Collaborators
        </Link>
      </div>
    </div>
  );
}
