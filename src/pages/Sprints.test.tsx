// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SprintDetail } from "../services/sprints";

const mocks = vi.hoisted(() => ({ detail: vi.fn(), join: vi.fn(), createTeam: vi.fn() }));
vi.mock("../services/sprints", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/sprints")>()),
  sprintsApi: mocks
}));
vi.mock("../app/state", () => ({
  usePerson: () => ({ id: "me" }),
  useTask: () => ({
    pending: false,
    error: undefined,
    run: async (task: () => Promise<unknown>) => task()
  })
}));
vi.mock("../app/expansion", async () => {
  const { useCallback, useEffect, useState } = await import("react");
  return {
    useExpansion: <T,>(
      _key: string,
      load: () => Promise<T>,
      options: { enabled?: boolean } = {}
    ) => {
      const [data, setData] = useState<T>();
      const refresh = useCallback(() => load().then(setData), [load]);
      useEffect(() => {
        if (options.enabled !== false) void load().then(setData);
        // The fixture loads once per mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return { data, error: undefined, loading: !data, refresh };
    }
  };
});
vi.mock("../components/ExpansionUI", () => ({
  DataState: ({ children }: { children: React.ReactNode }) => <>{children}</>
}));
vi.mock("../courses/LearningNavigation", () => ({ LearningNavigation: () => null }));
import { SprintPage } from "./Sprints";

const detail = (extra: Partial<SprintDetail> = {}): SprintDetail => ({
  sprint: {
    id: "s1",
    slug: "hivecoding-jam",
    title: "Hivecoding Jam",
    summary: "Build a small playable game in a weekend.",
    rules: "",
    startsAt: new Date(Date.now() + 26 * 3600000).toISOString(),
    endsAt: new Date(Date.now() + 74 * 3600000).toISOString(),
    teamSize: 3,
    roles: ["Programmer", "Artist"],
    state: "published",
    phase: "upcoming",
    host: false,
    hostId: "host"
  },
  entrants: 4,
  entry: null,
  teams: [],
  myTeam: null,
  invitations: [],
  ...extra
});

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});
const render = () =>
  act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/learning/sprints/hivecoding-jam"]}>
        <Routes>
          <Route path="/learning/sprints/:slug" element={<SprintPage />} />
        </Routes>
      </MemoryRouter>
    )
  );
const button = (label: string) =>
  [...host.querySelectorAll("button")].find(item => item.textContent === label);

it("keeps the theme secret before the start and counts down to it", async () => {
  mocks.detail.mockResolvedValue(detail());
  await render();
  expect(host.textContent).toContain("Revealed when the Sprint starts.");
  expect(host.textContent).toContain("Starts in");
  expect(host.querySelector('[role="timer"] strong')?.textContent).toMatch(/^1d 1h/);
});

it("joins with roles and hours, then offers to start a team", async () => {
  mocks.detail.mockResolvedValueOnce(detail());
  mocks.join.mockResolvedValue(detail());
  mocks.detail.mockResolvedValue(
    detail({ entry: { roles: ["Artist"], weekendHours: 8, note: "", lookingForTeam: true } })
  );
  await render();
  const artist = [...host.querySelectorAll("label")].find(label => label.textContent === "Artist")!;
  await act(async () => (artist.querySelector("input") as HTMLInputElement).click());
  await act(async () => button("Join Sprint")!.click());
  expect(mocks.join).toHaveBeenCalledWith("hivecoding-jam", {
    roles: ["Artist"],
    weekendHours: 8,
    note: "",
    lookingForTeam: true
  });
  expect(host.textContent).toContain("You're In");
  expect(button("Create Team")).toBeDefined();
});
