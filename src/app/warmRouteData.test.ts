// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";

const readData = vi.hoisted(() => vi.fn());
vi.mock("../services/data", () => ({ readData }));

import { warmRouteData } from "./data";
import { PageResourceCache } from "./resources";

beforeEach(() => readData.mockReset());

it("loads a detail page's route data under the key its route reads, once", async () => {
  readData.mockResolvedValue({ projects: [{ id: "afterlight" }] });
  const resources = new PageResourceCache();
  const first = warmRouteData(resources, "/projects/afterlight");
  expect(first.fresh).toBe(false);
  await first.ready;
  expect(readData).toHaveBeenCalledWith("project", { page: 1, pageSize: 20, targetId: "afterlight", collection: undefined }, expect.any(AbortSignal));
  // ScopedData reads `data:<scope>:<query>`; the warmed entry is what the page will find.
  expect(resources.get('data:project:{"page":1,"pageSize":20,"targetId":"afterlight"}').snapshot()).toMatchObject({ loaded: true, data: { projects: [{ id: "afterlight" }] } });
  expect(warmRouteData(resources, "/projects/afterlight").fresh).toBe(true);
  expect(readData).toHaveBeenCalledTimes(1);
});

it("warms profiles and leaves routes without route data alone", async () => {
  readData.mockResolvedValue({ profiles: [] });
  const resources = new PageResourceCache();
  await warmRouteData(resources, "/people/morgan").ready;
  expect(readData).toHaveBeenCalledWith("person", expect.objectContaining({ targetId: "morgan" }), expect.any(AbortSignal));
  expect(warmRouteData(resources, "/pricing")).toMatchObject({ fresh: true });
  expect(readData).toHaveBeenCalledTimes(1);
});
