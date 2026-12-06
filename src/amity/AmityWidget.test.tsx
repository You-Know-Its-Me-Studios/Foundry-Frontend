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

import { AmityHeaderButton, AmityHeaderLink, AmityWidgetHost } from "./AmityWidget";
import { AmityWidgetDialog } from "./AmityWidgetDialog";
import { closeAmityWidget, openAmityWidget } from "./amityWidgetStore";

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
  state.request.mockReset();
  state.account = null;
  state.mfaChallenge = null;
  document.body.style.overflow = "";
});

afterEach(async () => {
  closeAmityWidget();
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

  it("marks AmityHeaderButton as mobile-only so desktop hides it alongside the floating widget, while keeping Alloy's link always visible", async () => {
    state.account = {
      id: "acc-vis",
      profileId: "p-vis",
      email: "member@example.test",
      emailVerified: true
    };
    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          null,
          createElement(AmityHeaderButton, { surface: "foundry" }),
          createElement(AmityHeaderLink, { to: "/alloy/amity" }),
          createElement(AmityWidgetHost, { surface: "foundry" })
        )
      );
    });
    const navButton = document.querySelector<HTMLButtonElement>("button.family-bar-amity");
    const alloyLink = document.querySelector<HTMLAnchorElement>("a.family-bar-amity");
    const floatingLauncher = document.querySelector<HTMLButtonElement>(".amity-floating-launcher");
    expect(navButton?.classList.contains("amity-mobile-header-btn")).toBe(true);
    expect(alloyLink?.classList.contains("amity-mobile-header-btn")).toBe(false);
    expect(floatingLauncher).toBeTruthy();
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
    expect(document.body.textContent).toContain("Update VoltBreach description");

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
});
