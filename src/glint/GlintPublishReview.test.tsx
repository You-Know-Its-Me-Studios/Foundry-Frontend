// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GlintGame, StudioGame } from "./api";
import { PublishReviewModal } from "./GlintStudio";
import { GlintCreatorView, type GlintCreatorChannel } from "./public-view/BrowseViews";

vi.mock("../app/state", () => ({
  useApp: () => ({
    account: { id: "acct-1", email: "creator@example.com" },
    application: "foundry",
    data: { session: { profileId: "p-1" }, media: [], notifications: [] },
    toast: vi.fn(),
  }),
  AppContext: { _currentValue: null },
}));

function makeGame(overrides: Partial<GlintGame> = {}): GlintGame {
  return {
    id: "game-1",
    ownerId: "p-1",
    slug: "nebular-dreadnought",
    title: "NEBULAR: Hyper-Lane Dreadnought",
    description: "Command a hyper-lane dreadnought across contested sectors.",
    state: "draft",
    price: 0,
    revision: 1,
    rightsConfirmed: true,
    createdAt: "2026-12-17T00:00:00Z",
    updatedAt: "2026-12-17T00:00:00Z",
    sample: false,
    genres: ["action"],
    controls: ["keyboard"],
    orientation: "landscape",
    advanced: false,
    screenshots: [],
    build: {
      size: 102400,
      fileCount: 8,
      bytes: 204800,
      loadsFast: true,
      updatedAt: "2026-12-17T00:00:00Z",
    },
    contentRating: {
      rating: "everyone",
      tags: [],
      answeredAt: "2026-12-17T00:00:00Z",
    },
    ...overrides,
  };
}

function makeStore(overrides: Partial<StudioGame["store"]> = {}): StudioGame["store"] {
  return {
    owner: true,
    name: "Navula LLC",
    handle: "navula-llc",
    visibility: "private",
    ownerProfileVisibility: "private",
    ownerEmail: "creator@example.com",
    seller: { ready: false, supportEmail: "", sellerDisclosure: "" },
    ...overrides,
  };
}

function makeChannel(creatorOverrides: Partial<GlintCreatorChannel["creator"]> = {}): GlintCreatorChannel {
  return {
    creator: {
      id: "p-navula",
      name: "Navula LLC",
      handle: "navula_llc",
      headline: "",
      followers: 0,
      viewerFollows: false,
      self: false,
      profilePublic: false,
      storefront: { handle: "navula-llc", name: "Navula LLC" },
      proofline: { earned: false, identityVerified: false },
      ...creatorOverrides,
    },
    games: [],
    mobileOnlyGames: 0,
    desktopOnlyGames: 0,
  };
}

function setNativeInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("PublishReviewModal storefront disclosure & contact email chooser", () => {
  it("discloses storefront publication, preserves personal profile visibility, requires acceptance, and submits account email by default", async () => {
    const onConfirm = vi.fn();
    await act(async () => {
      root.render(
        createElement(PublishReviewModal, {
          game: makeGame(),
          store: makeStore(),
          accountEmail: "creator@example.com",
          busy: false,
          onConfirm,
          onClose: vi.fn(),
        }),
      );
    });

    expect(host.textContent).toContain("Navula LLC (/stores/navula-llc) will become public");
    expect(host.textContent).toContain("Remains Private");
    expect(host.textContent).toContain("Use creator@example.com as your storefront contact");
    expect(host.textContent).toContain("Use an alternate email");

    const publishBtn = Array.from(host.querySelectorAll("button")).find(
      b => b.textContent?.trim() === "Publish to Glint",
    )!;
    expect(publishBtn.disabled).toBe(true);

    const checkbox = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    await act(async () => {
      checkbox.click();
    });

    expect(publishBtn.disabled).toBe(false);
    await act(async () => {
      publishBtn.click();
    });
    expect(onConfirm).toHaveBeenCalledWith({ supportEmail: "creator@example.com" });
  });

  it("validates and submits an alternate storefront contact email when selected", async () => {
    const onConfirm = vi.fn();
    await act(async () => {
      root.render(
        createElement(PublishReviewModal, {
          game: makeGame(),
          store: makeStore(),
          accountEmail: "creator@example.com",
          busy: false,
          onConfirm,
          onClose: vi.fn(),
        }),
      );
    });

    const radios = Array.from(host.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(radios).toHaveLength(2);
    const checkbox = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    const publishBtn = Array.from(host.querySelectorAll("button")).find(
      b => b.textContent?.trim() === "Publish to Glint",
    )!;

    await act(async () => {
      radios[1].click();
      checkbox.click();
    });

    // Empty alternate email keeps Publish disabled.
    expect(publishBtn.disabled).toBe(true);

    const emailInput = host.querySelector<HTMLInputElement>("#glint-publish-alternate-email")!;
    await act(async () => {
      setNativeInputValue(emailInput, "not-an-email");
    });
    expect(host.textContent).toContain("Enter a valid email address.");
    expect(publishBtn.disabled).toBe(true);

    await act(async () => {
      setNativeInputValue(emailInput, "support@navula.dev");
    });
    expect(publishBtn.disabled).toBe(false);

    await act(async () => {
      publishBtn.click();
    });
    expect(onConfirm).toHaveBeenCalledWith({ supportEmail: "support@navula.dev" });
  });

  it("skips contact email prompt and acceptance checkbox when storefront is already public", async () => {
    const onConfirm = vi.fn();
    await act(async () => {
      root.render(
        createElement(PublishReviewModal, {
          game: makeGame(),
          store: makeStore({
            visibility: "public",
            ownerProfileVisibility: "members",
            seller: { ready: true, supportEmail: "support@navula.dev", sellerDisclosure: "Operated by Navula LLC." },
          }),
          busy: false,
          onConfirm,
          onClose: vi.fn(),
        }),
      );
    });

    expect(host.textContent).toContain("Remains Members only");
    expect(host.querySelector('input[type="checkbox"]')).toBeNull();
    expect(host.querySelector('input[type="radio"]')).toBeNull();

    const publishBtn = Array.from(host.querySelectorAll("button")).find(
      b => b.textContent?.trim() === "Publish to Glint",
    )!;
    expect(publishBtn.disabled).toBe(false);
    await act(async () => {
      publishBtn.click();
    });
    expect(onConfirm).toHaveBeenCalledWith(undefined);
  });

  it("keeps Publish disabled for paid games when storefront seller setup is incomplete", async () => {
    await act(async () => {
      root.render(
        createElement(PublishReviewModal, {
          game: makeGame({ price: 499 }),
          store: makeStore(),
          busy: false,
          onConfirm: vi.fn(),
          onClose: vi.fn(),
        }),
      );
    });

    const publishBtn = Array.from(host.querySelectorAll("button")).find(
      b => b.textContent?.trim() === "Publish to Glint",
    )!;
    expect(publishBtn.disabled).toBe(true);
    expect(host.textContent).toContain("Paid games require storefront seller details first.");
  });
});

describe("GlintCreatorView public transparency links", () => {
  it("shows @handle and View Storefront link without exposing a private personal profile link", async () => {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          {},
          createElement(GlintCreatorView, {
            channel: makeChannel({ profilePublic: false }),
            onFollowChange: vi.fn(),
          }),
        ),
      );
    });

    expect(host.textContent).toContain("@navula_llc");
    const links = Array.from(host.querySelectorAll<HTMLAnchorElement>("a"));
    const storefrontLink = links.find(a => a.textContent?.trim() === "View Storefront");
    const profileLink = links.find(a => a.textContent?.trim() === "View Foundry Profile");
    expect(storefrontLink?.getAttribute("href")).toContain("/stores/navula-llc");
    expect(profileLink).toBeUndefined();
  });

  it("shows both View Storefront and View Foundry Profile when the creator's personal profile is public", async () => {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          {},
          createElement(GlintCreatorView, {
            channel: makeChannel({ profilePublic: true, profileSlug: "navula-llc" }),
            onFollowChange: vi.fn(),
          }),
        ),
      );
    });

    const links = Array.from(host.querySelectorAll<HTMLAnchorElement>("a"));
    const storefrontLink = links.find(a => a.textContent?.trim() === "View Storefront");
    const profileLink = links.find(a => a.textContent?.trim() === "View Foundry Profile");
    expect(storefrontLink?.getAttribute("href")).toContain("/stores/navula-llc");
    expect(profileLink?.getAttribute("href")).toContain("/people/navula-llc");
  });
});
