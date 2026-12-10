// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppState } from "../app/state";
import {
  calculateLocalFundingQuote,
  testingApi,
  type ClaimWorkbenchResponse,
  type ManageSubmissionsResponse,
  type PublicTestRequestCard,
  type TesterReputation,
  type WorkspaceTestingResponse
} from "../services/testing";

const mockState = vi.hoisted(() => ({
  person: { id: "creator-1", name: "Josh Builder", handle: "josh" } as {
    id: string;
    name: string;
    handle: string;
  } | null,
  toast: vi.fn(),
  mediaUpload: vi.fn(),
  mediaUrl: vi.fn(),
  mediaStatus: vi.fn()
}));

vi.mock("../app/state", async importOriginal => {
  const actual = await importOriginal<typeof import("../app/state")>();
  return {
    ...actual,
    usePerson: () => mockState.person,
    useApp: () =>
      ({
        application: "foundry",
        publicPresentation: false,
        appLoading: false,
        account: mockState.person ? { emailVerified: true } : null,
        data: { session: { profileId: mockState.person?.id ?? null } },
        toast: mockState.toast,
        services: {
          media: {
            upload: mockState.mediaUpload,
            url: mockState.mediaUrl,
            status: mockState.mediaStatus
          }
        }
      }) as unknown as AppState
  };
});

import { MediaRecorderWidget, canRecord, recordingFile } from "../components/MediaRecorderWidget";
import { SubmissionMediaCard } from "./shared";
import { TestingClaimWorkbench } from "./TestingClaimWorkbench";
import { TestingCreate } from "./TestingCreate";
import { TestingDetail } from "./TestingDetail";
import { TestingDirectory } from "./TestingDirectory";
import { TestingManage } from "./TestingManage";
import { WorkspaceTesting } from "./WorkspaceTesting";

function makeRequestCard(overrides: Partial<PublicTestRequestCard> = {}): PublicTestRequestCard {
  const now = new Date(Date.now() + 7 * 86400_000).toISOString();
  return {
    id: "test-100",
    creatorId: "creator-1",
    creator: {
      id: "creator-1",
      name: "Josh Builder",
      handle: "josh",
      reliabilityScore: 4.8,
      reviewRate: 0.96,
      avgReviewHours: 11,
      rejectionRate: 0.02
    },
    title: "Boss Rush Demo v0.4",
    versionLabel: "0.4.0",
    targetKind: "glint",
    gameId: "game-1",
    buildScanState: "not_required",
    instructions: "Play through the tutorial and defeat the first boss without skipping cutscenes.",
    scenarios: [
      { id: "sc-1", title: "Tutorial Controls", instructions: "Complete movement and dodge tutorial." },
      { id: "sc-2", title: "First Boss Encounter", instructions: "Reach and fight the arena boss." }
    ],
    totalSlots: 5,
    claimedSlots: 2,
    completedSlots: 1,
    openSlots: 3,
    bountyPerTesterCents: 1000,
    poolCents: 5000,
    minTesterTier: "proven",
    claimTtlHours: 24,
    minGlintSeconds: 300,
    visibility: "public",
    alloyHubId: "hub-1",
    status: "open",
    brokenFlagsCount: 0,
    earlyAccessActive: false,
    expiresAt: now,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    eligibleForViewer: true,
    ...overrides
  };
}

function makeReputation(overrides: Partial<TesterReputation> = {}): TesterReputation {
  return {
    profileId: "tester-1",
    tier: "proven",
    qualityScore: 4.15,
    weightedMass: 10,
    weightedSum: 45,
    completionRate: 0.92,
    completedCount: 6,
    expiredCount: 0,
    uniqueQualifiedCreators: 4,
    paidOrDiditCreatorsCount: 2,
    paidCreatorsCount: 2,
    slopStrikes30d: 0,
    consecutiveLowRatings30d: 0,
    probationRecoveryCount: 0,
    creatorReliabilityScore: 4.8,
    creatorReviewRate: 0.96,
    creatorAvgReviewHours: 11,
    creatorRejectionRate: 0.02,
    creatorRatingsGivenCount: 6,
    creatorAvgRatingGiven: 4.6,
    creatorUnfairRater: false,
    creatorWageTheftStrikes: 0,
    updatedAt: new Date().toISOString(),
    ...overrides
  };
}

let root: Root;
let container: HTMLDivElement;

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await new Promise(resolve => setTimeout(resolve, 20));
  });
}

async function renderAt(initialEntry: string, element: ReactNode, routePath = "*") {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path={routePath} element={element} />
          <Route path="*" element={<div data-testid="navigated" />} />
        </Routes>
      </MemoryRouter>
    );
  });
  await flush();
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mockState.person = { id: "creator-1", name: "Josh Builder", handle: "josh" };
  mockState.toast.mockReset();
  mockState.mediaUpload.mockReset();
  mockState.mediaUrl.mockResolvedValue("https://cdn.example/proof.png");
  mockState.mediaStatus.mockResolvedValue({
    id: "m-1",
    name: "clip.webm",
    mime: "video/webm",
    size: 12000
  });
  if (typeof HTMLDialogElement !== "undefined") {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute("open");
    };
  }
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("TestingDirectory", () => {
  it("renders paid & free cards and honors ?target=glint query param", async () => {
    const listSpy = vi.spyOn(testingApi, "list").mockResolvedValue({
      items: [
        makeRequestCard(),
        makeRequestCard({
          id: "test-free",
          title: "Shader Editor Web Check",
          targetKind: "web",
          bountyPerTesterCents: 0,
          poolCents: 0,
          minTesterTier: "open",
          openSlots: 4,
          totalSlots: 4
        })
      ],
      nextCursor: null,
      viewerTier: "proven"
    });

    await renderAt("/testing?target=glint", <TestingDirectory />, "/testing");

    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ filter: "glint", sort: "bounty" }),
      expect.any(AbortSignal)
    );
    expect(container.textContent).toContain("$10 Funded · 0% Fee");
    expect(container.textContent).toContain("3/5 open");
    expect(container.textContent).toContain("Glint Playable");
    expect(container.textContent).toContain("4.8* · 96% review · 11h avg");
    expect(container.textContent).toContain("Free");
    expect(
      container.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.textContent
    ).toBe("Glint Builds");
  });
});

describe("TestingCreate", () => {
  it("shows exact itemized quote ($20.91 US / $21.24 intl) and honest paidEnabled=false notice", async () => {
    vi.spyOn(testingApi, "config").mockResolvedValue({
      paidEnabled: false,
      stripePublishableKey: null,
      supportedCorridors: ["US", "CA", "GB"],
      minPoolCents: 1000,
      minBountyCents: 300,
      maxBountyCents: 50000,
      payoutBatchMode: false,
      payoutBatchMinCents: 2000
    });
    vi.spyOn(testingApi, "listMyGlintGames").mockResolvedValue([
      { id: "game-1", title: "Neon Drift", slug: "neon-drift", state: "draft" }
    ]);
    vi.spyOn(testingApi, "listMyAlloyHubs").mockResolvedValue([
      { id: "hub-1", name: "Core Game Studio" }
    ]);
    vi.spyOn(testingApi, "reputation").mockResolvedValue({
      reputation: makeReputation({ tier: "unproven" }),
      nextTierProgress: { currentTier: "unproven", nextTier: "proven", requirements: [] },
      isProbation: false,
      probationRecoveryTarget: 3
    });
    vi.spyOn(testingApi, "me").mockRejectedValue(new Error("unavailable"));
    vi.spyOn(testingApi, "quote").mockImplementation(async poolCents =>
      calculateLocalFundingQuote(poolCents)
    );

    await renderAt("/testing/new?hubId=hub-1&glintGameId=game-1", <TestingCreate />, "/testing/new");

    expect(container.textContent).toContain("Linked Alloy Hub: hub-1");
    expect(container.textContent).toContain("Selected Glint Build: game-1");

    const paidToggle = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Paid Bounty Pool")
    )!;
    await act(async () => paidToggle.click());

    const slotsInput = container.querySelector<HTMLInputElement>('[data-field="totalSlots"] input')!;
    const bountyInput = container.querySelector<HTMLInputElement>(
      '[data-field="bountyPerTester"] input'
    )!;
    await act(async () => {
      setInputValue(slotsInput, "2");
      setInputValue(bountyInput, "10");
    });
    await flush();

    expect(container.textContent).toContain("$20.00");
    expect(container.textContent).toContain("$0.00 (0%)");
    expect(container.textContent).toContain("$20.91");
    expect(container.textContent).toContain("$21.24");
    expect(container.textContent).toContain("Stripe card processing fees are non-refundable");
    expect(container.textContent).toContain("Paid Bounties Unavailable");

    const submitBtn = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(submitBtn.disabled).toBe(true);
  });

  it("shows Stripe setup banner and disables submit when paidEnabled=true and Stripe is not connected, then enables submit once ready", async () => {
    vi.spyOn(testingApi, "config").mockResolvedValue({
      paidEnabled: true,
      stripePublishableKey: "pk_test_123",
      supportedCorridors: ["US"],
      minPoolCents: 1000,
      minBountyCents: 300,
      maxBountyCents: 50000,
      payoutBatchMode: false,
      payoutBatchMinCents: 2000
    });
    vi.spyOn(testingApi, "listMyGlintGames").mockResolvedValue([]);
    vi.spyOn(testingApi, "listMyAlloyHubs").mockResolvedValue([]);
    vi.spyOn(testingApi, "reputation").mockResolvedValue({
      reputation: makeReputation({ tier: "unproven" }),
      nextTierProgress: { currentTier: "unproven", nextTier: "proven", requirements: [] },
      isProbation: false,
      probationRecoveryTarget: 3
    });
    const meSpy = vi.spyOn(testingApi, "me").mockResolvedValue({
      reputation: makeReputation({ tier: "unproven" }),
      nextTierProgress: { currentTier: "unproven", nextTier: "proven", requirements: [] },
      diditVerified: true,
      payoutReadiness: {
        ready: false,
        connected: false,
        stripeAccountId: null,
        status: "not-started",
        transfersEnabled: false,
        country: "",
        corridorSupported: false,
        corridor: "unsupported"
      },
      escrowCap: {
        capCents: 50000,
        activeEscrowedCents: 0,
        remainingCapCents: 50000,
        verifiedTier: true,
        reason: "Didit identity verified ($500.00 active funding cap)."
      },
      activeClaims: [],
      pastClaims: [],
      hostedRequests: [],
      payouts: []
    });
    vi.spyOn(testingApi, "quote").mockResolvedValue({
      poolCents: 5000,
      foundryFeeCents: 0,
      foundryFeePercent: 0,
      domesticUs: {
        cardCountry: "US",
        paymentMethodKind: "card_domestic",
        processingFeePassThroughCents: 181,
        grossChargedCents: 5181,
        estimatedStripeFeeCents: 181,
        estimatedNetPoolCents: 5000
      },
      international: {
        cardCountry: "INTL",
        paymentMethodKind: "card_intl",
        processingFeePassThroughCents: 262,
        grossChargedCents: 5262,
        estimatedStripeFeeCents: 262,
        estimatedNetPoolCents: 5000
      },
      nonRefundableFeeNotice: "Stripe card processing fees are non-refundable."
    });

    await renderAt("/testing/new", <TestingCreate key="not-ready" />, "/testing/new");
    const paidBtn = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(b =>
      b.textContent?.includes("Paid Bounty Pool")
    )!;
    await act(async () => paidBtn.click());
    await flush();

    expect(container.textContent).toContain("Connect Stripe to Post a Paid Test");
    expect(container.textContent).toContain("Connect Stripe Account");
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);

    // Once Stripe is ready, banner disappears and submit is enabled.
    meSpy.mockResolvedValueOnce({
      reputation: makeReputation({ tier: "unproven" }),
      nextTierProgress: { currentTier: "unproven", nextTier: "proven", requirements: [] },
      diditVerified: true,
      payoutReadiness: {
        ready: true,
        connected: true,
        stripeAccountId: "acct_ready_123",
        status: "ready",
        transfersEnabled: true,
        country: "US",
        corridorSupported: true,
        corridor: "domestic_us"
      },
      escrowCap: {
        capCents: 50000,
        activeEscrowedCents: 0,
        remainingCapCents: 50000,
        verifiedTier: true,
        reason: "Didit identity verified ($500.00 active funding cap)."
      },
      activeClaims: [],
      pastClaims: [],
      hostedRequests: [],
      payouts: []
    });

    await renderAt("/testing/new", <TestingCreate key="ready" />, "/testing/new");
    const paidBtn2 = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(b =>
      b.textContent?.includes("Paid Bounty Pool")
    )!;
    await act(async () => paidBtn2.click());
    await flush();

    expect(container.textContent).not.toContain("Connect Stripe to Post a Paid Test");
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
  });

  it("publishes a $0 Free Community test immediately when fields are valid", async () => {
    vi.spyOn(testingApi, "config").mockResolvedValue({
      paidEnabled: false,
      stripePublishableKey: null,
      supportedCorridors: ["US"],
      minPoolCents: 1000,
      minBountyCents: 300,
      maxBountyCents: 50000,
      payoutBatchMode: false,
      payoutBatchMinCents: 2000
    });
    vi.spyOn(testingApi, "listMyGlintGames").mockResolvedValue([]);
    vi.spyOn(testingApi, "listMyAlloyHubs").mockResolvedValue([]);
    vi.spyOn(testingApi, "reputation").mockResolvedValue({
      reputation: makeReputation({ tier: "unproven" }),
      nextTierProgress: { currentTier: "unproven", nextTier: "proven", requirements: [] },
      isProbation: false,
      probationRecoveryTarget: 3
    });
    vi.spyOn(testingApi, "me").mockRejectedValue(new Error("unavailable"));
    const createSpy = vi.spyOn(testingApi, "create").mockResolvedValue({
      request: makeRequestCard({ id: "test-free-9", bountyPerTesterCents: 0, poolCents: 0 }),
      quote: null,
      escrowCap: null
    });

    await renderAt("/testing/new", <TestingCreate key="ready" />, "/testing/new");

    await act(async () => {
      setInputValue(
        container.querySelector<HTMLInputElement>('[data-field="targetUrl"] input')!,
        "https://staging.example.dev"
      );
      setInputValue(
        container.querySelector<HTMLInputElement>('[data-field="title"] input')!,
        "Staging Checkout Smoke Test"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('[data-field="instructions"] textarea')!,
        "Walk through account setup and checkout flow on desktop and report any UI freeze."
      );
      setInputValue(
        container.querySelector<HTMLInputElement>('input[aria-label="Scenario 1 title"]')!,
        "Onboarding flow"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Scenario 1 instructions"]')!,
        "Sign up and verify the dashboard loads cleanly."
      );
      setInputValue(
        container.querySelector<HTMLInputElement>('input[aria-label="Scenario 2 title"]')!,
        "Cart totals"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Scenario 2 instructions"]')!,
        "Add two items and confirm exact price math."
      );
    });

    const form = container.querySelector<HTMLFormElement>("form")!;
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await flush();

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Staging Checkout Smoke Test",
        targetKind: "web",
        webDeviceTarget: "desktop",
        targetUrl: "https://staging.example.dev",
        bountyPerTesterCents: 0,
        minTesterTier: "open"
      })
    );
  });

  it("shows Mobile, Desktop, Either directly below Build Target and above Web App URL only for Web URL", async () => {
    vi.spyOn(testingApi, "config").mockResolvedValue({
      paidEnabled: false,
      stripePublishableKey: null,
      supportedCorridors: ["US"],
      minPoolCents: 1000,
      minBountyCents: 300,
      maxBountyCents: 50000,
      payoutBatchMode: false,
      payoutBatchMinCents: 2000
    });
    vi.spyOn(testingApi, "listMyGlintGames").mockResolvedValue([]);
    vi.spyOn(testingApi, "listMyAlloyHubs").mockResolvedValue([]);
    vi.spyOn(testingApi, "reputation").mockResolvedValue({
      reputation: makeReputation({ tier: "unproven" }),
      nextTierProgress: { currentTier: "unproven", nextTier: "proven", requirements: [] },
      isProbation: false,
      probationRecoveryTarget: 3
    });
    vi.spyOn(testingApi, "me").mockRejectedValue(new Error("unavailable"));
    const createSpy = vi.spyOn(testingApi, "create").mockResolvedValue({
      request: makeRequestCard({
        id: "test-mobile-web",
        targetKind: "web",
        webDeviceTarget: "mobile",
        bountyPerTesterCents: 0,
        poolCents: 0
      }),
      quote: null,
      escrowCap: null
    });

    await renderAt("/testing/new", <TestingCreate key="ready" />, "/testing/new");

    const targetGrid = container.querySelector('[aria-label="Target platform"]')!;
    const deviceField = container.querySelector('[data-field="webDeviceTarget"]')!;
    const urlField = container.querySelector('[data-field="targetUrl"]')!;
    expect(targetGrid).toBeTruthy();
    expect(deviceField).toBeTruthy();
    expect(urlField).toBeTruthy();

    // Verify exact DOM order: Build Target -> Required Tester Device -> Web App URL.
    expect(targetGrid.compareDocumentPosition(deviceField) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(deviceField.compareDocumentPosition(urlField) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const deviceButtons = Array.from(deviceField.querySelectorAll<HTMLButtonElement>("button"));
    expect(deviceButtons.map(b => b.textContent?.trim())).toEqual(["Mobile", "Desktop", "Either"]);
    expect(deviceButtons[1].getAttribute("aria-pressed")).toBe("true");

    // Switching away to TestFlight hides the Web device selector; switching back restores it.
    const testFlightBtn = Array.from(targetGrid.querySelectorAll<HTMLButtonElement>("button")).find(b =>
      b.textContent?.includes("TestFlight")
    )!;
    await act(async () => testFlightBtn.click());
    expect(container.querySelector('[data-field="webDeviceTarget"]')).toBeNull();

    const webBtn = Array.from(targetGrid.querySelectorAll<HTMLButtonElement>("button")).find(b =>
      b.textContent?.includes("Web URL")
    )!;
    await act(async () => webBtn.click());

    // Select Mobile and submit.
    const mobileBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>('[data-field="webDeviceTarget"] button')
    ).find(b => b.textContent?.trim() === "Mobile")!;
    await act(async () => mobileBtn.click());
    expect(mobileBtn.getAttribute("aria-pressed")).toBe("true");

    await act(async () => {
      setInputValue(
        container.querySelector<HTMLInputElement>('[data-field="targetUrl"] input')!,
        "https://m.example.dev"
      );
      setInputValue(
        container.querySelector<HTMLInputElement>('[data-field="title"] input')!,
        "Mobile Web Menu Pass"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('[data-field="instructions"] textarea')!,
        "Test mobile navigation drawer and bottom sticky action buttons on a phone browser."
      );
      setInputValue(
        container.querySelector<HTMLInputElement>('input[aria-label="Scenario 1 title"]')!,
        "Drawer open"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Scenario 1 instructions"]')!,
        "Tap hamburger icon and verify links scroll without clipping."
      );
      setInputValue(
        container.querySelector<HTMLInputElement>('input[aria-label="Scenario 2 title"]')!,
        "Checkout bar"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Scenario 2 instructions"]')!,
        "Tap checkout CTA and verify numeric keypad opens cleanly."
      );
    });

    await act(async () => {
      container.querySelector<HTMLFormElement>("form")!.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      );
    });
    await flush();

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        targetKind: "web",
        webDeviceTarget: "mobile"
      })
    );
  });
});

describe("TestingDetail webDeviceTarget enforcement", () => {
  it("disables Claim Slot with Desktop Browser Required on a mobile viewport for Desktop-only web tests", async () => {
    mockState.person = { id: "tester-9", name: "Dana Tester", handle: "dana" };
    const origWidth = window.innerWidth;
    const origHeight = window.innerHeight;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 844 });

    try {
      vi.spyOn(testingApi, "get").mockResolvedValue({
        request: makeRequestCard({
          id: "test-desktop-only",
          creatorId: "creator-1",
          targetKind: "web",
          webDeviceTarget: "desktop",
          targetUrl: "https://cad.example.dev",
          bountyPerTesterCents: 0,
          poolCents: 0,
          minTesterTier: "open",
          eligibleForViewer: true
        }),
        escrow: null,
        viewerClaim: null,
        viewerReputation: makeReputation({ profileId: "tester-9", tier: "unproven" }),
        payoutReadiness: null,
        transferPreview: null,
        quote: null
      });

      await renderAt("/testing/test-desktop-only", <TestingDetail />, "/testing/:id");

      expect(container.textContent).toContain("Web · Desktop Only");
      expect(container.textContent).toContain("Desktop Browser Required");
      const claimBtn = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(b =>
        b.textContent?.includes("Desktop Browser Required")
      );
      expect(claimBtn).toBeTruthy();
      expect(claimBtn?.disabled).toBe(true);
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: origWidth });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: origHeight });
    }
  });
});

describe("TestingClaimWorkbench", () => {
  const claimFixture: ClaimWorkbenchResponse = {
    claim: {
      id: "claim-1",
      requestId: "test-web",
      creatorId: "creator-1",
      testerId: "tester-1",
      status: "claimed",
      bountyCents: 0,
      claimedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 20 * 3600_000).toISOString(),
      glintPlaytimeBaselineSeconds: 0,
      verifiedGlintSeconds: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    request: makeRequestCard({
      id: "test-web",
      targetKind: "web",
      targetUrl: "https://staging.example.dev",
      bountyPerTesterCents: 0,
      poolCents: 0
    }),
    submission: null,
    crashes: [],
    canPenaltyFreeRelease: true,
    penaltyFreeEndsAt: new Date(Date.now() + 25 * 60_000).toISOString(),
    transferPreview: null
  };

  it("enforces >=40 char scenario notes and media Proof of Work before submitting", async () => {
    vi.spyOn(testingApi, "getClaim").mockResolvedValue(claimFixture);
    const submitSpy = vi.spyOn(testingApi, "submitClaim").mockResolvedValue({
      submission: {} as never,
      claim: { ...claimFixture.claim, status: "submitted" }
    });
    mockState.mediaUpload.mockResolvedValue({
      id: "media-clip-1",
      name: "screen-clip.webm",
      mime: "video/webm",
      size: 50000
    });

    await renderAt(
      "/testing/claims/claim-1",
      <TestingClaimWorkbench />,
      "/testing/claims/:claimId"
    );

    expect(container.textContent).toContain("Release Slot (Penalty-Free)");
    expect(container.textContent).toContain("Flag Broken Build");

    // 1. Attempt submit with short (<40 char) note -> blocked by PoW validator.
    const note1 = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Scenario 1 notes"]')!;
    const note2 = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Scenario 2 notes"]')!;
    await act(async () => {
      setInputValue(note1, "Too short note");
      setInputValue(note2, "Too short note");
    });
    await act(async () => {
      container
        .querySelector<HTMLFormElement>("form")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain("needs at least 40 characters");
    expect(submitSpy).not.toHaveBeenCalled();

    // 2. Fill >=40 chars on both scenarios, still missing media proof -> blocked.
    await act(async () => {
      setInputValue(
        note1,
        "Verified tutorial movement and dodge roll on Chrome desktop; frame pacing stayed solid."
      );
      setInputValue(
        note2,
        "Boss arena loaded cleanly, attack telegraph worked, and victory modal triggered as expected."
      );
    });
    await act(async () => {
      container
        .querySelector<HTMLFormElement>("form")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain("Attach at least 1 screen/voice recording clip");
    expect(submitSpy).not.toHaveBeenCalled();

    // 3. Upload a video clip -> submit succeeds!
    const fileInput = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const clipFile = new File(["video"], "repro.webm", { type: "video/webm" });
    await act(async () => {
      Object.defineProperty(fileInput, "files", { value: [clipFile], configurable: true });
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await flush();

    await act(async () => {
      container
        .querySelector<HTMLFormElement>("form")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await flush();

    expect(submitSpy).toHaveBeenCalledWith(
      "claim-1",
      expect.objectContaining({
        mediaIds: ["media-clip-1"],
        scenarioResults: expect.arrayContaining([
          expect.objectContaining({ scenarioId: "sc-1", verdict: "pass" }),
          expect.objectContaining({ scenarioId: "sc-2", verdict: "pass" })
        ])
      })
    );
  });
});

describe("TestingManage", () => {
  const manageFixture: ManageSubmissionsResponse = {
    request: makeRequestCard({ status: "open" }),
    escrow: {
      id: "esc-1",
      status: "funded",
      bountyPoolCents: 5000,
      processingFeePassThroughCents: 181,
      grossChargedCents: 5181,
      transferredCents: 1000,
      pendingReviewCents: 1000,
      unclaimedCents: 3000,
      refundedCents: 0,
      disputedCents: 0
    },
    items: [
      {
        id: "sub-1",
        claimId: "claim-1",
        requestId: "test-100",
        creatorId: "creator-1",
        testerId: "tester-1",
        isPaid: true,
        visibility: "public",
        scenarioResults: [
          {
            scenarioId: "sc-1",
            verdict: "pass",
            note: "Movement and dodge inputs worked with keyboard and gamepad across all tutorial rooms."
          },
          {
            scenarioId: "sc-2",
            verdict: "fail",
            note: "Boss phase 2 soft-locked when pausing right as the slam animation triggered."
          }
        ],
        bugs: [
          {
            id: "bug-1",
            category: "crash",
            severity: "high",
            summary: "Pause during boss slam freezes audio loop",
            reproSteps: "1. Enter phase 2 2. Press Escape during telegraph 3. Resume game"
          }
        ],
        mediaIds: ["m-1"],
        media: [{ id: "m-1", mime: "video/webm", name: "boss-repro.webm" }],
        environment: { os: "Windows", browser: "Chrome", viewport: "1440x900", device: "desktop" },
        glintSessionIds: [],
        attachedCrashIds: [],
        verifiedGlintSeconds: 342,
        contentDigest: "abc",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        claim: {
          id: "claim-1",
          requestId: "test-100",
          creatorId: "creator-1",
          testerId: "tester-1",
          status: "submitted",
          bountyCents: 1000,
          claimedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 86400_000).toISOString(),
          reviewDeadlineAt: new Date(Date.now() + 4 * 86400_000).toISOString(),
          glintPlaytimeBaselineSeconds: 0,
          verifiedGlintSeconds: 342,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        tester: { id: "tester-1", slug: "alex-qa", name: "Alex QA", handle: "alexqa" },
        testerReputation: makeReputation({ tier: "trusted", qualityScore: 4.55 }),
        crashes: []
      }
    ]
  };

  it("exports bugs to Alloy Kanban in 1 click and enforces Approve vs Reject separation", async () => {
    vi.spyOn(testingApi, "submissions").mockResolvedValue(manageFixture);
    vi.spyOn(testingApi, "get").mockResolvedValue({
      request: manageFixture.request,
      escrow: manageFixture.escrow,
      viewerClaim: null,
      viewerReputation: null,
      payoutReadiness: null,
      transferPreview: null,
      quote: null,
      inviteCodes: []
    });
    vi.spyOn(testingApi, "listMyAlloyHubs").mockResolvedValue([{ id: "hub-1", name: "Core Hub" }]);
    const kanbanSpy = vi.spyOn(testingApi, "exportBugToKanban").mockResolvedValue({
      bug: { ...manageFixture.items[0].bugs[0], alloyTaskId: "task-99", alloyHubId: "hub-1" },
      task: { id: "task-99", title: "[Test: CRASH] Pause during boss slam freezes audio loop" }
    });
    const reviewSpy = vi.spyOn(testingApi, "reviewSubmission").mockResolvedValue({
      submission: manageFixture.items[0],
      claim: { ...manageFixture.items[0].claim, status: "approved" },
      payoutItem: null
    });

    await renderAt("/testing/manage/test-100", <TestingManage />, "/testing/manage/:id");

    expect(container.textContent).toContain("Live Escrow Ledger");
    expect(container.textContent).toContain("$50.00");
    expect(container.textContent).toContain("Rating never withholds payment");
    expect(container.textContent).toContain("05:42");
    expect(container.querySelector("video")?.getAttribute("aria-label")).toContain("boss-repro.webm");
    expect(mockState.mediaStatus).not.toHaveBeenCalled();
    expect(container.querySelector('a[href="/people/alex-qa"]')).not.toBeNull();

    // 1-click Kanban export
    const kanbanBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Send to Alloy Kanban")
    )!;
    await act(async () => kanbanBtn.click());
    await flush();
    expect(kanbanSpy).toHaveBeenCalledWith("sub-1", "bug-1", {
      alloyHubId: "hub-1",
      column: "backlog"
    });
    expect(container.textContent).toContain("Alloy Kanban Task: task-99");

    // Approve & Rate
    const approveBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Approve & Rate (5*)")
    )!;
    await act(async () => approveBtn.click());
    await flush();
    expect(reviewSpy).toHaveBeenCalledWith("sub-1", { decision: "approve", rating: 5 });
  });
});

describe("WorkspaceTesting", () => {
  it("renders Tester Rank, Probation recovery, unified Payout readiness, and Payout Ledger", async () => {
    const dashboard: WorkspaceTestingResponse = {
      reputation: makeReputation({
        tier: "probation",
        qualityScore: 2.26,
        completionRate: 0.72,
        completedCount: 2,
        uniqueQualifiedCreators: 2,
        probationRecoveryCount: 1,
        probationReason: "QualityScore dropped below 2.80."
      }),
      nextTierProgress: {
        currentTier: "probation",
        nextTier: "unproven",
        requirements: []
      },
      payoutReadiness: {
        ready: true,
        connected: true,
        stripeAccountId: "acct_123",
        status: "ready",
        transfersEnabled: true,
        country: "US",
        corridorSupported: true,
        corridor: "domestic_us"
      },
      escrowCap: {
        capCents: 50000,
        activeEscrowedCents: 5000,
        remainingCapCents: 45000,
        verifiedTier: true,
        reason: "Didit verified ($500 active escrow cap)."
      },
      activeClaims: [
        {
          id: "claim-5",
          requestId: "test-5",
          requestTitle: "Physics Sandbox Check",
          creatorId: "creator-2",
          testerId: "creator-1",
          status: "claimed",
          bountyCents: 0,
          claimedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 12 * 3600_000).toISOString(),
          glintPlaytimeBaselineSeconds: 0,
          verifiedGlintSeconds: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ],
      pastClaims: [],
      hostedRequests: [{ ...makeRequestCard(), pendingSubmissionsCount: 2 }],
      payouts: [
        {
          id: "pay-1",
          escrowId: "esc-1",
          requestId: "test-100",
          claimId: "claim-9",
          testerId: "creator-1",
          destinationAccountId: "acct_123",
          destinationCountry: "US",
          grossBountyCents: 1500,
          crossBorderFeeCents: 0,
          amountCents: 1500,
          sourceChargeId: "ch_1",
          corridor: "domestic_us",
          fxMayApply: false,
          status: "paid",
          eligibleAt: new Date().toISOString(),
          paidAt: new Date().toISOString(),
          stripeTransferId: "tr_test_999",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ]
    };

    vi.spyOn(testingApi, "me").mockResolvedValue(dashboard);
    await renderAt("/workspace/testing", <WorkspaceTesting />, "/workspace/testing");

    expect(container.textContent).toContain("Probation");
    expect(container.textContent).toContain("2.26");
    expect(container.textContent).toContain("Probation Recovery Checklist (1 / 3)");
    expect(container.textContent).toContain("Physics Sandbox Check");

    const payoutsTab = Array.from(container.querySelectorAll('[role="tab"]')).find(t =>
      t.textContent?.includes("Payout Ledger")
    ) as HTMLButtonElement;
    await act(async () => payoutsTab.click());
    expect(container.textContent).toContain("tr_test_999");
    expect(container.textContent).toContain("US Domestic ($0 fee)");
    expect(container.textContent).toContain("$15.00");
  });

  it("shows empty dash states and 0% progress (no fake 3.20 / 100% / 40% priors) for a fresh 0-test account", async () => {
    const freshDashboard: WorkspaceTestingResponse = {
      reputation: makeReputation({
        tier: "unproven",
        qualityScore: 3.2,
        weightedMass: 0,
        weightedSum: 0,
        completionRate: 1,
        completedCount: 0,
        expiredCount: 0,
        uniqueQualifiedCreators: 0,
        paidOrDiditCreatorsCount: 0,
        paidCreatorsCount: 0,
        slopStrikes30d: 0
      }),
      nextTierProgress: {
        currentTier: "unproven",
        nextTier: "proven",
        requirements: [
          { label: "QualityScore >= 3.80", met: false, current: 0, target: 3.8 },
          { label: "Completed tests >= 3", met: false, current: 0, target: 3 },
          { label: "Unique qualified creators >= 2", met: false, current: 0, target: 2 },
          { label: "Completion rate >= 80%", met: false, current: 0, target: 80 }
        ]
      },
      payoutReadiness: {
        ready: false,
        connected: false,
        stripeAccountId: null,
        status: "not-started",
        transfersEnabled: false,
        country: "",
        corridorSupported: false,
        corridor: "unsupported"
      },
      escrowCap: {
        capCents: 5000,
        activeEscrowedCents: 0,
        remainingCapCents: 5000,
        verifiedTier: false,
        reason: "Unverified account ($50 active escrow cap)."
      },
      activeClaims: [],
      pastClaims: [],
      hostedRequests: [],
      payouts: []
    };
    vi.spyOn(testingApi, "me").mockResolvedValue(freshDashboard);

    await renderAt("/workspace/testing", <WorkspaceTesting />, "/workspace/testing");

    const rankCard = container.querySelector('section[aria-labelledby="ws-rank-heading"]')!;
    expect(rankCard.textContent).toContain("0%");
    expect(rankCard.textContent).toContain("— / 3.80");
    expect(rankCard.textContent).toContain("— / 80%");
    expect(rankCard.textContent).not.toContain("3.20");
    expect(rankCard.textContent).not.toContain("100%");
    expect(rankCard.textContent).not.toContain("40%");
    expect(rankCard.textContent).not.toContain("3.2 / 3.8");

    // Unverified & no payouts -> both setup buttons visible.
    const payoutsCard = container.querySelector('section[aria-labelledby="ws-payouts-heading"]')!;
    expect(payoutsCard.textContent).toContain("Set Up Payouts");
    expect(payoutsCard.textContent).toContain("Free Didit Verification");
  });

  it("hides Free Didit Verification when already verified and hides Set Up Payouts when payouts are ready", async () => {
    const baseDashboard: WorkspaceTestingResponse = {
      reputation: makeReputation(),
      nextTierProgress: { currentTier: "proven", nextTier: "trusted", requirements: [] },
      diditVerified: true,
      payoutReadiness: {
        ready: false,
        connected: false,
        stripeAccountId: null,
        status: "not-started",
        transfersEnabled: false,
        country: "",
        corridorSupported: false,
        corridor: "unsupported"
      },
      escrowCap: {
        capCents: 50000,
        activeEscrowedCents: 0,
        remainingCapCents: 50000,
        verifiedTier: true,
        reason: "Didit identity verified ($500.00 active funding cap)."
      },
      activeClaims: [],
      pastClaims: [],
      hostedRequests: [],
      payouts: []
    };

    const meSpy = vi.spyOn(testingApi, "me").mockResolvedValue(baseDashboard);
    await renderAt("/workspace/testing", <WorkspaceTesting />, "/workspace/testing");

    let payoutsCard = container.querySelector('section[aria-labelledby="ws-payouts-heading"]')!;
    expect(payoutsCard.textContent).toContain("Set Up Payouts");
    expect(payoutsCard.textContent).not.toContain("Free Didit Verification");

    // Both Didit verified AND Stripe payouts ready -> hide both buttons completely.
    meSpy.mockResolvedValue({
      ...baseDashboard,
      diditVerified: true,
      payoutReadiness: {
        ready: true,
        connected: true,
        stripeAccountId: "acct_ready_1",
        status: "ready",
        transfersEnabled: true,
        country: "US",
        corridorSupported: true,
        corridor: "domestic_us"
      }
    });
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await renderAt("/workspace/testing", <WorkspaceTesting />, "/workspace/testing");

    payoutsCard = container.querySelector('section[aria-labelledby="ws-payouts-heading"]')!;
    expect(payoutsCard.textContent).not.toContain("Set Up Payouts");
    expect(payoutsCard.textContent).not.toContain("Manage Stripe Payouts");
    expect(payoutsCard.textContent).not.toContain("Free Didit Verification");
  });
});

describe("MediaRecorderWidget", () => {
  it("records, previews, and uploads a voice note through onUpload", async () => {
    const onUpload = vi.fn().mockResolvedValue({ id: "media-1" });
    const onClose = vi.fn();

    const instances: Array<{ state: string }> = [];

    class FakeMediaRecorder {
      static isTypeSupported = () => true;
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable?: (ev: { data: Blob }) => void;
      onstop?: () => void;
      start = () => {
        this.state = "recording";
      };
      stop = () => {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["voice-bytes"], { type: "audio/webm" }) });
        this.onstop?.();
      };
      constructor() {
        instances.push(this);
      }
    }

    const fakeTrack = { kind: "audio", stop: vi.fn(), addEventListener: vi.fn() };
    const fakeStream = { getTracks: () => [fakeTrack], getAudioTracks: () => [fakeTrack] };
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    vi.stubGlobal("MediaStream", class { constructor() {} });
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) }
    });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:voice-preview");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    expect(canRecord("voice")).toBe(true);
    const dated = recordingFile("voice", new Blob(["a"], { type: "audio/webm;codecs=opus" }), new Date(2026, 11, 9, 12, 30));
    expect(dated.name).toBe("voice-note-2026-12-09-1230.webm");

    await act(async () => {
      root.render(
        <MediaRecorderWidget kind="voice" onUpload={onUpload} onClose={onClose} closeOnUpload />
      );
    });

    const startBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Start Recording")
    )!;
    await act(async () => startBtn.click());
    await flush();

    expect(instances.at(-1)?.state).toBe("recording");
    const stopBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Stop")
    )!;
    await act(async () => stopBtn.click());
    await flush();

    expect(container.querySelector("audio")?.getAttribute("src")).toBe("blob:voice-preview");

    const attachBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Attach Voice Note")
    )!;
    await act(async () => attachBtn.click());
    await flush();

    expect(onUpload).toHaveBeenCalledTimes(1);
    expect(onUpload.mock.calls[0][0]).toBeInstanceOf(File);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("SubmissionMediaCard inspection gating", () => {
  it("skips services.media.url while pending inspection, then fetches once passed", async () => {
    mockState.mediaUrl.mockClear();
    mockState.mediaUrl.mockResolvedValue("https://cdn.example/verified-proof.png");

    await act(async () => {
      root.render(
        <SubmissionMediaCard
          mediaId="proof-pending-1"
          knownMime="image/png"
          knownName="shot.png"
          inspectionState="pending"
          localUrl="blob:local-shot"
        />
      );
    });
    await flush();

    expect(mockState.mediaUrl).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Scanning proof file...");
    expect(container.querySelector("img")?.getAttribute("src")).toBe("blob:local-shot");

    await act(async () => {
      root.render(
        <SubmissionMediaCard
          mediaId="proof-pending-1"
          knownMime="image/png"
          knownName="shot.png"
          inspectionState="passed"
          localUrl="blob:local-shot"
        />
      );
    });
    await flush();

    expect(mockState.mediaUrl).toHaveBeenCalledWith("proof-pending-1");
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.example/verified-proof.png"
    );
  });
});
