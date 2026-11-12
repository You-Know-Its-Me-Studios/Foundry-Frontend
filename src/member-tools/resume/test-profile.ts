import type { Profile } from "../../domain/models";

/** Test support only: a complete member profile for resume tests. Not imported by application code. */
export function resumeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "owner-1",
    name: "Ada Quinn",
    handle: "adaq",
    headline: "Gameplay engineer and technical designer",
    bio: "I build systems-driven games with small teams.\nI care about readable code and playable prototypes.",
    disciplines: ["Programming", "Technical Art"],
    skills: ["TypeScript", "C#"],
    tools: ["Unity", "Blender"],
    interests: ["game"],
    availability: "open",
    hours: 20,
    timezone: "Europe/Berlin",
    workingHours: "Weekday evenings",
    overlapStart: 9,
    overlapEnd: 17,
    compensationPreferences: ["revenue share"],
    aiWorkflow: ["Code review assistance"],
    portfolio: [
      {
        id: "sample-1",
        presentation: "sample",
        title: "Grapple Prototype",
        description: "A physics grappling prototype.\n- Tuned rope constraints",
        url: "https://ada.example/grapple",
        kind: "playable",
        humanContribution: "All gameplay code",
        aiContribution: "Generated placeholder textures",
        review: "Replaced generated textures before release"
      },
      {
        id: "case-1",
        presentation: "case-study",
        title: "Save System Rewrite",
        description: "Case study of a save migration.",
        mediaId: "media-9",
        kind: "technical-breakdown"
      }
    ],
    visibility: "public",
    showTimezone: false,
    notifications: { recruitment: true, messages: true },
    blockedIds: ["blocked-person-7"],
    onboardingComplete: true,
    intent: "contribute",
    projectInterests: [],
    technologyExperience: [
      {
        id: "tech-1",
        name: "Blender",
        kind: "technology",
        startedAt: "2019-04",
        usage: "current",
        proficiency: "confident",
        purpose: "Modelling props",
        portfolioIds: []
      }
    ],
    professionalExperience: [
      {
        id: "exp-1",
        role: "Gameplay Engineer",
        organization: "Lantern Works",
        startDate: "2022-03",
        current: true,
        responsibilities: "Own combat and traversal systems.",
        accomplishments: "- Shipped two seasonal updates\n- Cut load times by 40%",
        url: "https://lantern.example/credits"
      },
      {
        id: "exp-2",
        role: "Junior Programmer",
        organization: "Pebble Studio",
        startDate: "2019-06",
        endDate: "2022-02",
        current: false,
        responsibilities: "Built UI tooling.",
        accomplishments: "Created the localisation pipeline."
      }
    ],
    shippedWork: [
      {
        id: "ship-1",
        title: "Harbor Lights",
        kind: "game",
        releasedAt: "2023-11-02",
        platforms: "PC, Switch",
        url: "https://store.example/harbor",
        collaboration: "team",
        role: "Systems programmer",
        contribution: "Implemented the boat physics and save system.",
        tools: ["Unity", "C#"]
      }
    ],
    education: [
      {
        id: "edu-1",
        kind: "education",
        title: "BSc Computer Science",
        provider: "Northfield University",
        startDate: "2015-09",
        endDate: "2019-06"
      },
      {
        id: "edu-2",
        kind: "certification",
        title: "Unity Certified Programmer",
        provider: "Unity",
        startDate: "2021-01",
        url: "https://unity.example/cert/1"
      }
    ],
    openness: [],
    moderationHidden: false,
    ...overrides
  };
}

/** A profile whose real entries span several pages, for pagination tests. */
export function longResumeProfile(): Profile {
  const base = resumeProfile();
  return {
    ...base,
    professionalExperience: Array.from({ length: 14 }, (_, index) => ({
      id: `exp-long-${index}`,
      role: `Engineer ${index + 1}`,
      organization: `Studio ${index + 1}`,
      startDate: `20${String(10 + (index % 10)).padStart(2, "0")}-0${(index % 9) + 1}`,
      endDate: `20${String(11 + (index % 10)).padStart(2, "0")}-0${(index % 9) + 1}`,
      current: false,
      responsibilities: `Responsible for systems area ${index + 1}, including design reviews, implementation, profiling and handover documentation for the wider team across several milestones.`,
      accomplishments: `- Delivered milestone ${index + 1} on schedule\n- Mentored two engineers on area ${index + 1}\n- Reduced crash rate in area ${index + 1} by tracking and fixing the most frequent faults`
    }))
  };
}
