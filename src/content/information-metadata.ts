import { homeCopy } from "../home/content";
import { editorialGuides } from "./editorial-guides";
import { paths as startingGuides } from "./learning-start";
import { listingMetadata } from "./listing-metadata";

export const HOME_TITLE = "Foundry | Build & Sell Indie Software, Dev Tools & Games";

export const informationMetadata: Record<string, { title: string; description: string }> = {
  "/": {
    title: HOME_TITLE,
    description: homeCopy.description
  },
  "/marketplace/seller-agreement": {
    title: "Marketplace Seller Agreement",
    description: "Review Foundry’s separate Marketplace Seller Agreement before requesting paid selling capabilities, including seller responsibilities, verification, payments, and publishing requirements."
  },
  "/commercial-access-agreement": {
    title: "Foundry Commercial Access Agreement",
    description:
      "Commercial-access commitments for Foundry-originated opportunities, applicable workflows and fees, moderation, and civil remedies."
  },
  "/biometric-data-policy": {
    title: "Biometric Data Policy",
    description:
      "What ID images and face data Foundry’s identity verification collects, why, who holds them, and the schedule for destroying them."
  },
  "/roadmap": {
    title: "Roadmap",
    description:
      "What Foundry has shipped, what is being built now, and ideas under consideration."
  },
  "/about": {
    title: "About Foundry",
    description:
      "A community for indie builders shipping software, dev tools, and games, often with AI. Show your work, earn Proofline, find collaborators, and sell downloads inspected by Package X-Ray."
  },
  "/security": {
    title: "Security & Trust",
    description:
      "How Package X-Ray inspects uploaded files, how Proofline is earned, and how Foundry isolates downloads, processes direct Stripe payments, and protects account and identity data."
  },
  "/how-it-works": {
    title: "How It Works",
    description:
      "Prepare a meaningful project, present your skills, find collaborators, apply to openings, and agree on the work on Foundry."
  },
  "/developers/mcp": {
    title: "AI Agents & MCP",
    description:
      "Connect Claude, ChatGPT, Claude Code, Codex or Cursor to Foundry's MCP server: the tools, the per-area permissions, what agents can never do, and what Foundry keeps."
  },
  "/help": {
    title: "Help & Support",
    description:
      "Help with Foundry accounts, profiles, Proofline, Package X-Ray, project publication, applications, offers, privacy controls, and community access."
  },
  "/guidelines": {
    title: "Community Guidelines",
    description:
      "Foundry’s standards for honest work, respectful collaboration, AI transparency, recruitment, reporting, and community participation."
  },
  "/terms": {
    title: "Terms of Service",
    description:
      "Terms for Foundry accounts, user content, collaboration, community access, reporting, and moderation. Operated by You Know Its Me Studios, Inc."
  },
  "/privacy": {
    title: "Privacy Policy",
    description:
      "How Foundry handles account, profile, project, conversation, upload, activity, and community information, and how to make a privacy request."
  },
  ...listingMetadata,
  ...Object.fromEntries(Object.entries(startingGuides).map(([id, guide]) => [`/learning/start/${id}`, { title: guide.title, description: guide.intro }])),
  ...Object.fromEntries(Object.entries(editorialGuides).map(([path, guide]) => [path, { title: guide.title, description: guide.description }]))
};
