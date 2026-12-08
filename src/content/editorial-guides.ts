import type { EditorialPath } from "../domain/editorial-paths.ts";

export interface EditorialGuideDocument {
  title: string;
  description: string;
  publishedAt?: string;
  updatedAt?: string;
  sections: { heading: string; paragraphs: string[]; example?: string }[];
  links: { label: string; href: string }[];
  sources?: { label: string; href: string }[];
}

/** Authored public guidance, separate from creator resources and paid courses. */
export const editorialGuides: Record<EditorialPath, EditorialGuideDocument> = {
  "/learning/screening-game": {
    title: "How to Screen Game Development Collaborators",
    description: "Evaluate an indie game collaborator's playable work, contribution, availability, review habits, and expectations before committing to a shared project.",
    publishedAt: "2026-11-15T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    sections: [
      { heading: "Start with a contribution you can evaluate", paragraphs: [
        "Before looking for an indie game development team, describe the next piece of work. A broad request for a programmer or artist is difficult to assess. A request for a controller-ready pause menu, a short animation set, or a lighting pass on one existing scene gives both people something concrete to discuss.",
        "Ask for samples that match the task, like a playable build, code snippet, art breakdown, design note, or recording. Ask what they built themselves versus what came from teammates, store assets, or AI. A polished finished game does not tell you who solved the problem you need help with."
      ] },
      { heading: "Walk through the work together", paragraphs: [
        "Ask the collaborator to walk through a decision they made, a trade-off or bug they ran into, and something they changed after feedback. The goal is to see how they work. A list of tools or a spotless portfolio tells you little about that.",
        "For AI-assisted work, ask what the tool wrote, what they reviewed or edited, and what they tested. A good answer explains how the generated output made it into the final build and what still needs work. Do not ask anyone to share private client files or confidential code."
      ], example: "For an inventory interface, ask: How does selection move between slots? What happens when an item disappears while selected? Which behavior did you check with a controller, and which is still a known gap?" },
      { heading: "Discuss capacity and collaboration habits", paragraphs: [
        "Talk about weekly availability, time zones, communication preferences, and the expected response window for a blocker. A strong contributor with two hours available is not a fit for a plan that assumes daily live meetings. State which decisions need a meeting and which can be reviewed asynchronously.",
        "Agree on who reviews the work and what they need to see. A screenshot works for an early layout check, while gameplay or UI changes usually need a playable build or video with steps to test them. Pick one place to keep feedback and final decisions."
      ] },
      { heading: "Choose a small, explicit first milestone", paragraphs: [
        "A small first task tells you more than a big promise to build a whole system. Agree on what gets delivered, what counts as done, the review date, access, and pay before work starts. If you ask for a trial task, agree up front on pay and whether you can use the result; do not use unpaid tests to get free production work.",
        "Give only the access needed for that milestone. Share a test environment or a limited repo role instead of production logins, and give teammates a private way to report security or copyright issues without posting secrets in public chat."
      ] },
      { heading: "Agree on pay and rights separately", paragraphs: [
        "Be clear about whether the work is paid, unpaid, revenue share, or shared ownership. Future revenue is never guaranteed, and a percentage alone does not say when anyone gets paid. Cover credit, who can use the work, portfolio rights, what happens if someone leaves, and who maintains it later.",
        "Use Foundry profiles and project samples to start the conversation, then write down your actual pay and ownership terms before starting work. Accepting an invite, verifying an ID, or paying for a Foundry plan does not set your project's terms for you."
      ] }
    ],
    links: [
      { label: "Find public collaborators", href: "/people" },
      { label: "Explore published projects", href: "/projects" },
      { label: "Plan an indie game revenue-sharing arrangement", href: "/learning/indie-game-revenue-sharing" }
    ]
  },
  "/learning/joining-project": {
    title: "How to Join a Collaborative Project",
    description: "Find a suitable project, evaluate its evidence and role, present relevant work, and agree on a manageable first contribution with clear expectations.",
    publishedAt: "2026-11-15T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    sections: [
      { heading: "Read the project before applying", paragraphs: [
        "Start with what already exists. Open the prototype, walkthrough, assets, or design docs linked on the project and compare them to the next milestone. A cool pitch and a long feature list are not the same as working progress.",
        "Look for a contribution you can complete with the time and skills you have. If the next step is unclear, ask what success would look like at the end of the first milestone. You do not need to promise responsibility for the entire project to offer useful help."
      ] },
      { heading: "Evaluate the opening and its conditions", paragraphs: [
        "Read responsibilities, expected hours, duration, required tools, and the review process. Ask who provides access, who reviews the work, and who can resolve a decision that blocks progress. Discuss any tool or hosting costs before accepting them.",
        "Keep guaranteed pay separate from revenue share, equity, or payments tied to a future launch. If pay depends on sales or profit, ask how it is calculated and what happens if the project never ships. Talk to a lawyer or accountant before signing major legal or financial commitments."
      ] },
      { heading: "Show one relevant piece of evidence", paragraphs: [
        "Choose a sample that helps the owner assess the specific opening. Explain your contribution, the constraints, and a decision you made. A focused technical example can be more useful than a long list of unrelated releases.",
        "If you used AI, say what the tools wrote, how you checked it, and what is still unfinished. Only share work you have permission to show, and leave out passwords, customer data, or confidential client code."
      ], example: "I built the keyboard navigation in this existing prototype. I can contribute four hours each week. For a first milestone, I could add focus restoration to the settings dialog and document the behavior for review." },
      { heading: "Discuss and review the actual offer", paragraphs: [
        "Use the application to start a focused discussion. Ask about scope changes, credit, ownership, portfolio use, access, and leaving the project. Record the agreed deliverable and acceptance conditions instead of relying on an informal promise that everything will be worked out later.",
        "On Foundry, an invite or chat does not lock you into a team. Read the offer terms before you accept. Free collaboration never requires setting up a Marketplace storefront or seller account."
      ] },
      { heading: "Start with a reviewable handoff", paragraphs: [
        "After joining, confirm where the work will be tracked, which artifact the reviewer needs, and when to raise blockers. Share progress early enough to correct a misunderstanding before the whole milestone is complete.",
        "When handing off, link the exact version, explain what changed, list the checks you ran, and identify unresolved decisions. A concise handoff helps a remote teammate continue without reconstructing your entire conversation."
      ] }
    ],
    links: [
      { label: "Find a project", href: "/projects" },
      { label: "Prepare a public work sample", href: "/learning/start/work" },
      { label: "Organize remote development reviews", href: "/learning/remote-development-feedback" }
    ]
  },
  "/learning/starting-project": {
    title: "How to Start a Collaborative Project",
    description: "Turn an existing prototype or design into a clear project brief, define the next contribution, and prepare evidence and terms before recruiting collaborators.",
    publishedAt: "2026-11-15T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    sections: [
      { heading: "Create a private draft around the next outcome", paragraphs: [
        "Name what you are making, who it serves, and what exists today. A private draft gives you space to improve the brief before asking other people to commit. Write the next outcome in plain language instead of describing every feature you might eventually add.",
        "For an indie game, that outcome might be a short playable encounter. For an application, it might be one complete user flow with a defined failure state. Explain what is deliberately outside the milestone so collaborators can judge the scope."
      ] },
      { heading: "Show early work", paragraphs: [
        "Link a working UI, playable build, finished assets, code prototype, or detailed design doc. Say what each link shows and what is still missing. A cover image helps people find your project but says little about the work behind it.",
        "Say who made the work and note any AI tools, third-party assets, or external libraries you used. Keep secrets and private data out of public links so collaborators can review the project without production access."
      ] },
      { heading: "Define a first contribution with a finish line", paragraphs: [
        "Break a role into a concrete deliverable someone can review. List the needed skills, weekly hours, target review date, dependencies, and who signs off on it. Bringing on a specialist does not mean handing them every related job on the project.",
        "For Hive-Coding or other AI-assisted team work, identify which decisions remain human responsibilities: accepting requirements, checking generated changes, handling data and permissions, and deciding when a release is ready. Faster generation does not remove the need for a clear owner."
      ], example: "Deliverable: add keyboard navigation to the existing inventory screen. Acceptance: every slot is reachable in a documented order, focus survives an item update, and a teammate can reproduce the supplied checks. Excludes: redesigning the inventory data model." },
      { heading: "Agree on terms before the work expands", paragraphs: [
        "Say whether the role is paid, unpaid, conditional, or revenue share. Cover ownership or licensing, credit, portfolio use, confidentiality, access, and how someone can leave. Your team's agreement is separate from your Foundry membership or seller agreements.",
        "If you offer revenue share, define the revenue base, permitted deductions, reporting, and payment process. Avoid promising a reliable income from an unproven release. Get qualified advice where the arrangement creates legal or tax obligations you cannot assess yourself."
      ] },
      { heading: "Recruit with a realistic review process", paragraphs: [
        "Preview the public project, check its evidence and role links, and publish only when you can answer practical questions about the work. An accurate small opening is more useful than an ambitious listing with no review capacity behind it.",
        "Once people join, keep the next milestone visible and write down decisions in one place. Alloy helps your team talk and review work, but your team is still responsible for setting scope, checking results, and sticking to what you agreed."
      ] }
    ],
    links: [
      { label: "Start a private project draft", href: "/projects/new" },
      { label: "Understand Foundry collaboration", href: "/help/foundry/how-it-works" },
      { label: "Screen game development collaborators", href: "/learning/screening-game" }
    ]
  },
  "/learning/indie-game-revenue-sharing": {
    title: "Planning Revenue-Sharing Arrangements for Indie Game Projects",
    description: "Define a revenue base, costs, contribution scope, reporting, ownership, and exit terms before agreeing to revenue share on an indie game project.",
    publishedAt: "2026-11-15T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    sections: [
      { heading: "Talk about risk before percentages", paragraphs: [
        "Revenue sharing ties pay to future sales. There is no guarantee a game will ship, sell, or pay out. Before negotiating percentages, lay out the work, expected costs, who decides when to ship, and how much risk each person can afford.",
        "There is no standard split for a programmer, artist, writer, or designer. Time, existing assets, funding, scope, and project stage all change the numbers, so talk through those details instead of copying a split from the internet. Use this guide as a planning checklist, not a contract or legal advice."
      ] },
      { heading: "Define exactly what money is shared", paragraphs: [
        "Name the game, releases, platforms, and kinds of receipts covered. Decide whether downloadable content, bundles, licensing, sponsorship, subscription payments, and a later port are included. Explain how refunds, chargebacks, sales taxes, store fees, payment-processing fees, and currency conversion are treated.",
        "Avoid an unexplained term such as net profit. List each deduction, whether it needs prior approval, and who can inspect the supporting records. If approved development costs are recouped before sharing begins, state which costs qualify, any limit, and the order of recoupment. A change to that order can matter more than a change to the headline split."
      ], example: "Illustration only: a statement shows $1,000 in receipts, $100 in refunds and $100 in agreed store fees, leaving $800. If the contract then permits $200 of documented recoupment, the sharing pool is $600. A hypothetical 20% share of that pool is $120. Different definitions or deduction order change the result; these figures are not a recommended deal." },
      { heading: "Connect the share to an explicit contribution", paragraphs: [
        "Spell out deliverables, review steps, hours, and how scope changes work. Agree on whether the share is fixed, earned by milestone, or adjusted if the work changes later, and be clear about what happens if someone misses a milestone or drops out.",
        "Discuss maintenance and release support separately. Someone who supplies one asset set may not have agreed to provide years of updates. Likewise, a team needs to know whether it may keep using an accepted contribution if that person leaves. Do not assume a label such as collaborator or contractor settles those questions."
      ] },
      { heading: "Address rights, credit, and decision-making", paragraphs: [
        "Specify who owns or licenses the code, art, music, writing, and other contributions, including pre-existing material. List permitted uses, credit, portfolio permissions, and third-party restrictions. Sharing revenue is not a substitute for a clear rights arrangement.",
        "Copyright law varies by country. In the United States, work-made-for-hire only applies in specific cases, and transferring copyright usually requires a signed written agreement. Have a lawyer review your rights agreement instead of assuming payment transfers ownership automatically. Also decide who can edit, discount, discontinue, or sign a publisher deal for the game."
      ] },
      { heading: "Make reporting and payment workable", paragraphs: [
        "Agree on who gets store statements, who calculates payouts, how often reports go out, payment timing, currency, payment method, and how mistakes get fixed. Make sure contributors can check records and flag numbers they disagree with, and keep bank and tax details in private channels.",
        "Plan for late store payouts, refunds after you have already paid out, moving the project to a new company, or a teammate going unreachable. Tax, labor, and payment rules still apply regardless of what your team calls the arrangement, so check local rules with a professional instead of relying on payout tools alone."
      ] },
      { heading: "Record the agreement and revisit it deliberately", paragraphs: [
        "Write down the agreed definitions and review them together before work starts. Include how changes are approved, how a contributor leaves, what survives departure, what happens if the project ends, and how disagreements are handled. Do not silently edit a shared document after someone has accepted a different version.",
        "Foundry helps you post roles and talk through the work, and you only need to sign the Commercial Access Agreement when a feature requires it. A Foundry account or checkbox does not replace a written revenue-share contract between teammates."
      ] }
    ],
    links: [
      { label: "Prepare a project for collaborators", href: "/learning/starting-project" },
      { label: "Read the Commercial Access Agreement", href: "/commercial-access-agreement" },
      { label: "Explore public projects", href: "/projects" }
    ],
    sources: [
      { label: "U.S. Copyright Office: Works Made for Hire", href: "https://www.copyright.gov/circs/circ30.pdf" },
      { label: "U.S. Copyright Office: Copyright Ownership and Transfer", href: "https://www.copyright.gov/title17/92chap2.html" }
    ]
  },
  "/learning/vetting-ai-development-collaborators": {
    title: "How to Vet Collaborators for AI-Assisted Application Development",
    description: "Evaluate an AI-assisted developer's reasoning, code ownership, security habits, review evidence, and handoff quality before starting an application project together.",
    publishedAt: "2026-11-15T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    sections: [
      { heading: "Evaluate the person behind the generated output", paragraphs: [
        "AI tools can spin up a convincing UI fast, so ask how a collaborator turns vague requirements into code they understand and can support. Knowing the tools helps, but listing agents and models does not prove someone can maintain the app.",
        "Start with a small existing feature. Ask the person to trace a user's action through the interface, API, authorization, stored data, and failure response. A good discussion can include a bug they found, an output they rejected, or a limitation they have not resolved. Honest uncertainty is more useful than an unsupported claim that the tool checked everything."
      ] },
      { heading: "Ask for a reviewable trail of decisions", paragraphs: [
        "Request a relevant work sample and a concise explanation of what the collaborator did, what AI generated, and what other contributors supplied. Review a focused change and its surrounding code instead of judging only a polished demonstration. Ask how the implementation fits the existing architecture and which assumptions remain unverified.",
        "Double-check automated reviews instead of treating them as final sign-off. As GitHub's responsible-use docs note, agent output still needs human review. A collaborator should be able to explain why a change is safe and how they debug it when the model gets something wrong."
      ], example: "Review a profile update: which account is allowed to change it, which fields the server accepts, how an error reaches the user, and whether a stale response can replace a newer save. Ask for the exact checks performed and the known gaps, rather than a generic 'all tests passed'." },
      { heading: "Examine access and data-handling habits", paragraphs: [
        "Ask how they keep secrets out of code, prompts, logs, screenshots, and shared snippets. Check which tools can read the repo, whether they send data to third parties, and who approves that access. For a trial task, use a sandbox with fake or scrubbed data.",
        "Check how they distinguish a public identifier from permission to access a resource. Ask about direct API requests, account boundaries, uploaded files, and error messages. Do not provide production credentials or customer data merely to make a trial more realistic. Agree on access removal and a handoff when the collaboration ends."
      ] },
      { heading: "Start with a small, well-defined first task", paragraphs: [
        "Choose a task small enough to review without requiring a speculative rewrite. Define the expected behavior, existing constraints, permitted tools, deliverable, review criteria, and compensation before it begins. Make clear whether the result may be used in production and what rights are being granted.",
        "Look for a clean diff and an honest list of gaps, including why any new dependencies were added, how errors are handled, and steps to verify the work. Watch out for demos that only pass because validation was weakened, a feature was disabled, or a real integration was swapped for a mock."
      ] },
      { heading: "Review provenance and maintenance expectations", paragraphs: [
        "Ask where libraries, assets, and copied code came from and how licenses are tracked. Do not assume AI-generated output is automatically cleared for use; saying \"the model wrote it\" does not tell you where included material came from or whether you have rights to ship it.",
        "Talk through what happens after the first demo: scope changes, deploy access, bug fixes, API costs, and ongoing updates. Assign a person to sign off on major releases, and document the setup so another teammate can run the project without digging through someone's AI chat history."
      ] },
      { heading: "Use collaboration tools to preserve context", paragraphs: [
        "Keep requirements, builds, feedback, and decisions linked together. In Alloy, Workbench Contributions and Iterations tie review notes to a specific version, and Anchors save key decisions or handoffs. They keep context organized, though your team still has to verify code quality.",
        "Use Foundry profiles and public samples to find candidates, then talk directly about skills, availability, and terms. A paid plan or verified ID does not replace checking their actual code."
      ] }
    ],
    links: [
      { label: "Find technical collaborators", href: "/people" },
      { label: "Organize remote development feedback", href: "/learning/remote-development-feedback" }
    ],
    sources: [{ label: "GitHub: Responsible Use of Copilot Agents", href: "https://docs.github.com/en/copilot/responsible-use/agents" }]
  },
  "/learning/remote-development-feedback": {
    title: "Organizing Remote Development Feedback and Reviews",
    description: "Make asynchronous development reviews useful with a clear question, exact artifact version, actionable observations, recorded decisions, and a practical handoff.",
    publishedAt: "2026-11-15T00:00:00.000Z",
    updatedAt: "2026-12-05T00:00:00.000Z",
    sections: [
      { heading: "Give each review a decision to make", paragraphs: [
        "Asking someone to \"take a look\" could mean anything from checking rough layout to approving a release. Spell out what needs a decision and what can wait. Share what fits the question: a sketch works for layout feedback, while permission changes need the actual code and behavior.",
        "Choose a reviewer and an expected response window. For a remote development team, asynchronous review works better when people know whether a reply is needed today or before the next milestone. If the question blocks work, say what can continue while it is unresolved."
      ] },
      { heading: "Attach the request to an exact version", paragraphs: [
        "Link the specific build, commit, design revision, or document iteration. Include enough context to open it, reproduce the relevant behavior, and understand the starting state. A link to a moving branch or a file silently replaced after review can make otherwise useful feedback ambiguous.",
        "For AI-assisted work, note what you decided, what AI wrote, what you tested, and what is still missing. Leave secrets out of the handoff, and if a reviewer needs private access, say so up front and grant only what they need."
      ], example: "Review request: Inventory, Iteration 3. Please check whether controller focus lands in a sensible place after removing an item (select slot 2 and remove it). I already tested keyboard navigation in this build, so I specifically need a controller check." },
      { heading: "Write observations someone can act on", paragraphs: [
        "Describe the location, trigger, observed result, and expected result. Explain the user impact or decision behind a suggestion. Distinguish a blocking defect from a question, preference, or idea for a later milestone, so the author does not have to guess which comments prevent acceptance.",
        "Keep feedback focused on the agreed scope. If a finding reveals a larger problem, record it and decide whether it changes the milestone rather than quietly expanding the task. Ask a clarifying question when the intended behavior is uncertain; a detailed proposed fix can still be wrong about the requirement."
      ] },
      { heading: "Keep discussion and decisions connected", paragraphs: [
        "Use one conversation for the review's context and one clear record for its outcome. In Alloy, Rooms can organize shared discussion and Threads can keep replies near a topic. Workbench Observations belong to a specific Contribution Iteration, including supported image spots and text or code line anchors.",
        "Write down what you decided, who owns the next step, and which version it applies to. Alloy Anchors save Decision, Reference, and Handoff notes so they stay easy to find, though they are notes rather than formal contracts or release sign-offs."
      ] },
      { heading: "Turn decisions into clear follow-up tasks", paragraphs: [
        "Create a task for each accepted change with an owner, a clear definition of done, and a link to the review note. Use Kanban to track what is waiting, active, blocked, or ready for review, and still verify the fix before calling it done.",
        "When a new iteration is ready, identify what changed in response to the review. Keep unresolved findings visible rather than marking every comment complete because a new version exists. Ask for another review only where the change or remaining uncertainty warrants it."
      ] },
      { heading: "Close with a handoff a teammate can use", paragraphs: [
        "A good handoff lists the current status, exact version, what you tested, open issues, and the next step. Say clearly whether you only read the code or also ran it, and note that a green build does not mean the whole user flow was tested. Include rollback steps if the change affects a live service.",
        "Check in on how your review process is working. If decisions keep getting lost, pick fewer places to record them. If every comment turns into a meeting, add more context to review requests first so the team stays aligned without extra chat."
      ] }
    ],
    links: [
      { label: "Prepare a collaborative project", href: "/learning/starting-project" },
      { label: "Evaluate AI-assisted collaborators", href: "/learning/vetting-ai-development-collaborators" }
    ]
  },
  "/learning/hive-coding": {
    title: "What Is Hive-Coding?",
    description: "Hive-Coding is a team building software or games with AI, reviewing each other's changes and finishing what it starts. See how it differs from vibe coding and how a team does it on Foundry.",
    publishedAt: "2026-11-21T00:00:00.000Z",
    sections: [
      { heading: "Hive-Coding, defined", paragraphs: [
        "Hive-Coding is building with AI as a team. Like vibe coding, it uses AI tools to move quickly from an idea to working software or a playable game. The difference is that a group of people does it together, reviews each other's work and sees the project through.",
        "In a Hive-Coding team, AI drafts code, explores options, and handles repetitive tasks while people decide what to build, review the output, test it, and ship something people can rely on."
      ] },
      { heading: "How it differs from vibe coding", paragraphs: [
        "Vibe coding is usually one person prompting an AI tool and keeping whatever works for the moment. It is a fast way to test an idea, though the result is often throwaway code that no one else has read, tested for edge cases, or plans to maintain.",
        "Hive-Coding keeps the speed while holding a higher bar. Designers, programmers, and artists each use AI in their own area, someone else reviews every change, and the team writes down its decisions. That record is what lets the project ship and stay maintained."
      ] },
      { heading: "What a Hive-Coding team agrees on", paragraphs: [
        "Agree on what you are building and what \"done\" means for the next milestone. A short, specific goal, such as a playable first level or a working sign-in flow, gives everyone something to review.",
        "Agree on how AI is used. Say which tools the team uses, what kinds of work they handle and what must always be checked by a person, such as security, payments, accessibility and anything that touches user data. When someone shares AI-assisted work, they say what was generated, what they changed and what they tested.",
        "Agree on review. Every meaningful change gets a second pair of eyes before it is accepted. Reviewers comment on behavior and decisions, not only on whether the code runs."
      ] },
      { heading: "How a team Hive-Codes on Foundry", paragraphs: [
        "Start with a project. A Foundry project describes what you are building, its current stage and its next milestone, with links to the work that exists now.",
        "Add roles for the help you need. Each role lists responsibilities, skills, expected weekly hours and compensation, so people can see where they fit before they apply.",
        "Use a Hub to bring a studio or a group of projects together, so members and visitors can see who you are and what you are building.",
        "Work together in Alloy. Use Rooms for team chat, Threads for focused replies, and Workbench Observations to leave feedback on a specific version of a file or build. Pin key decisions, references, and handoffs with Anchors, and track tasks on the Kanban board."
      ] },
      { heading: "Getting started", paragraphs: [
        "Pick one small, finished result your team can reach in a few weeks. Write down how you will use AI, who reviews what and how you will know the milestone is done. Then post the project, open the roles you need and start building."
      ] }
    ],
    links: [
      { label: "Explore published projects", href: "/projects" },
      { label: "Find collaborators", href: "/people" },
      { label: "Evaluate AI-assisted collaborators", href: "/learning/vetting-ai-development-collaborators" },
      { label: "Organize remote development feedback", href: "/learning/remote-development-feedback" }
    ]
  }
};

export function editorialGuide(path: string): EditorialGuideDocument | undefined {
  return Object.prototype.hasOwnProperty.call(editorialGuides, path) ? editorialGuides[path as EditorialPath] : undefined;
}

/** A guide as markdown, for agents (<path>.md) and llms-full.txt. */
export const editorialGuideMarkdown = (guide: EditorialGuideDocument) =>
  `# ${guide.title}\n\n${guide.description}\n\n${guide.sections.map(section => `## ${section.heading}\n\n${section.paragraphs.join("\n\n")}${section.example ? `\n\n${section.example}` : ""}`).join("\n\n")}\n`;
