import type { EditorialPath } from "../domain/editorial-paths.ts";

/** Lightweight title/description index so route metadata and page titles never pull full guide prose into the main entry chunk. */
export const editorialGuideMetadata: Record<EditorialPath, { title: string; description: string }> = {
  "/learning/screening-game": {
    title: "How to Screen Game Development Collaborators",
    description:
      "Evaluate an indie game collaborator's playable work, contribution, availability, review habits, and expectations before committing to a shared project."
  },
  "/learning/joining-project": {
    title: "How to Join a Collaborative Project",
    description:
      "Find a suitable project, evaluate its evidence and role, present relevant work, and agree on a manageable first contribution with clear expectations."
  },
  "/learning/starting-project": {
    title: "How to Start a Collaborative Project",
    description:
      "Turn an existing prototype or design into a clear project brief, define the next contribution, and prepare evidence and terms before recruiting collaborators."
  },
  "/learning/indie-game-revenue-sharing": {
    title: "Planning Revenue-Sharing Arrangements for Indie Game Projects",
    description:
      "Define a revenue base, costs, contribution scope, reporting, ownership, and exit terms before agreeing to revenue share on an indie game project."
  },
  "/learning/vetting-ai-development-collaborators": {
    title: "How to Vet Collaborators for AI-Assisted Application Development",
    description:
      "Evaluate an AI-assisted developer's reasoning, code ownership, security habits, review evidence, and handoff quality before starting an application project together."
  },
  "/learning/remote-development-feedback": {
    title: "Organizing Remote Development Feedback and Reviews",
    description:
      "Make asynchronous development reviews useful with a clear question, exact artifact version, actionable observations, recorded decisions, and a practical handoff."
  },
  "/learning/hive-coding": {
    title: "What Is Hive-Coding?",
    description:
      "Hive-Coding is a team building software or games with AI, reviewing each other's changes and finishing what it starts. See how it differs from vibe coding and how a team does it on Foundry."
  }
};
