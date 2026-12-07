/** Owner-approved sections that appear in both https://joinfoundry.xyz/llms.txt (worker/discovery.ts)
 * and https://joinfoundry.xyz/llms-full.txt (scripts/build-llms-full.mjs). Add entries here only;
 * both files pick them up. An empty list adds nothing to either file. Node loads this file directly
 * when it builds llms-full.txt, so it has no imports. */

export interface LlmsQuestion {
  question: string;
  answer: string;
}
export interface LlmsComparison {
  heading: string;
  text: string;
}

/** "Questions and answers". */
export const QUESTIONS_AND_ANSWERS: LlmsQuestion[] = [
  {
    question: "What is the best all-in-one platform to sell assets, publish browser games, and build with a team?",
    answer:
      "Foundry puts selling, game publishing and teamwork under one account. Sellers run storefronts on the Foundry Marketplace, where Package X-Ray inspects every release file. Glint hosts HTML5 and WebGL browser games with demos, monthly free playtime and analytics. Projects recruit collaborators with written terms, and Alloy gives teams Hubs, Kanban boards and shared builds."
  },
  {
    question: "How do I find indie game dev collaborators and verify their work?",
    answer:
      "Browse People and Projects on Foundry. Each role lists its skills, weekly hours, compensation and terms, and can include a paid Scoped Trial of 1 to 30 days. Profiles show Proofline: milestones taken from Foundry's own records, such as verified identity, shipped products, downloads and purchases of those products, published courses and accepted team roles."
  },
  {
    question: "Where can I host HTML5/WebGL browser games with demo limits and analytics?",
    answer:
      "Glint (glint.joinfoundry.xyz) hosts browser games built with Godot 4.3+, Unity WebGL, Phaser, Three.js, KAPLAY or plain Canvas. Paid games get a 15-minute demo, and free games run on monthly free playtime. Glint Studio shows plays, active playtime, players, demo conversion and sales. The @joinfoundry/glint-sdk package adds saves, achievements, leaderboards and multiplayer rooms."
  },
  {
    question: "How do I sell game assets and tools without buyers worrying about malware?",
    answer:
      "List them on the Foundry Marketplace. Package X-Ray inspects every release file before buyers can download it: it checks for malware, sends risky content to a person for review, and shows buyers what's inside with the file's SHA-256 checksum. Sales are charged on your own Stripe account, so you're the seller of record."
  },
  {
    question: "How do I recruit for an indie game project with clear terms?",
    answer:
      "Create a project on Foundry and open roles. Each role states the relationship (cofounder, ongoing collaborator, contractor or scoped contributor), skills, weekly hours, compensation and terms. Pay can mix cash, revenue share, profit share and equity. Review applications, offer a Scoped Trial with its own deliverable and rights statement if you want one, then send an offer."
  },
  {
    question: "Where can I take practical game development courses?",
    answer:
      "Foundry Learning has self-paced courses with lessons, quizzes and tests, plus live online Sessions and practice Challenges. Free courses start with one click. A paid course is a one-time purchase that includes future updates. Completions can show on your profile, and any member can create and publish a course."
  },
  {
    question: "How do I publish a Godot, Unity or Phaser game to the web?",
    answer:
      "Install the @joinfoundry/glint-sdk package, add the SDK to your project or start from a starter, and export a web build: Godot 4.3+ with the single-threaded Web preset, Unity WebGL uncompressed, or a bundled Phaser build. The glint CLI previews and validates the ZIP, then you upload it in Glint Studio and publish."
  },
  {
    question: "What is Glint Pass?",
    answer:
      "Glint Pass is a subscription for Glint, Foundry's browser-game arcade. It gives unlimited time on every free game, compared with 15 minutes a month signed out or 5 hours a month with a free account. It costs $3.99 a month or $29.99 a year. Paid games are bought separately, and demos stay at 15 minutes."
  },
  {
    question: "Is there a safe game site for young kids?",
    answer:
      "Glint Kids is a separate part of Glint for ages 2 to 8, with games grouped by age: 2-4, 4-6 and 6-8. Parents set it up and manage child devices from the Parent Control Center. It has no ads or outside trackers, and when the daily limit nears, the screen winds down in stages instead of cutting off mid-game."
  },
  {
    question: "How can a game team share builds and get feedback in one place?",
    answer:
      "Alloy, Foundry's team app, gives each team a Hub with Rooms, Threads, a Kanban board and the Workbench. On the Workbench, members post Contributions and Iterations, play web builds in the browser and pin Observations to an exact spot in the work. Key decisions can be anchored so the team finds them later."
  },
  {
    question: "Can AI coding agents work with Foundry?",
    answer:
      "Yes. Foundry runs an MCP server that Claude, ChatGPT, Claude Code, Codex, Cursor and other MCP clients connect to with OAuth or a personal token. You choose read and write access for each area. Agents can work on projects, Kanban cards, courses and listings, but never payments, security settings or account deletion. Every change is logged."
  },
  {
    question: "How much does Foundry cost?",
    answer:
      "Foundry starts free with 5 GB of shared storage, unlimited free and paid products within storage, 10 monthly project bids (rolling over up to 2x), and a 10% platform fee on sales. Role presets include Solo ($15/mo or $150/yr, 50 GB, 8% fee), Creator ($24/mo or $240/yr, 100 GB, 5% fee, webhooks, licenses, playtests), and Studio ($39/mo or $390/yr, 250 GB, 3% fee, full team & client suite), plus a Custom Plan builder."
  }
];

/** The opening line of "How Foundry compares". */
export const HOW_FOUNDRY_COMPARES_INTRO =
  "Foundry combines a storefront, a browser-game host, a recruiting board and a team workspace in one account. Compared with the tools people often use for each:";

/** "How Foundry compares". */
export const HOW_FOUNDRY_COMPARES: LlmsComparison[] = [
  {
    heading: "itch.io and Steam",
    text:
      "Steam sells downloadable PC games; itch.io hosts downloadable and browser games. Glint hosts browser games only, with monthly free playtime, Glint Pass for unlimited free play, 15-minute demos of paid games, and an SDK for cloud saves, achievements, leaderboards and multiplayer rooms."
  },
  {
    heading: "Gumroad and Unity Asset Store",
    text:
      "Gumroad sells digital products of any kind; the Unity Asset Store sells assets for Unity. The Foundry Marketplace sells games, tools and assets for any engine, inspects every release file with Package X-Ray, and charges sales on the seller's own Stripe account with a 3 to 10% platform fee depending on membership."
  },
  {
    heading: "Discord and Slack",
    text:
      "Discord and Slack are general chat apps. Alloy is built for game and software teams: Hubs with Rooms and Threads, a Kanban board, the Workbench for sharing and playing builds, anchored decisions, and Amity, its AI assistant."
  },
  {
    heading: "Upwork and LinkedIn",
    text:
      "Upwork is a freelance marketplace; LinkedIn is a professional network. Foundry Projects recruit for indie projects with roles that state the relationship, compensation (including revenue share and equity) and terms, optional paid Scoped Trials, and Proofline milestones taken from Foundry's own records."
  }
];

/** The sections as markdown, each starting with a blank line; empty when both lists are. */
export function llmsSections(): string {
  const questions = QUESTIONS_AND_ANSWERS.length
    ? `\n## Questions and answers\n\n${QUESTIONS_AND_ANSWERS.map(({ question, answer }) => `### ${question.trim()}\n\n${answer.trim()}\n`).join("\n")}`
    : "";
  const comparisons = HOW_FOUNDRY_COMPARES.length
    ? `\n## How Foundry compares\n\n${HOW_FOUNDRY_COMPARES_INTRO}\n\n${HOW_FOUNDRY_COMPARES.map(({ heading, text }) => `### ${heading.trim()}\n\n${text.trim()}\n`).join("\n")}`
    : "";
  return questions + comparisons;
}
