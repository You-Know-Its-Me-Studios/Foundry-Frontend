// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ prep: vi.fn(), forProfile: vi.fn() }));
vi.mock("../services/challengeSolutions", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/challengeSolutions")>()),
  challengeSolutionsApi: { prep: mocks.prep, forProfile: mocks.forProfile }
}));
vi.mock("../app/expansion", async () => {
  const { useEffect, useState } = await import("react");
  return {
    expansionServices: {},
    useExpansion: <T,>(
      _key: string,
      load: () => Promise<T>,
      options: { enabled?: boolean } = {}
    ) => {
      const [data, setData] = useState<T>();
      useEffect(() => {
        if (options.enabled !== false) void load().then(setData);
        // The fixture loads once per mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return { data, error: undefined, loading: !data, refresh: vi.fn() };
    }
  };
});
import { ApplicantPrep, SuggestedPrep } from "./SuggestedPrep";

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

it("shows nothing for a role without Suggested Prep", async () => {
  await render(<SuggestedPrep ids={[]} />);
  expect(host.textContent).toBe("");
  expect(mocks.prep).not.toHaveBeenCalled();
});

it("lists the published prep, says applying never requires it, and links the viewer's own solution", async () => {
  mocks.prep.mockResolvedValue({
    items: [
      {
        id: "c1",
        title: "Accessible Form",
        summary: "Labels and focus.",
        access: "free",
        price: { amount: 0, currency: "usd" },
        viewerSolution: { id: "s1", showcased: true }
      }
    ]
  });
  await render(<SuggestedPrep ids={["c1", "c2"]} />);
  expect(host.textContent).toContain("Suggested Prep");
  expect(host.textContent).toContain("You can apply without them.");
  expect(host.querySelector('a[href="/learning/challenges/c1"]')?.textContent).toBe(
    "Accessible Form"
  );
  expect(host.querySelector('a[href="/learning/solutions/s1"]')).not.toBeNull();
});

it("tells the owner when an applicant has no showcased solution to the prep", async () => {
  mocks.forProfile.mockResolvedValue({ items: [] });
  await render(<ApplicantPrep applicantId="applicant" ids={["c1"]} />);
  expect(mocks.forProfile).toHaveBeenCalledWith("applicant", ["c1"]);
  expect(host.textContent).toContain("Completing them isn't required to apply.");
});
