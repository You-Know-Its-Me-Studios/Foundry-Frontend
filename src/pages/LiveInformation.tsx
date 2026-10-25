import { Link } from "react-router-dom";
import { PageHead } from "../components/ui";
import { isDemoSite } from "../services/api";
type Content = { title: string; intro: string; sections: [string, string][] };
const copy: Record<string, Content> = {
  "how-it-works": {
    title: "How It Works",
    intro:
      "Foundry connects people developing software and games with AI. Hivecoding describes that shared way of working: people coordinate the project, use AI where it helps, and review the result.",
    sections: [
      [
        "Start with the Work",
        "A recruiting project needs evidence of meaningful preparation: a prototype, walkthrough, implemented interface, completed assets, or substantial technical design.",
      ],
      [
        "Choose a Role",
        "Review responsibilities, weekly hours, compensation, and the next milestone. Apply with relevant examples or respond to an invitation.",
      ],
      [
        "Agree on the Arrangement",
        "Use the project conversation to resolve scope and availability. The owner proposes explicit terms. An invitation opens a conversation; accepting the latest offer revision creates team membership.",
      ],
      [
        "Keep Progress Visible",
        "Publish updates and track milestones. The same account can manage projects and contribute to other teams.",
      ],
    ],
  },
  about: {
    title: "About Foundry",
    intro:
      "Foundry helps people developing software and games with AI find collaborators and agree on the work.",
    sections: [
      [
        "Contributions Beyond Code",
        "Projects need programming, design, art, audio, writing, evaluation, production, and other disciplines. Profiles show relevant experience and work examples.",
      ],
      [
        "Responsibility Stays with People",
        "Project owners define the scope, review AI output, check asset rights, and decide whether the work is ready.",
      ],
    ],
  },
  terms: {
    title: "Terms Draft",
    intro: "These terms remain a draft pending operator and legal review.",
    sections: [
      [
        "Your Content",
        "Only publish work you have permission to share. Describe your contribution and disclose material AI assistance.",
      ],
      [
        "Collaboration Arrangements",
        "Roles and accepted offer revisions record collaboration terms. Live purchases remain disabled until financial setup and policies are approved. Foundry does not provide legal advice or electronically sign contracts.",
      ],
      [
        "Community Standards",
        "Follow the Community Guidelines. Reports may lead to listings being hidden after moderator review.",
      ],
      [
        "Outstanding Policy Decisions",
        "The operator, governing jurisdiction, dispute procedures, and account retention policy still need to be published.",
      ],
    ],
  },
  privacy: {
    title: "Privacy Draft",
    intro:
      "This draft describes the implemented service. Operator contact details and retention policies remain to be finalized.",
    sections: [
      [
        "Accounts and Profiles",
        "Account emails and password hashes are stored separately from profiles. Google and GitHub provide identity details when you choose those methods. Provider access tokens are not retained.",
      ],
      [
        "Project and Conversation Data",
        "Projects, recruitment records, messages, and settings are stored in MongoDB. Only participants can read conversations. Profile visibility and evidence permissions restrict access.",
      ],
      [
        "Uploads",
        "Uploads are stored in a private Cloudflare R2 bucket. Temporary links grant access to authorized viewers. Remove references before deleting an attachment.",
      ],
      [
        "Sessions and Email",
        "An HTTP-only cookie maintains your session. Resend processes verification, password recovery, and enabled notification emails. Email preferences are available in Account Settings.",
      ],
      [
        "Policy Review",
        "Operator contact details, retention periods, and an account data request process still require approval before general availability.",
      ],
    ],
  },
  guidelines: {
    title: "Community Guidelines",
    intro: "Represent your work accurately and respect collaborators.",
    sections: [
      [
        "Show Your Actual Contribution",
        "Describe what you made, identify AI assistance, and share evidence you have permission to publish. Self-reported experience is not independently verified.",
      ],
      [
        "State the Terms",
        "Keep compensation, conditions, responsibilities, and trial scope explicit. Proposed future employment is not an existing job offer.",
      ],
      [
        "Respect Working Boundaries",
        "Keep feedback specific. Harassment, discrimination, spam, and pressure to work outside agreed terms are grounds for a report.",
      ],
      [
        "Handle Access and Credit Deliberately",
        "Use only the access a contribution requires. Agree on ownership, portfolio permissions, credit, and handover.",
      ],
      [
        "Report a Concern",
        "Choose Report on a project or profile. You can block a person from their profile and undo a block in Settings.",
      ],
    ],
  },
  help: {
    title: "Help & FAQ",
    intro: "",
    sections: [
      [
        "Demo Data",
        isDemoSite ? "This site uses fictional personas and a separate demo dataset. Recruitment, messages, purchases and payouts are simulations. Use Preview to switch personas or reset the demo." : "The separate demo at demo.joinfoundry.xyz has fictional projects and working simulations. Live accounts, projects, messages and purchases stay separate.",
      ],
      [
        "What Counts as Project Groundwork?",
        "A public artifact with enough detail to inspect, such as a prototype, walkthrough, implemented interface, completed assets, or substantive technical work. A cover image alone does not qualify.",
      ],
      [
        "Why Can’t I Apply?",
        "Applications close during review, paused or ended recruitment, and for Invite Only projects. A closed role, existing membership, or a block also prevents applying. Verify your email before applying.",
      ],
      [
        "Does an Invitation Join the Team?",
        "An invitation opens a conversation. Membership follows acceptance of the latest explicit offer revision.",
      ],
      [
        "What if Terms Change?",
        "A new offer revision requires fresh acceptance. Previous revisions remain available. Accepted offers cannot be silently revised.",
      ],
      [
        "Where Are Attachments Shared?",
        "Only authorized viewers can retrieve private attachments. A public evidence artifact can be viewed with its project.",
      ],
      [
        "How Do I Recover My Account?",
        "Request a password reset from Sign In. If you use Google or GitHub, you can sign in with that provider.",
      ],
      [
        "How Do I Report a Problem?",
        "Choose Report on the relevant project or profile and describe the concern for moderator review.",
      ],
    ],
  },
};
export function LiveInformation({ page }: { page: string }) {
  const c = copy[page] || copy.help;
  return (
    <div className="container prose-page section">
      <PageHead
        title={c.title}
        eyebrow={
          page === "terms" || page === "privacy"
            ? "Draft for Review"
            : undefined
        }
        body={c.intro}
      />
      <div className="prose-sections">
        {c.sections.map(([title, body], i) => (
          <section key={title} id={title.toLowerCase().replaceAll(" ", "-")}>
            <span className="section-number">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <h2>{title}</h2>
              <p>{body}</p>
            </div>
          </section>
        ))}
      </div>
      <div className="actions">
        <Link className="button" to="/projects">
          Explore Projects
        </Link>
        <Link className="text-link" to="/workspace/account">
          Account Settings
        </Link>
      </div>
    </div>
  );
}
