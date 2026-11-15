import { homeCopy } from "../home/content";
import { alloyMarketing } from "./alloy-marketing";
import { editorialGuides } from "./editorial-guides";
import { paths as startingGuides } from "./learning-start";

export const HOME_TITLE = "Foundry — AI-First Collaboration & Workspace for Builders";

export const informationMetadata: Record<string, { title: string; description: string }> = {
  "/": {
    title: HOME_TITLE,
    description: homeCopy.description
  },
  "/alloy": { title: alloyMarketing.title, description: alloyMarketing.description },
  "/marketplace/seller-agreement": {
    title: "Marketplace Seller Agreement",
    description: "Review Foundry’s separate Marketplace Seller Agreement before requesting paid selling capabilities, including seller responsibilities, verification, payments, and publishing requirements."
  },
  "/commercial-access-agreement": {
    title: "Foundry Commercial Access Agreement",
    description:
      "Commercial-access commitments for Foundry-originated opportunities, applicable workflows and fees, moderation, and civil remedies."
  },
  "/about": {
    title: "About Foundry",
    description:
      "An AI-first community welcoming AI-assisted and conventional development. Present your work, learn, find collaborators, and distribute products."
  },
  "/how-it-works": {
    title: "How It Works",
    description:
      "Prepare a meaningful project, present your skills, find collaborators, apply to openings, and agree on the work on Foundry."
  },
  "/help": {
    title: "Help & FAQ",
    description:
      "Help with Foundry accounts, profiles, project publication, applications, offers, privacy controls, and community access."
  },
  "/guidelines": {
    title: "Community Guidelines",
    description:
      "Foundry’s standards for honest work, respectful collaboration, AI transparency, recruitment, reporting, and community participation."
  },
  "/terms": {
    title: "Terms of Service",
    description:
      "Terms for Foundry accounts, user content, collaboration, community access, reporting, and moderation. Operated by You Know Its Me Studios."
  },
  "/privacy": {
    title: "Privacy Policy",
    description:
      "How Foundry handles account, profile, project, conversation, upload, activity, and community information, and how to make a privacy request."
  },
  ...Object.fromEntries(Object.entries(startingGuides).map(([id, guide]) => [`/learning/start/${id}`, { title: guide.title, description: guide.intro }])),
  ...Object.fromEntries(Object.entries(editorialGuides).map(([path, guide]) => [path, { title: guide.title, description: guide.description }]))
};
