// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppState } from "../app/state";
import {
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
import { SessionRecordingPlayer } from "./SessionRecordingPlayer";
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
      {
        id: "sc-1",
        title: "Tutorial Controls",
        instructions: "Complete movement and dodge tutorial.",
        required: true,
        responseType: "verdict",
        minChars: 40,
        evidenceType: "none"
      },
      {
        id: "sc-2",
        title: "First Boss Encounter",
        instructions: "Reach and fight the arena boss.",
        required: true,
        responseType: "verdict",
        minChars: 40,
        evidenceType: "none"
      }
    ],
    totalSlots: 5,
    claimedSlots: 2,
    completedSlots: 1,
    openSlots: 3,
    bountyPerTesterCents: 1000,
    poolCents: 5000,
    minTesterTier: "trusted",
    claimTtlHours: 24,
    minTestMinutes: 0,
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
    tier: "trusted",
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
  it("renders paid C2C & free cards and honors ?target=glint query param", async () => {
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
      viewerTier: "trusted",
      viewerProbationPenalty: false
    });

    await renderAt("/testing?target=glint", <TestingDirectory />, "/testing");

    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ filter: "glint", sort: "bounty" }),
      expect.any(AbortSignal)
    );
    expect(container.textContent).toContain("$10 / report");
    expect(container.textContent).not.toContain("0% Fee");
    expect(container.textContent).not.toContain("TTL");
    expect(container.textContent).not.toContain("Free Community");
    expect(container.textContent).not.toContain("24h to submit");
    expect(container.textContent).toContain("3/5 open");
    expect(container.textContent).toContain("Glint Playable");
    expect(container.textContent).toContain("4.8* · 96% review · 11h avg");
    expect(container.textContent).toContain("Free");
    expect(
      container.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.textContent
    ).toBe("Glint Builds");

    const tableHeaders = Array.from(
      container.querySelectorAll("table.testing-directory-table thead th"),
      node => node.textContent
    );
    expect(tableHeaders).toEqual(["Build", "Target & Rules", "Rank", "Bounty", "Slots", "Closes"]);
    expect(container.querySelector(".testing-row-inspect-btn")).toBeNull();

    const preview = container.querySelector('section[aria-label="Selected test preview"]')!;
    expect(preview).not.toBeNull();
    expect(preview.textContent).toContain("Boss Rush Demo v0.4");
    expect(preview.textContent).toContain("Time to submit");
    expect(preview.textContent).toContain("24h after claiming");
    expect(container.querySelector<HTMLInputElement>("#testing-search-input")?.placeholder).toBe("Search");

    const rows = container.querySelectorAll<HTMLTableRowElement>("tr.testing-directory-row");
    expect(rows).toHaveLength(2);
    await act(async () => rows[1].click());
    expect(preview.textContent).toContain("Shader Editor Web Check");
  });

  it("hides redundant auth, Post a Build, and Eligible For My Rank controls when signed out", async () => {
    mockState.person = null;
    vi.spyOn(testingApi, "list").mockResolvedValue({
      items: [],
      nextCursor: null,
      viewerTier: null
    });

    await renderAt("/testing", <TestingDirectory />, "/testing");

    const header = container.querySelector(".testing-compact-header")!;
    expect(header.textContent).toContain("UX Testing");
    expect(header.querySelector("a, button")).toBeNull();
    expect(container.textContent).not.toContain("Create Account");
    expect(container.textContent).not.toContain("Sign In");
    expect(container.textContent).not.toContain("Post a Build");
    expect(container.textContent).not.toContain("Post a Test Request");
    expect(container.textContent).not.toContain("Eligible For My Rank");
  });
});

describe("TestingCreate", () => {
  const defaultCfg = {
    paidEnabled: true,
    minBountyCents: 300,
    maxBountyCents: 50000,
    minScenarios: 2,
    maxScenarios: 12,
    paidReviewDeadlineHours: 72
  };

  function stubCreateDependencies(overrides?: {
    paidEnabled?: boolean;
    paidTestingBanned?: boolean;
  }) {
    vi.spyOn(testingApi, "config").mockResolvedValue({
      ...defaultCfg,
      paidEnabled: overrides?.paidEnabled ?? true
    });
    vi.spyOn(testingApi, "listMyGlintGames").mockResolvedValue([
      { id: "game-1", title: "Neon Drift", slug: "neon-drift", state: "draft" }
    ]);
    vi.spyOn(testingApi, "listMyAlloyHubs").mockResolvedValue([
      { id: "hub-1", name: "Core Game Studio" }
    ]);
    vi.spyOn(testingApi, "listMyProjects").mockResolvedValue([]);
    vi.spyOn(testingApi, "reputation").mockResolvedValue({
      reputation: makeReputation({ tier: "probation" }),
      nextTierProgress: { currentTier: "probation", nextTier: "trusted", requirements: [] },
      isProbation: false,
      probationRecoveryTarget: 3
    });
    vi.spyOn(testingApi, "me").mockResolvedValue({
      reputation: makeReputation({ tier: "probation" }),
      nextTierProgress: { currentTier: "probation", nextTier: "trusted", requirements: [] },
      payoutReadiness: {
        ready: false,
        connected: false,
        stripeAccountId: null,
        status: "not-started",
        chargesEnabled: false,
        payoutsEnabled: false,
        transfersEnabled: false,
        country: ""
      },
      paidTestingBanned: overrides?.paidTestingBanned ?? false,
      activeClaims: [],
      pastClaims: [],
      hostedRequests: [],
      directPayments: []
    });
  }

  it("shows True C2C Pay-on-Approval summary & One-Strike Rule without requiring creator Stripe Connect, and disables paid submit if banned or unavailable", async () => {
    stubCreateDependencies({ paidEnabled: true, paidTestingBanned: false });

    await renderAt("/testing/new", <TestingCreate key="c2c-ok" />, "/testing/new");

    const paidToggle = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Paid Direct to Tester")
    )!;
    await act(async () => paidToggle.click());
    await flush();

    expect(container.textContent).toContain("Pay on Approval · Direct to Tester");
    expect(container.textContent).not.toContain("No Foundry Cut");
    expect(container.textContent).not.toContain("Foundry Cut");
    expect(container.textContent).toContain("Charged Upfront Today");
    expect(container.textContent).toContain("One-Strike Rule");
    expect(container.textContent).not.toContain("Connect Stripe to Post a Paid Test");
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);

    // Now simulate One-Strike permanent ban -> red banner and disabled submit on Paid mode.
    stubCreateDependencies({ paidEnabled: true, paidTestingBanned: true });
    await renderAt("/testing/new", <TestingCreate key="c2c-banned" />, "/testing/new");
    const paidToggle2 = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Paid Direct to Tester")
    )!;
    await act(async () => paidToggle2.click());
    await flush();

    expect(container.textContent).toContain("Paid Testing Permanently Disabled on Your Account");
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
  });

  it("publishes curated tasks with custom minChars, responseType, evidenceType, and minTestMinutes", async () => {
    stubCreateDependencies({ paidEnabled: true });
    const createSpy = vi.spyOn(testingApi, "create").mockResolvedValue({
      request: makeRequestCard({ id: "test-curated-1", bountyPerTesterCents: 0, poolCents: 0 })
    });

    await renderAt("/testing/new", <TestingCreate />, "/testing/new");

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
        container.querySelector<HTMLInputElement>('input[aria-label="Task 1 title"]')!,
        "Onboarding flow"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Task 1 instructions"]')!,
        "Sign up and verify the dashboard loads cleanly."
      );
      setInputValue(
        container.querySelector<HTMLSelectElement>('[data-field="recordingRequirement"] select')!,
        "screen_and_mic"
      );
      setInputValue(
        container.querySelector<HTMLSelectElement>('[data-field="task-ev-0"] select')!,
        "screenshot"
      );
      setInputValue(
        container.querySelector<HTMLInputElement>('[data-field="task-min-0"] input')!,
        "80"
      );
      setInputValue(
        container.querySelector<HTMLInputElement>('input[aria-label="Task 2 title"]')!,
        "Cart clarity rating"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Task 2 instructions"]')!,
        "Rate how clear the checkout cart breakdown felt."
      );
      setInputValue(
        container.querySelector<HTMLSelectElement>('[data-field="task-resp-1"] select')!,
        "rating"
      );
    });

    expect(container.textContent).toContain("Min Tester Answer (chars)");
    expect(container.textContent).toContain("Max Tester Answer (optional)");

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
        minTestMinutes: 5,
        recordingRequirement: "screen_and_mic",
        bountyPerTesterCents: 0,
        scenarios: [
          expect.objectContaining({
            title: "Onboarding flow",
            required: true,
            responseType: "verdict",
            minChars: 80,
            evidenceType: "screenshot"
          }),
          expect.objectContaining({
            title: "Cart clarity rating",
            required: true,
            responseType: "rating",
            minChars: 60,
            evidenceType: "none"
          })
        ]
      })
    );
  });

  it("shows Mobile, Desktop, Either directly below Build Target and above Web App URL only for Web URL", async () => {
    stubCreateDependencies({ paidEnabled: false });
    const createSpy = vi.spyOn(testingApi, "create").mockResolvedValue({
      request: makeRequestCard({
        id: "test-mobile-web",
        targetKind: "web",
        webDeviceTarget: "mobile",
        bountyPerTesterCents: 0,
        poolCents: 0
      })
    });

    await renderAt("/testing/new", <TestingCreate />, "/testing/new");

    const targetGrid = container.querySelector('[aria-label="Target platform"]')!;
    const deviceField = container.querySelector('[data-field="webDeviceTarget"]')!;
    const urlField = container.querySelector('[data-field="targetUrl"]')!;
    expect(targetGrid.compareDocumentPosition(deviceField) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(deviceField.compareDocumentPosition(urlField) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const deviceButtons = Array.from(deviceField.querySelectorAll<HTMLButtonElement>("button"));
    expect(deviceButtons.map(b => b.textContent?.trim())).toEqual(["Mobile", "Desktop", "Either"]);

    const mobileBtn = deviceButtons[0];
    await act(async () => mobileBtn.click());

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
        container.querySelector<HTMLInputElement>('input[aria-label="Task 1 title"]')!,
        "Drawer open"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Task 1 instructions"]')!,
        "Tap hamburger icon and verify links scroll without clipping."
      );
      setInputValue(
        container.querySelector<HTMLInputElement>('input[aria-label="Task 2 title"]')!,
        "Checkout bar"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Task 2 instructions"]')!,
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

  it("prefills title and milestone from a selected project, saves incomplete drafts without requiring tasks, and keeps 2 required tasks enforced on publish", async () => {
    stubCreateDependencies({ paidEnabled: true });
    vi.spyOn(testingApi, "listMyProjects").mockResolvedValue([
      {
        id: "proj-1",
        name: "Ashfall Co-op",
        tagline: "Co-op roguelite in Godot 4",
        stage: "prototype",
        nextMilestone: "v0.4 Vertical Slice",
        status: "draft",
        previewUrl: "https://ashfall.example.dev"
      }
    ]);
    const saveDraftSpy = vi.spyOn(testingApi, "saveDraft").mockResolvedValue({
      request: makeRequestCard({
        id: "test-draft-1",
        status: "draft",
        draftOnly: true,
        projectId: "proj-1",
        title: "Ashfall Co-op",
        versionLabel: "v0.4 Vertical Slice"
      })
    });
    const publishDraftSpy = vi.spyOn(testingApi, "publishDraft").mockResolvedValue({
      request: makeRequestCard({
        id: "test-draft-1",
        status: "open",
        projectId: "proj-1",
        title: "Ashfall Co-op"
      })
    });

    await renderAt("/testing/new", <TestingCreate />, "/testing/new");

    // Starts with 2 empty required tasks (no prefilled fake task).
    expect(container.querySelectorAll('input[aria-label$="title"]')).toHaveLength(2);
    expect(
      container.querySelector<HTMLInputElement>('input[aria-label="Task 1 title"]')?.value
    ).toBe("");

    // Selecting a project pre-fills title, milestone, brief, and preview URL.
    const projectSelect = container.querySelector<HTMLSelectElement>(
      'select[aria-label="Fill from a Project (Optional)"]'
    )!;
    await act(async () => {
      setInputValue(projectSelect, "proj-1");
    });

    expect(container.querySelector<HTMLInputElement>('[data-field="title"] input')?.value).toBe(
      "Ashfall Co-op"
    );
    expect(
      container.querySelector<HTMLInputElement>('[data-field="versionLabel"] input')?.value
    ).toBe("v0.4 Vertical Slice");
    expect(
      container.querySelector<HTMLInputElement>('[data-field="targetUrl"] input')?.value
    ).toBe("https://ashfall.example.dev");
    expect(
      container.querySelector<HTMLTextAreaElement>('[data-field="instructions"] textarea')?.value
    ).toContain("Milestone: v0.4 Vertical Slice");

    // Save Draft succeeds even with 0 completed tasks.
    const saveBtn = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(
      b => b.textContent?.trim() === "Save Draft"
    )!;
    await act(async () => saveBtn.click());
    await flush();

    expect(saveDraftSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Ashfall Co-op",
        versionLabel: "v0.4 Vertical Slice",
        projectId: "proj-1"
      })
    );
    expect(container.textContent).toContain("Draft saved");

    // Switching to Paid and unchecking Task 2 required MUST block publish (needs >= 2 required tasks).
    const paidPill = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(b =>
      b.textContent?.includes("Paid Direct to Tester")
    )!;
    await act(async () => paidPill.click());

    await act(async () => {
      setInputValue(
        container.querySelector<HTMLInputElement>('input[aria-label="Task 1 title"]')!,
        "First boss loop"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Task 1 instructions"]')!,
        "Reach the first arena boss and complete one fight."
      );
      setInputValue(
        container.querySelector<HTMLInputElement>('input[aria-label="Task 2 title"]')!,
        "Audio check"
      );
      setInputValue(
        container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Task 2 instructions"]')!,
        "Check whether hit sound effects clip during multi-enemy hits."
      );
    });

    const requiredCheckboxes = container.querySelectorAll<HTMLInputElement>(
      '.testing-scenario-row input[type="checkbox"]'
    );
    await act(async () => requiredCheckboxes[1].click());

    await act(async () => {
      container.querySelector<HTMLFormElement>("form")!.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      );
    });
    await flush();

    expect(publishDraftSpy).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Paid tests need at least 2 required tasks");

    // Re-checking Task 2 required allows publishing the saved draft via publishDraft.
    await act(async () => requiredCheckboxes[1].click());
    await act(async () => {
      container.querySelector<HTMLFormElement>("form")!.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true })
      );
    });
    await flush();

    expect(publishDraftSpy).toHaveBeenCalledWith(
      "test-draft-1",
      expect.objectContaining({
        title: "Ashfall Co-op",
        projectId: "proj-1",
        bountyPerTesterCents: 1000
      })
    );
  });
});

describe("TestingDetail gating", () => {
  it("disables Claim Slot with Desktop Browser Required on a mobile viewport and avoids TTL jargon on detail page", async () => {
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
        viewerClaim: null,
        viewerReputation: makeReputation({ profileId: "tester-9", tier: "probation" }),
        payoutReadiness: null
      });

      await renderAt("/testing/test-desktop-only", <TestingDetail />, "/testing/:id");

      expect(container.textContent).toContain("Web · Desktop Only");
      expect(container.textContent).toContain("Desktop Browser Required");
      expect(container.textContent).toContain("24h to submit");
      expect(container.textContent).not.toContain("TTL");
      const claimBtn = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(b =>
        b.textContent?.includes("Desktop Browser Required")
      );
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
      claimedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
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
      poolCents: 0,
      minTestMinutes: 5
    }),
    submission: null,
    crashes: [],
    canPenaltyFreeRelease: true,
    penaltyFreeEndsAt: new Date(Date.now() + 25 * 60_000).toISOString()
  };

  it("enforces per-task character floors and media Proof of Work before submitting", async () => {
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

    expect(container.textContent).toContain("Minimum Testing Time Met");
    expect(container.textContent).toContain("Release Slot (Penalty-Free)");

    const note1 = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Task 1 notes"]')!;
    const note2 = container.querySelector<HTMLTextAreaElement>('textarea[aria-label="Task 2 notes"]')!;
    await act(async () => {
      setInputValue(note1, "Too short note");
      setInputValue(note2, "Too short note");
    });
    await act(async () => {
      container
        .querySelector<HTMLFormElement>("form")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain("requires at least 40 characters");
    expect(submitSpy).not.toHaveBeenCalled();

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

    const fileInput = container.querySelector<HTMLInputElement>(
      'section[aria-labelledby="workbench-proof-heading"] input[type="file"]'
    )!;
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
  const paidRedactedFixture: ManageSubmissionsResponse = {
    request: makeRequestCard({ status: "open" }),
    paidTestingBanned: false,
    items: [
      {
        id: "sub-1",
        claimId: "claim-1",
        requestId: "test-100",
        creatorId: "creator-1",
        testerId: "tester-1",
        isPaid: true,
        paymentStatus: "awaiting_payment",
        redacted: true,
        elapsedSeconds: 510,
        previewStats: {
          totalTasks: 2,
          answeredTasks: 2,
          revealedTasks: 1,
          lockedTasks: 1,
          totalWords: 48,
          screenshotCount: 1,
          clipCount: 1,
          bugCount: 1,
          passCount: 1,
          failCount: 1,
          blockedCount: 0,
          elapsedSeconds: 510
        },
        visibility: "public",
        scenarioResults: [
          {
            scenarioId: "sc-1",
            verdict: "pass",
            locked: false,
            note: "Movement and dodge inputs worked with keyboard and gamepad across all tutorial rooms."
          },
          {
            scenarioId: "sc-2",
            locked: true,
            note: "",
            charCount: 112,
            evidenceCount: 1
          }
        ],
        bugs: [
          {
            id: "bug-1",
            category: "crash",
            severity: "high",
            summary: "",
            reproSteps: "",
            locked: true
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
          reviewDeadlineAt: new Date(Date.now() + 70 * 3600_000).toISOString(),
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

  it("renders randomized partial preview, verified env strip, Approve & Pay Checkout trigger, and One-Strike Refuse-to-Pay modal", async () => {
    vi.spyOn(testingApi, "submissions").mockResolvedValue(paidRedactedFixture);
    vi.spyOn(testingApi, "get").mockResolvedValue({
      request: paidRedactedFixture.request,
      viewerClaim: null,
      viewerReputation: null,
      payoutReadiness: null,
      inviteCodes: []
    });
    vi.spyOn(testingApi, "listMyAlloyHubs").mockResolvedValue([{ id: "hub-1", name: "Core Hub" }]);
    const refuseSpy = vi.spyOn(testingApi, "refuseSubmissionPayment").mockResolvedValue({
      banned: true,
      submission: { ...paidRedactedFixture.items[0], paymentStatus: "refused" },
      claim: { ...paidRedactedFixture.items[0].claim, status: "payment_refused" }
    });

    await renderAt("/testing/manage/test-100", <TestingManage />, "/testing/manage/:id");

    expect(container.textContent).toContain("Randomized Partial Preview (1 of 2 tasks shown)");
    expect(container.textContent).toContain("Duration: 8m 30s");
    expect(container.textContent).toContain("48 words");
    expect(container.textContent).toContain("Locked · 112 chars · 1 proof");
    expect(container.textContent).toContain("Bug summary & reproduction steps locked until paid");
    expect(container.textContent).toContain("Approve & Pay $10.00 (5*)");
    expect(container.querySelector('a[href="/people/alex-qa"]')).not.toBeNull();

    // Open Refuse to Pay modal -> confirm button stays disabled until explicit ban checkbox checked!
    const refuseBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Refuse to Pay (Permanent Ban)")
    )!;
    await act(async () => refuseBtn.click());
    await flush();

    const confirmRefuseBtn = Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find(b =>
      b.textContent?.includes("Confirm Refuse to Pay & Permanent Ban")
    )!;
    expect(confirmRefuseBtn.disabled).toBe(true);

    const ackBox = container.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    await act(async () => ackBox.click());
    expect(confirmRefuseBtn.disabled).toBe(false);

    await act(async () => confirmRefuseBtn.click());
    await flush();
    expect(refuseSpy).toHaveBeenCalledWith("sub-1", { confirmPermanentBan: true });
  });

  it("confirms Stripe Hosted Checkout return (?paid=sub-1) immediately on load", async () => {
    vi.spyOn(testingApi, "submissions").mockResolvedValue({
      ...paidRedactedFixture,
      items: [{ ...paidRedactedFixture.items[0], redacted: false, paymentStatus: "paid" }]
    });
    vi.spyOn(testingApi, "get").mockResolvedValue({
      request: paidRedactedFixture.request,
      viewerClaim: null,
      viewerReputation: null,
      payoutReadiness: null
    });
    vi.spyOn(testingApi, "listMyAlloyHubs").mockResolvedValue([]);
    const confirmSpy = vi.spyOn(testingApi, "confirmSubmissionPayment").mockResolvedValue({
      paid: true
    });

    await renderAt("/testing/manage/test-100?paid=sub-1", <TestingManage />, "/testing/manage/:id");

    expect(confirmSpy).toHaveBeenCalledWith("sub-1");
    expect(mockState.toast).toHaveBeenCalledWith("Payment confirmed. 100% of the report is now unlocked.");
  });
});

describe("WorkspaceTesting", () => {
  it("renders Probation penalty badge, recovery checklist, and Direct Payments tab without Didit or escrow caps", async () => {
    const dashboard: WorkspaceTestingResponse = {
      reputation: makeReputation({
        tier: "probation",
        qualityScore: 2.26,
        completionRate: 0.72,
        completedCount: 2,
        uniqueQualifiedCreators: 2,
        probationRecoveryCount: 1,
        probationEnteredAt: new Date().toISOString(),
        probationReason: "QualityScore dropped below 2.80."
      }),
      nextTierProgress: {
        currentTier: "probation",
        nextTier: "trusted",
        requirements: []
      },
      payoutReadiness: {
        ready: true,
        connected: true,
        stripeAccountId: "acct_123",
        status: "ready",
        chargesEnabled: true,
        payoutsEnabled: true,
        transfersEnabled: true,
        country: "US"
      },
      paidTestingBanned: false,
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
      directPayments: [
        {
          id: "sub-pay-1",
          submissionId: "sub-pay-1",
          requestId: "test-100",
          requestTitle: "Boss Rush Demo v0.4",
          claimId: "claim-9",
          amountCents: 1500,
          paymentStatus: "paid",
          paidAt: new Date().toISOString(),
          stripePaymentIntentId: "pi_test_direct_999",
          createdAt: new Date().toISOString()
        }
      ]
    };

    vi.spyOn(testingApi, "me").mockResolvedValue(dashboard);
    await renderAt("/workspace/testing", <WorkspaceTesting />, "/workspace/testing");

    expect(container.textContent).toContain("Probation");
    expect(container.textContent).toContain("2.26");
    expect(container.textContent).toContain("Probation Recovery Checklist (1 / 3)");
    expect(container.textContent).toContain("Physics Sandbox Check");
    expect(container.textContent).not.toContain("Free Didit Verification");
    expect(container.textContent).not.toContain("Creator Active Escrow Cap");

    const paymentsTab = Array.from(container.querySelectorAll('[role="tab"]')).find(t =>
      t.textContent?.includes("Direct Payments")
    ) as HTMLButtonElement;
    await act(async () => paymentsTab.click());
    expect(container.textContent).toContain("pi_test_direct_999");
    expect(container.textContent).toContain("Paid Directly");
    expect(container.textContent).toContain("$15.00");
  });

  it("shows empty dash states, 0% progress, and Connect Stripe button on fresh accounts, and hides Connect Stripe once ready", async () => {
    const freshDashboard: WorkspaceTestingResponse = {
      reputation: makeReputation({
        tier: "probation",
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
        currentTier: "probation",
        nextTier: "trusted",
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
        chargesEnabled: false,
        payoutsEnabled: false,
        transfersEnabled: false,
        country: ""
      },
      paidTestingBanned: false,
      activeClaims: [],
      pastClaims: [],
      hostedRequests: [],
      directPayments: []
    };
    const meSpy = vi.spyOn(testingApi, "me").mockResolvedValue(freshDashboard);

    await renderAt("/workspace/testing", <WorkspaceTesting />, "/workspace/testing");

    const rankCard = container.querySelector('section[aria-labelledby="ws-rank-heading"]')!;
    expect(rankCard.textContent).toContain("0%");
    expect(rankCard.textContent).toContain("- / 3.80");
    expect(rankCard.textContent).toContain("- / 80%");
    expect(rankCard.textContent).not.toContain("3.20");
    expect(rankCard.textContent).not.toContain("100%");

    let payoutsCard = container.querySelector('section[aria-labelledby="ws-payouts-heading"]')!;
    expect(payoutsCard.textContent).toContain("Connect Stripe Account");
    expect(payoutsCard.textContent).not.toContain("Free Didit Verification");

    meSpy.mockResolvedValue({
      ...freshDashboard,
      payoutReadiness: {
        ready: true,
        connected: true,
        stripeAccountId: "acct_ready_1",
        status: "ready",
        chargesEnabled: true,
        payoutsEnabled: true,
        transfersEnabled: true,
        country: "US"
      }
    });
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await renderAt("/workspace/testing", <WorkspaceTesting />, "/workspace/testing");

    payoutsCard = container.querySelector('section[aria-labelledby="ws-payouts-heading"]')!;
    expect(payoutsCard.textContent).not.toContain("Connect Stripe Account");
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

describe("SessionRecordingPlayer payment lock, chapters, and 30-day expiry", () => {
  const baseRecording = {
    id: "rec-100",
    claimId: "claim-1",
    mode: "screen_and_mic" as const,
    mime: "video/webm" as const,
    filename: "walkthrough.webm",
    status: "ready" as const,
    sizeBytes: 64_500_000,
    durationSec: 842,
    hasVideo: true,
    hasMicAudio: true,
    hasSystemAudio: true,
    chapters: [
      { id: "ch-1", timeSec: 15, label: "Task 1: Onboarding", kind: "task" as const, scenarioId: "sc-1" },
      { id: "ch-2", timeSec: 185, label: "Bug #1", kind: "bug" as const }
    ],
    locked: true,
    expiresAt: new Date(Date.now() + 29 * 86_400_000).toISOString()
  };

  it("hides video playback and shows locked metadata + chapters until paid, then unlocks player + download", async () => {
    await act(async () => {
      root.render(<SessionRecordingPlayer recording={baseRecording} bountyLabel="$20.00" />);
    });
    await flush();

    expect(container.textContent).toContain("Full Session Recording Locked Until Payment");
    expect(container.textContent).toContain("Mic Audio Verified");
    expect(container.textContent).toContain("00:15 · Task 1: Onboarding");
    expect(container.textContent).toContain("03:05 · Bug #1");
    expect(container.querySelector("video")).toBeNull();

    await act(async () => {
      root.render(
        <SessionRecordingPlayer
          recording={{
            ...baseRecording,
            locked: false,
            contentUrl: "/api/testing/recordings/rec-100/content",
            downloadUrl: "/api/testing/recordings/rec-100/content?download=1"
          }}
        />
      );
    });
    await flush();

    const video = container.querySelector<HTMLVideoElement>("video")!;
    expect(video).not.toBeNull();
    expect(video.getAttribute("src")).toContain("/testing/recordings/rec-100/content");
    expect(container.querySelector('a[href*="download=1"]')).not.toBeNull();
    expect(container.textContent).toContain("Auto-deletes");

    await act(async () => {
      root.render(
        <SessionRecordingPlayer
          recording={{ ...baseRecording, locked: false, status: "expired" }}
        />
      );
    });
    await flush();

    expect(container.textContent).toContain("Session Recording Expired (30-Day Retention)");
    expect(container.querySelector("video")).toBeNull();
  });

  it("shows speech activity percentage and filters searchable transcript cues on unlocked recordings", async () => {
    await act(async () => {
      root.render(
        <SessionRecordingPlayer
          recording={{
            ...baseRecording,
            locked: false,
            speechActivityRatio: 0.44,
            transcript: [
              { timeSec: 12, text: "Opening the workspace export button now." },
              { timeSec: 48, text: "Pricing table subtotal looks completely accurate." }
            ]
          }}
        />
      );
    });
    await flush();

    expect(container.textContent).toContain("Speech: 44%");
    expect(container.textContent).toContain("Searchable Transcript (2/2)");

    const search = container.querySelector<HTMLInputElement>(
      'input[aria-label="Search recording transcript"]'
    )!;
    await act(async () => {
      setInputValue(search, "pricing");
    });
    await flush();

    expect(container.textContent).toContain("Searchable Transcript (1/2)");
    expect(container.textContent).toContain("Pricing table subtotal");
    expect(container.textContent).not.toContain("workspace export button");
  });
});

describe("Zero-Cost UX Testing Upgrades UI", () => {
  it("renders pre-claim screener, known issues, mic pre-flight check, and slot waitlist on TestingDetail", async () => {
    mockState.person = { id: "tester-9", name: "Dana Tester", handle: "dana" };
    const claimSpy = vi.spyOn(testingApi, "claim").mockResolvedValue({
      claim: {
        id: "claim-scr-1",
        requestId: "test-scr-1",
        creatorId: "creator-1",
        testerId: "tester-9",
        status: "claimed",
        bountyCents: 0,
        claimedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        glintPlaytimeBaselineSeconds: 0,
        verifiedGlintSeconds: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      request: makeRequestCard({ id: "test-scr-1", bountyPerTesterCents: 0 })
    });
    vi.spyOn(testingApi, "get").mockResolvedValue({
      request: makeRequestCard({
        id: "test-scr-1",
        bountyPerTesterCents: 0,
        poolCents: 0,
        minTesterTier: "open",
        recordingRequirement: "screen_and_mic",
        sequentialTasks: true,
        knownIssues: ["Safari modal flicker on first open"],
        screenerQuestions: [
          {
            id: "sq-1",
            prompt: "Which engine do you build with?",
            options: ["None", "Godot", "Unity"]
          }
        ]
      }),
      viewerClaim: null,
      viewerReputation: makeReputation({ profileId: "tester-9" }),
      payoutReadiness: null
    });

    await renderAt("/testing/test-scr-1", <TestingDetail />, "/testing/:id");

    expect(container.textContent).toContain("Known Issues (1)");
    expect(container.textContent).toContain("Safari modal flicker on first open");
    expect(container.textContent).toContain("Test Mic & Browser");
    expect(container.textContent).toContain("Pre-Claim Screener (1 Attempt)");

    const claimBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Answer Screener to Claim")
    )!;
    expect(claimBtn.disabled).toBe(true);

    const godotRadio = container.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1];
    await act(async () => {
      godotRadio.click();
    });
    await flush();

    const readyClaimBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Claim Slot")
    )!;
    expect(readyClaimBtn.disabled).toBe(false);
    await act(async () => {
      readyClaimBtn.click();
    });
    await flush();

    expect(claimSpy).toHaveBeenCalledWith("test-scr-1", { screenerAnswers: { "sq-1": 1 } });
  });

  it("enforces sequential blind-step reveal, displays private credentials, and restores local draft in TestingClaimWorkbench", async () => {
    mockState.person = { id: "tester-2", name: "Alex QA", handle: "alexqa" };
    window.localStorage.setItem(
      "foundry:testing-draft:claim-seq-1",
      JSON.stringify({
        scenarioDrafts: [
          {
            scenarioId: "sc-1",
            verdict: "pass",
            rating: 4,
            yesNo: null,
            skipped: false,
            note: "Restored crash-safe local draft note covering the entire movement tutorial cleanly.",
            evidenceMediaIds: []
          },
          {
            scenarioId: "sc-2",
            verdict: "pass",
            rating: 4,
            yesNo: null,
            skipped: false,
            note: "",
            evidenceMediaIds: []
          }
        ],
        bugs: [],
        attachedMedia: [],
        unlockedStepIndex: 0,
        savedAt: new Date().toISOString()
      })
    );

    const wbPayload: ClaimWorkbenchResponse = {
      claim: {
        id: "claim-seq-1",
        requestId: "test-seq-1",
        creatorId: "creator-1",
        testerId: "tester-2",
        status: "claimed",
        bountyCents: 0,
        claimedAt: new Date(Date.now() - 600_000).toISOString(),
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        glintPlaytimeBaselineSeconds: 0,
        verifiedGlintSeconds: 0,
        credentialSlotIndex: 0,
        assignedCredential: "qa-slot1@example.dev / SecretPass1!",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      request: makeRequestCard({
        id: "test-seq-1",
        targetKind: "web",
        targetUrl: "https://staging.example.dev",
        bountyPerTesterCents: 0,
        sequentialTasks: true,
        knownIssues: ["Audio clipping on tab switch"]
      }),
      submission: null,
      sessionRecording: null,
      crashes: [],
      canPenaltyFreeRelease: true,
      penaltyFreeEndsAt: new Date(Date.now() + 1_200_000).toISOString()
    };
    vi.spyOn(testingApi, "getClaim").mockResolvedValue(wbPayload);

    await renderAt("/testing/claims/claim-seq-1", <TestingClaimWorkbench />, "/testing/claims/:claimId");

    expect(container.textContent).toContain("Restored unsent local draft");
    expect(container.textContent).toContain("qa-slot1@example.dev / SecretPass1!");
    expect(container.textContent).toContain("Audio clipping on tab switch");
    expect(container.textContent).toContain("Step 2 locked until previous task is complete");
    expect(container.textContent).toContain("Pop Out Task List");
    expect(container.textContent).toContain("Pin & Upload Screenshot");

    const revealBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Complete Step 1 & Reveal Step 2")
    )!;
    expect(revealBtn.disabled).toBe(false);
    await act(async () => {
      revealBtn.click();
    });
    await flush();

    expect(container.textContent).toContain("2. First Boss Encounter");
    expect(container.textContent).not.toContain("Step 2 locked until previous task is complete");
    window.localStorage.removeItem("foundry:testing-draft:claim-seq-1");
  });

  it("renders By Task Matrix, CSV/Markdown export, Clone link, and mandatory 20-char low-rating gate on TestingManage", async () => {
    const managePayload: ManageSubmissionsResponse = {
      request: makeRequestCard({ id: "test-mat-1", bountyPerTesterCents: 0, poolCents: 0 }),
      items: [
        {
          id: "sub-mat-1",
          claimId: "claim-mat-1",
          requestId: "test-mat-1",
          creatorId: "creator-1",
          testerId: "tester-3",
          isPaid: false,
          visibility: "public",
          paymentStatus: "not_applicable",
          redacted: false,
          previewStats: {
            totalTasks: 2,
            answeredTasks: 2,
            revealedTasks: 2,
            lockedTasks: 0,
            totalWords: 42,
            screenshotCount: 2,
            clipCount: 0,
            bugCount: 1,
            passCount: 1,
            failCount: 1,
            blockedCount: 0,
            elapsedSeconds: 320
          },
          scenarioResults: [
            {
              scenarioId: "sc-1",
              verdict: "pass",
              note: "Movement and dodge controls responded smoothly across keyboard inputs."
            },
            {
              scenarioId: "sc-2",
              verdict: "fail",
              note: "Arena boss hitbox clipped through the eastern pillar during phase two."
            }
          ],
          bugs: [
            {
              id: "bug-1",
              category: "bug",
              severity: "high",
              summary: "Boss clips through eastern pillar",
              reproSteps: "1. Enter boss arena 2. Bait dash toward east pillar"
            }
          ],
          mediaIds: [],
          environment: { device: "desktop", browser: "Chrome", os: "Windows", viewport: "1440x900" },
          glintSessionIds: [],
          attachedCrashIds: [],
          verifiedGlintSeconds: 0,
          contentDigest: "digest-1",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          claim: {
            id: "claim-mat-1",
            requestId: "test-mat-1",
            creatorId: "creator-1",
            testerId: "tester-3",
            status: "submitted",
            bountyCents: 0,
            claimedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
            glintPlaytimeBaselineSeconds: 0,
            verifiedGlintSeconds: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          },
          tester: { id: "tester-3", name: "Sam Reviewer", handle: "samrev" },
          testerReputation: makeReputation({ profileId: "tester-3" }),
          creatorListStatus: null,
          crashes: []
        }
      ]
    };

    vi.spyOn(testingApi, "submissions").mockResolvedValue(managePayload);
    vi.spyOn(testingApi, "get").mockResolvedValue({
      request: managePayload.request,
      viewerClaim: null,
      viewerReputation: makeReputation({ profileId: "creator-1" }),
      payoutReadiness: null
    });
    vi.spyOn(testingApi, "listMyAlloyHubs").mockResolvedValue([]);

    await renderAt("/testing/manage/test-mat-1", <TestingManage />, "/testing/manage/:id");

    expect(container.textContent).toContain("Clone for New Version");
    expect(container.textContent).toContain("Export CSV");
    expect(container.textContent).toContain("Export Markdown");
    expect(container.textContent).toContain("Save to Bench");
    expect(container.textContent).toContain("Block Tester");
    expect(container.textContent).toContain("Add to Known Issues");

    // Pick 2 stars -> Approve button disabled until >= 20 chars typed.
    const twoStarBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="2 out of 5 stars"]'
    )!;
    await act(async () => {
      twoStarBtn.click();
    });
    await flush();

    const approveBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("Approve & Rate (2*)")
    )!;
    expect(approveBtn.disabled).toBe(true);
    expect(container.textContent).toContain("0 / 20 chars required for 1-2* rating");

    const noteArea = container.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="Review feedback for Sam Reviewer"]'
    )!;
    await act(async () => {
      setInputValue(noteArea, "Repro steps missed the phase transition details requested in the brief.");
    });
    await flush();
    expect(approveBtn.disabled).toBe(false);

    // Switch to By Task Matrix view.
    const matrixBtn = Array.from(container.querySelectorAll("button")).find(b =>
      b.textContent?.includes("By Task Matrix")
    )!;
    await act(async () => {
      matrixBtn.click();
    });
    await flush();

    expect(container.textContent).toContain("Task 1: Tutorial Controls");
    expect(container.textContent).toContain("Pass 100% (1)");
    expect(container.textContent).toContain("Fail 100% (1)");
    expect(container.textContent).toContain("@samrev");
  });
});
