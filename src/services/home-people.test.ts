import { expect, it } from "vitest";
import { MockFoundry } from "./mock";
import { MemoryPersistence } from "./persistence";
import { makeSeed } from "./seed";

it("paginates public homepage people after excluding member-only, self and blocked profiles", async () => {
  const seed = makeSeed(),
    base = seed.profiles[0];
  seed.profiles = [
    { ...base, id: "self", name: "0 Self", visibility: "public", blockedIds: ["blocked"] },
    ...[1, 2, 3].map(index => ({
      ...base,
      id: `member-${index}`,
      name: `${index} Member`,
      visibility: "members" as const
    })),
    { ...base, id: "blocked", name: "4 Blocked", visibility: "public" },
    ...[5, 6, 7, 8].map(index => ({
      ...base,
      id: `public-${index}`,
      name: `${index} Public`,
      visibility: "public" as const
    }))
  ];
  const store = new MemoryPersistence();
  await store.write(seed);
  await store.setSession({ profileId: "self" });
  const api = new MockFoundry(store);
  const result = await api.catalog.people({
    page: 1,
    pageSize: 3,
    publicOnly: true,
    excludeSelf: true
  });
  expect(result.items.map(profile => profile.id)).toEqual(["public-5", "public-6", "public-7"]);
  expect(result.total).toBe(4);
  expect(
    (
      await api.catalog.people({ page: 2, pageSize: 3, publicOnly: true, excludeSelf: true })
    ).items.map(profile => profile.id)
  ).toEqual(["public-8"]);
});
