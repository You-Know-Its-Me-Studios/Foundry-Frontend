// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  account: null as null | {
    id: string;
    profileId: string;
    email: string;
    emailVerified: boolean;
  },
  mfaChallenge: null as unknown,
  request: vi.fn()
}));

vi.mock("../app/state", () => ({
  useApp: () => ({ account: state.account, mfaChallenge: state.mfaChallenge })
}));

vi.mock("../app/theme", () => ({
  useTheme: () => ({ value: 1, preference: "dark" })
}));

vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<object>()),
  request: (...args: unknown[]) => state.request(...args)
}));

vi.mock("../alloy/amityStream", () => ({
  watchAmityRequest: () => ({ stop: () => {} })
}));

import { AmityAnswerText } from "./AmityAnswerText";
import { extractAmityNavActions } from "./amityNav";
import { AmityAnswer } from "../alloy/Amity";
import { AmityHeaderButton, AmityWidgetHost } from "./AmityWidget";
import { AmityWidgetDialog } from "./AmityWidgetDialog";
import { closeAmityWidget, openAmityWidget, resetAmityAvailabilityCache } from "./amityWidgetStore";

let root: Root;
let host: HTMLDivElement;

const flush = async () => {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 20));
  });
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  closeAmityWidget();
  resetAmityAvailabilityCache();
  state.request.mockReset();
  state.account = null;
  state.mfaChallenge = null;
  document.body.style.overflow = "";
});

afterEach(async () => {
  closeAmityWidget();
  resetAmityAvailabilityCache();
  await act(async () => {
    root.unmount();
  });
  host.remove();
});

describe("AmityWidget", () => {
  it("hides launchers for signed-out guests", async () => {
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(AmityHeaderButton, { surface: "foundry" }),
          createElement(AmityWidgetHost, { surface: "foundry" })
        )
      );
    });
    expect(document.querySelector('button[aria-label="Open Amity AI"]')).toBeNull();
  });

  it("renders AmityHeaderButton visibly across viewports with zero floating corner launcher", async () => {
    state.account = {
      id: "acc-vis",
      profileId: "p-vis",
      email: "member@example.test",
      emailVerified: true
    };
    state.request.mockImplementation(async (path: string) => {
      if (path === "/amity/usage") {
        return {
          eligible: true,
          upgradeHref: "/pricing",
          allowedModes: ["fast"],
          enabled: true,
          fullAccess: false,
          balanceMicroUsd: 250000,
          balanceCredits: 25,
          includedCredits: 25,
          reservedCredits: 0,
          reversalDebtCredits: 0
        };
      }
      return {};
    });
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(AmityHeaderButton, { surface: "foundry" }),
          createElement(AmityHeaderButton, { surface: "alloy" }),
          createElement(AmityWidgetHost, { surface: "foundry" }),
          createElement(AmityWidgetHost, { surface: "alloy" })
        )
      );
    });
    await flush();
    const foundryBtn = document.querySelector<HTMLButtonElement>(
      'button.family-bar-amity[data-surface="foundry"]'
    );
    const alloyBtn = document.querySelector<HTMLButtonElement>(
      'button.family-bar-amity[data-surface="alloy"]'
    );
    expect(foundryBtn).toBeTruthy();
    expect(alloyBtn).toBeTruthy();
    expect(foundryBtn?.classList.contains("amity-mobile-header-btn")).toBe(false);
    expect(alloyBtn?.classList.contains("amity-mobile-header-btn")).toBe(false);
    expect(document.querySelector(".amity-floating-launcher")).toBeNull();
  });

  it("hides launchers and renders clean unavailable state when Amity is disabled on the server", async () => {
    state.account = {
      id: "acc-off",
      profileId: "p-off",
      email: "member@example.test",
      emailVerified: true
    };
    state.request.mockImplementation(async (path: string) => {
      if (path === "/amity/usage") {
        return {
          eligible: true,
          upgradeHref: "/pricing",
          allowedModes: ["fast"],
          enabled: false,
          fullAccess: false,
          balanceMicroUsd: 250000,
          balanceCredits: 25,
          includedCredits: 25,
          reservedCredits: 0,
          reversalDebtCredits: 0
        };
      }
      if (path.startsWith("/amity/conversation/messages")) {
        return {
          conversation: {
            id: "alloy-amity-poff",
            kind: "dm",
            service: "amity",
            subject: "Amity AI",
            participantIds: ["p-off"],
            readAt: {}
          },
          messages: [],
          nextBefore: null,
          requests: []
        };
      }
      return {};
    });
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(AmityHeaderButton, { surface: "foundry" }),
          createElement(AmityWidgetHost, { surface: "foundry" })
        )
      );
    });
    await flush();
    expect(document.querySelector(".amity-floating-launcher")).toBeNull();
    expect(document.querySelector(".family-bar-amity")).toBeNull();

    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(AmityWidgetDialog, { surface: "foundry" }))
      );
    });
    await flush();
    expect(document.body.textContent).toContain("Amity AI is currently unavailable");
    expect(document.body.querySelector('textarea[aria-label="Ask Amity AI"]')).toBeNull();
    expect(document.body.textContent).not.toContain("25 credits");
  });

  it("shows the verify-email gate for signed-in unverified accounts", async () => {
    state.account = {
      id: "acc-1",
      profileId: "p-1",
      email: "unverified@example.test",
      emailVerified: false
    };
    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(AmityWidgetDialog, { surface: "glint" }))
      );
    });
    await flush();
    expect(document.body.textContent).toContain("Verify your email to use Amity AI");
    expect(document.body.querySelector('a[href="/glint/verify-email"]')).toBeTruthy();
    const compareLink = document.body.querySelector('a[href="/pricing"]');
    expect(compareLink).toBeTruthy();
    expect(compareLink?.getAttribute("target")).toBeNull();
    expect(state.request).not.toHaveBeenCalled();
  });

  it("loads thread, quotes, submits, and confirms proposed changes for verified users", async () => {
    state.account = {
      id: "acc-2",
      profileId: "p-2",
      email: "player@example.test",
      emailVerified: true
    };
    state.request.mockImplementation(async (path: string, method?: string) => {
      if (path.startsWith("/amity/conversation/messages")) {
        return {
          conversation: {
            id: "alloy-amity-p2",
            kind: "dm",
            service: "amity",
            subject: "Amity AI",
            participantIds: ["p-2"],
            readAt: {}
          },
          messages: [
            {
              id: "m-1",
              conversationId: "alloy-amity-p2",
              senderId: "amity-ai",
              body: "I can update **VoltBreach**'s tagline.",
              createdAt: "2026-11-30T10:00:00Z",
              amityRequestId: "req-1",
              amityChange: {
                title: "Update VoltBreach description",
                summary: "Refresh the store blurb.",
                details: '{ "description": "Fast 3D arena action." }',
                state: "pending"
              }
            }
          ],
          nextBefore: null,
          requests: []
        };
      }
      if (path === "/amity/usage") {
        return {
          eligible: true,
          upgradeHref: "/pricing",
          allowedModes: ["fast"],
          enabled: true,
          fullAccess: false,
          balanceMicroUsd: 250000,
          balanceCredits: 25,
          includedCredits: 25,
          reservedCredits: 0,
          reversalDebtCredits: 0
        };
      }
      if (path === "/amity/requests/req-1/change" && method === "POST") {
        return {
          title: "Update VoltBreach description",
          summary: "Refresh the store blurb.",
          details: '{ "description": "Fast 3D arena action." }',
          state: "done",
          outcome: "Updated VoltBreach."
        };
      }
      if (path === "/amity/quote" && method === "POST") {
        return {
          mode: "fast",
          enabled: true,
          estimateUnits: 4500,
          maximumUnits: 20000,
          balanceUnits: 250000,
          model: "fast-model",
          rateVersion: "1",
          audience: "private",
          chargingMode: "paid"
        };
      }
      if (path === "/amity/requests" && method === "POST") {
        return {
          id: "req-2",
          conversationId: "alloy-amity-p2",
          state: "queued",
          chargingMode: "paid",
          accountingState: "pending",
          message: {
            id: "m-2",
            conversationId: "alloy-amity-p2",
            senderId: "p-2",
            body: "What games are in my library?",
            createdAt: "2026-11-30T10:05:00Z",
            amityRequestId: "req-2"
          }
        };
      }
      return {};
    });

    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(AmityWidgetDialog, { surface: "foundry" }))
      );
    });
    await flush();

    expect(document.body.textContent).toContain("25 credits");
    const creditsLink = document.body.querySelector('a.amity-widget-credits-link');
    expect(creditsLink?.getAttribute("href")).toBe("/alloy/amity/usage");
    expect(creditsLink?.getAttribute("target")).toBeNull();
    expect(document.body.textContent).toContain("Update VoltBreach description");
    expect(document.body.querySelector('a[href*="/messages/"]')).toBeNull();
    expect(document.body.textContent).not.toContain("Your conversation stays synced with Alloy.");

    const deepRadio = document.body.querySelector('button[role="radio"]:nth-of-type(2)') as HTMLButtonElement;
    expect(deepRadio.disabled).toBe(true);

    const confirmBtn = [...document.body.querySelectorAll("button")].find(b => b.textContent === "Confirm")!;
    await act(async () => {
      confirmBtn.click();
    });
    await flush();
    expect(document.body.textContent).toContain("Done");
    expect(document.body.textContent).toContain("Updated VoltBreach.");

    const textarea = document.body.querySelector('textarea[aria-label="Ask Amity AI"]') as HTMLTextAreaElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    await act(async () => {
      setter.call(textarea, "What games are in my library?");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const form = document.body.querySelector("form.amity-widget-composer") as HTMLFormElement;
    await act(async () => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await flush();

    expect(state.request).toHaveBeenCalledWith(
      "/amity/requests",
      "POST",
      expect.objectContaining({
        body: "What games are in my library?",
        mode: "fast",
        maxChargeUnits: 20000
      }),
      { application: "foundry" }
    );
  });

  it("uses the alloy application scope on Alloy without linking to an Alloy DM thread", async () => {
    state.account = {
      id: "acc-alloy",
      profileId: "p-alloy",
      email: "alloy@example.test",
      emailVerified: true
    };
    state.request.mockImplementation(async (path: string) => {
      if (path.startsWith("/amity/conversation/messages")) {
        return {
          conversation: {
            id: "alloy-amity-palloy",
            kind: "dm",
            service: "amity",
            subject: "Amity AI",
            participantIds: ["p-alloy"],
            readAt: {}
          },
          messages: [],
          nextBefore: null,
          requests: []
        };
      }
      if (path === "/amity/usage") {
        return {
          eligible: true,
          upgradeHref: "/pricing",
          allowedModes: ["fast"],
          enabled: true,
          fullAccess: true,
          balanceMicroUsd: 0,
          balanceCredits: 0,
          includedCredits: 0,
          reservedCredits: 0,
          reversalDebtCredits: 0
        };
      }
      return {};
    });

    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(AmityWidgetDialog, { surface: "alloy" }))
      );
    });
    await flush();

    expect(state.request).toHaveBeenCalledWith(
      "/amity/usage",
      "GET",
      undefined,
      expect.objectContaining({ application: "alloy" })
    );
    expect(state.request).toHaveBeenCalledWith(
      "/amity/conversation/messages?limit=40",
      "GET",
      undefined,
      expect.objectContaining({ application: "alloy" })
    );
    expect(document.body.querySelector("a.amity-widget-open-alloy")).toBeNull();
    expect(document.body.textContent).not.toContain("Your conversation stays synced with Alloy.");
    expect(document.body.textContent).toContain("Summarize recent activity across my Hubs");
    expect(document.body.textContent).not.toContain("Help me write a strong creator bio");
  });

  it("shows operational builder starter prompts on Foundry instead of bio/pitch slop", async () => {
    state.account = {
      id: "acc-ops",
      profileId: "p-ops",
      email: "builder@example.test",
      emailVerified: true
    };
    state.request.mockImplementation(async (path: string) => {
      if (path.startsWith("/amity/conversation/messages")) {
        return {
          conversation: {
            id: "alloy-amity-pops",
            kind: "dm",
            service: "amity",
            subject: "Amity AI",
            participantIds: ["p-ops"],
            readAt: {}
          },
          messages: [],
          nextBefore: null,
          requests: []
        };
      }
      if (path === "/amity/usage") {
        return {
          eligible: true,
          upgradeHref: "/pricing",
          allowedModes: ["fast"],
          enabled: true,
          fullAccess: false,
          balanceMicroUsd: 250000,
          balanceCredits: 25,
          includedCredits: 25,
          reservedCredits: 0,
          reversalDebtCredits: 0
        };
      }
      return {};
    });

    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(AmityWidgetDialog, { surface: "foundry" }))
      );
    });
    await flush();

    expect(document.body.textContent).toContain("Summarize blockers across my active Hubs");
    expect(document.body.textContent).toContain("Check my latest Package X-Ray warnings");
    expect(document.body.textContent).toContain("Pull open test reports for my build");
    expect(document.body.textContent).not.toContain("Help me write a strong creator bio");
    expect(document.body.textContent).not.toContain("Draft a project pitch and open roles");
  });

  it("closes when another Foundry dock (Messages) opens", async () => {
    state.account = {
      id: "acc-3",
      profileId: "p-3",
      email: "user@example.test",
      emailVerified: false
    };
    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(AmityWidgetHost, { surface: "foundry" }))
      );
    });
    await act(async () => {
      openAmityWidget();
    });
    await flush();
    expect(document.body.querySelector("#amity-widget-dialog")).toBeTruthy();

    await act(async () => {
      window.dispatchEvent(new CustomEvent("foundry:dock-open", { detail: "messages" }));
    });
    await flush();
    expect(document.body.querySelector("#amity-widget-dialog")).toBeNull();
  });

  it("keeps cross-surface Amity answer links in-app on the unified domain", async () => {
    state.account = {
      id: "acc-links",
      profileId: "p-links",
      email: "builder@example.test",
      emailVerified: true
    };
    state.request.mockImplementation(async (path: string) => {
      if (path.startsWith("/amity/conversation/messages")) {
        return {
          conversation: {
            id: "alloy-amity-plinks",
            kind: "dm",
            service: "amity",
            subject: "Amity AI",
            participantIds: ["p-links"],
            readAt: {}
          },
          messages: [
            {
              id: "m-links",
              conversationId: "alloy-amity-plinks",
              senderId: "amity-ai",
              body: "Check [Hub](https://alloy.joinfoundry.xyz/hubs/h1), [Orbital](https://glint.joinfoundry.xyz/games/orbital-hopper), and [Play](/glint/games/drift-run).",
              createdAt: "2026-11-30T10:00:00Z",
              amityRequestId: "req-links"
            }
          ],
          nextBefore: null,
          requests: []
        };
      }
      if (path === "/amity/usage") {
        return {
          eligible: true,
          upgradeHref: "/pricing",
          allowedModes: ["fast"],
          enabled: true,
          fullAccess: false,
          balanceMicroUsd: 250000,
          balanceCredits: 25,
          includedCredits: 25,
          reservedCredits: 0,
          reversalDebtCredits: 0
        };
      }
      return {};
    });

    await act(async () => {
      root.render(
        createElement(MemoryRouter, null, createElement(AmityWidgetDialog, { surface: "glint" }))
      );
    });
    await flush();

    const creditsLink = document.body.querySelector("a.amity-widget-credits-link");
    expect(creditsLink?.getAttribute("href")).toBe("/alloy/amity/usage");
    expect(creditsLink?.getAttribute("target")).toBeNull();

    const hubLink = document.body.querySelector('a[href="/alloy/hubs/h1"]');
    const orbitalLink = document.body.querySelector('a[href="/glint/games/orbital-hopper"]');
    const driftLink = document.body.querySelector('a[href="/glint/games/drift-run"]');
    expect(hubLink?.getAttribute("target")).toBeNull();
    expect(orbitalLink?.getAttribute("target")).toBeNull();
    expect(driftLink?.getAttribute("target")).toBeNull();
    expect(document.body.querySelector('a[href*="alloy.joinfoundry.xyz"]')).toBeNull();
    expect(document.body.querySelector('a[href*="glint.joinfoundry.xyz"]')).toBeNull();
  });

  it("renders safe contextual nav buttons and drops external or malformed nav tags", async () => {
    const body = [
      "Launch a playtest directly on Foundry UX Testing.",
      "```text\n[[nav:Code Sample|/testing/new]]\n```",
      "[[nav:Start a Playtest|/testing/new?projectId=proj_12]]",
      "[[nav:Open Glint Studio|/glint/studio]]",
      "[[nav:External Blocked|https://itch.io/playtest]]",
      "[[nav:Protocol Blocked|//evil.example/x]]",
      "[[nav:JS Blocked|javascript:alert(1)]]"
    ].join("\n\n");

    const parsed = extractAmityNavActions(body);
    expect(parsed.actions).toEqual([
      { label: "Start a Playtest", to: "/testing/new?projectId=proj_12", external: false },
      { label: "Open Glint Studio", to: "/glint/studio", external: false }
    ]);
    expect(parsed.text).toContain("[[nav:Code Sample|/testing/new]]");
    expect(parsed.text).not.toContain("External Blocked");

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(AmityAnswerText, { body, surface: "foundry" }),
          createElement(AmityAnswer, { body })
        )
      );
    });
    await flush();

    const widgetBtn = document.body.querySelector<HTMLAnchorElement>(
      'a.amity-nav-btn[href="/testing/new?projectId=proj_12"]'
    );
    const alloyBtn = document.body.querySelector<HTMLAnchorElement>(
      'a.alloy-amity-nav-btn[href="/testing/new?projectId=proj_12"]'
    );
    expect(widgetBtn?.textContent).toContain("Start a Playtest");
    expect(widgetBtn?.getAttribute("target")).toBeNull();
    expect(alloyBtn?.textContent).toContain("Start a Playtest");
    expect(document.body.querySelector('a[href*="itch.io"]')).toBeNull();
    expect(document.body.querySelector('a[href*="evil.example"]')).toBeNull();
  });
});
