import { beforeEach, describe, expect, it } from "vitest";
import { MockFoundry } from "./mock";
import { MemoryPersistence } from "./persistence";
import { makeSeed } from "./seed";
import {
  ServiceError,
  type Application,
  type OfferInput,
  type ProjectInput,
  type RoleInput,
} from "../domain/models";
let store: MemoryPersistence;
let api: MockFoundry;
beforeEach(async () => {
  store = new MemoryPersistence();
  api = new MockFoundry(store);
  await api.view();
});
const role = "role-afterlight-1";
const applicationInput = () => ({
  roleId: role,
  message:
    "I can prototype the inventory and instrument UI, document its keyboard states and review it with the team.",
  portfolioIds: ["portfolio-avery-1"],
  availability: "6 hours per week, weekdays 16–20 UTC.",
});
async function apply() {
  await api.session.enter("avery");
  return api.recruitment.apply(applicationInput());
}
async function propose(a: Application) {
  await api.session.enter("morgan");
  const d = await api.view();
  const r = d.roles.find((r) => r.id === a.roleId)!;
  const input: OfferInput = {
    applicationId: a.id,
    roleId: r.id,
    recipientId: a.applicantId,
    compensation: {
      ...r.compensation,
      kinds: ["cash", "equity"],
      equityPercent: 1,
      vesting: "24 months with a 3-month cliff",
    },
    terms: r.terms,
    note: "A scoped interface proposal for your review.",
  };
  const offer = await api.recruitment.offer(input);
  return { offer, input };
}
describe("seed integrity and service read models", () => {
  it("has 12 projects balanced by category, 16 profiles and valid relationships", () => {
    const d = makeSeed();
    expect(d.projects).toHaveLength(12);
    expect(d.projects.filter((p) => p.category === "game")).toHaveLength(6);
    expect(d.profiles).toHaveLength(16);
    for (const r of d.roles)
      expect(d.projects.some((p) => p.id === r.projectId)).toBe(true);
    for (const a of d.applications) {
      expect(d.profiles.some((p) => p.id === a.applicantId)).toBe(true);
      expect(
        d.roles.some((r) => r.id === a.roleId && r.projectId === a.projectId),
      ).toBe(true);
    }
    for (const i of d.invitations)
      for (const id of [i.senderId, i.recipientId])
        expect(d.profiles.some((p) => p.id === id)).toBe(true);
    for (const o of d.offers) {
      expect(
        d.roles.some((r) => r.id === o.roleId && r.projectId === o.projectId),
      ).toBe(true);
      expect(d.profiles.some((p) => p.id === o.recipientId)).toBe(true);
    }
    for (const c of d.conversations)
      for (const id of c.participantIds)
        expect(d.profiles.some((p) => p.id === id)).toBe(true);
    for (const m of d.messages)
      expect(
        d.conversations.some(
          (c) =>
            c.id === m.conversationId && c.participantIds.includes(m.senderId),
        ),
      ).toBe(true);
    for (const m of d.memberships)
      expect(
        d.projects.some((p) => p.id === m.projectId) &&
          d.profiles.some((p) => p.id === m.profileId),
      ).toBe(true);
  });
  it("supports search across roles and skills, filters, sorting and pagination", async () => {
    expect(
      (await api.catalog.projects({ search: "Figma" })).items.map((p) => p.id),
    ).toContain("threadline");
    const games = await api.catalog.projects({
      category: "game",
      sort: "name",
      pageSize: 2,
      page: 2,
    });
    expect(games.total).toBe(6);
    expect(games.items).toHaveLength(2);
    expect(games.items[0].name.localeCompare(games.items[1].name)).toBeLessThan(
      0,
    );
    expect(
      (await api.catalog.people({ skill: "Figma", overlap: "2" })).total,
    ).toBeGreaterThan(0);
  });
  it("scopes applications, private evidence, reports and member-only profiles", async () => {
    let v = await api.view();
    expect(v.applications).toHaveLength(0);
    expect(v.reports).toHaveLength(0);
    expect(v.projects[0].evidence.every((e) => e.visibility === "public")).toBe(
      true,
    );
    expect(v.profiles.some((p) => p.id === "tess")).toBe(false);
    await api.session.enter("morgan");
    v = await api.view();
    expect(v.applications.length).toBeGreaterThan(0);
    expect(
      v.projects
        .find((p) => p.id === "afterlight")!
        .evidence.some((e) => e.visibility === "private"),
    ).toBe(true);
    await api.session.enter("jules");
    expect((await api.view()).reports).toHaveLength(1);
  });
});
describe("application to offer to membership", () => {
  it("shares persisted application, offer, acceptance and notifications across personas", async () => {
    const a = await apply();
    const { offer } = await propose(a);
    expect((await api.view()).applications.some((x) => x.id === a.id)).toBe(
      true,
    );
    await api.session.enter("avery");
    await api.recruitment.respondOffer(offer.id, 1, "accept");
    const v = await api.view();
    expect(
      v.memberships.some(
        (m) =>
          m.profileId === "avery" &&
          m.projectId === "afterlight" &&
          m.acceptedRevision === 1,
      ),
    ).toBe(true);
    expect(v.roles.find((r) => r.id === role)?.status).toBe("closed");
    expect(
      v.notifications.some((n) => n.title === "You joined Afterlight"),
    ).toBe(true);
    await api.session.enter("morgan");
    expect(
      (await api.view()).notifications.some((n) =>
        n.title.includes("offer accepted"),
      ),
    ).toBe(true);
  });
  it("is idempotent under repeated application, offer and acceptance requests", async () => {
    await api.session.enter("avery");
    const [a, b] = await Promise.all([
      api.recruitment.apply(applicationInput()),
      api.recruitment.apply(applicationInput()),
    ]);
    expect(a.id).toBe(b.id);
    const { offer, input } = await propose(a);
    expect((await api.recruitment.offer(input)).id).toBe(offer.id);
    await api.session.enter("avery");
    await api.recruitment.respondOffer(offer.id, 1, "accept");
    await api.recruitment.respondOffer(offer.id, 1, "accept");
    expect(
      (await api.view()).memberships.filter(
        (m) => m.profileId === "avery" && m.roleId === role,
      ),
    ).toHaveLength(1);
  });
  it("invalidates old revision acceptance and freezes accepted terms", async () => {
    const a = await apply();
    const { offer, input } = await propose(a);
    await api.recruitment.offer(
      {
        ...input,
        compensation: { ...input.compensation, cashMin: 50, cashMax: 70 },
      },
      offer.id,
    );
    await api.session.enter("avery");
    await expect(
      api.recruitment.respondOffer(offer.id, 1, "accept"),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await api.recruitment.respondOffer(offer.id, 2, "accept");
    await api.session.enter("morgan");
    await expect(api.recruitment.offer(input, offer.id)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    expect(
      (await api.view()).offers.find((o) => o.id === offer.id)
        ?.acceptedRevision,
    ).toBe(2);
  });
  it("keeps invalid hybrid terms from creating or revising an offer", async () => {
    const a = await apply();
    await api.session.enter("morgan");
    const r = (await api.view()).roles.find((r) => r.id === role)!;
    await expect(
      api.recruitment.offer({
        applicationId: a.id,
        roleId: role,
        recipientId: "avery",
        compensation: { ...r.compensation, kinds: ["cash", "unpaid"] },
        terms: r.terms,
        note: "Invalid proposed compensation.",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    expect(
      (await api.view()).offers.some((o) => o.applicationId === a.id),
    ).toBe(false);
  });
  it("records a change request and a fresh revision", async () => {
    const a = await apply();
    const { offer, input } = await propose(a);
    await api.session.enter("avery");
    await api.recruitment.respondOffer(
      offer.id,
      1,
      "changes",
      "Please narrow the deliverables to the instrument panel.",
    );
    await api.session.enter("morgan");
    await api.recruitment.offer(
      {
        ...input,
        terms: { ...input.terms, deliverables: "Only the instrument panel" },
      },
      offer.id,
    );
    await api.session.enter("avery");
    await api.recruitment.respondOffer(offer.id, 2, "accept");
    expect(
      (await api.view()).offers.find((o) => o.id === offer.id)?.status,
    ).toBe("accepted");
  });
  it("withdraws dependent offers and blocks owner self-application", async () => {
    const a = await apply();
    const { offer } = await propose(a);
    await expect(
      api.recruitment.apply(applicationInput()),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await api.session.enter("avery");
    await api.recruitment.withdraw(a.id);
    expect(
      (await api.view()).offers.find((o) => o.id === offer.id)?.status,
    ).toBe("withdrawn");
    await expect(
      api.recruitment.respondOffer(offer.id, 1, "accept"),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
describe("invitations, paused recruitment and moderation", () => {
  it("opens a conversation without membership and supports an invitation-led offer", async () => {
    await api.session.enter("morgan");
    const invitation = await api.recruitment.invite({
      roleId: role,
      recipientId: "avery",
      message:
        "Your interface case study fits the instrument UI we need to review.",
    });
    await api.session.enter("avery");
    const c = await api.recruitment.respondInvitation(invitation.id, true);
    expect(c?.participantIds).toContain("avery");
    expect(
      (await api.view()).memberships.some(
        (m) => m.profileId === "avery" && m.projectId === "afterlight",
      ),
    ).toBe(false);
    await api.session.enter("morgan");
    const r = (await api.view()).roles.find((r) => r.id === role)!;
    const offer = await api.recruitment.offer({
      invitationId: invitation.id,
      roleId: role,
      recipientId: "avery",
      compensation: r.compensation,
      terms: r.terms,
      note: "Offer after our scope conversation.",
    });
    await api.session.enter("avery");
    await api.recruitment.respondOffer(offer.id, 1, "accept");
    expect(
      (await api.view()).memberships.some(
        (m) => m.profileId === "avery" && m.projectId === "afterlight",
      ),
    ).toBe(true);
  });
  it("respects pause in discovery, apply, invitations, offers and acceptance", async () => {
    const a = await apply();
    const { offer, input } = await propose(a);
    await api.projects.setRecruitment("afterlight", "paused");
    expect(
      (await api.catalog.projects({ recruitment: "active" })).items.some(
        (p) => p.id === "afterlight",
      ),
    ).toBe(false);
    expect(
      (await api.catalog.projects({ recruitment: "paused" })).items.some(
        (p) => p.id === "afterlight",
      ),
    ).toBe(true);
    await expect(api.recruitment.offer(input, offer.id)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await expect(
      api.recruitment.invite({
        roleId: role,
        recipientId: "ines",
        message: "Please discuss the interface scope with us.",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await api.session.enter("avery");
    await expect(
      api.recruitment.apply(applicationInput()),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      api.recruitment.respondOffer(offer.id, 1, "accept"),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await api.session.enter("morgan");
    await api.projects.setRecruitment("afterlight", "active");
    await api.session.enter("avery");
    await expect(
      api.recruitment.respondOffer(offer.id, 1, "accept"),
    ).resolves.toBeUndefined();
  });
  it("restricts moderation and applies hidden listing outcomes", async () => {
    await api.session.enter("avery");
    const report = await api.moderation.report({
      kind: "project",
      targetId: "afterlight",
      reason: "Unclear terms",
      details: "Please review the proposed deductions in this revenue share.",
    });
    await expect(
      api.moderation.resolve(
        report.id,
        "hidden",
        "Review completed; hide pending clarification.",
      ),
    ).rejects.toMatchObject({ code: "PERMISSION" });
    await api.session.enter("jules");
    await api.moderation.resolve(
      report.id,
      "hidden",
      "Review completed; hide pending clarification.",
    );
    await api.session.leave();
    expect((await api.catalog.projects({ search: "Afterlight" })).total).toBe(
      0,
    );
    expect((await api.view()).projects.some((p) => p.id === "afterlight")).toBe(
      false,
    );
  });
  it("blocks invitations, discovery and conversations then supports unblocking", async () => {
    await api.session.enter("avery");
    await api.profiles.block("morgan", true);
    await expect(
      api.messaging.start("threadline", "morgan"),
    ).rejects.toMatchObject({ code: "PERMISSION" });
    expect(await api.view()).not.toHaveProperty("conversations");
    expect(await api.view()).not.toHaveProperty("messages");
    await api.session.enter("morgan");
    await expect(
      api.recruitment.invite({
        roleId: role,
        recipientId: "avery",
        message: "Would you discuss the instrument panel role with us?",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await api.session.enter("avery");
    await api.profiles.block("morgan", false);
    expect((await api.view()).profiles.some((p) => p.id === "morgan")).toBe(
      true,
    );
  });
});
describe("draft publication, progress, persistence and recoverable failures", () => {
  it("rejects stale aggregate project edits and preserves the later saved project and roles", async () => {
    await api.session.enter("morgan");
    const view = await api.view(), project = view.projects.find(item => item.id === "relay")!, roles = view.roles.filter(role => role.projectId === project.id);
    const saved = await api.projects.save({ ...project, name: "Current saved project" }, roles, project.id, undefined, project.editingRevision ?? 0);
    expect(saved.editingRevision).toBe(1);
    await expect(api.projects.save({ ...project, name: "Stale tab overwrite" }, roles, project.id, undefined, 0)).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await api.view()).projects.find(item => item.id === project.id)?.name).toBe("Current saved project");
    await api.projects.setRecruitment(project.id, "paused");
    await expect(api.projects.save(saved, roles, saved.id, undefined, saved.editingRevision)).rejects.toMatchObject({ code: "CONFLICT" });
    const latest = (await api.view()).projects.find(item => item.id === project.id)!;
    expect(latest.editingRevision).toBe(2);
    expect(latest.recruitment).toBe("paused");
  });
  it("saves incomplete drafts, resumes through a new service and requires public evidence", async () => {
    await api.session.enter("morgan");
    const source = (await api.view()).projects[0];
    const draft = await api.projects.save(
      { ...source, name: "New sample draft", evidence: [], status: "draft" },
      [],
    );
    const reloaded = new MockFoundry(store);
    expect(draft.editingRevision).toBe(1);
    expect(
      (await reloaded.view()).projects.find((p) => p.id === draft.id)?.status,
    ).toBe("draft");
    await expect(api.projects.publish(draft.id)).rejects.toMatchObject({
      code: "VALIDATION",
    });
    const roles = (await api.view()).roles
      .filter((r) => r.projectId === source.id)
      .map(({ id, projectId, ...r }) => r);
    await api.projects.save(
      { ...source, name: "New sample draft", status: "draft" },
      roles,
      draft.id,
      undefined,
      draft.editingRevision ?? 0,
    );
    await api.projects.publish(draft.id);
    expect(
      (await api.catalog.projects({ search: "New sample draft" })).total,
    ).toBe(1);
  });
  it("publishes a drafted update and creates follower notifications exactly once", async () => {
    await api.session.enter("morgan");
    const update = await api.progress.saveUpdate("threadline", {
      title: "Synthesis panel review",
      body: "The source selection states are implemented and ready for keyboard testing.",
      status: "draft",
    });
    await api.session.enter("avery");
    expect((await api.view()).updates.some((u) => u.id === update.id)).toBe(
      false,
    );
    await api.session.enter("morgan");
    await api.progress.saveUpdate(
      "threadline",
      { title: update.title, body: update.body, status: "published" },
      update.id,
    );
    await api.progress.saveUpdate(
      "threadline",
      {
        title: update.title,
        body: update.body + " Minor wording edit.",
        status: "published",
      },
      update.id,
    );
    await api.session.enter("avery");
    const v = await api.view();
    expect(
      v.updates.some((u) => u.id === update.id && u.status === "published"),
    ).toBe(true);
    expect(
      v.notifications.filter(
        (n) => n.title === "Threadline: Synthesis panel review",
      ),
    ).toHaveLength(1);
  });
  it("persists saved projects and people across service construction", async () => {
    await api.session.enter("avery");
    await api.library.save("project", "afterlight", true);
    await api.library.save("person", "noor", true);
    const reloaded = new MockFoundry(store);
    expect((await reloaded.view()).saved).toHaveLength(3);
    await reloaded.library.save("project", "afterlight", false);
    expect(
      (await reloaded.view()).saved.some((s) => s.targetId === "afterlight"),
    ).toBe(false);
  });
  it("consumes only a matching failure, leaves state unchanged, and supports retry", async () => {
    await api.session.enter("avery");
    await api.preview.configure({ failNext: "library.saveSearch" });
    await api.library.save("project", "afterlight", true);
    const revision = (await api.view()).revision;
    const search = {
      kind: "projects" as const,
      name: "Focused projects",
      query: "q=research",
    };
    await expect(api.library.saveSearch(search)).rejects.toMatchObject({
      code: "SIMULATED",
    });
    expect((await api.view()).revision).toBe(revision);
    const saved = await api.library.saveSearch(search);
    expect(
      (await api.view()).savedSearches.some((s) => s.id === saved.id),
    ).toBe(true);
  });
  it("applies notification preferences to subsequent published updates", async () => {
    await api.session.enter("avery");
    await api.profiles.update({
      notifications: { recruitment: false, messages: false, updates: false },
    });
    const count = (await api.view()).notifications.length;
    await api.session.enter("morgan");
    await api.progress.saveUpdate("threadline", {
      title: "A quiet progress update",
      body: "A published update after the follower disabled their update notifications.",
      status: "published",
    });
    await api.session.enter("avery");
    expect((await api.view()).notifications).toHaveLength(count);
  });
  it("stores attachments as blobs and cleans a failed upload", async () => {
    await api.session.enter("morgan");
    const file = new File(
      ["Sample technical work with a review record."],
      "notes.md",
      { type: "text/markdown" },
    );
    await api.preview.configure({ failNext: "media.upload" });
    await expect(api.media.upload(file)).rejects.toMatchObject({
      code: "SIMULATED",
    });
    expect(store.blobs.size).toBe(0);
    const m = await api.media.upload(file);
    expect(m.state).toBe("stored");
    expect(store.blobs.size).toBe(1);
    await api.media.remove(m.id);
    expect(store.blobs.size).toBe(0);
  });
  it("does not lose committed data if storage refuses a write", async () => {
    await api.session.enter("avery");
    const prior = structuredClone(store.data);
    const write = store.write.bind(store);
    store.write = async () => {
      throw new ServiceError("STORAGE", "Storage is full.");
    };
    await expect(
      api.library.save("project", "afterlight", true),
    ).rejects.toMatchObject({ code: "STORAGE" });
    expect(store.data).toEqual(prior);
    store.write = write;
    await api.library.save("project", "afterlight", true);
    expect(
      (await api.view()).saved.some((s) => s.targetId === "afterlight"),
    ).toBe(true);
  });
  it("resets all domain changes, session and media to seed state", async () => {
    await apply();
    await api.library.save("project", "afterlight", true);
    await api.preview.reset();
    const v = await api.view();
    expect(v.session.profileId).toBe(null);
    expect(v.applications).toHaveLength(0);
    expect(store.data?.applications).toEqual(makeSeed().applications);
    expect(store.data?.revision).toBe(0);
    expect(store.data?.saved).toHaveLength(1);
    expect(store.blobs.size).toBe(0);
  });
});
