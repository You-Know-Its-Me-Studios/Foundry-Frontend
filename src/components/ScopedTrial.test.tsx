// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RoleTrial, ScopedTrial } from "../services/trials";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  offer: vi.fn(),
  respond: vi.fn(),
  acceptResult: vi.fn(),
  upgrade: vi.fn(),
  acceptOffer: vi.fn(),
  refresh: vi.fn()
}));
vi.mock("../services/trials", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/trials")>()),
  trialsApi: mocks
}));
vi.mock("../app/state", () => ({
  useApp: () => ({ refresh: mocks.refresh }),
  useTask: () => ({
    pending: false,
    error: undefined,
    run: async (task: () => Promise<unknown>) => task()
  })
}));
vi.mock("../app/expansion", async () => {
  const { useCallback, useEffect, useState } = await import("react");
  return {
    useExpansion: <T,>(_key: string, load: () => Promise<T>) => {
      const [data, setData] = useState<T>();
      const refresh = useCallback(() => load().then(setData), [load]);
      useEffect(() => {
        void load().then(setData);
        // The fixture loads once per mount; refresh reloads it.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return { data, error: undefined, loading: !data, refresh };
    }
  };
});
vi.mock("../components/ui", () => ({
  DateLabel: ({ value }: { value: string }) => <time>{value.slice(0, 10)}</time>,
  ErrorBox: () => null,
  Field: ({ label, children }: { label: string; children: React.ReactNode }) => (
    <label>
      {label}
      {children}
    </label>
  )
}));
vi.mock("./ExpansionUI", () => ({
  DataState: ({ children }: { children: React.ReactNode }) => <>{children}</>
}));
import { RoleTrialEditor, TrialPanel } from "./ScopedTrial";

const terms: RoleTrial = {
  deliverable: "Controller-ready pause menu.",
  hours: 4,
  windowDays: 7,
  compensation: {
    kinds: ["cash"],
    negotiable: false,
    currency: "USD",
    cashMin: 150,
    cashMax: 150,
    cashBasis: "fixed fee",
    paymentSchedule: "On acceptance"
  },
  rights: "The contributor keeps all rights unless the result is accepted."
};
const trial = (extra: Partial<ScopedTrial> = {}): ScopedTrial => ({
  id: "trial-1",
  projectId: "p",
  roleId: "r",
  ownerId: "owner",
  contributorId: "contributor",
  applicationId: "app",
  conversationId: "c",
  status: "offered",
  terms,
  roleTitle: "UI Programmer",
  offeredAt: "2026-11-20T00:00:00.000Z",
  respondBy: "2026-12-04T00:00:00.000Z",
  viewer: "contributor",
  project: { id: "p", name: "Pause Menu" },
  counterpart: { id: "owner", name: "Owner" },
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
const render = (node: React.ReactNode) =>
  act(async () => root.render(<MemoryRouter>{node}</MemoryRouter>));
const button = (label: string) =>
  [...host.querySelectorAll("button")].find(item => item.textContent === label);

it("lets the owner offer the role's trial and shows its stated terms", async () => {
  mocks.list.mockResolvedValue({ items: [] });
  mocks.offer.mockResolvedValue(trial({ viewer: "owner" }));
  await render(<TrialPanel source={{ applicationId: "app" }} owner roleTrial={terms} canOffer />);
  expect(host.textContent).toContain("USD 150 fixed");
  expect(host.textContent).toContain("7 days after acceptance");
  await act(async () => button("Offer Scoped Trial")!.click());
  expect(mocks.offer).toHaveBeenCalledWith({ applicationId: "app" });
});

it("lets the contributor accept an offered trial", async () => {
  mocks.list.mockResolvedValue({ items: [trial()] });
  mocks.respond.mockResolvedValue(trial({ status: "active" }));
  await render(<TrialPanel source={{ applicationId: "app" }} owner={false} canOffer={false} />);
  expect(host.textContent).toContain("Respond to this trial offer by");
  await act(async () => button("Accept Trial")!.click());
  expect(mocks.respond).toHaveBeenCalledWith("trial-1", true);
});

it("keeps Accept Result unavailable until work is shared, then sends the full offer in one step", async () => {
  mocks.list.mockResolvedValue({
    items: [
      trial({ status: "active", viewer: "owner", endsAt: "2026-11-27T00:00:00.000Z", shared: [] })
    ]
  });
  await render(<TrialPanel source={{ applicationId: "app" }} owner roleTrial={terms} canOffer />);
  expect(button("Accept Result")?.disabled).toBe(true);
  expect(button("Offer the Scoped Trial Again")).toBeUndefined();

  await act(() => root.unmount());
  root = createRoot(host);
  mocks.list.mockResolvedValue({ items: [trial({ status: "result accepted", viewer: "owner" })] });
  mocks.upgrade.mockResolvedValue(trial({ status: "result accepted" }));
  await render(<TrialPanel source={{ applicationId: "app" }} owner roleTrial={terms} canOffer />);
  await act(async () => button("Send Full Offer")!.click());
  expect(mocks.upgrade).toHaveBeenCalledWith("trial-1");
  expect(mocks.refresh).toHaveBeenCalled();
});

it("lets the contributor accept the full offer and join", async () => {
  mocks.list.mockResolvedValue({
    items: [
      trial({
        status: "result accepted",
        upgrade: {
          offerId: "offer-1",
          status: "pending",
          revision: 1,
          expiresAt: "2026-12-10T00:00:00.000Z",
          joined: false,
          compensation: terms.compensation,
          terms: {} as never,
          opportunities: []
        }
      })
    ]
  });
  mocks.acceptOffer.mockResolvedValue(trial());
  await render(<TrialPanel source={{ applicationId: "app" }} owner={false} canOffer={false} />);
  await act(async () => button("Accept Full Offer and Join")!.click());
  expect(mocks.acceptOffer).toHaveBeenCalledWith("trial-1", 1);
});

it("turns a role's trial on with credit compensation by default", async () => {
  const onChange = vi.fn();
  await render(<RoleTrialEditor onChange={onChange} />);
  await act(async () => (host.querySelector('input[type="checkbox"]') as HTMLInputElement).click());
  expect(onChange).toHaveBeenCalledWith(
    expect.objectContaining({
      windowDays: 7,
      compensation: expect.objectContaining({ kinds: ["unpaid"] })
    })
  );
});
