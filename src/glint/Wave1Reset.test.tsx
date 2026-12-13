// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  app: {
    account: {
      id: "acct-1",
      email: "player@example.com",
      emailVerified: true,
      hasPassword: true,
    },
    application: "glint",
    data: { session: { profileId: "p-1" }, media: [], notifications: [] },
    refresh: vi.fn(async () => {}),
    toast: vi.fn(),
  },
  person: { id: "p-1", name: "Alex Player", handle: "alex" },
  glintMe: {
    me: {
      signedIn: true as const,
      profile: {
        id: "p-1",
        name: "Alex Arcade",
        handle: "alex",
        glintDisplayName: "Alex Arcade",
        foundryName: "Alex Player",
      },
      unread: 0,
      kidsBeta: false,
    },
    reload: vi.fn(),
  },
  pass: vi.fn(),
  purchases: vi.fn(),
  controller: vi.fn(),
}));

vi.mock("../app/state", async importOriginal => ({
  ...(await importOriginal<typeof import("../app/state")>()),
  useApp: () => mocks.app,
  usePerson: () => mocks.person,
}));

vi.mock("./GlintApp", () => ({
  useGlintMe: () => mocks.glintMe,
}));

vi.mock("./sign-in", () => ({
  useSignIn: () => vi.fn(),
}));

vi.mock("./api", async importOriginal => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    glintApi: {
      ...actual.glintApi,
      pass: mocks.pass,
      purchases: mocks.purchases,
      controller: mocks.controller,
    },
  };
});

import { GlintAccount } from "./GlintAccount";
import {
  AccessActionView,
  GameCreator,
  GLINT_PASS_CREATOR_NOTE,
  GlintHomeView,
  PassBandView,
  PassDetails,
  PassHeader,
  PassIncluded,
} from "./public-view";
import { MeterStatusControl } from "./game/GameStageOverlays";
import { StudioSignedOut } from "./studio/shared";
import type { GlintGamePage, GlintHome } from "./api";
import type { useGameSession } from "./player";

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.pass.mockResolvedValue({
    offer: { available: true, monthly: 499, annual: 3999 },
    status: { active: false, plan: null },
  });
  mocks.purchases.mockResolvedValue({ items: [] });
  mocks.controller.mockResolvedValue({ settings: {} });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.clearAllMocks();
});

const render = (node: React.ReactNode) =>
  act(async () => {
    root.render(createElement(MemoryRouter, null, node));
    await new Promise(resolve => setTimeout(resolve, 20));
  });

describe("Glint Wave 1 Reset", () => {
  it("shrinks GlintAccount to Controller, Glint Display Name, Glint Pass, Purchases, and Foundry account links with zero duplicate password/security forms", async () => {
    await render(<GlintAccount />);

    expect(host.querySelector("#controller")).not.toBeNull();
    expect(host.querySelector("#profile")).not.toBeNull();
    expect(host.querySelector("#glint-pass")).not.toBeNull();
    expect(host.querySelector("#purchases")).not.toBeNull();
    expect(host.querySelector("#foundry-settings")).not.toBeNull();

    const hrefs = [...host.querySelectorAll<HTMLAnchorElement>("#foundry-settings a")].map(a =>
      a.getAttribute("href"),
    );
    expect(hrefs.some(href => href?.includes("/workspace/settings"))).toBe(true);
    expect(hrefs.some(href => href?.includes("/workspace/security"))).toBe(true);
    expect(host.querySelector('input[type="password"]')).toBeNull();
    expect(host.querySelector("#security")).toBeNull();
  });

  it("renders Free Verified Didit Proofline badge on GlintGame creator attribution", async () => {
    const creator: GlintGamePage["creator"] = {
      id: "creator-1",
      name: "Nova Works",
      handle: "novaworks",
      followers: 42,
      viewerFollows: false,
      self: false,
      proofline: { earned: true, identityVerified: true },
    };

    await render(<GameCreator creator={creator} onFollowChange={vi.fn()} />);

    expect(host.textContent).toContain("Nova Works");
    expect(host.textContent).toContain("Proofline");
    const badge = host.querySelector(".glint-creator-verified");
    expect(badge).not.toBeNull();
    expect(badge?.getAttribute("title")).toBe("Proofline Approved");
    expect(badge?.getAttribute("title")).not.toContain("Verified Creator");
  });

  it("reduces free-play countdown nags to ONE top-bar meter while keeping Glint Pass copy honest and GLINT_PASS_CREATOR_NOTE verbatim", async () => {
    const pageData: GlintGamePage = {
      game: {
        id: "game-1",
        ownerId: "creator-1",
        slug: "voltbreach",
        title: "Voltbreach",
        description: "Fast neon arena combat.",
        price: 0,
        sample: false,
        genres: ["arcade"],
        controls: ["keyboard"],
        orientation: "landscape",
        advanced: false,
        rating: { average: 4.5, count: 12 },
        creator: { id: "creator-1", name: "Nova Works", handle: "novaworks" },
        screenshots: [],
        contentRating: null,
        state: "published",
        rightsConfirmed: true,
        revision: 1,
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
      creator: {
        id: "creator-1",
        name: "Nova Works",
        handle: "novaworks",
        followers: 42,
        viewerFollows: false,
        self: false,
        proofline: { earned: true, identityVerified: true },
      },
      viewer: {
        signedIn: false,
        owned: false,
        manager: false,
        wishlisted: false,
        review: null,
        canRate: false,
      },
      plays: 120,
      updatedAt: "2026-12-01T00:00:00Z",
      more: [],
      xray: null,
      leaderboards: [],
      meter: { demoRemaining: null },
    };
    const freeSession = {
      launch: {
        url: "https://play.glint.test/voltbreach",
        mode: "game",
        price: 0,
        meter: { kind: "free", remaining: 600, tier: "guest" },
      },
      meter: { kind: "free", remaining: 600, tier: "guest" },
    } as unknown as ReturnType<typeof useGameSession>;

    await render(
      <>
        <AccessActionView
          data={pageData}
          identityVerified={false}
          me={{
            signedIn: false,
            meter: {
              pass: false,
              free: { used: 300, limit: 900, remaining: 600, resetsAt: "2027-01-01T00:00:00Z" },
            },
          }}
          mobileScreen={false}
          passOffer={{ available: true, monthly: 499, annual: 3999 }}
          isPreview={false}
          inviteCode={null}
          roomFullNotice={false}
          purchasePending={false}
          buying={false}
          busy={false}
          buyPanel={null}
        />
        <MeterStatusControl session={freeSession} hideFreeMeter />
      </>,
    );

    // Neither AccessActionView nor inline MeterStatusControl (with hideFreeMeter) repeats the 15m/5h countdown.
    expect(host.textContent).toContain("Free to play");
    expect(host.textContent).not.toContain("10m free");
    expect(host.textContent).not.toContain("free play left");

    // Fullscreen MeterStatusControl (hideFreeMeter=false) still displays the single top-bar meter.
    await render(<MeterStatusControl session={freeSession} />);
    expect(host.textContent).toContain("10m free");

    // Empty arcade + honest hosting-cost Glint Pass copy + verbatim creator note.
    const emptyHome: GlintHome = {
      featured: null,
      continuing: [],
      trending: [],
      newest: [],
      genres: [],
      rows: [],
    };
    await render(
      <>
        <GlintHomeView home={emptyHome} passBand={<PassBandView />} />
        <PassBandView
          pass={{
            offer: { available: true, monthly: 499, annual: 3999 },
            status: { active: false },
          }}
        />
        <PassHeader />
        <PassIncluded />
        <PassDetails />
      </>,
    );
    expect(host.textContent).toContain("The arcade floor is open.");
    expect(host.textContent).toContain("Unmetered play on free games");
    expect(host.textContent).toContain("Hosting browser builds and multiplayer relays costs money.");
    expect(host.textContent).toContain(GLINT_PASS_CREATOR_NOTE);
  });

  it("explains live desktop games on mobile empty home instead of claiming zero games exist", async () => {
    const mobileEmptyHome: GlintHome = {
      featured: null,
      continuing: [],
      trending: [],
      newest: [],
      genres: [],
      rows: [],
      desktopOnlyCount: 2,
    };
    await render(<GlintHomeView home={mobileEmptyHome} passBand={null} />);
    expect(host.textContent).toContain("No mobile-playable games yet.");
    expect(host.textContent).toContain("2 desktop browser games are live on Glint right now.");
    expect(host.textContent).not.toContain("The arcade floor is open.");
  });

  it("renders a Studio loader while auth hydrates instead of flashing Sign In", async () => {
    (mocks.app as { appLoading?: boolean }).appLoading = true;
    try {
      await render(<StudioSignedOut />);
      expect(host.textContent).toContain("Loading Glint Studio");
      expect(host.textContent).not.toContain("Sign In");
    } finally {
      (mocks.app as { appLoading?: boolean }).appLoading = false;
    }
    await render(<StudioSignedOut />);
    expect(host.textContent).toContain("Sign In");
  });
});
