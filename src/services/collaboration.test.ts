import { describe, it, expect } from "vitest";
import { MemoryPersistence } from "./persistence";
import { MockFoundry } from "./mock";
import { makeSeed } from "./seed";
import { migrateDomain } from "./migrations";
import {
  COMMITMENT_OPTIONS,
  DISCIPLINE_OPTIONS,
  matchesWeekly,
  roleDisciplines,
  recruitmentPolicy,
  validateWeekly,
  weeklyLabel,
} from "../domain/collaboration";
import { recruitmentChecklist } from "../domain/validation";
import { enumLabel } from "../domain/labels";

async function fixture(edit?: (d: ReturnType<typeof makeSeed>) => void) {
  const store = new MemoryPersistence();
  const d = makeSeed();
  edit?.(d);
  await store.write(d);
  const api = new MockFoundry(store);
  await api.view();
  return { api, store };
}
const applyInput = {
  roleId: "role-afterlight-1",
  message:
    "I can implement the instrument interface, test its keyboard behavior and document the handover.",
  portfolioIds: ["portfolio-avery-1"],
  availability: "Six hours weekly during the stated working window.",
};

describe("expanded definitions, migration and weekly boundaries", () => {
  it("has 30 grouped disciplines, exact shared labels and seven non-overlapping hour buckets", () => {
    expect(DISCIPLINE_OPTIONS).toHaveLength(30);
    expect(
      DISCIPLINE_OPTIONS.some((o) => o.value === ("AI workflows" as never)),
    ).toBe(false);
    expect(enumLabel("Product design")).toBe("Product Design");
    expect(enumLabel("closed-beta")).toBe("Closed Beta");
    expect(enumLabel("active")).toBe("Actively Recruiting");
    expect(enumLabel("invite-only")).toBe("Invite Only");
    expect(enumLabel("MLOps & Deployment")).toBe("MLOps & Deployment");
    for (const h of [0, 5, 6, 10, 11, 20, 21, 30, 31, 40, 41, 80, 168])
      expect(
        COMMITMENT_OPTIONS.filter(
          (o) =>
            o.value !== "flexible" &&
            matchesWeekly({ min: h, max: h, flexible: false }, [o.value]),
        ),
      ).toHaveLength(1);
  });
  it("preserves ambiguous stages, broad disciplines, terms, messages and Up to commitments", () => {
    const old: any = makeSeed();
    old.schemaVersion = 3;
    delete old.expressionsOfInterest;
    delete old.savedSearches;
    old.projects[1].stage = "beta";
    old.projects[6].stage = "released / maintenance";
    old.profiles[0].disciplines = ["Programming", "AI workflows"];
    for (const p of old.profiles) delete p.weeklyCommitment;
    for (const r of old.roles) {
      delete r.disciplines;
      delete r.terms.weeklyCommitment;
    }
    const next = migrateDomain(old);
    expect(next.projects[1].stage).toBe("beta");
    expect(next.projects[6].stage).toBe("released / maintenance");
    expect(next.profiles[0].disciplines).toContain("AI workflows");
    expect(next.profiles[0].weeklyCommitment).toEqual({
      min: 0,
      max: 10,
      flexible: false,
    });
    expect(next.roles[1].terms.weeklyCommitment).toEqual({
      min: 0,
      max: 6,
      flexible: false,
    });
    expect(next.messages).toEqual(old.messages);
    expect(next.applications).toEqual(old.applications);
    expect(migrateDomain(next)).toEqual(next);
  });
  it("validates whole hours, custom ranges, flexibility and the absolute 168-hour ceiling", () => {
    for (const c of [
      { min: 41, max: 50, flexible: false },
      { min: 168, max: 168, flexible: false },
      { flexible: true },
      { min: 0, max: 5, flexible: true },
    ])
      expect(() => validateWeekly(c)).not.toThrow();
    for (const c of [
      { min: 5, max: 4, flexible: false },
      { min: 1.5, max: 5, flexible: false },
      { min: 0, max: 169, flexible: false },
      { min: -1, max: 5, flexible: false },
      { min: 3, flexible: false },
      { flexible: false },
      { min: 0, max: 0, flexible: false },
    ])
      expect(() => validateWeekly(c)).toThrow();
    expect(weeklyLabel({ min: 0, max: 5, flexible: false })).toBe(
      "Up to 5 Hours / Week",
    );
  });
  it("uses overlapping ranges, OR buckets and explicit flexibility without unlimited numeric matches", () => {
    expect(matchesWeekly({ min: 8, max: 12, flexible: false }, ["11-20"])).toBe(
      true,
    );
    expect(
      matchesWeekly({ min: 8, max: 12, flexible: false }, ["up-to-5", "21-30"]),
    ).toBe(false);
    expect(matchesWeekly({ flexible: true }, ["41-plus"])).toBe(false);
    expect(matchesWeekly({ min: 1, max: 5, flexible: true }, ["41-plus"])).toBe(
      false,
    );
    expect(
      matchesWeekly({ min: 1, max: 5, flexible: true }, ["flexible"]),
    ).toBe(true);
  });
});

describe("catalog and persisted editing", () => {
  it("requires discipline and commitment (and compensation) on the same role", async () => {
    const { api } = await fixture((d) => {
      const rs = d.roles.filter((r) => r.projectId === "afterlight");
      rs[0].disciplines = ["3D art"];
      rs[0].terms.weeklyCommitment = { min: 24, max: 30, flexible: false };
      rs[1].disciplines = ["Product design"];
      rs[1].terms.weeklyCommitment = { min: 5, max: 5, flexible: false };
    });
    const q = {
      disciplines: ["Product design"],
      commitments: ["21-30"],
      pageSize: 50,
    };
    expect(
      (await api.catalog.projects(q)).items.some((p) => p.id === "afterlight"),
    ).toBe(false);
    expect(
      (
        await api.catalog.projects({
          ...q,
          disciplines: ["3D art", "Programming"],
        })
      ).items.some((p) => p.id === "afterlight"),
    ).toBe(true);
  });
  it("persists multiple role disciplines, stage, independent Early Access and exact/custom hours", async () => {
    const { api, store } = await fixture();
    await api.session.enter("morgan");
    const d = await api.view();
    const p = d.projects.find((p) => p.id === "relay")!;
    const roles = d.roles.filter((r) => r.projectId === p.id);
    roles[0].disciplines = ["Agent Development", "Workflow Automation"];
    roles[0].terms.weeklyCommitment = { min: 41, max: 48, flexible: true };
    await api.projects.save(
      { ...p, stage: "research-validation", earlyAccess: true },
      roles,
      p.id,
      undefined,
      p.editingRevision ?? 0,
    );
    const reloaded = new MockFoundry(store);
    const next = await reloaded.view();
    expect(next.projects.find((p) => p.id === "relay")).toMatchObject({
      stage: "research-validation",
      earlyAccess: true,
    });
    expect(
      roleDisciplines(next.roles.find((r) => r.id === roles[0].id)!),
    ).toEqual(["Agent Development", "Workflow Automation"]);
    expect(
      (
        await reloaded.catalog.projects({
          disciplines: ["Workflow Automation"],
          commitments: ["41-plus"],
          earlyAccess: "true",
        })
      ).items.map((p) => p.id),
    ).toContain("relay");
  });
  it("persists contributor ranges and filters discipline alternatives with other groups ANDed", async () => {
    const { api } = await fixture();
    await api.session.enter("avery");
    await api.profiles.update({
      disciplines: ["AI Evaluation", "UX Research"],
      weeklyCommitment: { min: 41, max: 50, flexible: true },
    });
    expect(
      (
        await api.catalog.people({
          disciplines: ["AI Evaluation", "Technical Art"],
          commitments: ["41-plus"],
        })
      ).items.map((p) => p.id),
    ).toContain("avery");
    expect(
      (
        await api.catalog.people({
          disciplines: ["AI Evaluation"],
          commitments: ["up-to-5"],
        })
      ).items.map((p) => p.id),
    ).not.toContain("avery");
    await expect(
      api.profiles.update({
        weeklyCommitment: { min: 51, max: 50, flexible: false },
      }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
  });
  it("requires an open role for introductions and retains inspectable evidence without the retired field", () => {
    const d = makeSeed(), p = { ...d.projects[0], stage: "research-validation" as const, recruitment: "interest" as const };
    const roles = d.roles.filter(role => role.projectId === p.id);
    expect(recruitmentChecklist(p, [])).toContain("At least one open role with work expectations and structured compensation");
    expect(recruitmentChecklist({ ...p, completed: undefined }, roles)).toEqual([]);
    expect(recruitmentChecklist({ ...p, evidence: [] }, roles).join(" ")).toMatch(/public evidence/);
  });
  it("saved searches retain expanded URL filters across reload and are scoped to their author", async () => {
    const { api, store } = await fixture();
    await api.session.enter("avery");
    const search = await api.library.saveSearch({
      kind: "projects",
      name: "AI Evaluation Work",
      query:
        "disciplines=AI+Evaluation&commitments=41-plus&stages=research-validation&page=2",
    });
    const next = new MockFoundry(store);
    expect((await next.view()).savedSearches[0].query).toBe(
      "disciplines=AI+Evaluation&commitments=41-plus&stages=research-validation",
    );
    await next.session.enter("morgan");
    expect((await next.view()).savedSearches).toEqual([]);
    await expect(next.library.removeSearch(search.id)).rejects.toMatchObject({
      code: "PERMISSION",
    });
  });
});

describe("recruitment policy and transitions", () => {
  it("keeps draft recruitment unavailable with an accurate reason", () => {
    const p = { ...makeSeed().projects[0], status: "draft" as const };
    const policy = recruitmentPolicy(p);
    expect(policy.apply).toBe(false);
    expect(policy.invite).toBe(false);
    expect(policy.reason).toBe("This project is not open for recruitment.");
  });
  for (const status of [
    "interest",
    "reviewing",
    "paused",
    "filled",
    "closed",
  ] as const)
    it(`${status} prevents new ordinary applications without deleting existing activity`, async () => {
      const { api } = await fixture();
      await api.session.enter("avery");
      const a = await api.recruitment.apply(applyInput);
      await api.session.enter("morgan");
      await api.projects.setRecruitment("afterlight", status);
      await api.session.enter("eli");
      await expect(
        api.recruitment.apply({
          ...applyInput,
          portfolioIds: ["portfolio-eli-1"],
        }),
      ).rejects.toMatchObject({ code: status === "interest" ? "CONFLICT" : "NOT_FOUND" });
      await api.session.enter("avery");
      expect((await api.view()).applications.some((x) => x.id === a.id)).toBe(
        true,
      );
    });
  it("Invite Only blocks unsolicited applications but permits invitations and conversation", async () => {
    const { api } = await fixture();
    await api.session.enter("morgan");
    const d = await api.view(),
      p = d.projects.find((p) => p.id === "afterlight")!;
    await api.projects.save(
      { ...p, applicationAccess: "invite-only" },
      d.roles.filter((r) => r.projectId === p.id),
      p.id,
      undefined,
      p.editingRevision ?? 0,
    );
    const invite = await api.recruitment.invite({
      roleId: applyInput.roleId,
      recipientId: "avery",
      message:
        "Your keyboard interaction work would suit our instrument interface.",
    });
    await api.session.enter("avery");
    await expect(api.recruitment.apply(applyInput)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    const c = await api.recruitment.respondInvitation(invite.id, true);
    expect(c?.participantIds).toContain("avery");
    expect(
      (await api.view()).memberships.some(
        (m) => m.profileId === "avery" && m.projectId === "afterlight",
      ),
    ).toBe(false);
  });
  it("Reviewing Applications permits offers and acceptance of existing applications", async () => {
    const { api } = await fixture();
    await api.session.enter("avery");
    const a = await api.recruitment.apply(applyInput);
    await api.session.enter("morgan");
    await api.projects.setRecruitment("afterlight", "reviewing");
    const r = (await api.view()).roles.find((r) => r.id === a.roleId)!;
    const o = await api.recruitment.offer({
      applicationId: a.id,
      roleId: r.id,
      recipientId: "avery",
      compensation: r.compensation,
      terms: r.terms,
      note: "Please review this scoped interface contribution.",
    });
    await api.session.enter("avery");
    await api.recruitment.respondOffer(o.id, 1, "accept");
    expect(
      (await api.view()).memberships.some(
        (m) => m.profileId === "avery" && m.projectId === "afterlight",
      ),
    ).toBe(true);
  });
  it("a block after an offer prevents acceptance without losing the pending offer", async () => {
    const { api } = await fixture();
    await api.session.enter("avery");
    const application = await api.recruitment.apply(applyInput);
    await api.session.enter("morgan");
    const role = (await api.view()).roles.find(role => role.id === application.roleId)!;
    const offer = await api.recruitment.offer({ applicationId: application.id, roleId: role.id, recipientId: "avery", compensation: role.compensation, terms: role.terms, note: "Please review the agreed contribution scope." });
    await api.profiles.block("avery", true);
    await api.session.enter("avery");
    await expect(api.recruitment.respondOffer(offer.id, 1, "accept")).rejects.toMatchObject({ code: "PERMISSION" });
    expect((await api.view()).offers.find(item => item.id === offer.id)?.status).toBe("pending");
  });
  it("Ongoing Recruitment keeps a role open after a member accepts", async () => {
    const { api } = await fixture();
    await api.session.enter("morgan");
    const d = await api.view(),
      p = d.projects.find((p) => p.id === "afterlight")!;
    await api.projects.save(
      { ...p, recruitmentType: "ongoing" },
      d.roles.filter((r) => r.projectId === p.id),
      p.id,
      undefined,
      p.editingRevision ?? 0,
    );
    await api.session.enter("avery");
    const a = await api.recruitment.apply(applyInput);
    await api.session.enter("morgan");
    const r = (await api.view()).roles.find((r) => r.id === a.roleId)!;
    const o = await api.recruitment.offer({
      applicationId: a.id,
      roleId: r.id,
      recipientId: "avery",
      compensation: r.compensation,
      terms: r.terms,
      note: "Ongoing work within the agreed interface scope.",
    });
    await api.session.enter("avery");
    await api.recruitment.respondOffer(o.id, 1, "accept");
    expect((await api.view()).roles.find((x) => x.id === r.id)?.status).toBe(
      "open",
    );
    await api.session.enter("eli");
    await expect(
      api.recruitment.apply({
        ...applyInput,
        portfolioIds: ["portfolio-eli-1"],
      }),
    ).resolves.toMatchObject({ status: "submitted" });
  });
  it("Open to Interest creates one introduction, owner review and notifications without membership", async () => {
    const { api } = await fixture();
    await api.session.enter("avery");
    const input = {
      projectId: "tidemark",
      message:
        "I can review the survey notebook and propose a concise first-run flow.",
    };
    const a = await api.recruitment.expressInterest(input);
    expect((await api.recruitment.expressInterest(input)).id).toBe(a.id);
    await api.session.enter("dara");
    expect((await api.view()).expressionsOfInterest).toHaveLength(1);
    await api.recruitment.reviewInterest(a.id, "reviewed");
    await api.session.enter("avery");
    const d = await api.view();
    expect(d.expressionsOfInterest[0].status).toBe("reviewed");
    expect(
      d.notifications.some((n) =>
        n.title.includes("reviewed your introduction"),
      ),
    ).toBe(true);
    expect(
      d.memberships.some(
        (m) => m.profileId === "avery" && m.projectId === "tidemark",
      ),
    ).toBe(false);
    await api.recruitment.reviewInterest(a.id, "withdrawn");
    expect((await api.view()).expressionsOfInterest[0].status).toBe(
      "withdrawn",
    );
  });
});
