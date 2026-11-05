import type { NotificationSettings } from "./workspace";
import { openDB } from "idb";
import {
  ServiceError,
  type DomainData,
  type PreviewConfig,
  type Session,
} from "../domain/models";
import type { PersistenceAdapter } from "./contracts";
import { migrateDomain } from "./migrations";
export class BrowserPersistence implements PersistenceAdapter {
  private database = openDB("foundry-preview", 1, {
    upgrade(db) {
      db.createObjectStore("state");
      db.createObjectStore("blobs");
    },
  });
  private async storage<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (e) {
      if (e instanceof ServiceError) throw e;
      throw new ServiceError(
        "STORAGE",
        "Browser storage could not save or read this change. Free some browser space or allow site storage, then retry. Your current form is still here.",
      );
    }
  }
  load() {
    return this.storage(async () => {
      const db = await this.database;
      const tx = db.transaction("state", "readwrite");
      const raw = await tx.store.get("domain");
      if (!raw) {
        await tx.done;
        return undefined;
      }
      const data = migrateDomain(raw);
      if (raw.schemaVersion !== data.schemaVersion || Object.hasOwn(raw, "follows") || raw.notifications?.length !== data.notifications.length) {
        data.revision = raw.revision + 1;
        await tx.store.put(data, "domain");
      }
      await tx.done;
      return data;
    });
  }
  write(data: DomainData, expectedRevision?: number) {
    return this.storage(async () => {
      const tx = (await this.database).transaction("state", "readwrite");
      const prior = (await tx.store.get("domain")) as DomainData | undefined;
      if (
        expectedRevision !== undefined &&
        prior &&
        prior.revision !== expectedRevision
      ) {
        tx.abort();
        throw new ServiceError(
          "CONFLICT",
          "This demo changed in another tab. Refresh the view and retry your change.",
        );
      }
      await tx.store.put(data, "domain");
      await tx.done;
    });
  }
  session() {
    return this.storage(
      async () =>
        ((await (await this.database).get("state", "session")) || {
          profileId: null,
        }) as Session,
    );
  }
  setSession(value: Session) {
    return this.storage(async () => {
      await (await this.database).put("state", value, "session");
    });
  }
  config() {
    return this.storage(
      async () =>
        ((await (await this.database).get("state", "config")) || {
          latency: 80,
          failNext: null,
        }) as PreviewConfig,
    );
  }
  setConfig(value: PreviewConfig) {
    return this.storage(async () => {
      await (await this.database).put("state", value, "config");
    });
  }
  notificationPreferences(profileId: string, value?: NotificationSettings) {
    return this.storage(async () => {
      const db = await this.database,
        key = `notification-preferences:${profileId}`;
      if (value) await db.put("state", { schemaVersion: 1, value }, key);
      const record = await db.get("state", key);
      if (record && record.schemaVersion !== 1)
        throw new ServiceError(
          "STORAGE",
          "Saved preferences need a newer Foundry version.",
        );
      if (record?.value && (Object.hasOwn(record.value, "updates") || Object.hasOwn(record.value, "updatesEmail"))) {
        delete record.value.updates;
        delete record.value.updatesEmail;
        await db.put("state", record, key);
      }
      return record?.value as NotificationSettings | undefined;
    });
  }
  putBlob(id: string, blob: Blob) {
    return this.storage(async () => {
      await (await this.database).put("blobs", blob, id);
    });
  }
  getBlob(id: string) {
    return this.storage(
      async () =>
        (await (await this.database).get("blobs", id)) as Blob | undefined,
    );
  }
  deleteBlob(id: string) {
    return this.storage(async () => {
      await (await this.database).delete("blobs", id);
    });
  }
  reset(data: DomainData) {
    return this.storage(async () => {
      const tx = (await this.database).transaction(
        ["state", "blobs"],
        "readwrite",
      );
      await tx.objectStore("state").clear();
      await tx.objectStore("blobs").clear();
      await tx.objectStore("state").put(data, "domain");
      await tx.done;
    });
  }
}
export class MemoryPersistence implements PersistenceAdapter {
  data?: DomainData;
  current: Session = { profileId: null };
  settings: PreviewConfig = { latency: 0, failNext: null };
  blobs = new Map<string, Blob>();
  async load() {
    return this.data ? structuredClone(this.data) : undefined;
  }
  async write(data: DomainData, expected?: number) {
    if (expected !== undefined && this.data && this.data.revision !== expected)
      throw new ServiceError("CONFLICT", "Concurrent change.");
    this.data = structuredClone(data);
  }
  async session() {
    return { ...this.current };
  }
  async setSession(s: Session) {
    this.current = { ...s };
  }
  async config() {
    return { ...this.settings };
  }
  async setConfig(c: PreviewConfig) {
    this.settings = { ...c };
  }
  async putBlob(id: string, b: Blob) {
    this.blobs.set(id, b);
  }
  async getBlob(id: string) {
    return this.blobs.get(id);
  }
  async deleteBlob(id: string) {
    this.blobs.delete(id);
  }
  async reset(d: DomainData) {
    this.data = structuredClone(d);
    this.current = { profileId: null };
    this.settings = { latency: 0, failNext: null };
    this.blobs.clear();
  }
}
