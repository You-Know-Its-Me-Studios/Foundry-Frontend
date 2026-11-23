import { describe, expect, it } from "vitest";
import {
  buildResume,
  emptyResumeChoices,
  isChosen,
  paperForLocale,
  resumeDate,
  resumeFileName,
  resumeHref,
  resumeOptions,
  setChoice,
  type ResumeContext
} from "./model";
import { resumeProfile } from "./test-profile";

const context: ResumeContext = {
  origin: "https://foundry.test",
  email: "ada@example.com",
  portfolioUrl: "https://ada.example"
};
const minimal = () =>
  resumeProfile({
    headline: "",
    bio: "",
    disciplines: [],
    skills: [],
    tools: [],
    portfolio: [],
    technologyExperience: [],
    professionalExperience: [],
    shippedWork: [],
    education: []
  });

describe("resume model", () => {
  it("builds a structured resume only from the owner's real profile data", () => {
    const resume = buildResume(resumeProfile(), emptyResumeChoices(), context);
    expect(resume.name).toBe("Ada Quinn");
    expect(resume.headline).toBe("Gameplay engineer and technical designer");
    expect(resume.sections.map(section => section.title)).toEqual([
      "Summary",
      "Professional Experience",
      "Shipped Projects",
      "Portfolio",
      "Skills",
      "Education & Training"
    ]);
    const [summary, experience, projects, portfolio, skills, education] = resume.sections;
    expect(summary.paragraphs).toEqual([
      "I build systems-driven games with small teams.",
      "I care about readable code and playable prototypes."
    ]);
    expect(experience.entries[0]).toMatchObject({
      title: "Gameplay Engineer",
      subtitle: "Lantern Works",
      dates: "Mar 2022 – Present",
      paragraphs: ["Own combat and traversal systems."],
      bullets: ["Shipped two seasonal updates", "Cut load times by 40%"],
      link: { href: "https://lantern.example/credits" }
    });
    expect(experience.entries[1]).toMatchObject({
      dates: "Jun 2019 – Feb 2022",
      bullets: ["Created the localisation pipeline."]
    });
    expect(experience.entries[1].link).toBeUndefined();
    expect(projects.entries[0]).toMatchObject({
      title: "Harbor Lights",
      subtitle: "Systems programmer",
      dates: "Nov 2023",
      meta: "Game · PC, Switch · Team Project",
      details: [{ label: "Tools", text: "Unity, C#" }]
    });
    expect(portfolio.entries[0]).toMatchObject({
      meta: "Work Sample · Playable Build",
      paragraphs: ["A physics grappling prototype."],
      bullets: ["Tuned rope constraints"]
    });
    expect(portfolio.entries[0].details).toEqual([
      { label: "My Contribution", text: "All gameplay code" },
      { label: "AI Contribution", text: "Generated placeholder textures" },
      { label: "Review & Corrections", text: "Replaced generated textures before release" }
    ]);
    expect(portfolio.entries[1].link?.href).toBe("https://foundry.test/people/owner-1#work-case-1");
    // Blender is described under technology experience, so it is not repeated as a plain tool.
    expect(skills.groups).toEqual([
      { label: "Disciplines", items: ["Programming", "Technical Art"] },
      { label: "Skills", items: ["TypeScript", "C#"] },
      { label: "Tools", items: ["Unity"] },
      { label: "AI Tools & Technology", items: ["Blender (Confident)"] }
    ]);
    expect(
      education.entries.map(entry => [entry.title, entry.subtitle, entry.dates, entry.meta])
    ).toEqual([
      ["BSc Computer Science", "Northfield University", "Sep 2015 – Jun 2019", undefined],
      ["Unity Certified Programmer", "Unity", "Jan 2021", "Certification"]
    ]);
  });

  it("omits empty sections and invents nothing for a limited profile", () => {
    const resume = buildResume(minimal(), emptyResumeChoices(), context);
    expect(resume.sections).toEqual([]);
    expect(resume.headline).toBeUndefined();
    const options = resumeOptions(minimal(), context);
    expect(options.sections).toEqual([]);
    expect(options.missing.map(item => [item.id, item.href])).toEqual([
      ["summary", "/workspace/settings?tab=profile"],
      ["experience", "/workspace/settings?tab=experience"],
      ["projects", "/workspace/settings?tab=portfolio"],
      ["portfolio", "/workspace/settings?tab=portfolio"],
      ["skills", "/workspace/settings?tab=profile"],
      ["education", "/workspace/settings?tab=experience"]
    ]);
    expect(options.missing.find(item => item.id === "experience")?.message).toBe(
      "No experience entries yet."
    );
  });

  it("skips incomplete records instead of filling gaps", () => {
    const profile = resumeProfile({
      professionalExperience: [
        {
          id: "blank",
          role: " ",
          organization: "",
          startDate: "",
          current: false,
          responsibilities: "",
          accomplishments: ""
        },
        {
          id: "org-only",
          role: "",
          organization: "Freelance",
          startDate: "2020-01",
          current: false,
          responsibilities: "",
          accomplishments: ""
        }
      ],
      shippedWork: [
        {
          id: "untitled",
          title: "",
          kind: "game",
          releasedAt: "",
          platforms: "",
          url: "",
          collaboration: "solo",
          role: "",
          contribution: "",
          tools: []
        }
      ]
    });
    const resume = buildResume(profile, emptyResumeChoices(), context);
    const experience = resume.sections.find(section => section.id === "experience")!;
    expect(experience.entries).toEqual([
      {
        id: "org-only",
        title: "Freelance",
        subtitle: undefined,
        dates: "Jan 2020",
        paragraphs: [],
        bullets: [],
        details: [],
        link: undefined
      }
    ]);
    expect(resume.sections.some(section => section.id === "projects")).toBe(false);
    expect(resumeOptions(profile, context).missing.map(item => item.id)).toEqual(["projects"]);
  });

  it("respects section and item selections", () => {
    const profile = resumeProfile(),
      options = resumeOptions(profile, context);
    const section = (id: string) => options.sections.find(item => item.id === id)!;
    let choices = setChoice(emptyResumeChoices(), section("portfolio"), false);
    choices = setChoice(choices, section("experience").items[1], false);
    choices = setChoice(
      choices,
      section("summary").items.find(item => item.key === "summary:headline")!,
      false
    );
    const resume = buildResume(profile, choices, context);
    expect(resume.sections.map(item => item.id)).toEqual([
      "summary",
      "experience",
      "projects",
      "skills",
      "education"
    ]);
    expect(resume.sections[1].entries.map(entry => entry.id)).toEqual(["exp-1"]);
    expect(resume.headline).toBeUndefined();
    expect(isChosen(choices, section("portfolio"))).toBe(false);
    // Turning everything back on restores the full resume.
    const restored = [
      section("portfolio"),
      section("experience").items[1],
      section("summary").items[0]
    ].reduce((current, option) => setChoice(current, option, true), choices);
    expect(buildResume(profile, restored, context)).toEqual(
      buildResume(profile, emptyResumeChoices(), context)
    );
  });

  it("excludes the account email until the owner selects it and never takes contact details from the profile", () => {
    const profile = resumeProfile(),
      options = resumeOptions(profile, context);
    const email = options.contact.find(option => option.key === "contact:email")!;
    expect(email.optIn).toBe(true);
    expect(JSON.stringify(buildResume(profile, emptyResumeChoices(), context))).not.toContain(
      "ada@example.com"
    );
    const chosen = buildResume(profile, setChoice(emptyResumeChoices(), email, true), context);
    expect(chosen.contact[0]).toEqual({
      label: "Email",
      text: "ada@example.com",
      href: "mailto:ada@example.com"
    });
    expect(
      resumeOptions(profile, { origin: context.origin }).contact.some(
        option => option.key === "contact:email"
      )
    ).toBe(false);
    expect(
      buildResume(profile, emptyResumeChoices(), context).contact.map(item => item.href)
    ).toEqual(["https://foundry.test/people/owner-1", "https://ada.example/"]);
  });

  it("does not link private or moderated profiles and keeps members-only links opt-in", () => {
    for (const overrides of [{ visibility: "private" as const }, { moderationHidden: true }]) {
      const profile = resumeProfile(overrides);
      expect(
        resumeOptions(profile, context).contact.some(option => option.key === "contact:profile")
      ).toBe(false);
      const resume = buildResume(profile, emptyResumeChoices(), context);
      expect(JSON.stringify(resume)).not.toContain("/people/owner-1");
    }
    const members = resumeProfile({ visibility: "members" });
    expect(
      buildResume(members, emptyResumeChoices(), context).contact.some(
        item => item.label === "Foundry profile"
      )
    ).toBe(false);
    expect(
      resumeOptions(members, context).contact.find(option => option.key === "contact:profile")
    ).toMatchObject({ optIn: true });
  });

  it("leaves out private preferences, account fields and moderation data", () => {
    const text = JSON.stringify(buildResume(resumeProfile(), emptyResumeChoices(), context));
    for (const value of [
      "blocked-person-7",
      "revenue share",
      "Europe/Berlin",
      "Weekday evenings",
      "Code review assistance",
      "moderation"
    ])
      expect(text).not.toContain(value);
  });

  it("lists Project-Confirmed Contributions with a link to verify each receipt", () => {
    const withReceipts: ResumeContext = {
      ...context,
      confirmedContributions: [
        {
          id: "receipt-1",
          projectName: "Night Signal",
          contributionTitle: "Radio dial mix",
          version: 3,
          role: "Sound Designer",
          aiDisclosure: "Cleaned noise with an AI tool, mixed by hand",
          acceptedAt: "2026-11-02T10:00:00.000Z"
        }
      ]
    };
    const options = resumeOptions(minimal(), withReceipts);
    expect(options.sections.map(section => section.id)).toEqual(["confirmed"]);
    expect(options.missing.some(item => item.id === "confirmed")).toBe(false);
    const section = buildResume(minimal(), emptyResumeChoices(), withReceipts).sections[0];
    expect(section.title).toBe("Project-Confirmed Contributions");
    expect(section.entries[0]).toMatchObject({
      title: "Radio dial mix",
      subtitle: "Night Signal",
      dates: "Nov 2026",
      meta: "Sound Designer · Iteration 3 accepted by the project",
      details: [
        { label: "AI Workflow Disclosed", text: "Cleaned noise with an AI tool, mixed by hand" }
      ],
      link: { href: "https://foundry.test/receipts/receipt-1" }
    });
  });
  it("formats dates and accepts only HTTP(S) or Foundry-relative links", () => {
    expect(resumeDate("2024-02")).toBe("Feb 2024");
    expect(resumeDate("2024-02-29")).toBe("Feb 2024");
    expect(resumeDate("Spring 2020")).toBe("Spring 2020");
    expect(resumeHref("javascript:alert(1)", "https://foundry.test")).toBeUndefined();
    expect(resumeHref("//evil.example/x", "https://foundry.test")).toBeUndefined();
    expect(resumeHref("/projects/p1", "https://foundry.test")).toBe(
      "https://foundry.test/projects/p1"
    );
    expect(resumeHref("ftp://files.example", "https://foundry.test")).toBeUndefined();
    const resume = buildResume(
      resumeProfile({
        portfolio: [{ id: "x", title: "Unsafe", description: "", url: "javascript:alert(1)" }]
      }),
      emptyResumeChoices(),
      context
    );
    expect(
      resume.sections.find(section => section.id === "portfolio")!.entries[0].link
    ).toBeUndefined();
  });

  it("chooses paper size and file names", () => {
    expect(paperForLocale("en-US")).toBe("letter");
    expect(paperForLocale("en-GB")).toBe("a4");
    expect(paperForLocale("de")).toBe("a4");
    expect(resumeFileName("Ada Quinn", "pdf")).toBe("Ada-Quinn-Resume.pdf");
    expect(resumeFileName("José / Ñ", "docx")).toBe("José-Ñ-Resume.docx");
  });
});
