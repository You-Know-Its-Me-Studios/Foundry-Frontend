import "fake-indexeddb/auto";
import { describe, it, expect } from "vitest";
import { openDB } from "idb";
import { BrowserPersistence } from "./persistence";
import { makeSeed } from "./seed";
const prefs = {
  emailEnabled: false,
  recruitment: false,
  messages: true,
  updates: true,
  recruitmentEmail: false,
  messagesEmail: true,
  updatesEmail: false,
  creatorInApp: true,
  creatorEmail: false,
};
describe.sequential("Browser Preference Persistence", () => {
  it("retains preferences across adapter instances and isolates accounts", async () => {
    const a = new BrowserPersistence();
    await a.reset(makeSeed());
    await a.notificationPreferences("first", prefs);
    expect(
      await new BrowserPersistence().notificationPreferences("first"),
    ).toEqual(prefs);
    expect(await a.notificationPreferences("second")).toBeUndefined();
  });
  it("resets local preference metadata with the rest of the concept", async () => {
    const a = new BrowserPersistence();
    await a.reset(makeSeed());
    expect(await a.notificationPreferences("first")).toBeUndefined();
  });
  it("rejects unknown preference schemas rather than silently losing choices", async () => {
    const db = await openDB("foundry-preview");
    await db.put(
      "state",
      { schemaVersion: 99, value: prefs },
      "notification-preferences:future",
    );
    await expect(
      new BrowserPersistence().notificationPreferences("future"),
    ).rejects.toMatchObject({ code: "STORAGE" });
    db.close();
  });
});
