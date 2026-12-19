// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, RouterProvider, createMemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  app: {} as any,
  status: vi.fn(),
  passkeys: vi.fn(),
  enrollment: vi.fn(),
  cancelEnrollment: vi.fn(),
  confirmEmail: vi.fn(),
  confirm: vi.fn(),
  recoveryCodes: vi.fn(),
  disable: vi.fn(),
  challenge: vi.fn(),
  cancel: vi.fn(),
  session: vi.fn(),
  reauthenticate: vi.fn(),
  qr: vi.fn(),
  request: vi.fn()
}));
vi.mock("qrcode", () => ({ default: { toDataURL: mocks.qr } }));
vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/api")>()),

  request: mocks.request,
  authClient: {
    session: mocks.session,
    reauthenticate: mocks.reauthenticate,
    reauthenticationURL: (provider: string) =>
      `/api/auth/${provider}?reauth=true&next=%2Fworkspace%2Fsecurity`,
    passkeys: { status: mocks.passkeys },
    mfa: {
      status: mocks.status,
      enrollment: mocks.enrollment,
      cancelEnrollment: mocks.cancelEnrollment,
      confirmEmail: mocks.confirmEmail,
      confirm: mocks.confirm,
      recoveryCodes: mocks.recoveryCodes,
      disable: mocks.disable,
      challenge: mocks.challenge,
      cancel: mocks.cancel
    }
  }
}));
import { MfaChallenge, Security } from "./Security";
import { UnifiedSettingsPage } from "./UnifiedSettingsPage";
import { AppContext } from "../app/state";
import { PageResourceCache } from "../app/resources";

let container: HTMLDivElement, root: Root;
const configured = {
  enabled: false,
  configured: true,
  recoveryRemaining: 0,
  adminRequired: false,
  recentPrimaryAuthentication: true,
  setupPending: false,
  revision: 0
};
const pending = {
  enrollmentId: "isolated-enrollment",
  secret: "TESTONLYSETUPKEY",
  uri: "otpauth://totp/Foundry:isolated?secret=TESTONLYSETUPKEY&issuer=Foundry",
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
  replacing: false
};
function Location() {
  return createElement("output", { "data-location": true }, useLocation().pathname);
}
async function render(component = createElement(Security), route = "/workspace/security") {
  await act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: [route] },
        createElement(AppContext.Provider, { value: mocks.app }, component),
        createElement(Location)
      )
    );
  });
}
const button = (label: string) =>
  Array.from(document.querySelectorAll("button")).find(item => item.textContent === label)!;
async function click(label: string) {
  await act(async () => button(label).click());
}
/** A text field by its label, or the first box of a boxed code field labelled `label`; filling
 * that box spreads the code across the boxes as a paste or autofill does. */
function field(label: string) {
  const direct = document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
  if (direct) return direct;
  const name = [...document.querySelectorAll("label span")].find(span => span.textContent === label);
  return name
    ? document.querySelector<HTMLInputElement>(`[role="group"][aria-labelledby="${name.id}"] input`)
    : null;
}
async function input(label: string, value: string) {
  const control = field(label)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(control, value);
    control.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
  vi.clearAllMocks();
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.app = {
    application: "foundry",
    providers: ["google", "github"],
    data: { session: { profileId: "isolated-account" }, profiles: [] },
    account: { hasPassword: true, providers: ["google"] },
    resources: new PageResourceCache(),
    act: async (work: () => Promise<unknown>) => work(),
    refreshAccount: vi.fn().mockResolvedValue(undefined),
    refresh: vi.fn().mockResolvedValue(undefined)
  };
  mocks.request.mockImplementation(async (path: string) => {
    if (path !== "/auth/identity") throw new Error(`Unexpected Security fixture request: ${path}`);
    return {
      available: true,
      verified: true,
      identityRevision: 1,
      identityStatus: "verified",
      canResume: false
    };
  });
  mocks.status.mockResolvedValue({ ...configured });
  mocks.passkeys.mockResolvedValue({ passkeys: [], limit: 10 });
  mocks.enrollment.mockResolvedValue(pending);
  mocks.cancelEnrollment.mockResolvedValue({ cancelled: true });
  mocks.confirmEmail.mockResolvedValue({ confirmed: true });
  mocks.reauthenticate.mockResolvedValue({ confirmed: true });
  mocks.confirm.mockResolvedValue({
    recoveryCodes: ["ISOLATED-RECOVERY-CODE"]
  });
  mocks.recoveryCodes.mockResolvedValue({
    recoveryCodes: ["NEW-ISOLATED-CODE"]
  });
  mocks.session.mockResolvedValue({
    account: null,
    profileId: null,
    application: "foundry",
    providers: [],
    csrfToken: "isolated"
  });
  mocks.qr.mockResolvedValue("data:image/png;base64,AA==");
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("Security Controls", () => {
  it("uses only the server-bound email confirmation and then continues to enrollment", async () => {
    mocks.app.account = { hasPassword: false, providers: ["github"] };
    mocks.status.mockResolvedValue({
      ...configured,
      recentPrimaryAuthentication: false,
      setupPending: true,
      emailConfirmation: {
        confirmationId: "bound-email",
        expiresAt: new Date(Date.now() + 300_000).toISOString()
      }
    });
    await render(createElement(Security), "/workspace/security?reauth=email");
    expect(mocks.enrollment).not.toHaveBeenCalled();
    expect(field("Verification Code")).not.toBeNull();
    // The sixth digit submits the code.
    await input("Verification Code", "123456");
    expect(mocks.confirmEmail).toHaveBeenCalledWith("bound-email", "123456");
    expect(mocks.enrollment).toHaveBeenCalledOnce();
    expect(container.querySelector(".authenticator-secret")).not.toBeNull();
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
  it("does not expose email confirmation from a return parameter alone", async () => {
    await render(createElement(Security), "/workspace/security?reauth=email");
    expect(field("Verification Code")).toBeNull();
    expect(mocks.confirmEmail).not.toHaveBeenCalled();
    expect(mocks.enrollment).not.toHaveBeenCalled();
    expect(button("Set Up Authenticator App")).toBeTruthy();
  });
  it("keeps provider retry available when an email confirmation expires", async () => {
    mocks.app.account = { hasPassword: false, providers: ["github"] };
    mocks.status.mockResolvedValue({
      ...configured,
      recentPrimaryAuthentication: false,
      setupPending: true,
      emailConfirmation: {
        confirmationId: "expired-email",
        expiresAt: new Date(Date.now() - 1000).toISOString()
      }
    });
    await render(createElement(Security), "/workspace/security?reauth=email");
    await act(async () => new Promise(resolve => setTimeout(resolve, 10)));
    expect(field("Verification Code")).toBeNull();
    expect(container.textContent).toContain("Your email confirmation expired.");
    expect(container.querySelector('a[href*="github?reauth=true"]')).not.toBeNull();
    expect(mocks.enrollment).not.toHaveBeenCalled();
  });
  it("does not replace an enabled authenticator after email confirmation without its existing factor", async () => {
    mocks.app.account = { hasPassword: false, providers: ["github"] };
    mocks.status
      .mockResolvedValueOnce({
        ...configured,
        enabled: true,
        recentPrimaryAuthentication: false,
        emailConfirmation: {
          confirmationId: "bound-email",
          expiresAt: new Date(Date.now() + 300_000).toISOString()
        }
      })
      .mockResolvedValue({ ...configured, enabled: true });
    await render(createElement(Security), "/workspace/security?reauth=email");
    // The sixth digit submits the code.
    await input("Verification Code", "123456");
    expect(mocks.enrollment).not.toHaveBeenCalled();
    expect(mocks.disable).not.toHaveBeenCalled();
    await click("Replace Authenticator");
    expect(
      field("Authenticator Code")
    ).not.toBeNull();
    expect(mocks.enrollment).not.toHaveBeenCalled();
  });
  it("returns to the linked-provider confirmation after an invalidated email challenge", async () => {
    mocks.app.account = { hasPassword: false, providers: ["github"] };
    mocks.status
      .mockResolvedValueOnce({
        ...configured,
        recentPrimaryAuthentication: false,
        setupPending: true,
        emailConfirmation: {
          confirmationId: "invalidated-email",
          expiresAt: new Date(Date.now() + 300_000).toISOString()
        }
      })
      .mockResolvedValue({
        ...configured,
        recentPrimaryAuthentication: false,
        setupPending: true
      });
    mocks.confirmEmail.mockRejectedValueOnce(
      new Error("Confirm with your connected account again.")
    );
    await render();
    // The sixth digit submits the code.
    await input("Verification Code", "123456");
    expect(field("Verification Code")).toBeNull();
    expect(container.querySelector('a[href*="github?reauth=true"]')).not.toBeNull();
    expect(mocks.enrollment).not.toHaveBeenCalled();
  });
  it("requires a code before enrollment and keeps recovery codes visible if the subsequent refresh fails", async () => {
    await render();
    await click("Set Up Authenticator App");
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(mocks.qr).toHaveBeenCalledWith(pending.uri, expect.any(Object));
    expect(container.querySelector("img")?.getAttribute("src")).toMatch(/^data:image/);
    expect(container.textContent).not.toContain("ISOLATED-RECOVERY-CODE");
    mocks.session.mockRejectedValueOnce(new Error("Connection interrupted."));
    mocks.status.mockRejectedValueOnce(new Error("Connection interrupted."));
    // The sixth digit submits the code.
    await input("Authenticator Code", "123456");
    expect(mocks.confirm).toHaveBeenCalledWith(pending.enrollmentId, "123456");
    expect(container.textContent).toContain("ISOLATED-RECOVERY-CODE");
    expect(container.textContent).toContain("Connection interrupted.");
    expect(container.textContent).not.toContain("Not Enabled");
    expect(container.querySelector(".authenticator-secret")).toBeNull();
    expect(button("Copy Codes")).toBeTruthy();
    expect(button("Download Codes")).toBeTruthy();
    await click("I Have Saved These Codes");
    expect(container.textContent).not.toContain("ISOLATED-RECOVERY-CODE");
  });
  it("offers linked-provider reauthentication without forcing a password", async () => {
    mocks.app.account = { hasPassword: false, providers: ["github"] };
    mocks.status.mockResolvedValue({
      ...configured,
      recentPrimaryAuthentication: false
    });
    mocks.enrollment.mockResolvedValueOnce({ confirmationRequired: true });
    await render();
    expect(container.querySelector('a[href*="github?reauth=true"]')).toBeNull();
    expect(button("Set Up Authenticator App")).toBeTruthy();
    await click("Set Up Authenticator App");
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(container.querySelector('a[href*="github?reauth=true"]')?.textContent).toBe(
      "Confirm with GitHub"
    );
    expect(button("Set Up Authenticator App")).toBeUndefined();
    expect(container.textContent).not.toContain("Set a Password");
    expect(container.textContent).toContain(
      "Confirm it’s you before adding an authenticator to your account."
    );
  });
  it("starts with one setup action for a stale session and goes straight to a QR code after password confirmation", async () => {
    mocks.status.mockResolvedValue({
      ...configured,
      recentPrimaryAuthentication: false
    });
    mocks.enrollment.mockResolvedValueOnce({ confirmationRequired: true });
    await render();
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(mocks.enrollment).not.toHaveBeenCalled();
    await click("Set Up Authenticator App");
    expect(container.querySelector('input[type="password"]')).not.toBeNull();
    expect(container.querySelector('a[href*="reauth=true"]')).toBeNull();
    expect(container.querySelector(".authenticator-secret")).toBeNull();
    await input("Current Password", "isolated-password");
    await click("Confirm Password");
    expect(mocks.reauthenticate).toHaveBeenCalledWith("isolated-password");
    expect(mocks.enrollment).toHaveBeenCalledTimes(2);
    expect(container.querySelector(".authenticator-secret")).not.toBeNull();
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
  it("explains a password-required provider return and avoids a repeated provider-confirmation loop", async () => {
    mocks.app.account = { hasPassword: true, providers: ["github", "google"] };
    mocks.status.mockResolvedValue({
      ...configured,
      setupPending: true,
      recentPrimaryAuthentication: false
    });
    await render(createElement(Security), "/workspace/security?reauth=password");
    expect(container.textContent).toContain("Confirm your current Foundry password to continue.");
    expect(container.querySelector('input[type="password"]')).not.toBeNull();
    expect(container.querySelector('a[href*="reauth=true"]')).toBeNull();
    expect(mocks.enrollment).not.toHaveBeenCalled();
    await input("Current Password", "isolated-password");
    await click("Confirm Password");
    expect(mocks.enrollment).toHaveBeenCalledOnce();
    expect(container.querySelector(".authenticator-secret")).not.toBeNull();
  });
  it("does not create enrollment on a fresh page visit without persisted setup intent", async () => {
    await render();
    expect(button("Set Up Authenticator App")).toBeTruthy();
    expect(mocks.enrollment).not.toHaveBeenCalled();
    expect(container.querySelector('input[type="password"]')).toBeNull();
    await act(async () => window.dispatchEvent(new Event("focus")));
    expect(mocks.enrollment).not.toHaveBeenCalled();
  });
  it("resumes only a session-bound pending setup with server-confirmed recent authentication", async () => {
    mocks.status.mockResolvedValue({ ...configured, setupPending: true });
    await render();
    expect(mocks.enrollment).toHaveBeenCalledOnce();
    expect(container.querySelector(".authenticator-secret")).not.toBeNull();
    expect(mocks.confirm).not.toHaveBeenCalled();
  });
  it("does not treat provider-return parameters as proof of authentication or setup intent", async () => {
    await render(createElement(Security), "/workspace/security?reauth=complete&setup=true");
    expect(mocks.enrollment).not.toHaveBeenCalled();
    mocks.status.mockResolvedValue({
      ...configured,
      setupPending: true,
      recentPrimaryAuthentication: false
    });
    await act(async () => window.dispatchEvent(new Event("focus")));
    expect(mocks.enrollment).not.toHaveBeenCalled();
    expect(container.textContent).toContain(
      "Confirm it’s you before adding an authenticator to your account."
    );
    expect(container.querySelector(".authenticator-secret")).toBeNull();
  });
  it("preserves an unsuccessful provider return with confirmation and cancel actions", async () => {
    mocks.status.mockResolvedValue({
      ...configured,
      setupPending: true,
      recentPrimaryAuthentication: false
    });
    await render(createElement(Security), "/workspace/security?reauth=failed");
    expect(container.textContent).toContain("We could not confirm your sign-in");
    expect(button("Confirm Password")).toBeTruthy();
    expect(button("Cancel Setup")).toBeTruthy();
    expect(mocks.enrollment).not.toHaveBeenCalled();
  });
  it("cancels persisted setup intent and the local secret without changing an active factor", async () => {
    await render();
    await click("Set Up Authenticator App");
    expect(container.querySelector(".authenticator-secret")).not.toBeNull();
    await click("Cancel Setup");
    expect(mocks.cancelEnrollment).toHaveBeenCalledOnce();
    expect(container.querySelector(".authenticator-secret")).toBeNull();
    expect(button("Set Up Authenticator App")).toBeTruthy();
    expect(mocks.disable).not.toHaveBeenCalled();
  });
  it("keeps cancellation failures visible after a setup key expires", async () => {
    mocks.enrollment.mockResolvedValueOnce({
      ...pending,
      expiresAt: new Date(Date.now() - 1000).toISOString()
    });
    mocks.cancelEnrollment.mockRejectedValueOnce(new Error("Cancellation could not be reached."));
    await render();
    await click("Set Up Authenticator App");
    await click("Return to Security");
    expect(container.textContent).toContain("Cancellation could not be reached.");
    expect(button("Return to Security")).toBeTruthy();
    expect(container.querySelector(".authenticator-secret")).toBeNull();
  });
  it("offers an explicit retry instead of repeatedly resuming after a provider-return network failure", async () => {
    mocks.status.mockResolvedValue({ ...configured, setupPending: true });
    mocks.enrollment.mockRejectedValueOnce(new Error("Setup could not be reached."));
    await render();
    expect(mocks.enrollment).toHaveBeenCalledOnce();
    expect(container.textContent).toContain("Setup could not be reached.");
    expect(button("Retry Setup")).toBeTruthy();
    await click("Retry Setup");
    expect(mocks.enrollment).toHaveBeenCalledTimes(2);
    expect(container.querySelector(".authenticator-secret")).not.toBeNull();
  });
  it("retains a failed confirmation for correction and never displays recovery codes on failure", async () => {
    mocks.confirm.mockRejectedValueOnce(new Error("Enter a current authenticator code."));
    await render();
    await click("Set Up Authenticator App");
    await input("Authenticator Code", "123456");
    await click("Enable MFA");
    expect(container.textContent).toContain("Enter a current authenticator code.");
    expect(container.querySelector(".authenticator-secret")).not.toBeNull();
    expect(container.querySelector(".recovery-codes")).toBeNull();
  });
  it("does not offer administrators MFA removal and requires a factor for replacement", async () => {
    mocks.status.mockResolvedValue({
      ...configured,
      enabled: true,
      adminRequired: true,
      recoveryRemaining: 8
    });
    await render();
    expect(button("Disable MFA")).toBeUndefined();
    await click("Replace Authenticator");
    expect(mocks.enrollment).not.toHaveBeenCalled();
    await click("Use a recovery code");
    await input("Recovery Code", "isolated-recovery");
    await click("Set Up Replacement");
    expect(mocks.enrollment).toHaveBeenCalledWith("isolated-recovery");
  });
  it("clears sensitive enrollment and recovery state when the account changes", async () => {
    await render();
    await click("Set Up Authenticator App");
    await input("Authenticator Code", "123456");
    expect(container.textContent).toContain("ISOLATED-RECOVERY-CODE");
    mocks.app.data.session.profileId = "different-isolated-account";
    await render();
    expect(container.textContent).not.toContain("ISOLATED-RECOVERY-CODE");
    expect(container.querySelector(".authenticator-secret")).toBeNull();
  });
  it("fails closed when configuration is unavailable", async () => {
    mocks.status.mockResolvedValue({ ...configured, configured: false });
    await render();
    expect(button("Set Up Authenticator App")).toBeUndefined();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "temporarily unavailable"
    );
  });
  it("keeps Security in the shared account destinations alongside Account & Sign-In", async () => {
    const { accountDestinations, isAccountDestination } = await import("../app/AccountLayout");
    expect(isAccountDestination("/workspace/security")).toBe(true);
    expect(accountDestinations.map(([path]) => path)).toContain("/workspace/security");
    expect(accountDestinations.map(([path]) => path)).toContain("/workspace/account");
    await render();
    expect(container.querySelector("h1")?.textContent).toBe("Security");
  });
  it("renders registered passkeys in the compact settings table with Rename and Remove actions", async () => {
    mocks.passkeys.mockResolvedValue({
      limit: 10,
      passkeys: [
        {
          id: "pk-1",
          name: "Studio Laptop",
          createdAt: "2026-11-01T00:00:00Z",
          lastUsedAt: "2026-12-01T00:00:00Z"
        }
      ]
    });
    await render();
    expect(container.querySelector(".passkey-table")).not.toBeNull();
    expect(container.querySelectorAll(".passkey-table td[data-label]")).toHaveLength(0);
    expect(container.textContent).toContain("Studio Laptop");
    expect(container.textContent).toContain("1 / 10");
    expect(button("Rename")).toBeTruthy();
    expect(button("Remove")).toBeTruthy();
  });
});

describe("Pending Sign-In", () => {
  beforeEach(() => {
    mocks.app.application = "alloy";
    mocks.app.data.session.profileId = null;
    mocks.app.account = null;
    mocks.app.mfaChallenge = {
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      next: "/alloy/messages"
    };
  });
  it("accepts a recovery code, prevents concurrent submits, and returns to the server destination", async () => {
    let complete!: (value: { profileId: string; next: string }) => void;
    mocks.challenge.mockImplementation(
      () =>
        new Promise(resolve => {
          complete = resolve;
        })
    );
    await render(createElement(MfaChallenge), "/sign-in/mfa");
    await click("Use a recovery code");
    await input("Recovery Code", "isolated-code");
    await act(async () => {
      const form = container.querySelector("form")!;
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mocks.challenge).toHaveBeenCalledTimes(1);
    expect(mocks.challenge).toHaveBeenCalledWith("isolated-code");
    await act(async () => {
      complete({ profileId: "isolated-account", next: "/alloy/messages" });
    });
    expect(container.querySelector("[data-location]")?.textContent).toBe("/alloy/messages");
  });
  it("shows a failed factor and allows retry without granting a session", async () => {
    mocks.challenge.mockRejectedValueOnce(
      new Error("That code is invalid or has already been used.")
    );
    await render(createElement(MfaChallenge), "/sign-in/mfa");
    await input("Authenticator Code", "123456");
    await click("Verify Sign-In");
    expect(container.textContent).toContain("invalid or has already been used");
    expect(container.querySelector<HTMLInputElement>("input")?.value).toBe("");
    expect(mocks.app.refresh).not.toHaveBeenCalled();
  });
  it("recovers a session-refresh failure without asking to reuse a consumed code", async () => {
    mocks.challenge.mockResolvedValueOnce({
      profileId: "isolated-account",
      next: "/alloy/messages"
    });
    mocks.session.mockRejectedValueOnce(new Error("Connection interrupted."));
    await render(createElement(MfaChallenge), "/sign-in/mfa");
    await click("Use a recovery code");
    await input("Recovery Code", "isolated-recovery");
    await click("Verify Sign-In");
    expect(container.textContent).toContain("Your code was accepted.");
    expect(container.querySelector("form")).toBeNull();
    expect(container.textContent).toContain("Connection interrupted.");
    await click("Continue to Your Account");
    expect(mocks.challenge).toHaveBeenCalledTimes(1);
    expect(container.querySelector("[data-location]")?.textContent).toBe("/alloy/messages");
  });
  it("does not expose a challenge form when the pending sign-in has expired", async () => {
    mocks.app.mfaChallenge.expiresAt = new Date(Date.now() - 1000).toISOString();
    await render(createElement(MfaChallenge), "/sign-in/mfa");
    expect(container.querySelector("form")).toBeNull();
    expect(button("Return to Sign In")).toBeTruthy();
  });
});

describe("UnifiedSettingsPage", () => {
  it("renders all 7 sections in one single-scroll page with a sticky inner left rail, zero 7-tab subnav, and deep-link scroll support", async () => {
    const scrolled: string[] = [];
    let pillScrollIntoViewCalls = 0;
    const origScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      if (this.classList.contains("unified-settings-jump-pill")) {
        pillScrollIntoViewCalls += 1;
      }
      if (this.id) scrolled.push(this.id);
    };
    const origRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = cb => {
      cb(0);
      return 1;
    };

    try {
      mocks.app.data = {
        session: { profileId: "isolated-account" },
        profiles: [
          {
            id: "isolated-account",
            name: "Studio Dev",
            handle: "studiodev",
            headline: "Engine & tools builder",
            bio: "Building Foundry studio tools.",
            disciplines: ["engineering"],
            skills: [],
            tools: [],
            interests: [],
            availability: "open",
            hours: 20,
            timezone: "UTC",
            workingHours: "9-5",
            overlapStart: 9,
            overlapEnd: 17,
            compensationPreferences: [],
            aiWorkflow: [],
            portfolio: [],
            visibility: "public",
            showTimezone: true,
            notifications: { recruitment: true, messages: true },
            blockedIds: []
          }
        ],
        blockedPeople: []
      };
      mocks.app.account = {
        email: "dev@joinfoundry.xyz",
        emailVerified: true,
        hasPassword: true,
        providers: ["google"]
      };
      mocks.app.services = {
        profiles: { update: vi.fn(), block: vi.fn() }
      };
      mocks.request.mockImplementation(async (path: string) => {
        if (path === "/auth/identity") {
          return {
            available: true,
            verified: true,
            identityRevision: 1,
            identityStatus: "verified",
            canResume: false
          };
        }
        if (path.includes("export")) {
          return { items: [], hubs: [] };
        }
        if (path.includes("sessions") || path.includes("devices")) {
          return { sessions: [] };
        }
        if (path.includes("deletion")) {
          return { pending: null, blockers: [] };
        }
        if (path.startsWith("/agreements/documents")) {
          return {
            page: 1,
            nextPage: null,
            commercial: [],
            accepted: [],
            seller: { id: "s1", url: "/seller", copies: [] },
            projects: []
          };
        }
        if (path.startsWith("/workspace/preferences")) {
          return {
            emailEnabled: true,
            recruitment: true,
            messages: true,
            recruitmentEmail: true,
            messagesEmail: true,
            creatorInApp: true,
            creatorEmail: false,
            home: true,
            homeEmail: false
          };
        }
        if (path.includes("/agents/")) {
          return { items: [], areas: [], killSwitchActive: false };
        }
        if (path.includes("/commerce/addons")) {
          return { activeAddons: [] };
        }
        if (path.includes("/commerce/account")) {
          return {
            mode: "disabled",
            orders: [],
            refunds: [],
            credits: [],
            pricing: {
              memberships: {
                free: { productCommissionBps: 1000, storageBytes: 5_000_000_000 },
                pro: { productCommissionBps: 500, storageBytes: 100_000_000_000 },
                studio: { productCommissionBps: 300, storageBytes: 250_000_000_000 }
              }
            },
            seller: { status: "not-started", chargesEnabled: false, payoutsEnabled: false },
            entitlements: {
              fullAccess: false,
              plus: false,
              introductions: 10,
              included: 10,
              resetAt: "2027-01-01T00:00:00Z"
            },
            subscription: null
          };
        }
        if (path.includes("/member-tools/billing-profile")) {
          return { profile: {} };
        }
        if (path.includes("/amity/usage")) {
          return {
            eligible: false,
            enabled: true,
            fullAccess: false,
            balanceCredits: 0,
            includedCredits: 0,
            reservedCredits: 0
          };
        }
        if (path.includes("/glint/")) {
          return { status: { active: false }, items: [] };
        }
        return { mode: "disabled", metrics: [], items: [] };
      });

      const router = createMemoryRouter(
        [
          {
            path: "/workspace/security",
            element: createElement(UnifiedSettingsPage, { initialSection: "security" })
          }
        ],
        { initialEntries: ["/workspace/security"] }
      );

      await act(async () => {
        root.render(
          createElement(
            AppContext.Provider,
            { value: mocks.app },
            createElement(RouterProvider, { router })
          )
        );
      });

      expect(container.querySelector(".account-settings-nav")).toBeNull();
      const railLinks = [
        ...container.querySelectorAll<HTMLAnchorElement>(".unified-settings-rail-link")
      ];
      expect(railLinks.map(link => link.textContent?.trim())).toEqual([
        "Profile",
        "Account & sign-in",
        "Security",
        "Billing & plans",
        "Notifications",
        "AI agents & MCP",
        "Privacy & agreements"
      ]);
      for (const id of [
        "profile",
        "account",
        "security",
        "billing",
        "notifications",
        "agents",
        "privacy"
      ]) {
        expect(container.querySelector(`section#${id}`), `section#${id}`).not.toBeNull();
      }

      const activeInitial = container.querySelector<HTMLAnchorElement>(
        '.unified-settings-rail-link[aria-current="location"]'
      );
      expect(activeInitial?.getAttribute("href")).toBe("#security");
      expect(scrolled).toContain("security");

      const billingLink = railLinks.find(link => link.getAttribute("href") === "#billing")!;
      await act(async () => {
        billingLink.click();
      });
      expect(billingLink.getAttribute("aria-current")).toBe("location");
      expect(scrolled).toContain("billing");
      expect(pillScrollIntoViewCalls).toBe(0);
      expect(container.querySelector(".billing-fee-highlight")).toBeNull();
      expect(container.textContent).not.toContain("No Foundry cut");
      expect(container.querySelectorAll(".settings-table td[data-label]")).toHaveLength(0);
      expect(container.textContent).toContain("VAT / GST / Tax ID");
      expect(container.textContent).toContain("Default Purchase Order (PO #)");
      expect(container.textContent).toContain("Street Address");
      expect(container.textContent).toContain("City");
      expect(container.textContent).toContain("State / Province");
      expect(container.textContent).toContain("Postal / ZIP Code");
      expect(container.textContent).toContain("dev@joinfoundry.xyz");
      expect(container.textContent).toContain("Multi-Factor Authentication");
    } finally {
      Element.prototype.scrollIntoView = origScrollIntoView;
      window.requestAnimationFrame = origRaf;
    }
  });

  it("re-aligns deep-link scroll on ResizeObserver hydration shifts and stops immediately on user scroll input", async () => {
    const scrolled: string[] = [];
    let pillScrollIntoViewCalls = 0;
    const origScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      if (this.classList.contains("unified-settings-jump-pill")) {
        pillScrollIntoViewCalls += 1;
      }
      if (this.id) scrolled.push(this.id);
    };
    const origRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = cb => {
      cb(0);
      return 1;
    };
    const origResizeObserver = globalThis.ResizeObserver;
    let resizeCallback: ResizeObserverCallback | undefined;
    let disconnected = false;
    const observed: Element[] = [];
    globalThis.ResizeObserver = class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe(target: Element) {
        observed.push(target);
      }
      unobserve() {}
      disconnect() {
        disconnected = true;
      }
    } as unknown as typeof ResizeObserver;

    try {
      mocks.app.data = {
        session: { profileId: "isolated-account" },
        profiles: [
          {
            id: "isolated-account",
            name: "Studio Dev",
            handle: "studiodev",
            headline: "Engine & tools builder",
            bio: "Building Foundry studio tools.",
            disciplines: ["engineering"],
            skills: [],
            tools: [],
            interests: [],
            availability: "open",
            hours: 20,
            timezone: "UTC",
            workingHours: "9-5",
            overlapStart: 9,
            overlapEnd: 17,
            compensationPreferences: [],
            aiWorkflow: [],
            portfolio: [],
            visibility: "public",
            showTimezone: true,
            notifications: { recruitment: true, messages: true },
            blockedIds: []
          }
        ],
        blockedPeople: []
      };
      mocks.app.account = {
        email: "dev@joinfoundry.xyz",
        emailVerified: true,
        hasPassword: true,
        providers: ["google"]
      };
      mocks.app.services = {
        profiles: { update: vi.fn(), block: vi.fn() }
      };
      mocks.request.mockImplementation(async (path: string) => {
        if (path === "/auth/identity") {
          return {
            available: true,
            verified: true,
            identityRevision: 1,
            identityStatus: "verified",
            canResume: false
          };
        }
        if (path.includes("export")) return { items: [], hubs: [] };
        if (path.includes("sessions") || path.includes("devices")) return { sessions: [] };
        if (path.includes("deletion")) return { pending: null, blockers: [] };
        if (path.startsWith("/agreements/documents")) {
          return {
            page: 1,
            nextPage: null,
            commercial: [],
            accepted: [],
            seller: { id: "s1", url: "/seller", copies: [] },
            projects: []
          };
        }
        if (path.startsWith("/workspace/preferences")) {
          return {
            emailEnabled: true,
            recruitment: true,
            messages: true,
            recruitmentEmail: true,
            messagesEmail: true,
            creatorInApp: true,
            creatorEmail: false,
            home: true,
            homeEmail: false
          };
        }
        if (path.includes("/agents/")) return { items: [], areas: [], killSwitchActive: false };
        if (path.includes("/commerce/addons")) return { activeAddons: [] };
        if (path.includes("/commerce/account")) {
          return {
            mode: "disabled",
            orders: [],
            refunds: [],
            credits: [],
            pricing: {},
            seller: { status: "not-started", chargesEnabled: false, payoutsEnabled: false },
            entitlements: {
              fullAccess: false,
              plus: false,
              introductions: 10,
              included: 10,
              resetAt: "2027-01-01T00:00:00Z"
            },
            subscription: null
          };
        }
        if (path.includes("/member-tools/billing-profile")) return { profile: {} };
        if (path.includes("/amity/usage")) {
          return {
            eligible: false,
            enabled: true,
            fullAccess: false,
            balanceCredits: 0,
            includedCredits: 0,
            reservedCredits: 0
          };
        }
        if (path.includes("/glint/")) return { status: { active: false }, items: [] };
        return { mode: "disabled", metrics: [], items: [] };
      });

      const router = createMemoryRouter(
        [
          {
            path: "/workspace/billing",
            element: createElement(UnifiedSettingsPage, { initialSection: "billing" })
          }
        ],
        { initialEntries: ["/workspace/billing"] }
      );

      await act(async () => {
        root.render(
          createElement(
            AppContext.Provider,
            { value: mocks.app },
            createElement(RouterProvider, { router })
          )
        );
      });

      expect(observed.some(el => el.classList.contains("unified-settings-stream"))).toBe(true);
      const initialCount = scrolled.filter(id => id === "billing").length;
      expect(initialCount).toBeGreaterThanOrEqual(1);

      // Simulate async hydration growth above #billing
      await act(async () => {
        resizeCallback?.([] as ResizeObserverEntry[], {} as ResizeObserver);
      });
      const afterResizeCount = scrolled.filter(id => id === "billing").length;
      expect(afterResizeCount).toBeGreaterThan(initialCount);

      // User wheel input immediately cancels re-alignment and disconnects ResizeObserver
      await act(async () => {
        window.dispatchEvent(new Event("wheel"));
      });
      expect(disconnected).toBe(true);
      await act(async () => {
        resizeCallback?.([] as ResizeObserverEntry[], {} as ResizeObserver);
      });
      expect(scrolled.filter(id => id === "billing").length).toBe(afterResizeCount);
      expect(pillScrollIntoViewCalls).toBe(0);
    } finally {
      Element.prototype.scrollIntoView = origScrollIntoView;
      window.requestAnimationFrame = origRaf;
      globalThis.ResizeObserver = origResizeObserver;
    }
  });
});
