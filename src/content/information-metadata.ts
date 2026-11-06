import { homeCopy } from "../home/content";

export const informationMetadata: Record<
  string,
  { title: string; description: string }
> = {
  "/": {
    title: "Foundry · Build with AI. Get better together.",
    description: homeCopy.description,
  },
  "/commercial-access-agreement": {
    title: "Foundry Commercial Access Agreement",
    description:
      "Commercial-access commitments for Foundry-originated opportunities, applicable workflows and fees, moderation, and civil remedies.",
  },
  "/about": {
    title: "About Foundry",
    description:
      "An AI-first community welcoming AI-assisted and conventional development. Present your work, learn, find collaborators, and distribute products.",
  },
  "/how-it-works": {
    title: "How It Works",
    description:
      "Discover work, share an experiment, give useful feedback and connect a revision to what improved.",
  },
  "/help": {
    title: "Help & FAQ",
    description:
      "Help with Foundry accounts, profiles, project publication, applications, offers, privacy controls, and community access.",
  },
  "/guidelines": {
    title: "Community Guidelines",
    description:
      "Foundry’s standards for honest work, respectful collaboration, AI transparency, recruitment, reporting, and community participation.",
  },
  "/terms": {
    title: "Terms of Service",
    description:
      "Terms for Foundry accounts, user content, collaboration, community access, reporting, and moderation. Operated by You Know Its Me Studios.",
  },
  "/privacy": {
    title: "Privacy Policy",
    description:
      "How Foundry handles account, profile, project, conversation, upload, activity, and community information, and how to make a privacy request.",
  },
};
