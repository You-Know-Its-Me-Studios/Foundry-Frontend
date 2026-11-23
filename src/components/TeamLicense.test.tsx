// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../app/state", () => ({
  usePerson: () => ({ id: "owner" }),
  useApp: () => ({
    data: {
      projects: [
        { id: "mine", name: "Garden Team", ownerId: "owner" },
        { id: "theirs", name: "Other Team", ownerId: "someone" }
      ]
    }
  }),
  useTask: () => ({
    pending: false,
    error: undefined,
    run: async (task: () => Promise<unknown>) => task()
  })
}));
vi.mock("../services/api", () => ({ request: vi.fn() }));
vi.mock("./ui", () => ({
  ErrorBox: () => null,
  Field: ({ label, children }: { label: string; children: React.ReactNode }) => (
    <label>
      {label}
      {children}
    </label>
  )
}));
import { TeamPurchaseChoice, TeamTierEditor } from "./TeamLicense";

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
});

it("starts a team tier at 2.5 times the single price for five seats", async () => {
  const onChange = vi.fn();
  await act(async () => root.render(<TeamTierEditor price={2000} onChange={onChange} />));
  await act(async () => (host.querySelector('input[type="checkbox"]') as HTMLInputElement).click());
  expect(onChange).toHaveBeenCalledWith({ price: 5000, seats: 5 });
});

it("offers only projects the buyer owns for a team license", async () => {
  const onChange = vi.fn();
  await act(async () =>
    root.render(
      <TeamPurchaseChoice
        tier={{ price: 5000, seats: 5 }}
        singlePrice={2000}
        projectId="mine"
        onChange={onChange}
      />
    )
  );
  expect(host.textContent).toContain("A Project Team · 5 Seats");
  expect([...host.querySelectorAll("option")].map(option => option.textContent)).toEqual([
    "Garden Team"
  ]);
  await act(async () =>
    (host.querySelectorAll('input[type="radio"]')[0] as HTMLInputElement).click()
  );
  expect(onChange).toHaveBeenCalledWith(null);
});
