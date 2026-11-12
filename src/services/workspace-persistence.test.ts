import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import { openDB } from "idb";
import { BrowserPersistence } from "./persistence";
import { makeSeed } from "./seed";
const prefs = {
  emailEnabled: false,
  recruitment: false,
  messages: true,
  recruitmentEmail: false,
  messagesEmail: true,
  creatorInApp: true,
  creatorEmail: false
};
describe.sequential("Browser Preference Persistence", () => {
  it("removes retired project follows and their notifications from stored previews without removing creator or search alerts", async () => {
    const adapter = new BrowserPersistence();
    const legacy = {
      ...makeSeed(),
      follows: [{ id: "legacy-follow", projectId: "threadline", profileId: "avery" }]
    };
    legacy.notifications.push(
      {
        id: "old-project",
        recipientId: "avery",
        kind: "updates",
        title: "Project update",
        body: "Update",
        href: "/projects/threadline#updates",
        read: false,
        createdAt: new Date().toISOString()
      },
      {
        id: "market:release",
        recipientId: "avery",
        kind: "updates",
        title: "Creator release",
        body: "Release",
        href: "/marketplace/product",
        read: false,
        createdAt: new Date().toISOString()
      },
      {
        id: "search-alert",
        recipientId: "avery",
        kind: "updates",
        title: "Matching project",
        body: "Match",
        href: "/projects?q=audio",
        read: false,
        createdAt: new Date().toISOString()
      }
    );
    await adapter.reset(legacy);
    const loaded = await adapter.load();
    expect(loaded).not.toHaveProperty("follows");
    expect(loaded?.notifications.some(item => item.id === "old-project")).toBe(false);
    expect(loaded?.notifications.some(item => item.id === "market:release")).toBe(true);
    expect(loaded?.notifications.some(item => item.id === "search-alert")).toBe(true);
    expect(loaded?.projects).toHaveLength(legacy.projects.length);
    const db = await openDB("foundry-preview", 1);
    expect(await db.get("state", "domain")).not.toHaveProperty("follows");
    db.close();
  });
  it("retains preferences across adapter instances and isolates accounts", async () => {
    const a = new BrowserPersistence();
    await a.reset(makeSeed());
    await a.notificationPreferences("first", prefs);
    expect(await new BrowserPersistence().notificationPreferences("first")).toEqual(prefs);
    expect(await a.notificationPreferences("second")).toBeUndefined();
  });
  it("resets local preference metadata with the rest of the concept", async () => {
    const a = new BrowserPersistence();
    await a.reset(makeSeed());
    expect(await a.notificationPreferences("first")).toBeUndefined();
  });
  it("rejects unknown preference schemas rather than silently losing choices", async () => {
    const db = await openDB("foundry-preview");
    await db.put("state", { schemaVersion: 99, value: prefs }, "notification-preferences:future");
    await expect(new BrowserPersistence().notificationPreferences("future")).rejects.toMatchObject({
      code: "STORAGE"
    });
    db.close();
  });
});
