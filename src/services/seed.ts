import { SOFTWARE_ARTWORK } from "./project-artwork";
import { professionalSeed, seedCategories } from "./professional-seed";
import { contributorCopy, roleCopy } from "./sample-copy";
import { defaultCompensation, defaultTerms } from "../domain/validation";
import type {
  Compensation,
  DomainData,
  Profile,
  Project,
  Role,
} from "../domain/models";
const date = "2026-10-20T14:00:00.000Z";
const cash = (min = 40, max = 60): Compensation => ({
  ...defaultCompensation(),
  cashMin: min,
  cashMax: max,
});
const revenue: Compensation = {
  kinds: ["revenue share"],
  currency: "USD",
  negotiable: true,
  revenuePercent: 4,
  revenueBasis: "Gross receipts actually received from sales of the base game",
  revenueDeductions:
    "Store fees, refunds and sales taxes only; no development expense deduction",
  revenueDuration: "24 months after first commercial release",
};
const hybrid: Compensation = {
  ...cash(45, 65),
  kinds: ["cash", "equity"],
  equityPercent: 1.5,
  vesting:
    "Proposed 24-month vesting, 3-month cliff; subject to formation documents",
};
const profit: Compensation = {
  kinds: ["profit share"],
  currency: "USD",
  negotiable: false,
  profitPercent: 5,
  profitExpenses:
    "Receipts less store fees, refunds, hosting and the approved audio budget capped at USD 2,000; reviewed quarterly",
};
const deferred: Compensation = {
  kinds: ["deferred cash"],
  currency: "USD",
  negotiable: true,
  deferredAmount: 1800,
  deferredTrigger:
    "Payable only if the project receives at least USD 25,000 in external funding; no guaranteed funding date",
};
const exchange: Compensation = {
  kinds: ["skill exchange"],
  currency: "USD",
  negotiable: false,
  exchangeScope: "Design an accessible settings panel and document its states",
  reciprocalObligations:
    "Owner supplies two four-hour Unreal profiling sessions and a written performance review in return",
};
const unpaid: Compensation = {
  kinds: ["unpaid"],
  currency: "USD",
  negotiable: false,
  unpaidCredit:
    "Named design credit, portfolio permission after public release, and a contribution reference; no monetary payment",
};
const people: [
  string,
  string,
  string,
  string[],
  string[],
  string[],
  number,
  string,
][] = [
  [
    "morgan",
    "Morgan Vale",
    "Unreal developer & project lead",
    ["Programming", "AI workflows"],
    ["Unreal Engine", "C++", "React", "TypeScript"],
    ["Unreal Engine", "Claude", "Git"],
    10,
    "America/New_York",
  ],
  [
    "avery",
    "Avery Chen",
    "Product designer",
    ["Product design"],
    ["Figma", "Interaction design", "Accessibility", "Prototyping"],
    ["Figma", "Claude", "Blender"],
    12,
    "America/Los_Angeles",
  ],
  [
    "jules",
    "Jules Reed",
    "Producer & community moderator",
    ["Production", "QA"],
    ["Planning", "Moderation", "Accessibility"],
    ["Linear", "Notion", "ChatGPT"],
    6,
    "Europe/London",
  ],
  [
    "noor",
    "Noor Haddad",
    "Environment artist",
    ["3D art"],
    ["Blender", "Texturing", "Unreal Engine"],
    ["Blender", "Substance Painter"],
    10,
    "Europe/Berlin",
  ],
  [
    "eli",
    "Eli Park",
    "Full-stack programmer",
    ["Programming"],
    ["React", "TypeScript", "PostgreSQL"],
    ["VS Code", "Codex", "Git"],
    15,
    "Asia/Seoul",
  ],
  [
    "imani",
    "Imani Brooks",
    "Sound designer",
    ["Audio"],
    ["FMOD", "Field recording", "Reaper"],
    ["Reaper", "FMOD"],
    8,
    "America/New_York",
  ],
  [
    "leo",
    "Leo Duarte",
    "Gameplay animator",
    ["Animation", "3D art"],
    ["Rigging", "Blender", "Godot"],
    ["Blender", "Godot"],
    12,
    "America/Sao_Paulo",
  ],
  [
    "sana",
    "Sana Iqbal",
    "Narrative designer",
    ["Writing"],
    ["Branching dialogue", "Ink", "Worldbuilding"],
    ["Ink", "Obsidian", "Claude"],
    6,
    "Asia/Karachi",
  ],
  [
    "rowan",
    "Rowan Quinn",
    "Tools programmer",
    ["Programming", "AI workflows"],
    ["Rust", "Python", "Local models"],
    ["Neovim", "Ollama"],
    10,
    "Europe/Dublin",
  ],
  [
    "mei",
    "Mei Tan",
    "Technical QA tester",
    ["QA"],
    ["Playwright", "Exploratory testing", "Accessibility"],
    ["Playwright", "Linear"],
    8,
    "Asia/Singapore",
  ],
  [
    "alex",
    "Alex Solis",
    "2D artist & visual designer",
    ["2D art", "Product design"],
    ["Illustration", "Krita", "UI art"],
    ["Krita", "Figma"],
    10,
    "America/Mexico_City",
  ],
  [
    "dara",
    "Dara Okafor",
    "Gameplay programmer",
    ["Programming"],
    ["Godot", "GDScript", "Multiplayer"],
    ["Godot", "Codex"],
    16,
    "Africa/Lagos",
  ],
  [
    "kit",
    "Kit Walsh",
    "AI workflow coordinator",
    ["AI Evaluation", "Production"],
    ["Agent workflows", "Evaluation", "Python"],
    ["Python", "ChatGPT", "Git"],
    10,
    "Europe/London",
  ],
  [
    "ines",
    "Inès Laurent",
    "Interaction designer",
    ["Product design"],
    ["Figma", "Design systems", "Svelte"],
    ["Figma", "Svelte", "Claude"],
    8,
    "Europe/Paris",
  ],
  [
    "owen",
    "Owen Marsh",
    "Composer",
    ["Audio"],
    ["Composition", "FMOD", "Piano"],
    ["Ableton", "FMOD"],
    5,
    "Australia/Melbourne",
  ],
  [
    "tess",
    "Tess Novak",
    "Technical producer",
    ["Production", "QA"],
    ["Scheduling", "Unity", "Release management"],
    ["Unity", "Linear", "ChatGPT"],
    12,
    "Europe/Prague",
  ],
];
type SeedProject = [
  string,
  string,
  Project["category"],
  Project["stage"],
  string,
  string,
  string,
  string,
  string,
  string[],
  string,
];
const projectRows: SeedProject[] = [
  [
    "afterlight",
    "Afterlight",
    "game",
    "prototype",
    "morgan",
    "A co-op expedition beyond the last inhabited coast.",
    "Two explorers read the landscape, restore abandoned instruments and piece together why the tide has stopped. The current build has a traversable shoreline, a shared inventory and a working two-player session. We’re preparing a twenty-minute vertical slice. An environment artist and an interface designer would each own a defined part of that slice.",
    "A greybox island, synchronized traversal, instrument interaction and a first lighting pass are implemented.",
    "Make the observatory route playable from arrival to the first signal.",
    ["Unreal Engine", "C++", "Blender"],
    "afterlight",
  ],
  [
    "threadline",
    "Threadline",
    "software",
    "beta",
    "morgan",
    "A research workspace that keeps sources attached to decisions.",
    "Threadline lets a small product team collect interviews, annotate sources and connect findings to a decision record. Capture, source linking and a shared review board are implemented in the sample beta. The next iteration focuses on a usable synthesis flow and dependable keyboard navigation. We need a product designer to test that flow and a QA contributor to document failure cases.",
    "Source capture, tags, linked annotations and a local-first review board are working.",
    "Run a five-task usability review and ship an accessible synthesis panel.",
    ["React", "TypeScript", "SQLite"],
    "threadline",
  ],
  [
    "relay",
    "Relay",
    "software",
    "prototype",
    "morgan",
    "A visual workspace for reviewing AI agent workflows.",
    "Relay makes an agent run inspectable before it becomes automation. The node editor can connect research, drafting and evaluation steps, and the sample runner exposes the inputs and outputs of each step. We need a workflow programmer to make retries understandable and a designer to improve the evaluation inspector. Human approval remains a deliberate step before any external action.",
    "A node editor, deterministic local runner and input/output inspector have been implemented.",
    "Demonstrate a three-step workflow with a recoverable failed evaluation.",
    ["React", "TypeScript", "Python"],
    "relay",
  ],
  [
    "tidemark",
    "Tidemark",
    "game",
    "active development",
    "dara",
    "Restore a coastal habitat in a small systems-driven game.",
    "You manage tidal pools whose species react to temperature, shelter and one another. A complete simulation loop runs on a hand-authored coast, with a playable survey tool and a day-night cycle. The team is reducing the tutorial to a single field notebook. An audio contributor would create a reactive shoreline soundscape with a strictly limited asset list.",
    "Species behavior, tide simulation and a fifteen-minute tutorial route are playable.",
    "Finish the first habitat restoration scenario.",
    ["Godot", "GDScript", "FMOD"],
    "coastline",
  ],
  [
    "orbit-salvage",
    "Orbit Salvage",
    "game",
    "beta",
    "tess",
    "A turn-based salvage job where momentum matters.",
    "Plan a route through derelict machinery, recover useful parts and reserve enough fuel to get home. Our campaign contains four complete contracts and a seeded map generator. We are looking for exploratory QA on the flight planning screen and a writer to tighten contract briefings. The scope is a focused beta pass, with a written issue triage process.",
    "Four contracts, controller input and replayable map seeds are implemented.",
    "Resolve the beta navigation issues and freeze launch text.",
    ["Unity", "C#"],
    "orbit",
  ],
  [
    "palinode",
    "Palinode",
    "game",
    "prototype",
    "sana",
    "A rain-soaked mystery told through unreliable recordings.",
    "A night-shift archivist compares conflicting recordings of the same street. The prototype includes a full dialogue scene, a working tape comparison interface and one explorable block. A 2D artist would create a small set of environmental story details; a composer would build two layered cues. Dialogue drafts are reviewed by the writer, not published directly from a model.",
    "The tape comparison mechanic and first branching interview are playable.",
    "Finish a ten-minute narrative demo with a complete ending.",
    ["Godot", "Ink", "Krita"],
    "rain-city",
  ],
  [
    "mossbound",
    "Mossbound",
    "game",
    "released / maintenance",
    "leo",
    "A compact woodland puzzle game, now in maintenance.",
    "Move water through a sleeping forest using roots that remember their previous shape. This sample project has a complete twelve-room campaign and a reproducible release checklist. Recruitment is filled while the team handles accessibility reports. Future collaboration will focus on a small input-remapping update rather than additional levels.",
    "All twelve puzzle rooms, save recovery and two input schemes are complete.",
    "Improve the contrast options in the next maintenance patch.",
    ["Godot", "Blender"],
    "woodland",
  ],
  [
    "rust-country",
    "Rust Country",
    "game",
    "active development",
    "alex",
    "Manage a desert repair crew one difficult contract at a time.",
    "Your crew repairs surveying machines while a moving dust front changes the route home. The tactical repair system, parts inventory and first three machines are implemented. Recruitment is paused while we test the economy internally. When the next scope is agreed, we expect to reopen a technical art role with a fixed asset budget.",
    "Three repair encounters, a parts inventory and the dust-front simulation are working.",
    "Complete an internal economy test over five connected contracts.",
    ["Unreal Engine", "C++"],
    "desert",
  ],
  [
    "patchwork",
    "Patchwork",
    "software",
    "active development",
    "ines",
    "An accessible component notebook for small frontend teams.",
    "Patchwork puts component states, implementation notes and accessibility checks next to each other. The sample workspace has a functioning state catalog and Markdown import. The previous recruitment round is closed while the maintainer reviews the keyboard model and audit notes. AI can propose notes; a maintainer checks every published guideline against the component.",
    "State catalog, Markdown importer and contrast annotations are implemented.",
    "Release a keyboard-complete component comparison view.",
    ["Svelte", "TypeScript"],
    "software",
  ],
  [
    "fieldnotes",
    "Fieldnotes",
    "software",
    "beta",
    "eli",
    "Collect offline observations without losing the source material.",
    "Fieldnotes is an offline field notebook for small environmental research groups. The sample app stores observations, coordinates and media locally and can export a review bundle. We need a QA contributor to exercise interrupted imports and a product designer to clarify attachment state. No real location data is used in this showcase.",
    "Offline capture, bundle export and attachment recovery are implemented.",
    "Finish an interrupted-import test matrix and recovery design.",
    ["React", "TypeScript", "IndexedDB"],
    "software",
  ],
  [
    "quiet-hours",
    "Quiet Hours",
    "software",
    "released / maintenance",
    "rowan",
    "Plan async handovers across a distributed development team.",
    "Quiet Hours turns working windows into a practical handover schedule. The sample release includes timezone-aware overlap views, recurring handover notes and a calendar export. The current maintainer is looking for one scoped contributor to improve screen-reader descriptions. It is an unpaid open-source collaboration with an explicit credit and handover plan.",
    "Overlap calculations, handover notes and calendar export are complete.",
    "Document the screen-reader flow and improve its labels.",
    ["React", "Rust"],
    "software",
  ],
  [
    "waypoint",
    "Waypoint",
    "software",
    "prototype",
    "kit",
    "Compare local model evaluations before changing a workflow.",
    "Waypoint stores repeatable evaluation sets and shows where a prompt revision changes behavior. The sample prototype can import JSON cases, compare two result sets and annotate a human review. We need an AI workflow coordinator to design a useful evaluation rubric. Recruitment is paused until the initial rubric review is complete.",
    "JSON import, result comparison and review annotations are implemented.",
    "Agree on a review rubric with explicit failure categories.",
    ["Python", "React", "Local models"],
    "software",
  ],
];
export function makeSeed(): DomainData {
  const profiles: Profile[] = people.map(
    ([id, name, headline, disciplines, skills, tools, hours, timezone], i) => ({
      id,
      name,
      handle: name.toLowerCase().replace(/[^a-z]/g, ""),
      headline,
      bio: contributorCopy[id].bio,
      disciplines,
      skills,
      tools,
      hours: id === "kit" ? 45 : id === "alex" ? 30 : hours,
      weeklyCommitment:
        id === "kit"
          ? { min: 41, max: 45, flexible: false }
          : id === "alex"
            ? { min: 24, max: 32, flexible: true }
            : { min: hours, max: hours, flexible: i % 5 === 0 },
      timezone,
      workingHours:
        i % 2
          ? "Weekdays 16:00–20:00 UTC, agreed calls on Tuesday"
          : "Weekdays 13:00–18:00 UTC; asynchronous outside this window",
      overlapStart: i % 2 ? 16 : 13,
      overlapEnd: i % 2 ? 20 : 18,
      interests:
        i % 3 === 0
          ? ["game"]
          : i % 3 === 1
            ? ["software"]
            : ["game", "software"],
      availability: i === 14 ? "unavailable" : i === 8 ? "limited" : "open",
      compensationPreferences:
        i % 4 === 0
          ? ["cash", "revenue share", "equity"]
          : i % 4 === 1
            ? ["cash", "equity", "skill exchange"]
            : i % 4 === 2
              ? ["cash", "unpaid"]
              : ["cash", "profit share"],
      aiWorkflow: [
        i % 3 === 0
          ? "I use AI for code exploration and test scaffolding. I review diffs, run checks and document the source of included assets."
          : i % 3 === 1
            ? "I use AI to explore alternatives and organize research. Final interaction decisions and accessibility reviews are my responsibility."
            : "I welcome AI-assisted work when the team records its sources and a person reviews every deliverable. I do not upload private project material to tools without agreement.",
      ],
      portfolio: [
        {
          id: `portfolio-${id}-1`,
          title: contributorCopy[id].title,
          description: contributorCopy[id].description,
          url: `/evidence/portfolio-${id}.md`,
        },
        {
          id: `portfolio-${id}-2`,
          title: "Contribution and review log",
          description:
            "An annotated sample showing work in progress, feedback and the changes made after review.",
          url: `/evidence/portfolio-${id}.md`,
        },
      ],
      avatar:
        id === "avery" || id === "morgan" ? `/media/${id}.webp` : undefined,
      visibility: i === 15 ? "members" : "public",
      showTimezone: i !== 14,
      notifications: { recruitment: true, messages: true, updates: true },
      blockedIds: [],
      ...{
        projectInterests: [],
        technologyExperience: [],
        professionalExperience: [],
        shippedWork: [],
        education: [],
        openness: [],
      },
      onboardingComplete: true,
      intent: id === "morgan" ? "both" : "contribute",
      moderator: id === "jules",
    }),
  );
  const projects: Project[] = projectRows.map(
    (
      [
        id,
        name,
        category,
        stage,
        ownerId,
        tagline,
        overview,
        completed,
        nextMilestone,
        stack,
        cover,
      ],
      i,
    ) => ({
      id,
      name,
      category,
      categories: seedCategories[id],
      stage:
        id === "waypoint"
          ? "research-validation"
          : id === "rust-country"
            ? "planning-preproduction"
            : id === "tidemark"
              ? "alpha"
              : id === "quiet-hours"
                ? "maintenance"
                : stage,
      earlyAccess: id === "orbit-salvage",
      applicationAccess:
        id === "palinode" ? "invite-only" : "open-applications",
      recruitmentType: id === "fieldnotes" ? "ongoing" : "fixed",
      ownerId,
      tagline,
      overview,
      completed,
      nextMilestone,
      stack,
      cover: SOFTWARE_ARTWORK[id]?.cover || `/media/${cover}.webp`,
      coverAlt: SOFTWARE_ARTWORK[id]?.alt,
      preview: category === "game" ? "image" : "product",
      platforms: category === "game" ? "Windows / Linux" : "Web / desktop",
      status: "published",
      visibility: "public",
      hidden: false,
      recruitment:
        i === 6
          ? "filled"
          : i === 7 || i === 11
            ? "paused"
            : i === 3
              ? "interest"
              : i === 4
                ? "reviewing"
                : i === 8
                  ? "closed"
                  : "active",
      funding:
        i === 3
          ? "crowdfunded"
          : i === 5
            ? "grant"
            : i === 10
              ? "unfunded"
              : "self-funded",
      aiTools:
        category === "game"
          ? "Claude for code exploration; Blender procedural tools for asset iteration."
          : "Codex and Claude for code drafts and test scaffolding.",
      aiResponsibilities:
        "A named contributor owns each task, records any generated material and checks sources before it enters the project. AI suggestions are reviewed through the same process as other contributions.",
      humanReview:
        "The owner reviews every change. Contributors run the relevant tests and record accessibility or playtest findings before approval. No autonomous external actions.",
      expectations:
        "Post work in progress once a week. Flag scope changes early. Decisions, compensation revisions and agreed credit are written in the project workspace. Synchronous calls are arranged within the team’s stated working windows.",
      evidence: [
        {
          id: `evidence-${id}`,
          title:
            category === "game"
              ? `${name}: systems and vertical-slice notes`
              : `${name}: interface and architecture review`,
          kind: "technical / design work",
          description: `A substantive sample design artifact covering ${completed.toLowerCase()} Includes the next scope, acceptance checks and human review responsibilities.`,
          visibility: "public",
          url: `/evidence/${id}.md`,
        },
        {
          id: `private-${id}`,
          title: "Internal planning notes",
          kind: "technical / design work",
          description:
            "Private supporting scope notes available to the project owner. Not used to satisfy the public recruitment evidence requirement.",
          visibility: "private",
          url: `/evidence/${id}.md`,
        },
      ],
      terms: { ...defaultTerms(), deliverables: nextMilestone },
      termsHistory: [],
      createdAt: `2026-09-${String(10 + i).padStart(2, "0")}T10:00:00.000Z`,
      updatedAt: `2026-10-${String(23 - i).padStart(2, "0")}T10:00:00.000Z`,
    }),
  );
  const roleRows: [string, string, string, string[], Compensation, number][] = [
    [
      "afterlight",
      "Environment artist",
      "3D art",
      ["Blender", "Unreal Engine"],
      revenue,
      8,
    ],
    [
      "afterlight",
      "Interface designer",
      "Product design",
      ["Figma", "Interaction design"],
      cash(35, 50),
      6,
    ],
    [
      "threadline",
      "Product designer",
      "Product design",
      ["Figma", "Accessibility"],
      cash(45, 65),
      10,
    ],
    [
      "threadline",
      "Accessibility QA contributor",
      "QA",
      ["Playwright", "Accessibility"],
      {
        ...cash(650, 650),
        cashBasis: "fixed fee",
        paymentSchedule: "50% on scope agreement; 50% after review",
      },
      5,
    ],
    [
      "relay",
      "Workflow programmer",
      "Programming",
      ["React", "TypeScript", "Python"],
      hybrid,
      12,
    ],
    [
      "relay",
      "Evaluation designer",
      "AI Evaluation",
      ["Agent workflows", "Evaluation"],
      {
        ...cash(1200, 1600),
        cashBasis: "milestone",
        paymentSchedule: "Per accepted evaluation milestone, within 14 days",
      },
      8,
    ],
    [
      "tidemark",
      "Sound designer",
      "Audio",
      ["FMOD", "Reaper"],
      { ...cash(600, 900), cashBasis: "fixed fee" },
      6,
    ],
    [
      "orbit-salvage",
      "Beta QA tester",
      "QA",
      ["Exploratory testing", "Unity"],
      {
        ...cash(180, 180),
        cashBasis: "task bounty",
        paymentSchedule: "Within 7 days of the agreed reproducible test report",
      },
      5,
    ],
    [
      "palinode",
      "Narrative environment artist",
      "2D art",
      ["Krita", "Illustration"],
      profit,
      8,
    ],
    ["palinode", "Composer", "Audio", ["Composition", "FMOD"], deferred, 5],
    [
      "mossbound",
      "Input accessibility contributor",
      "Programming",
      ["Godot", "GDScript"],
      unpaid,
      4,
    ],
    [
      "rust-country",
      "Technical artist",
      "3D art",
      ["Unreal Engine", "Blender"],
      exchange,
      8,
    ],
    [
      "patchwork",
      "Frontend contributor",
      "Programming",
      ["Svelte", "TypeScript"],
      {
        ...cash(1400, 1800),
        cashBasis: "retainer",
        paymentSchedule: "Monthly retainer for up to 24 agreed hours",
      },
      6,
    ],
    [
      "fieldnotes",
      "Product designer",
      "Product design",
      ["Figma", "Prototyping"],
      {
        ...cash(40000, 50000),
        cashBasis: "salary",
        paymentSchedule:
          "Proposed annual part-time salary, paid monthly; no payroll simulated",
      },
      20,
    ],
    [
      "quiet-hours",
      "Accessibility contributor",
      "Product design",
      ["Accessibility", "React"],
      unpaid,
      3,
    ],
    [
      "waypoint",
      "Evaluation coordinator",
      "AI Evaluation",
      ["Python", "Evaluation"],
      { ...hybrid, cashMin: 30, cashMax: 45, equityPercent: 2 },
      10,
    ],
  ];
  const roles: Role[] = roleRows.map(
    ([projectId, title, discipline, skills, compensation, hours], i) => ({
      id: `role-${projectId}-${i}`,
      projectId,
      title,
      discipline: i === 5 || i === 15 ? "AI Evaluation" : discipline,
      disciplines:
        i === 4
          ? ["Programming", "Agent Development"]
          : i === 5
            ? ["AI Evaluation", "Prompt & Context Engineering"]
            : i === 15
              ? ["AI Evaluation", "Retrieval & Knowledge Systems"]
              : [discipline],
      skills,
      compensation,
      status:
        projectId === "mossbound" || projectId === "patchwork"
          ? "closed"
          : "open",
      relationship: compensation.kinds.includes("equity")
        ? "cofounder"
        : compensation.kinds.includes("cash")
          ? "contractor"
          : "scoped contributor",
      description: roleCopy[i][0],
      responsibilities: roleCopy[i][1],
      terms: {
        ...defaultTerms(),
        hours: i === 4 ? 32 : i === 13 ? 30 : i === 15 ? 45 : hours,
        weeklyCommitment:
          i === 4
            ? { min: 24, max: 32, flexible: true }
            : i === 13
              ? { min: 24, max: 30, flexible: false }
              : i === 15
                ? { min: 41, max: 45, flexible: false }
                : { min: hours, max: hours, flexible: false },
        duration: i % 2 ? "6 weeks" : "8 weeks",
        deliverables: roleCopy[i][2],
      },
      seats: 1,
      opportunities: [
        {
          id: `opportunity-${projectId}-${i}`,
          kind: "release-credit",
          timing: "current",
          conditions: "Named credit for accepted contributions.",
        },
        ...(i === 4 || i === 13
          ? [
              {
                id: `future-${projectId}-${i}`,
                kind: "full-time" as const,
                timing: "potential" as const,
                conditions:
                  "May be discussed if the studio secures funding; no current full-time position.",
              },
            ]
          : []),
      ],
    }),
  );
  return {
    schemaVersion: 6,
    revision: 0,
    profiles: profiles.map(professionalSeed),
    projects,
    roles,
    savedSearches: [],
    expressionsOfInterest: [],
    applications: [
      {
        id: "application-orbit-mei",
        projectId: "orbit-salvage",
        roleId: "role-orbit-salvage-7",
        applicantId: "mei",
        message:
          "I can test controller flight planning, record reproducible navigation issues and review the launch checklist.",
        portfolioIds: ["portfolio-mei-1"],
        availability: "Five hours weekly during the beta review.",
        status: "shortlisted",
        createdAt: "2026-10-22T12:00:00.000Z",
      },
      {
        id: "application-noor",
        projectId: "afterlight",
        roleId: roles[0].id,
        applicantId: "noor",
        message:
          "I can build the first coastal ruin kit. My portfolio documents modular stone assets and an Unreal integration pass. I would start with three pieces for the observatory route.",
        portfolioIds: ["portfolio-noor-1"],
        availability: "8 hours per week; weekdays 16:00–20:00 UTC.",
        status: "shortlisted",
        createdAt: date,
      },
      {
        id: "application-mei",
        projectId: "threadline",
        roleId: roles[3].id,
        applicantId: "mei",
        message:
          "I can review the source capture flow with keyboard-only and screen-reader passes, then prepare a reproducible issue list.",
        portfolioIds: ["portfolio-mei-1"],
        availability: "5 hours per week for six weeks.",
        status: "submitted",
        createdAt: date,
      },
      {
        id: "application-eli",
        projectId: "relay",
        roleId: roles[4].id,
        applicantId: "eli",
        message:
          "I have worked on typed graph editors and can take the retry-state implementation. My case study covers local job processing.",
        portfolioIds: ["portfolio-eli-1"],
        availability: "12 hours per week.",
        status: "offered",
        createdAt: date,
      },
      {
        id: "application-dara",
        projectId: "afterlight",
        roleId: roles[1].id,
        applicantId: "dara",
        message:
          "I would like to contribute UI integration and controller navigation for the vertical slice.",
        portfolioIds: ["portfolio-dara-1"],
        availability: "6 hours each week.",
        status: "declined",
        createdAt: date,
      },
      {
        id: "application-owen",
        projectId: "palinode",
        roleId: roles[9].id,
        applicantId: "owen",
        message:
          "I can compose two layered themes for the archive and the street sequence.",
        portfolioIds: ["portfolio-owen-1"],
        availability: "5 hours per week.",
        status: "withdrawn",
        createdAt: date,
      },
    ],
    invitations: [
      {
        id: "invitation-avery",
        projectId: "threadline",
        roleId: roles[2].id,
        senderId: "morgan",
        recipientId: "avery",
        message:
          "Your synthesis flow case study is close to our next design problem. Would you review Threadline’s source-to-decision flow and discuss a six-week contribution?",
        status: "pending",
        createdAt: date,
      },
      {
        id: "invitation-kit",
        projectId: "relay",
        roleId: roles[5].id,
        senderId: "morgan",
        recipientId: "kit",
        message:
          "Would you help us define a practical evaluation rubric for the sample runner?",
        status: "conversation",
        createdAt: date,
      },
    ],
    offers: [
      {
        id: "offer-eli",
        applicationId: "application-eli",
        projectId: "relay",
        roleId: roles[4].id,
        senderId: "morgan",
        recipientId: "eli",
        status: "pending",
        expiresAt: "2027-12-01T00:00:00.000Z",
        revisions: [
          {
            revision: 1,
            compensation: hybrid,
            terms: roles[4].terms,
            note: "Initial proposal for the retry-state scope. Please review the cash and proposed equity separately.",
            createdAt: date,
            opportunities: roles[4].opportunities,
          },
        ],
      },
      {
        id: "offer-owen-expired",
        applicationId: "application-owen",
        projectId: "palinode",
        roleId: roles[9].id,
        senderId: "sana",
        recipientId: "owen",
        status: "expired",
        expiresAt: "2026-10-01T00:00:00.000Z",
        revisions: [
          {
            revision: 1,
            compensation: deferred,
            terms: roles[9].terms,
            note: "Conditional proposal for the archive cues.",
            createdAt: date,
            opportunities: roles[9].opportunities,
          },
        ],
      },
    ],
    memberships: projects
      .map((p) => ({
        id: `member-${p.id}-${p.ownerId}`,
        projectId: p.id,
        profileId: p.ownerId,
        permission: "owner" as "owner" | "member",
        title: "Project owner",
        joinedAt: date,
      }))
      .concat([
        {
          id: "member-afterlight-leo",
          projectId: "afterlight",
          profileId: "leo",
          permission: "member" as const,
          title: "Animation contributor",
          joinedAt: date,
        },
      ]),
    updates: projects.map((p, i) => ({
      id: `update-${p.id}`,
      projectId: p.id,
      authorId: p.ownerId,
      title:
        i === 0
          ? "The observatory route is traversable"
          : i === 1
            ? "Source links now survive a review session"
            : `${p.name}: milestone review notes`,
      body: `${p.completed} The latest review focused on keeping the next contribution small enough to inspect. ${p.nextMilestone} We’ve recorded the acceptance checks in the evidence notes and will use them for the next team review.`,
      status: "published",
      createdAt: p.updatedAt,
    })),
    milestones: projects.flatMap((p) => [
      {
        id: `milestone-${p.id}-1`,
        projectId: p.id,
        title: "Complete the initial implementation review",
        dueAt: "2026-10-15",
        status: "complete" as const,
      },
      {
        id: `milestone-${p.id}-2`,
        projectId: p.id,
        title: p.nextMilestone,
        dueAt: "2026-11-20",
        status: "in progress" as const,
      },
    ]),
    conversations: [
      {
        id: "conversation-avery",
        kind: "project",
        projectId: "threadline",
        roleId: roles[2].id,
        participantIds: ["morgan", "avery"],
        subject: "Threadline synthesis review",
        readAt: { morgan: date },
      },
      {
        id: "conversation-noor",
        kind: "project",
        projectId: "afterlight",
        roleId: roles[0].id,
        participantIds: ["morgan", "noor"],
        subject: "Observatory asset scope",
        readAt: {},
      },
    ],
    messages: [
      {
        id: "message-1",
        conversationId: "conversation-avery",
        senderId: "morgan",
        body: "I’ve attached the synthesis review scope to the project’s evidence notes. Could you look at the transition from source selection to the decision record?",
        createdAt: "2026-10-21T14:00:00.000Z",
        mediaIds: [],
      },
      {
        id: "message-2",
        conversationId: "conversation-avery",
        senderId: "avery",
        body: "Yes. I would begin with the empty and partially linked states. My working window is 16:00–20:00 UTC this week.",
        createdAt: "2026-10-21T15:00:00.000Z",
        mediaIds: [],
      },
      {
        id: "message-3",
        conversationId: "conversation-noor",
        senderId: "noor",
        body: "Can we cap the first pass at three modular pieces and one material? I can send the integration notes for review on Friday.",
        createdAt: "2026-10-21T12:00:00.000Z",
        mediaIds: [],
      },
    ],
    saved: [
      {
        id: "saved-seed",
        profileId: "avery",
        targetId: "relay",
        kind: "project",
      },
    ],
    follows: [
      { id: "follow-seed", profileId: "avery", projectId: "threadline" },
    ],
    notifications: [
      {
        id: "notification-avery",
        recipientId: "avery",
        title: "Morgan invited you to Threadline",
        body: "Review the product designer role and the proposed scope.",
        href: "/workspace/invitations/invitation-avery",
        read: false,
        createdAt: date,
        kind: "recruitment",
      },
      {
        id: "notification-morgan",
        recipientId: "morgan",
        title: "Noor applied to Afterlight",
        body: "An environment artist application is ready for review.",
        href: "/workspace/applications/application-noor",
        read: false,
        createdAt: date,
        kind: "recruitment",
      },
    ],
    media: [],
    reports: [
      {
        id: "report-seed",
        reporterId: "mei",
        targetId: "rust-country",
        kind: "project",
        reason: "Unclear compensation",
        details:
          "The exchange role should explain the review process for the reciprocal profiling sessions. Please check whether the role description makes this clear.",
        status: "open",
        createdAt: date,
      },
    ],
  };
}
