// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { PageResourceCache } from "../app/resources";
import { emptyPublicView } from "../app/publicSnapshot";
import {
  portfolioDestination,
  type PortfolioDestinationState
} from "../services/portfolioDestination";
const calls = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  account: vi.fn(),
  claim: vi.fn()
}));
vi.mock("../services", () => ({
  expansionServices: {
    community: { list: calls.list, get: calls.get },
    commerce: { account: calls.account },
    domains: { claim: calls.claim, verify: vi.fn(), disconnect: vi.fn() }
  }
}));
vi.mock("../components/MembershipTools", async importOriginal => ({
  ...(await importOriginal<typeof import("../components/MembershipTools")>()),
  FeatureGate: ({ children }: { children: ReactNode }) => children
}));
import { Publishing } from "./Portfolio";
let root: Root, host: HTMLDivElement, router: ReturnType<typeof createMemoryRouter>;
const draft = {
  id: "saved-draft",
  ownerId: "owner",
  title: "Actual Saved Draft",
  summary: "Saved presentation summary.",
  description: "Actual saved description.",
  state: "draft",
  visibility: "private",
  selectedWorkIds: ["selected-work"],
  domainState: "none",
  isActiveDestination: false
};
const externalState = (): PortfolioDestinationState => ({
  selection: {
    mode: "external",
    revision: 1,
    updatedAt: "2026-11-03T12:00:00Z"
  },
  revision: 1,
  externalUrl: "https://portfolio.example/work",
  selectionRequired: false,
  resolved: {
    mode: "external",
    profileId: "owner",
    url: "https://portfolio.example/work",
    selectionRequired: false
  },
  candidates: [],
  total: 0,
  page: 1,
  pageSize: 20
});
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  calls.list.mockReset().mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 10 });
  calls.get.mockReset().mockResolvedValue(draft);
  calls.account.mockReset().mockResolvedValue({ entitlements: { portfolioPublishing: false } });
  calls.claim.mockReset();
});
afterEach(async () => {
  await act(async () => root.unmount());
  router?.dispose();
  host.remove();
  vi.restoreAllMocks();
});
async function render(state = externalState()) {
  vi.spyOn(portfolioDestination, "owner").mockResolvedValue(state);
  const data = emptyPublicView();
  data.session.profileId = "owner";
  data.profiles = [
    {
      id: "owner",
      name: "Profile Name Is Not a Generated Portfolio",
      headline: "Profile headline",
      portfolio: [
        {
          id: "selected-work",
          title: "Selected Actual Work",
          description: "Selected saved work."
        },
        {
          id: "unselected-work",
          title: "Unselected Profile Work",
          description: "Not selected by this draft."
        }
      ]
    } as never
  ];
  router = createMemoryRouter(
    [{ path: "/workspace/publishing", element: createElement(Publishing) }],
    { initialEntries: ["/workspace/publishing"] }
  );
  await act(async () =>
    root.render(
      createElement(
        AppContext.Provider,
        {
          value: {
            data,
            application: "foundry",
            appLoading: false,
            resources: new PageResourceCache(),
            act: async (task: () => Promise<unknown>) => task()
          } as never
        },
        createElement(RouterProvider, { router })
      )
    )
  );
}
it("does not generate a Foundry preview from profile content when the active destination is external and no Foundry record exists", async () => {
  await render();
  expect(host.querySelector(".portfolio-preview")).toBeNull();
  expect(host.textContent).not.toContain("Presentation Preview");
  expect(host.textContent).not.toContain("Selected Actual Work");
  expect(host.textContent).not.toContain("Preview your own work below");
  expect(host.textContent).toContain("Choose where your portfolio link points.");
});
it("previews only an actual explicitly selected Foundry draft and its selected work, even while its public destination remains the profile", async () => {
  calls.list.mockResolvedValue({
    items: [draft],
    total: 1,
    page: 1,
    pageSize: 10
  });
  const state = externalState();
  state.selection = {
    mode: "foundry",
    portfolioId: draft.id,
    revision: 1,
    updatedAt: "2026-11-03T12:00:00Z"
  };
  state.resolved = {
    mode: "profile",
    profileId: "owner",
    url: "/people/owner",
    selectionRequired: false
  };
  state.candidates = [draft];
  state.total = 1;
  await render(state);
  await selectDraft();
  const preview = host.querySelector(".portfolio-preview")!;
  expect(preview.textContent).toContain("Actual Saved Draft");
  expect(preview.textContent).toContain("Selected Actual Work");
  expect(preview.textContent).not.toContain("Unselected Profile Work");
  expect(preview.textContent).not.toContain("Profile Name Is Not a Generated Portfolio");
});
it("keeps retained drafts manageable in external mode without automatically presenting one as the active Foundry portfolio", async () => {
  calls.list.mockResolvedValue({
    items: [draft],
    total: 1,
    page: 1,
    pageSize: 10
  });
  const state = externalState();
  state.candidates = [draft];
  state.total = 1;
  await render(state);
  expect(host.querySelector(".portfolio-preview")).toBeNull();
  await selectDraft();
  expect(host.querySelector(".portfolio-preview")?.textContent).toContain("Actual Saved Draft");
  expect(host.textContent).toContain("External Portfolio");
  expect(host.querySelector('a[href="/community/portfolios/saved-draft"]')).not.toBeNull();
});
it("shows a fixed https:// prefix block on Custom Domain and rejects protocols, paths, and joinfoundry.xyz in the form", async () => {
  const activeSite = { ...draft, isActiveDestination: true };
  calls.account.mockResolvedValue({ entitlements: { portfolioPublishing: true } });
  calls.list.mockResolvedValue({
    items: [activeSite],
    total: 1,
    page: 1,
    pageSize: 10
  });
  calls.claim.mockResolvedValue({
    domain: "portfolio.example.com",
    txtName: "_foundry.portfolio.example.com",
    txtValue: "foundry-verification=tok",
    cname: "domains.joinfoundry.xyz"
  });
  const state = externalState();
  state.selection = {
    mode: "foundry",
    portfolioId: activeSite.id,
    revision: 1,
    updatedAt: "2026-11-03T12:00:00Z"
  };
  state.resolved = {
    mode: "foundry",
    profileId: "owner",
    portfolioId: activeSite.id,
    url: "/portfolio/owner",
    selectionRequired: false
  };
  state.candidates = [activeSite];
  state.total = 1;
  await render(state);

  const prefix = host.querySelector(".portfolio-domain .domain-input-prefix");
  expect(prefix?.textContent?.trim()).toBe("https://");
  expect(host.querySelector(".portfolio-domain .badge")).toBeNull();

  const input = host.querySelector<HTMLInputElement>(".portfolio-domain input")!;
  const form = host.querySelector<HTMLFormElement>(".portfolio-domain form")!;
  const setInput = async (value: string) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
  const submit = async () => {
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
  };

  await setInput("https://portfolio.example.com");
  await submit();
  expect(host.querySelector(".portfolio-domain .field-error")?.textContent).toBe(
    "Enter just the domain (https:// is already included)."
  );
  expect(calls.claim).not.toHaveBeenCalled();

  await setInput("joinfoundry.xyz");
  await submit();
  expect(host.querySelector(".portfolio-domain .field-error")?.textContent).toBe(
    "joinfoundry.xyz is reserved by Foundry. Enter another domain you own."
  );
  expect(calls.claim).not.toHaveBeenCalled();

  await setInput("portfolio.example.com");
  await submit();
  expect(calls.claim).toHaveBeenCalledWith(activeSite.id, "portfolio.example.com");
  expect(host.querySelector(".portfolio-domain .field-error")).toBeNull();
});
async function selectDraft() {
  const select = Array.from(host.querySelectorAll("select")).find(item =>
    item.querySelector('option[value="saved-draft"]')
  )!;
  await act(async () => {
    select.value = draft.id;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
