import { homeCopy } from "../home/content";
import { paths as startingGuides } from "./learning-start";
import { listingMetadata } from "./listing-metadata";
import { HELP_DESCRIPTION, HELP_TITLE } from "../domain/help";

export const HOME_TITLE = "Foundry | Build, Test, Ship & Play Real Software and Games";

export const informationMetadata: Record<string, { title: string; description: string }> = {
  "/": {
    title: HOME_TITLE,
    description: homeCopy.description
  },
  "/testing": {
    title: "Foundry Testing · 0% Platform Fee",
    description:
      "Real human playtests and app checks at 0% platform fee. Post Glint builds, web apps, TestFlight links, or Package X-Ray scanned APKs and ZIPs to a merit-ranked tester pool."
  },
  "/marketplace/seller-agreement": {
    title: "Creator Payout Agreement",
    description:
      "Read Foundry's Creator Payout Agreement covering Marketplace, Courses, Glint, and Testing payouts, ID verification, and publishing rules."
  },
  "/commercial-access-agreement": {
    title: "Foundry Commercial Access Agreement",
    description:
      "Rules for paid opportunities started on Foundry, including platform workflows, fees, moderation, and legal remedies."
  },
  "/biometric-data-policy": {
    title: "Biometric Data Policy",
    description:
      "What ID images and face data Foundry's identity verification collects, why, who holds them, and the schedule for destroying them."
  },
  "/roadmap": {
    title: "Roadmap",
    description:
      "What Foundry has shipped, what is actively in progress across Waves 1-3, and ideas under consideration."
  },
  "/about": {
    title: "About Foundry",
    description:
      "Act like a professional, show real work, and get out what you put in. Why Foundry exists, who it is built for, and who should look elsewhere."
  },
  "/help": {
    title: HELP_TITLE,
    description: HELP_DESCRIPTION
  },
  "/guidelines": {
    title: "Community Guidelines",
    description:
      "Foundry's standards for honest work, respectful collaboration, AI transparency, recruitment, reporting, and community participation."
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
  ...Object.fromEntries(
    Object.entries(startingGuides).map(([id, guide]) => [
      `/learning/start/${id}`,
      { title: guide.title, description: guide.intro }
    ])
  )
};
