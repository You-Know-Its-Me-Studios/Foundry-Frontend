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

/** Authored public guidance, separate from creator resources and paid courses.
 * Dates are omitted until an actual publication record supplies them. */
export const editorialGuides: Record<EditorialPath, EditorialGuideDocument> = {
  "/learning/screening-game": {
    title: "How to Screen Game Development Collaborators",
    description: "Evaluate an indie game collaborator's playable work, contribution, availability, review habits, and expectations before committing to a shared project.",
    sections: [
      { heading: "Start with a contribution you can evaluate", paragraphs: [
        "Before looking for an indie game development team, describe the next piece of work. A broad request for a programmer or artist is difficult to assess. A request for a controller-ready pause menu, a short animation set, or a lighting pass on one existing scene gives both people something concrete to discuss.",
        "Ask for evidence relevant to that contribution. A playable build, source excerpt, art breakdown, design note, or recording can all be useful. Separate what the person created from the work of teammates, purchased assets, and generated output. A polished game does not establish who solved the problem you need help with."
      ] },
      { heading: "Walk through the work together", paragraphs: [
        "Invite the collaborator to explain one decision, one limitation, and one revision. Ask what changed after feedback and what they would tackle next. The purpose is to understand how they work, not to demand a perfect portfolio or an impressive list of tools.",
        "For AI-assisted work, ask which parts were generated, which were reviewed, and what checks were actually performed. A useful answer connects a tool's output to the final implementation and identifies what remains uncertain. Do not ask someone to disclose private client material or upload confidential source to prove competence."
      ], example: "For an inventory interface, ask: How does selection move between slots? What happens when an item disappears while selected? Which behavior did you check with a controller, and which is still a known gap?" },
      { heading: "Discuss capacity and collaboration habits", paragraphs: [
        "Talk about weekly availability, time zones, communication preferences, and the expected response window for a blocker. A strong contributor with two hours available is not a fit for a plan that assumes daily live meetings. State which decisions need a meeting and which can be reviewed asynchronously.",
        "Agree on the review artifact and reviewer. A screenshot alone may suit an early composition question; an interaction change usually needs an accessible build or recording plus clear reproduction steps. Establish where feedback and the final decision will be recorded."
      ] },
      { heading: "Choose a small, explicit first milestone", paragraphs: [
        "A bounded first contribution reveals more than an open-ended promise to build a whole system. Set a deliverable, an acceptance condition, a review date, required access, and compensation before work starts. If you request a trial task, agree on its terms and permitted use; do not disguise production work as an unpaid audition.",
        "Provide only the access needed for that milestone. Share a suitable test environment or limited repository role rather than production credentials. Keep a route for reporting security or rights concerns without posting secrets into a public discussion."
      ] },
      { heading: "Resolve the commercial expectations separately", paragraphs: [
        "Distinguish paid work, unpaid collaboration, revenue share, and ownership. Future revenue is uncertain, and a percentage does not explain when money becomes payable. Discuss credit, rights to use contributed material, portfolio permissions, departure, and who maintains the result.",
        "Use Foundry's public profiles and project evidence to begin the conversation. An accepted invitation, identity verification, or platform membership does not by itself settle a separate project's ownership or compensation terms. Record the actual arrangement before relying on it."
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
    sections: [
      { heading: "Read the project before applying", paragraphs: [
        "Begin with the work that exists now. Open the prototype, walkthrough, asset set, or substantive design linked from the project. Compare that evidence with the stated next milestone. An appealing idea and a detailed feature list are different from an implemented foundation.",
        "Look for a contribution you can complete with the time and skills you have. If the next step is unclear, ask what success would look like at the end of the first milestone. You do not need to promise responsibility for the entire project to offer useful help."
      ] },
      { heading: "Evaluate the opening and its conditions", paragraphs: [
        "Read responsibilities, expected hours, duration, required tools, and the review process. Ask who provides access, who reviews the work, and who can resolve a decision that blocks progress. Discuss any tool or hosting costs before accepting them.",
        "Separate guaranteed compensation from conditional payments, revenue share, and equity. If the arrangement depends on a future release or profit, ask how the amount is calculated and what happens if that event never occurs. Consider professional advice for consequential legal or financial commitments."
      ] },
      { heading: "Show one relevant piece of evidence", paragraphs: [
        "Choose a sample that helps the owner assess the specific opening. Explain your contribution, the constraints, and a decision you made. A focused technical example can be more useful than a long list of unrelated releases.",
        "For AI-assisted development collaboration, describe what the tools did and how you checked the result. Be clear about unfinished behavior. Share only material you are permitted to disclose and avoid including credentials, private customer data, or a former client's confidential source."
      ], example: "I built the keyboard navigation in this existing prototype. I can contribute four hours each week. For a first milestone, I could add focus restoration to the settings dialog and document the behavior for review." },
      { heading: "Discuss and review the actual offer", paragraphs: [
        "Use the application to start a focused discussion. Ask about scope changes, credit, ownership, portfolio use, access, and leaving the project. Record the agreed deliverable and acceptance conditions instead of relying on an informal promise that everything will be worked out later.",
        "On Foundry, an invitation or discussion is not the same as accepting an offer. Read the terms presented for the actual contribution before accepting. Ordinary free collaboration does not require you to activate unrelated marketplace selling capabilities."
      ] },
      { heading: "Start with a reviewable handoff", paragraphs: [
        "After joining, confirm where the work will be tracked, which artifact the reviewer needs, and when to raise blockers. Share progress early enough to correct a misunderstanding before the whole milestone is complete.",
        "When handing off, link the exact version, explain what changed, list the checks you actually performed, and identify unresolved decisions. A concise handoff helps a remote teammate continue without reconstructing your entire conversation."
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
    sections: [
      { heading: "Create a private draft around the next outcome", paragraphs: [
        "Name what you are making, who it serves, and what exists today. A private draft gives you space to improve the brief before asking other people to commit. Write the next outcome in plain language instead of describing every feature you might eventually add.",
        "For an indie game, that outcome might be a short playable encounter. For an application, it might be one complete user journey with a defined failure state. Explain what is deliberately outside the milestone so collaborators can judge the scope."
      ] },
      { heading: "Show meaningful groundwork", paragraphs: [
        "Link an implemented interface, playable build, completed asset set, technical experiment, or substantive design. Explain what each artifact demonstrates and what is still missing. A cover image can help people recognize the project, but it cannot replace evidence of the underlying work.",
        "State who created the material and disclose relevant use of AI, third-party assets, and external dependencies. Keep private data and secrets out of the public evidence. Make sure a collaborator can evaluate the work without receiving production access."
      ] },
      { heading: "Define a first contribution with a finish line", paragraphs: [
        "Break a role into a deliverable that someone can review. Include required skills, expected time, a target review date, dependencies, and the person responsible for accepting it. Avoid assuming that recruiting one specialist transfers every related responsibility to them.",
        "For Hive-Coding or other AI-assisted team work, identify which decisions remain human responsibilities: accepting requirements, checking generated changes, handling data and permissions, and deciding when a release is ready. Faster generation does not remove the need for a clear owner."
      ], example: "Deliverable: add keyboard navigation to the existing inventory screen. Acceptance: every slot is reachable in a documented order, focus survives an item update, and a teammate can reproduce the supplied checks. Excludes: redesigning the inventory data model." },
      { heading: "Agree on terms before the work expands", paragraphs: [
        "Describe whether the contribution is unpaid, paid, conditional, or revenue-sharing. Address ownership or licensing, attribution, portfolio use, confidentiality, access, and departure. Separate a collaborator's project arrangement from Foundry membership and any platform commercial agreements.",
        "If you offer revenue share, define the revenue base, permitted deductions, reporting, and payment process. Avoid promising a reliable income from an unproven release. Get qualified advice where the arrangement creates legal or tax obligations you cannot assess yourself."
      ] },
      { heading: "Recruit with a realistic review process", paragraphs: [
        "Preview the public project, check its evidence and role links, and publish only when you can answer practical questions about the work. An accurate small opening is more useful than an ambitious listing with no review capacity behind it.",
        "Once people join, keep the next milestone visible and record decisions in an agreed location. Alloy can support communication and review within its existing access rules; it does not replace the team's responsibility to define scope, evaluate the result, and honor its agreement."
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
    sections: [
      { heading: "Begin with the risk, not a percentage", paragraphs: [
        "Revenue sharing makes compensation depend on an agreed stream of receipts. It does not guarantee that a game will ship, sell, or produce a payment. Before negotiating a split, describe the work, the likely costs, who controls release decisions, and how much uncertainty each person can accept.",
        "There is no universal fair percentage for a programmer, artist, writer, or designer. Time, existing intellectual property, funding, responsibility, and the stage of a project can differ. A planning conversation should make those differences visible rather than treating a percentage found online as a rule. This guide is a checklist for that conversation, not a contract or jurisdiction-specific legal advice."
      ] },
      { heading: "Define exactly what money is shared", paragraphs: [
        "Name the game, releases, platforms, and kinds of receipts covered. Decide whether downloadable content, bundles, licensing, sponsorship, subscription payments, and a later port are included. Explain how refunds, chargebacks, sales taxes, store fees, payment-processing fees, and currency conversion are treated.",
        "Avoid an unexplained term such as net profit. List each deduction, whether it needs prior approval, and who can inspect the supporting records. If approved development costs are recouped before sharing begins, state which costs qualify, any limit, and the order of recoupment. A change to that order can matter more than a change to the headline split."
      ], example: "Illustration only: a statement shows $1,000 in receipts, $100 in refunds and $100 in agreed store fees, leaving $800. If the contract then permits $200 of documented recoupment, the sharing pool is $600. A hypothetical 20% share of that pool is $120. Different definitions or deduction order change the result; these figures are not a recommended deal." },
      { heading: "Connect the share to an explicit contribution", paragraphs: [
        "Describe deliverables, review conditions, availability, and the process for changing scope. Agree whether the share is fixed, earned at specified milestones, or affected by later work. Make the consequences of a missed milestone or cancelled contribution understandable before anyone relies on them.",
        "Discuss maintenance and release support separately. Someone who supplies one asset set may not have agreed to provide years of updates. Likewise, a team needs to know whether it may keep using an accepted contribution if that person leaves. Do not assume a label such as collaborator or contractor settles those questions."
      ] },
      { heading: "Address rights, credit, and decision-making", paragraphs: [
        "Specify who owns or licenses the code, art, music, writing, and other contributions, including pre-existing material. List permitted uses, credit, portfolio permissions, and third-party restrictions. Sharing revenue is not a substitute for a clear rights arrangement.",
        "Copyright rules differ by jurisdiction. In the United States, the Copyright Office explains that work-made-for-hire status depends on defined circumstances, and transfers of copyright ownership generally require signed writing. A project should have a qualified professional review its intended rights arrangement instead of assuming payment automatically transfers every right. Also decide who may change the game, accept a publisher offer, discount it, or discontinue it."
      ] },
      { heading: "Make reporting and payment workable", paragraphs: [
        "Agree who receives sales statements, who prepares the calculation, the reporting period, payment timing, currency, permitted payment method, and the process for correcting an error. Clarify access to records and an appropriate way to raise a disputed calculation. Keep sensitive financial and identity information in suitable private channels.",
        "Consider what happens when a store pays late, a refund arrives after distribution, a project moves to a new entity, or one person becomes unavailable. Tax, employment, consumer, and payment-provider requirements may apply independently of the team's chosen label; get advice relevant to the people and places involved. Platform payout setup does not replace that advice."
      ] },
      { heading: "Record the agreement and revisit it deliberately", paragraphs: [
        "Write down the agreed definitions and review them together before work starts. Include how changes are approved, how a contributor leaves, what survives departure, what happens if the project ends, and how disagreements are handled. Do not silently edit a shared document after someone has accepted a different version.",
        "Foundry can help a team describe a role and discuss the work. Use its separate commercial-access flow only when the requested platform capability requires it. Neither a platform account nor a generic checkbox creates a bespoke revenue-sharing contract between project participants."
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
    sections: [
      { heading: "Evaluate the person behind the generated output", paragraphs: [
        "AI-assisted application development can produce a working-looking interface quickly. That makes it especially useful to ask how a collaborator turns an uncertain requirement into behavior they can explain and support. Tool familiarity is relevant, but a list of agents and models does not show that a person understands the application they are offering to maintain.",
        "Start with a small existing feature. Ask the person to trace a user's action through the interface, API, authorization, stored data, and failure response. A good discussion can include a bug they found, an output they rejected, or a limitation they have not resolved. Honest uncertainty is more useful than an unsupported claim that the tool checked everything."
      ] },
      { heading: "Ask for a reviewable trail of decisions", paragraphs: [
        "Request a relevant work sample and a concise explanation of what the collaborator did, what AI generated, and what other contributors supplied. Review a focused change and its surrounding code instead of judging only a polished demonstration. Ask how the implementation fits the existing architecture and which assumptions remain unverified.",
        "Treat automated reviews as evidence to examine, not an approval authority. GitHub's responsible-use documentation describes limitations and the need for human oversight of agent output. A collaborator should be able to explain why a change is acceptable and how they would investigate it when the model's answer is wrong."
      ], example: "Review a profile update: which account is allowed to change it, which fields the server accepts, how an error reaches the user, and whether a stale response can replace a newer save. Ask for the exact checks performed and the known gaps, rather than a generic 'all tests passed'." },
      { heading: "Examine access and data-handling habits", paragraphs: [
        "Discuss how the person keeps secrets out of source, prompts, logs, screenshots, and shared examples. Ask which tools can access the repository, whether they send data to external services, and who authorizes that access. Use a limited sandbox with synthetic or appropriately de-identified information for an initial exercise.",
        "Check how they distinguish a public identifier from permission to access a resource. Ask about direct API requests, account boundaries, uploaded files, and error messages. Do not provide production credentials or customer data merely to make a trial more realistic. Agree on access removal and a handoff when the collaboration ends."
      ] },
      { heading: "Use a bounded, fairly agreed first task", paragraphs: [
        "Choose a task small enough to review without requiring a speculative rewrite. Define the expected behavior, existing constraints, permitted tools, deliverable, review criteria, and compensation before it begins. Make clear whether the result may be used in production and what rights are being granted.",
        "Look for a coherent change and an accurate report of its limits. Useful evidence includes the actual diff, a reason for each dependency, relevant failure handling, and reproducible verification steps when checks were authorized. Do not reward a passing demonstration obtained by disabling a feature, weakening validation, or replacing a real integration with a mock."
      ] },
      { heading: "Review provenance and maintenance expectations", paragraphs: [
        "Ask where dependencies, assets, and copied material came from, and how license obligations are tracked. AI-generated output should not be assumed to carry rights the team has not established. A claim that the model wrote it does not resolve the source or permitted use of included material.",
        "Discuss what happens after the first successful demo: changing requirements, deployment access, incident response, provider costs, and updates. Name a human owner for consequential release decisions. Keep a practical route for a teammate to reproduce the environment and continue without relying on one person's chat history."
      ] },
      { heading: "Use collaboration tools to preserve context", paragraphs: [
        "For software project collaboration, keep the requirement, exact artifact, review observations, and decision connected. In Alloy, a Workbench Contribution and its Iterations can keep feedback attached to the work being discussed, while an Anchor can retain a decision or handoff. These tools make context easier to find; they do not certify code quality.",
        "Foundry profiles and public work samples can start the search for technical collaborators. Continue with a direct discussion of capability, availability, and terms. A membership level or identity check does not replace evaluation of the work itself."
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
    sections: [
      { heading: "Give each review a decision to make", paragraphs: [
        "A request to 'take a look' can mean anything from checking visual direction to approving a release. State what the reviewer should decide and what is outside the review. Match the artifact to that question: an early sketch may support a layout discussion, while permission handling requires the relevant implementation and behavior.",
        "Choose a reviewer and an expected response window. For a remote development team, asynchronous review works better when people know whether a reply is needed today or before the next milestone. If the question blocks work, say what can continue while it is unresolved."
      ] },
      { heading: "Attach the request to an exact version", paragraphs: [
        "Link the specific build, commit, design revision, or document iteration. Include enough context to open it, reproduce the relevant behavior, and understand the starting state. A link to a moving branch or a file silently replaced after review can make otherwise useful feedback ambiguous.",
        "For AI-assisted work, summarize the human decisions, generated changes, checks performed, and known gaps. Keep sensitive inputs out of the handoff. If a reviewer needs private access, grant only the required scope and make the access requirement explicit."
      ], example: "Review request: Inventory, Iteration 3. Please check whether controller focus remains understandable after an item is removed. Reproduce by selecting the second slot and removing that item. I checked keyboard navigation in the supplied build; controller behavior is the requested review, not a completed check." },
      { heading: "Write observations someone can act on", paragraphs: [
        "Describe the location, trigger, observed result, and expected result. Explain the user impact or decision behind a suggestion. Distinguish a blocking defect from a question, preference, or idea for a later milestone, so the author does not have to guess which comments prevent acceptance.",
        "Keep feedback focused on the agreed scope. If a finding reveals a larger problem, record it and decide whether it changes the milestone rather than quietly expanding the task. Ask a clarifying question when the intended behavior is uncertain; a detailed proposed fix can still be wrong about the requirement."
      ] },
      { heading: "Keep discussion and decisions connected", paragraphs: [
        "Use one conversation for the review's context and one clear record for its outcome. In Alloy, Rooms can organize shared discussion and Threads can keep replies near a topic. Workbench Observations belong to a specific Contribution Iteration, including supported image spots and text or code line anchors.",
        "After discussion, record what was decided, who owns the next step, and which artifact the decision applies to. Alloy Anchors can retain Decision, Reference, and Handoff notes. An anchored message preserves a reference to a conversation; it should not be treated as a substitute for an explicitly agreed contract or release approval."
      ] },
      { heading: "Turn the outcome into bounded follow-up work", paragraphs: [
        "Create a task for an accepted change with an owner, a clear finish condition, and a link to the source observation. Kanban can show whether that work is waiting, active, blocked, or ready for review. A moved card is coordination evidence, not proof that the underlying behavior is correct.",
        "When a new iteration is ready, identify what changed in response to the review. Keep unresolved findings visible rather than marking every comment complete because a new version exists. Ask for another review only where the change or remaining uncertainty warrants it."
      ] },
      { heading: "Close with a handoff a teammate can use", paragraphs: [
        "A useful handoff states the current result, artifact version, completed checks, unresolved issues, and next action. Distinguish source inspection from an executed check and a successful build from a complete user journey. Include an operational recovery route when the change affects a running service.",
        "Review the team's process occasionally. If decisions are repeatedly lost, reduce the number of places holding the authoritative outcome. If every comment becomes a meeting, improve the request and artifact context first. The goal is a shared understanding of the work, not a larger volume of messages."
      ] }
    ],
    links: [
      { label: "Prepare a collaborative project", href: "/learning/starting-project" },
      { label: "Evaluate AI-assisted collaborators", href: "/learning/vetting-ai-development-collaborators" }
    ]
  },
  "/learning/hive-coding": {
    title: "What Is Hive-Coding?",
    description: "Hive-Coding is building software and games with AI as a team, taking the work seriously and finishing what you start. See how it differs from vibe coding and how a team does it on Foundry.",
    publishedAt: "2026-11-21T00:00:00.000Z",
    sections: [
      { heading: "Hive-Coding, defined", paragraphs: [
        "Hive-Coding is building with AI as a team. Like vibe coding, it uses AI tools to move quickly from an idea to working software or a playable game. The difference is that a group of people does it together, takes it seriously and puts real effort into what gets built.",
        "In a Hive-Coding team, AI writes drafts, explores options and handles repetitive work. People decide what to build, review what the tools produce, test it and own the result. The goal is a finished product someone can use, not a pile of generated output."
      ] },
      { heading: "How it differs from vibe coding", paragraphs: [
        "Vibe coding is usually one person prompting an AI tool and accepting whatever works well enough for the moment. That can be a fast way to try an idea. The output is often throwaway: nobody else has read it, nobody has checked the edge cases, and nobody plans to maintain it.",
        "Hive-Coding keeps the speed and changes the standard. Work is split into roles, so a designer, a programmer and an artist can each use AI where it helps in their own area. Changes are reviewed by someone other than the person who generated them. Decisions are written down so the team can build on them. The work is meant to be finished, released and kept running."
      ] },
      { heading: "What a Hive-Coding team agrees on", paragraphs: [
        "Agree on what you are building and what \"done\" means for the next milestone. A short, specific goal, such as a playable first level or a working sign-in flow, gives everyone something to review.",
        "Agree on how AI is used. Say which tools the team uses, what kinds of work they handle and what must always be checked by a person, such as security, payments, accessibility and anything that touches user data. When someone shares AI-assisted work, they say what was generated, what they changed and what they actually tested.",
        "Agree on review. Every meaningful change gets a second pair of eyes before it is accepted. Reviewers comment on behavior and decisions, not only on whether the code runs."
      ] },
      { heading: "How a team Hive-Codes on Foundry", paragraphs: [
        "Start with a project. A Foundry project describes what you are building, its current stage and its next milestone, with links to the work that exists now.",
        "Add roles for the help you need. Each role lists responsibilities, skills, expected weekly hours and compensation, so people can see where they fit before they apply.",
        "Use a Hub to bring a studio or a group of projects together, so members and visitors can see who you are and what you are building.",
        "Work together in Alloy. Rooms hold shared discussion and Threads keep replies close to a topic. Workbench Observations attach feedback to a specific iteration of a contribution. Anchors keep decisions, references and handoffs easy to find, and Kanban shows what is waiting, active, blocked or ready for review."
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
