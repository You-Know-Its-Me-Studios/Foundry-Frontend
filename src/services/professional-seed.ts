import type { OpennessKind, ProjectCategory } from "../domain/labels";
import type { Profile } from "../domain/models";
import { contributorCopy } from "./sample-copy";
export const seedCategories: Record<string, ProjectCategory[]> = {
  afterlight: ["games"],
  threadline: ["web-apps", "desktop-apps"],
  relay: ["web-apps", "developer-tools", "ai-tools-agents", "automation"],
  tidemark: ["games"],
  "orbit-salvage": ["games"],
  palinode: ["games"],
  mossbound: ["games"],
  "rust-country": ["games"],
  patchwork: ["developer-tools", "libraries-frameworks", "web-apps"],
  fieldnotes: ["web-apps", "mobile-apps"],
  "quiet-hours": ["desktop-apps", "developer-tools"],
  waypoint: ["ai-tools-agents", "developer-tools"],
};
export function professionalSeed(p: Profile, index: number): Profile {
  const project =
    p.id === "avery"
      ? "threadline"
      : p.id === "morgan"
        ? "afterlight"
        : p.id === "eli"
          ? "relay"
          : p.id === "noor"
            ? "afterlight"
            : p.id === "leo"
              ? "mossbound"
              : p.id === "dara"
                ? "tidemark"
                : p.id === "sana" || p.id === "owen"
                  ? "palinode"
                  : p.id === "alex"
                    ? "rust-country"
                    : p.id === "ines"
                      ? "patchwork"
                      : p.id === "kit"
                        ? "waypoint"
                        : p.id === "tess"
                          ? "orbit-salvage"
                          : "fieldnotes";
  const tools = Array.from(
    new Set([...p.tools, ...p.skills.slice(0, 1)]),
  ).slice(0, 3);
  const ai = (name: string) =>
    ["Claude", "Codex", "ChatGPT", "Ollama"].includes(name);
  const primary: OpennessKind =
    p.id === "avery"
      ? "paid-work"
      : index % 4 === 0
        ? "revenue-share"
        : index % 4 === 1
          ? "paid-work"
          : index % 4 === 2
            ? "mentorship-learning"
            : "skill-exchange";
  const secondary: OpennessKind =
    index % 3 === 0
      ? "studio-partnership"
      : index % 3 === 1
        ? "portfolio-development"
        : "release-credit";
  return {
    ...p,
    projectInterests: seedCategories[project],
    technologyExperience: tools.map((name, i) => ({
      id: `tech-${p.id}-${i}`,
      name,
      kind: ai(name) ? "ai-tool" : "technology",
      startedAt: ai(name) ? "2025-02" : `${2020 + (index % 4)}-03`,
      activeMonths: ai(name) ? 12 + (index % 7) : 24 + index * 2,
      usage: i === 2 ? "recent" : "current",
      proficiency: i === 0 ? "confident" : i === 1 ? "working" : "exploring",
      purpose: ai(name) ? p.aiWorkflow : contributorCopy[p.id].description,
      portfolioIds: [`portfolio-${p.id}-1`],
    })),
    professionalExperience: [
      {
        id: `experience-${p.id}-1`,
        role: p.headline,
        organization:
          index % 3 === 0
            ? "Independent Project Practice"
            : index % 3 === 1
              ? "Northbank Studio (Fictional)"
              : "Small-Team Collaboration (Sample)",
        startDate: `${2022 + (index % 3)}-04`,
        current: true,
        responsibilities: contributorCopy[p.id].description,
        accomplishments: contributorCopy[p.id].review,
        url: `/evidence/portfolio-${p.id}.md`,
      },
      ...(index % 3 === 0
        ? [
            {
              id: `experience-${p.id}-2`,
              role: `Scoped ${p.disciplines[0]} Contributor`,
              organization: "Independent Work (Sample)",
              startDate: "2021-01",
              endDate: "2022-03",
              current: false,
              responsibilities:
                "A bounded contribution reviewed by the project lead, with source files and acceptance notes included in the handover.",
              accomplishments: contributorCopy[p.id].description,
              url: `/evidence/portfolio-${p.id}.md`,
            },
          ]
        : []),
    ],
    shippedWork:
      index % 3 !== 2
        ? [
            {
              id: `release-${p.id}`,
              title: `${contributorCopy[p.id].title} — Sample Release`,
              kind: p.interests.includes("game") ? "game" : "application",
              releasedAt: `2025-${String(2 + (index % 9)).padStart(2, "0")}-18`,
              platforms: p.interests.includes("game")
                ? "Windows / Linux"
                : "Web",
              url: `/evidence/portfolio-${p.id}.md`,
              collaboration: index % 4 === 0 ? "solo" : "team",
              role: p.headline,
              contribution: contributorCopy[p.id].review,
              tools: p.tools.slice(0, 2),
            },
          ]
        : [],
    education: [
      {
        id: `education-${p.id}`,
        kind:
          index % 4 === 0
            ? "independent-study"
            : index % 4 === 1
              ? "course"
              : index % 4 === 2
                ? "education"
                : "certification",
        title:
          index % 4 === 0
            ? `${p.skills[0]} Practice & Review`
            : index % 4 === 1
              ? `${p.disciplines[0]} Workshop`
              : index % 4 === 2
                ? "Creative Software Practice"
                : "Technical Review Certificate (Sample)",
        provider:
          index % 4 === 0
            ? "Independent Study"
            : "Northbank Learning Studio (Fictional)",
        startDate: `${2020 + (index % 4)}-09`,
        endDate: `${2021 + (index % 4)}-05`,
        url: `/evidence/portfolio-${p.id}.md`,
      },
    ],
    openness: [
      {
        kind: primary,
        preferred: true,
        conditions:
          primary === "revenue-share"
            ? "For projects with a playable prototype and defined deductions."
            : primary === "paid-work"
              ? "Scoped work with a stated review and payment schedule."
              : primary === "mentorship-learning"
                ? "A named reviewer and an agreed learning scope."
                : "A bounded reciprocal scope agreed before work begins.",
      },
      {
        kind: secondary,
        preferred: false,
        conditions:
          secondary === "studio-partnership"
            ? "Interested after a scoped first contribution."
            : "",
      },
      ...(index % 4 === 0
        ? [
            {
              kind: "hobby-collaboration" as const,
              preferred: false,
              conditions: "Unpaid projects up to five hours per week.",
            },
          ]
        : index % 4 === 1
          ? [
              {
                kind: "full-time" as const,
                preferred: false,
                conditions: "Interested if the studio secures funding.",
              },
            ]
          : []),
    ],
    opennessMatch: "any",
    portfolio: p.portfolio.map((item, i) => ({
      ...item,
      kind:
        i === 0
          ? p.disciplines.includes("Programming")
            ? "code"
            : p.disciplines.includes("Product design") ||
                p.disciplines.includes("3D art") ||
                p.disciplines.includes("2D art")
              ? "art-design"
              : "technical-breakdown"
          : "technical-breakdown",
      aiContribution:
        i === 0 && index % 2 === 0
          ? "Draft alternatives and a first documentation outline."
          : undefined,
      humanContribution:
        i === 0 ? contributorCopy[p.id].description : undefined,
      review: i === 0 ? contributorCopy[p.id].review : undefined,
    })),
  };
}
