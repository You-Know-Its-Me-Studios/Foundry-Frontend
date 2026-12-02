// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { makeSeed } from "../../tests/fixtures/domain-data";
import type { Profile } from "../domain/models";
import { PeopleDirectory } from "./PeopleDirectory";

vi.mock("../app/expansion", () => ({
  useExpansion: () => ({ data: undefined, loading: false }),
  expansionServices: {}
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
let data: ReturnType<typeof makeSeed> & { session: { profileId: string | null } };
let isNarrow = false;

function installMatchMedia() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: isNarrow && query.includes("max-width"),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))
  });
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  isNarrow = false;
  installMatchMedia();
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.open = true;
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.open = false;
    };
  }
  data = { ...makeSeed(), session: { profileId: null } };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function render(children: ReactNode) {
  const context = {
    application: "foundry",
    data: { ...data, blockedPeople: [] },
    services: {},
    act: async (fn: () => Promise<unknown>) => fn()
  };
  await act(async () =>
    root.render(
      <AppContext.Provider value={context as never}>
        <MemoryRouter>{children}</MemoryRouter>
      </AppContext.Provider>
    )
  );
}

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    ...data.profiles[0],
    id: "person-1",
    slug: "ada-lovelace",
    name: "Ada Lovelace",
    handle: "ada",
    headline: "Systems programmer and tooling builder",
    bio: "Building deterministic developer workflows and agent runtimes.",
    disciplines: ["Programming", "Agent Development"],
    skills: ["TypeScript", "Systems Architecture"],
    technologyExperience: [
      {
        id: "tech-1",
        name: "Rust",
        kind: "technology",
        startedAt: "2024-01",
        usage: "current",
        proficiency: "confident",
        purpose: "CLI tools",
        portfolioIds: []
      }
    ],
    availability: "open",
    hours: 15,
    weeklyCommitment: { min: 10, max: 15, flexible: false },
    openness: [{ kind: "paid-work" }, { kind: "revenue-share" }],
    workSummary: [{ id: "w-1", title: "Foundry Task Runner", kind: "code" }],
    shippedWorkCount: 3,
    portfolio: [],
    demo: false,
    ...overrides
  };
}

describe("PeopleDirectory", () => {
  it("auto-selects the first person and switches the right preview card on click", async () => {
    const first = makeProfile();
    const second = makeProfile({
      id: "person-2",
      slug: "josh-bradford",
      name: "Josh Bradford",
      handle: "josh",
      headline: "Creator of Foundry & Alloy",
      bio: "",
      disciplines: ["Programming", "AI Safety & Security"],
      skills: [],
      technologyExperience: [],
      availability: "unset",
      hours: 0,
      weeklyCommitment: undefined,
      openness: [],
      workSummary: [],
      shippedWorkCount: 0
    });

    await render(<PeopleDirectory people={[first, second]} />);

    const rows = host.querySelectorAll<HTMLButtonElement>(".people-directory-row");
    expect(rows).toHaveLength(2);
    expect(rows[0].getAttribute("aria-current")).toBe("true");
    expect(rows[1].getAttribute("aria-current")).toBeNull();

    const detail = host.querySelector(".people-directory-detail")!;
    expect(detail.textContent).toContain("Ada Lovelace");
    expect(detail.textContent).toContain("@ada");
    expect(detail.textContent).toContain("Open to Projects");
    expect(detail.textContent).toContain("10–15 Hours / Week");
    expect(detail.textContent).toContain("3 shipped works");
    expect(detail.textContent).toContain("Foundry Task Runner");
    expect(detail.textContent).toContain("Rust");
    expect(detail.querySelector<HTMLAnchorElement>(".people-preview-actions a")?.getAttribute("href")).toBe(
      "/people/ada-lovelace"
    );

    await act(async () => {
      rows[1].click();
    });

    expect(rows[0].getAttribute("aria-current")).toBeNull();
    expect(rows[1].getAttribute("aria-current")).toBe("true");
    expect(detail.textContent).toContain("Josh Bradford");
    expect(detail.textContent).toContain("Creator of Foundry & Alloy");
    expect(detail.querySelector(".people-preview-meta")).toBeNull();
    expect(detail.querySelector(".people-preview-bio")).toBeNull();
    expect(detail.querySelector(".people-preview-work")).toBeNull();
    expect(detail.textContent).not.toContain("0 Hours / Week");
  });

  it("supports keyboard arrow navigation across rows and falls back when filters remove selection", async () => {
    const first = makeProfile({ id: "p-1", name: "First Builder" });
    const second = makeProfile({ id: "p-2", name: "Second Builder" });
    const third = makeProfile({ id: "p-3", name: "Third Builder" });

    await render(<PeopleDirectory people={[first, second, third]} />);
    const rows = host.querySelectorAll<HTMLButtonElement>(".people-directory-row");

    await act(async () => {
      rows[0].focus();
      rows[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    });
    expect(host.querySelector(".people-directory-detail")?.textContent).toContain("Second Builder");
    expect(document.activeElement).toBe(rows[1]);

    await act(async () => {
      rows[1].dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    });
    expect(host.querySelector(".people-directory-detail")?.textContent).toContain("Third Builder");
    expect(document.activeElement).toBe(rows[2]);

    await render(<PeopleDirectory people={[first]} />);
    expect(host.querySelector(".people-directory-detail")?.textContent).toContain("First Builder");
  });

  it("opens a preview modal when tapping a row on narrow viewports", async () => {
    isNarrow = true;
    const person = makeProfile({ id: "p-mobile", name: "Mobile Contact" });

    await render(<PeopleDirectory people={[person]} />);
    expect(host.querySelector("dialog.people-preview-modal")).toBeNull();

    const row = host.querySelector<HTMLButtonElement>(".people-directory-row")!;
    await act(async () => {
      row.click();
    });

    const dialog = host.querySelector<HTMLDialogElement>("dialog.people-preview-modal");
    expect(dialog).not.toBeNull();
    expect(dialog?.open).toBe(true);
    expect(dialog?.textContent).toContain("Mobile Contact");
    expect(dialog?.textContent).toContain("View Full Profile");
  });
});
