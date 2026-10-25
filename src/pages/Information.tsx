import { isLocalMockMode } from "../services/api";
import { LiveInformation } from "./LiveInformation";
import { uiLabel } from "../domain/labels";
import { controlLabel } from "../components/ui";
import { Link, useParams } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { PageHead } from "../components/ui";
const content: Record<
  string,
  {
    eyebrow: string;
    title: string;
    intro: string;
    sections: { title: string; body: string }[];
  }
> = {
  "how-it-works": {
    eyebrow: "HOW FOUNDRY WORKS",
    title: "How It Works",
    intro:
      "Foundry connects people developing software and games with AI. Hivecoding is a useful term for that shared way of working: people coordinate the project, use AI where it helps, and remain responsible for the result.",
    sections: [
      {
        title: "Start with the work that exists",
        body: "Explore a project’s evidence, current stage and latest update. A recruiting project needs meaningful groundwork, such as an implemented interface, prototype or substantial technical design. A cover image and a pitch do not meet that requirement.",
      },
      {
        title: "Choose a contribution you can own",
        body: "Each role describes the responsibility, hours, duration and review process. Compensation belongs to that role. Cash, shares, equity, deferred payments and unpaid contributions are shown separately, including conditions that affect whether compensation is received.",
      },
      {
        title: "Talk through the arrangement",
        body: "Apply with relevant examples or respond to an owner’s invitation. Use the project conversation to resolve scope and availability. An invitation opens a conversation; it does not make you a team member. If a trial is useful, its scope, duration and compensation should be written down first.",
      },
      {
        title: "Review the actual offer",
        body: "The owner proposes explicit terms, including credit, ownership, access and departure. Every edit creates a new offer revision. You join after accepting the current revision; an earlier revision cannot be accepted after it changes. This local concept records that decision without creating a legal agreement.",
      },
      {
        title: "Keep progress visible",
        body: "Project owners publish updates and track milestones. Contributors can follow projects before joining. The same account can manage its own projects while contributing to someone else’s.",
      },
    ],
  },
  about: {
    eyebrow: "ABOUT FOUNDRY",
    title: "About Foundry",
    intro:
      "A promising idea leaves a lot unanswered. Foundry is a concept for making the work, responsibilities and expectations visible before people decide to collaborate.",
    sections: [
      {
        title: "Software and games first",
        body: "The initial focus is AI-led software and game development. That includes programming, design, art, animation, writing, audio, QA, production and the coordination of AI workflows. A person’s contribution matters more than whether they write code.",
      },
      {
        title: "Responsibility stays with people",
        body: "AI can help a team implement, explore and test. Someone still owns the scope, reviews the output, checks asset rights and decides whether the work is ready. Projects describe those responsibilities so collaborators can judge the workflow.",
      },
      {
        title: "A frontend concept you can explore",
        body: "Every person and project in this preview is sample data. Actions update browser-local records so a recruitment journey can be explored from both perspectives. This is not a live marketplace, and no company, customer, partnership or payout claim is implied.",
      },
    ],
  },
  guidelines: {
    eyebrow: "COMMUNITY GUIDELINES",
    title: "Community Guidelines",
    intro:
      "These draft guidelines describe the behavior Foundry is designed to support. Use the reporting flow when a listing or interaction raises a specific concern.",
    sections: [
      {
        title: "Represent the work honestly",
        body: "Show progress you can explain. Identify generated assets, outside sources and limitations. Do not present mood imagery as a shipped product, claim another contributor’s work, or imply that a sample or proposed credential has been verified.",
      },
      {
        title: "State the terms before the work",
        body: "Keep compensation categories explicit. Define deductions and conditions for shares or deferred cash. Write down trial scope and compensation before requesting a trial. Never describe contingent compensation as guaranteed cash.",
      },
      {
        title: "Respect people’s working boundaries",
        body: "Ask before scheduling calls outside someone’s stated availability. Keep feedback specific to the work. Harassment, discrimination, spam and pressure to provide unpaid work outside agreed terms are grounds for a report.",
      },
      {
        title: "Handle access and credit deliberately",
        body: "Use only the access a contribution requires. Record ownership and portfolio permissions, acknowledge contributors, and make departure and handover expectations clear. Do not upload private project material to AI services without the team’s agreement.",
      },
      {
        title: "Report with enough context",
        body: "Use “Report listing” or “Report profile” and describe what should be inspected. You can also block a person. In this preview, a moderator persona can dismiss the report or hide the listing; all outcomes remain local.",
      },
    ],
  },
  terms: {
    eyebrow: "PROTOTYPE DRAFT · NOT PRODUCTION TERMS",
    title: "Terms Draft",
    intro:
      "This page is a product draft for the Foundry concept. It is not a production contract or legal advice, and it does not identify a legal operating entity.",
    sections: [
      {
        title: "Local demonstration only",
        body: "Foundry currently provides a frontend simulation with fictional content. Session entry, applications, offers, acceptances and messages are stored in your browser. They do not establish a real account, deliver messages to another person, make payments or sign an agreement.",
      },
      {
        title: "Proposed collaboration records",
        body: "Role and offer terms show the kind of information a collaboration should discuss. Recorded acceptance in this preview only changes sample membership state. Participants would need appropriate independent advice and a real agreement before relying on those terms outside this demonstration.",
      },
      {
        title: "Sample content and uploads",
        body: "Use fictional or non-sensitive details. Only upload material you have permission to use. Supplied artwork and licensed environment references are used to illustrate the local concept; they are not evidence of real products or partnerships.",
      },
      {
        title: "Before a production release",
        body: "A live service would need an identified operator, jurisdiction-appropriate terms, actual account and moderation procedures, and clear handling of rights, disputes and termination. Those decisions have not been made by this prototype.",
      },
    ],
  },
  privacy: {
    eyebrow: "PROTOTYPE DRAFT · LOCAL STORAGE",
    title: "Privacy Draft",
    intro:
      "This describes the implemented local concept. It is not a production privacy policy or a promise about a future hosted service.",
    sections: [
      {
        title: "Browser-local records",
        body: "The mock adapter uses IndexedDB for profiles, projects, recruitment records, conversations, preferences and uploaded blobs. The active persona is stored separately from project data. Reloading retains changes in this browser profile.",
      },
      {
        title: "No real authentication",
        body: "Demo personas are sample sessions. There are no passwords, OAuth tokens or real identity verification. Do not enter private account details or sensitive personal information. No email is sent and no payment is processed.",
      },
      {
        title: "Visibility in the demonstration",
        body: "Public and member-only profile settings change the mock read views. Private evidence is omitted from public project views. These browser-side checks demonstrate intended behavior; they are not production authorization or protection against someone with access to your browser storage.",
      },
      {
        title: "Remove local changes",
        body: "The Preview area includes a confirmed reset that restores the sample data and removes local attachments. Clearing this site’s storage in the browser also removes the local records. Storage availability and browser cleanup policies can affect persistence.",
      },
      {
        title: "A future live service",
        body: "Real data collection, retention, processors, account rights, security measures and contact details would need a separate published policy once the actual implementation and operator are known. This draft does not invent them.",
      },
    ],
  },
};
export function Information({ page }: { page: string }) {
  if (!isLocalMockMode) return <LiveInformation page={page} />;
  const c = content[page];
  return (
    <div className="container prose-page section">
      <PageHead eyebrow={c.eyebrow} title={c.title} body={c.intro} />
      <div className="prose-sections">
        {c.sections.map((s, i) => (
          <section key={s.title}>
            <span className="section-number">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <h2>{uiLabel(s.title)}</h2>
              <p>{s.body}</p>
            </div>
          </section>
        ))}
      </div>
      <div className="actions">
        <Link className="button" to="/projects">
          Explore Projects <ArrowRight size={17} />
        </Link>
        <Link
          className="text-link"
          to={page === "guidelines" ? "/help" : "/people"}
        >
          {controlLabel(
            page === "guidelines" ? "Help & FAQ" : "Find collaborators",
          )}
          <ArrowRight size={17} />
        </Link>
      </div>
    </div>
  );
}
export function Help() {
  if (!isLocalMockMode) return <LiveInformation page="help" />;
  const questions = [
    [
      "What counts as project groundwork?",
      "A public artifact with enough detail to inspect: a prototype, walkthrough, implemented interface, completed assets or substantive technical/design work. In this preview you provide a link or local attachment and a description. The checklist checks completeness; it does not independently authenticate an artifact.",
    ],
    [
      "Can I own a project and contribute elsewhere?",
      "Yes. Your workspace has owned and joined projects. Recruitment shows both incoming and outgoing activity, and the same profile can be used for either path.",
    ],
    [
      "How is compensation shown?",
      "Per role and per offer revision. A project’s funding source is separate from compensation. Cash has an amount, rate basis and schedule. Shares, equity and deferred cash include their own definitions and conditions. Hybrid offers keep each part visible.",
    ],
    [
      "Does accepting an invitation join the team?",
      "No. It opens a conversation about the role. An explicit offer and acceptance of its current revision are required for membership.",
    ],
    [
      "What if offer terms change?",
      "The owner sends a new revision. Previous revisions remain readable, and acceptance must refer to the latest revision. Once an offer is accepted, it cannot be silently revised.",
    ],
    [
      "Why can’t I apply to a role?",
      "Applications close during review, paused or ended recruitment, and for Invite Only projects. A closed role, existing membership or a block also prevents applying.",
    ],
    [
      "Where do messages and uploads go?",
      "They stay in this browser’s IndexedDB. Switch personas in the Preview area to inspect the other side of a conversation. There are no automatic replies or external deliveries.",
    ],
    [
      "How do I recover from a simulated error?",
      "A targeted failure is consumed before any data changes. Your form input stays in place, so retry the same action. Open Preview to clear an armed error or change mock latency.",
    ],
    [
      "How do I report a problem?",
      "Open a project or profile and choose its Report action. Describe the concern. The moderator persona can review the local queue and record a decision. Block controls are available on a profile and can be undone in Settings.",
    ],
    [
      "How do I start again?",
      "Open Preview and choose Reset demo data. After confirmation, all local changes and attachments are removed and the original sample data returns.",
    ],
  ];
  return (
    <div className="container prose-page section">
      <PageHead
        eyebrow="HELP & FAQ"
        title="Help & FAQ"
        body="Answers about the collaboration flow and the limits of this local concept."
      />
      <div className="faq-list">
        {questions.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
      <div className="actions">
        <Link className="button subtle" to="/how-it-works">
          How It Works
        </Link>
        <Link className="text-link" to="/preview">
          Preview Controls <ArrowRight size={17} />
        </Link>
      </div>
    </div>
  );
}
