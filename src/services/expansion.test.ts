import { beforeEach, describe, expect, it } from "vitest";
import { makeSeed } from "./seed";
import { MockFoundry } from "./mock";
import { MemoryPersistence } from "./persistence";
import { migrateDomain } from "./migrations";
import {
  categoryLabels,
  enumLabel,
  PROJECT_CATEGORIES,
  uiLabel,
} from "../domain/labels";
import {
  includesOpenness,
  validateOpportunities,
  validateProfessionalProfile,
} from "../domain/profile-validation";
import type { Profile } from "../domain/models";
describe("non-destructive schema migration", () => {
  it("preserves user projects, edits, IDs, recruitment and messages without guessing a software category", () => {
    const old: any = structuredClone(makeSeed());
    old.schemaVersion = 1;
    for (const p of old.projects) {
      delete p.categories;
      delete p.legacyCategory;
    }
    for (const p of old.profiles) {
      for (const key of [
        "projectInterests",
        "technologyExperience",
        "professionalExperience",
        "shippedWork",
        "education",
        "openness",
        "opennessMatch",
      ])
        delete p[key];
    }
    old.projects[1].name = "My User-Created Research Tool";
    old.projects[1].recruitment = "paused";
    old.messages.push({
      id: "message-user",
      conversationId: "conversation-avery",
      senderId: "avery",
      body: "Keep this user message.",
      createdAt: "2026-10-24T15:00:00.000Z",
      mediaIds: [],
    });
    const next = migrateDomain(old);
    expect(next.schemaVersion).toBe(6);
    expect(next.projects[0].categories).toEqual(["games"]);
    expect(next.projects[1]).toMatchObject({
      id: "threadline",
      name: "My User-Created Research Tool",
      recruitment: "paused",
      categories: [],
      legacyCategory: "software",
    });
    expect(next.messages.at(-1)?.body).toBe("Keep this user message.");
    expect(next.profiles[1].technologyExperience).toEqual([]);
    expect(next.profiles[1].openness.some((p) => p.kind === "paid-work")).toBe(
      true,
    );
    expect(
      next.offers.every((o) =>
        o.revisions.every((r) => Array.isArray(r.opportunities)),
      ),
    ).toBe(true);
  });
  it("replaces only known old software covers and preserves custom media", () => {
    const old: any = makeSeed();
    old.schemaVersion = 2;
    const patch = old.projects.find((p: any) => p.id === "patchwork");
    patch.preview = "software";
    patch.cover = "/media/software.webp";
    const custom = old.projects.find((p: any) => p.id === "fieldnotes");
    custom.cover = "/my-custom-interface.webp";
    custom.preview = "image";
    const result = migrateDomain(old);
    expect(result.projects.find((p) => p.id === "patchwork")).toMatchObject({
      preview: "product",
      cover: "/media/products/patchwork-component-inspector.webp",
    });
    expect(result.projects.find((p) => p.id === "fieldnotes")?.cover).toBe(
      "/my-custom-interface.webp",
    );
    expect(result.projects).toHaveLength(old.projects.length);
  });
  it("is idempotent and preserves intentionally empty new preferences", () => {
    const raw = makeSeed();
    raw.profiles[1].openness = [];
    const first = migrateDomain(raw);
    expect(first.profiles[1].openness).toEqual([]);
    expect(migrateDomain(first)).toEqual(first);
  });
  it("preserves legacy interests instead of inventing narrower classifications", () => {
    const raw: any = makeSeed();
    raw.schemaVersion = 1;
    delete raw.profiles[1].projectInterests;
    delete raw.profiles[1].legacyInterests;
    const next = migrateDomain(raw);
    expect(next.profiles[1].projectInterests).toEqual([]);
    expect(next.profiles[1].legacyInterests).toEqual(["software"]);
    expect(
      categoryLabels(next.profiles[1].projectInterests, "software"),
    ).toEqual(["Software"]);
  });
  it("rejects future schemas without discarding records", () => {
    const raw: any = makeSeed();
    raw.schemaVersion = 99;
    expect(() => migrateDomain(raw)).toThrow(/unsupported/);
    expect(raw.projects).toHaveLength(12);
  });
});
describe("explicit display labels", () => {
  it("keeps enums consistent without modifying the underlying identifier", () => {
    expect(enumLabel("active development")).toBe("Active Development");
    expect(enumLabel("revenue share")).toBe("Revenue Share");
    expect(enumLabel("plugins-extensions")).toBe("Plugins & Extensions");
    expect(PROJECT_CATEGORIES.map(([value]) => value)).toEqual(expect.arrayContaining(["games", "developer-tools", "assets", "audio-video", "design", "interactive-experiences"]));
  });
  it("preserves technology names, acronyms and normal user text", () => {
    expect(uiLabel("AI tools and TypeScript on iOS")).toBe(
      "AI Tools and TypeScript on iOS",
    );
    expect(uiLabel("GitHub API for macOS with C++ and C#")).toBe(
      "GitHub API for macOS with C++ and C#",
    );
    expect(enumLabel("my unconventional project name")).toBe(
      "my unconventional project name",
    );
  });
});
let api: MockFoundry;
beforeEach(async () => {
  const persistence = new MemoryPersistence(), seed = makeSeed();
  seed.projects.find(project => project.id === "orbit-salvage")!.workPublishedAt = "2026-10-31T00:00:00Z";
  await persistence.write(seed);
  api = new MockFoundry(persistence);
  await api.session.enter("avery");
});
describe("categories, professional records and openness through contracts", () => {
  it("matches any selected category, then ANDs other filter groups", async () => {
    const matches = await api.catalog.projects({
      categories: ["games", "developer-tools"],
      pageSize: 50,
    });
    expect(matches.items.some((p) => p.id === "afterlight")).toBe(true);
    expect(matches.items.some((p) => p.id === "relay")).toBe(true);
    expect(matches.items.some((p) => p.id === "threadline")).toBe(false);
    const restricted = await api.catalog.projects({
      categories: ["games", "developer-tools"],
      stage: "beta",
      pageSize: 50,
    });
    expect(restricted.items.every((p) => p.stage === "beta")).toBe(true);
    expect(restricted.items.map((p) => p.id)).toContain("orbit-salvage");
  });
  it("persists multiple project categories when saving and reloading", async () => {
    await api.session.enter("morgan");
    const v = await api.view();
    const p = v.projects.find((p) => p.id === "relay")!;
    await api.projects.save(
      { ...p, categories: ["developer-tools", "plugins-extensions"] },
      v.roles.filter((r) => r.projectId === p.id),
      p.id,
      undefined,
      p.editingRevision ?? 0,
    );
    expect(
      (await api.view()).projects.find((x) => x.id === p.id)?.categories,
    ).toEqual(["developer-tools", "plugins-extensions"]);
    expect(
      (
        await api.catalog.projects({ categories: ["plugins-extensions"] })
      ).items.map((p) => p.id),
    ).toContain("relay");
  });
  it("creates, orders, edits and removes professional records with persistent service updates", async () => {
    let p = (await api.view()).profiles.find((p) => p.id === "avery")!;
    const extra = {
      id: "tech-extra",
      name: "TypeScript",
      kind: "technology" as const,
      startedAt: "2024-04",
      activeMonths: 18,
      usage: "current" as const,
      proficiency: "confident" as const,
      purpose:
        "Implement typed design prototypes and review their state models.",
      portfolioIds: [p.portfolio[0].id],
    };
    await api.profiles.update({
      technologyExperience: [extra, ...p.technologyExperience],
      professionalExperience: [
        {
          id: "job-extra",
          role: "Independent Designer",
          organization: "Independent Work",
          startDate: "2024-01",
          current: true,
          responsibilities: "Design and review a defined interface scope.",
          accomplishments: "Completed an annotated source-review prototype.",
          url: "/evidence/portfolio-avery.md",
        },
      ],
      shippedWork: [
        {
          id: "release-extra",
          title: "Source Review Sample",
          kind: "application",
          releasedAt: "2025-05-01",
          platforms: "Web",
          url: "/evidence/portfolio-avery.md",
          collaboration: "team",
          role: "Designer",
          contribution:
            "Designed the source inspector and reviewed keyboard behavior.",
          tools: ["Figma", "TypeScript"],
        },
      ],
      education: [
        {
          id: "study-extra",
          kind: "independent-study",
          title: "Accessible Interface Practice",
          provider: "Independent Study",
          startDate: "2023-02",
        },
      ],
    });
    p = (await api.view()).profiles.find((p) => p.id === "avery")!;
    expect(p.technologyExperience[0].id).toBe("tech-extra");
    expect(p.shippedWork[0].contribution).toContain("source inspector");
    await api.profiles.update({
      technologyExperience: p.technologyExperience.slice(1),
      portfolio: p.portfolio.map((x, i) =>
        i
          ? x
          : {
              ...x,
              aiContribution: "Explored draft alternatives.",
              humanContribution: "Designed and tested the final flow.",
              review: "Corrected focus behavior after removing a source.",
            },
      ),
    });
    p = (await api.view()).profiles.find((p) => p.id === "avery")!;
    expect(p.technologyExperience.some((x) => x.id === "tech-extra")).toBe(
      false,
    );
    expect(p.portfolio[0].review).toContain("focus behavior");
  });
  it("filters discipline and the proficiency of the matching tool", async () => {
    const p = (await api.view()).profiles.find((p) => p.id === "avery")!;
    await api.profiles.update({
      technologyExperience: [
        {
          id: "tool-f",
          name: "Figma",
          kind: "technology",
          startedAt: "2022-01",
          usage: "current",
          proficiency: "advanced",
          purpose: "Design prototypes.",
          portfolioIds: [],
        },
        {
          id: "tool-c",
          name: "Claude",
          kind: "ai-tool",
          startedAt: "2025-01",
          usage: "recent",
          proficiency: "exploring",
          purpose: "Explore alternatives.",
          portfolioIds: [],
        },
      ],
    });
    expect(
      (
        await api.catalog.people({
          search: "Avery",
          technology: "Claude",
          proficiency: "advanced",
        })
      ).total,
    ).toBe(0);
    expect(
      (
        await api.catalog.people({
          search: "Avery",
          technology: "Figma",
          proficiency: "advanced",
          discipline: "Product design",
        })
      ).total,
    ).toBe(1);
  });
  it("persists openness selections independently from offered compensation", async () => {
    await api.profiles.update({
      openness: [{ kind: "paid-work" }, { kind: "hobby-collaboration" }],
    });
    const p = (await api.view()).profiles.find((p) => p.id === "avery")!;
    expect(p.openness).toEqual([
      { kind: "paid-work" },
      { kind: "hobby-collaboration" },
    ]);
    expect(p.compensationPreferences).toContain("cash");
    expect(
      (
        await api.catalog.people({
          search: "Avery",
          openness: ["hobby-collaboration"],
        })
      ).total,
    ).toBe(1);
  });
});
describe("profile selections and offered opportunity timing", () => {
  it("migrates legacy combination settings without discarding selections or imposing requirements", () => {
    const original: any = makeSeed();
    original.schemaVersion = 4;
    original.profiles[0].opennessMatch = "all";
    original.profiles[0].openness = [
      { kind: "paid-work", preferred: true, conditions: "Former constraint" },
      { kind: "equity-ownership", preferred: false, conditions: "" },
    ];
    original.savedSearches = [
      {
        id: "search",
        query: "opennessMode=all&openness=paid-work&technology=TypeScript",
      },
    ];
    const migrated = migrateDomain(original),
      p = migrated.profiles[0];
    expect(p).not.toHaveProperty("opennessMatch");
    expect(p.openness).toEqual([
      { kind: "paid-work" },
      { kind: "equity-ownership" },
    ]);
    expect(includesOpenness(p, ["paid-work"])).toBe(true);
    expect(includesOpenness(p, ["skill-exchange", "equity-ownership"])).toBe(
      true,
    );
    expect(migrated.savedSearches[0].query).toBe(
      "openness=paid-work&technology=TypeScript",
    );
    expect(migrateDomain(migrated)).toEqual(migrated);
  });
  it("validates actual financial offers separately from potential opportunities", () => {
    const cash = makeSeed().roles[1].compensation;
    expect(() =>
      validateOpportunities(
        [
          {
            id: "future",
            kind: "full-time",
            timing: "potential",
            conditions: "",
          },
        ],
        cash,
      ),
    ).toThrow();
    expect(() =>
      validateOpportunities(
        [
          {
            id: "future",
            kind: "full-time",
            timing: "potential",
            conditions: "Only if external funding is secured.",
          },
        ],
        cash,
      ),
    ).not.toThrow();
    expect(() =>
      validateOpportunities(
        [{ id: "now", kind: "full-time", timing: "current", conditions: "" }],
        cash,
      ),
    ).toThrow();
    expect(() =>
      validateOpportunities(
        [
          {
            id: "cash-claim",
            kind: "paid-work",
            timing: "current",
            conditions: "",
          },
        ],
        { ...cash, kinds: ["unpaid"], unpaidCredit: "Named credit" },
      ),
    ).toThrow();
  });
  it("requires a person’s contribution to a team release and sensible experience dates", () => {
    const p = makeSeed().profiles[1];
    expect(() =>
      validateProfessionalProfile({
        ...p,
        shippedWork: [{ ...p.shippedWork[0], contribution: "" }],
      }),
    ).toThrow();
    expect(() =>
      validateProfessionalProfile({
        ...p,
        professionalExperience: [
          {
            ...p.professionalExperience[0],
            current: false,
            startDate: "2025-01",
            endDate: "2024-01",
          },
        ],
      }),
    ).toThrow();
    expect(() => validateProfessionalProfile(p)).not.toThrow();
  });
});
