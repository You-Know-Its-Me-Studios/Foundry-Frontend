// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  app: {} as any,
  status: vi.fn(),
  enrollment: vi.fn(),
  confirm: vi.fn(),
  recoveryCodes: vi.fn(),
  disable: vi.fn(),
  challenge: vi.fn(),
  cancel: vi.fn(),
  session: vi.fn(),
  reauthenticate: vi.fn(),
  qr: vi.fn(),
}));
vi.mock("../app/state", () => ({
  useApp: () => mocks.app,
  usePerson: () => undefined,
}));
vi.mock("qrcode", () => ({ default: { toDataURL: mocks.qr } }));
vi.mock("../services/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/api")>()),
  isDemoMode: false,
  isDemoSite: false,
  authClient: {
    session: mocks.session,
    reauthenticate: mocks.reauthenticate,
    reauthenticationURL: (provider: string) =>
      `/api/auth/${provider}?reauth=true&next=%2Fworkspace%2Fsecurity`,
    mfa: {
      status: mocks.status,
      enrollment: mocks.enrollment,
      confirm: mocks.confirm,
      recoveryCodes: mocks.recoveryCodes,
      disable: mocks.disable,
      challenge: mocks.challenge,
      cancel: mocks.cancel,
    },
  },
}));
import { MfaChallenge, Security } from "./Security";
import { AccountLayout } from "../app/AccountLayout";

let container: HTMLDivElement, root: Root;
const configured = {
  enabled: false,
  configured: true,
  recoveryRemaining: 0,
  adminRequired: false,
  recentPrimaryAuthentication: true,
  revision: 0,
};
const pending = {
  enrollmentId: "isolated-enrollment",
  secret: "TESTONLYSETUPKEY",
  uri: "otpauth://totp/Foundry:isolated?secret=TESTONLYSETUPKEY&issuer=Foundry",
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
  replacing: false,
};
function Location() {
  return createElement(
    "output",
    { "data-location": true },
    useLocation().pathname,
  );
}
async function render(
  component = createElement(Security),
  route = "/workspace/security",
) {
  await act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: [route] },
        component,
        createElement(Location),
      ),
    );
  });
}
const button = (label: string) =>
  Array.from(container.querySelectorAll("button")).find(
    (item) => item.textContent === label,
  )!;
async function click(label: string) {
  await act(async () => button(label).click());
}
async function input(label: string, value: string) {
  const field = container.querySelector<HTMLInputElement>(
    `input[aria-label="${label}"]`,
  )!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.app = {
    data: { session: { profileId: "isolated-account" } },
    account: { hasPassword: true, providers: ["google"] },
    refreshAccount: vi.fn().mockResolvedValue(undefined),
    refresh: vi.fn().mockResolvedValue(undefined),
  };
  mocks.status.mockResolvedValue({ ...configured });
  mocks.enrollment.mockResolvedValue(pending);
  mocks.confirm.mockResolvedValue({
    recoveryCodes: ["ISOLATED-RECOVERY-CODE"],
  });
  mocks.recoveryCodes.mockResolvedValue({
    recoveryCodes: ["NEW-ISOLATED-CODE"],
  });
  mocks.session.mockResolvedValue({
    account: null,
    profileId: null,
    csrfToken: "isolated",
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
  it("requires a code before enrollment and keeps recovery codes visible if the subsequent refresh fails", async () => {
    await render();
    await click("Set Up Authenticator");
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(mocks.qr).toHaveBeenCalledWith(pending.uri, expect.any(Object));
    expect(container.querySelector("img")?.getAttribute("src")).toMatch(
      /^data:image/,
    );
    expect(container.textContent).not.toContain("ISOLATED-RECOVERY-CODE");
    await input("Authenticator Code", "123456");
    mocks.session.mockRejectedValueOnce(new Error("Connection interrupted."));
    mocks.status.mockRejectedValueOnce(new Error("Connection interrupted."));
    await click("Enable MFA");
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
      recentPrimaryAuthentication: false,
    });
    await render();
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(
      container.querySelector('a[href*="github?reauth=true"]')?.textContent,
    ).toBe("Confirm with GitHub");
    expect(button("Set Up Authenticator")).toBeUndefined();
    expect(container.textContent).not.toContain("Set a Password");
  });
  it("retains a failed confirmation for correction and never displays recovery codes on failure", async () => {
    mocks.confirm.mockRejectedValueOnce(
      new Error("Enter a current authenticator code."),
    );
    await render();
    await click("Set Up Authenticator");
    await input("Authenticator Code", "123456");
    await click("Enable MFA");
    expect(container.textContent).toContain(
      "Enter a current authenticator code.",
    );
    expect(container.querySelector(".authenticator-secret")).not.toBeNull();
    expect(container.querySelector(".recovery-codes")).toBeNull();
  });
  it("does not offer administrators MFA removal and requires a factor for replacement", async () => {
    mocks.status.mockResolvedValue({
      ...configured,
      enabled: true,
      adminRequired: true,
      recoveryRemaining: 8,
    });
    await render();
    expect(button("Disable MFA")).toBeUndefined();
    await click("Replace Authenticator");
    expect(mocks.enrollment).not.toHaveBeenCalled();
    await input("Authenticator or Recovery Code", "isolated-recovery");
    await click("Set Up Replacement");
    expect(mocks.enrollment).toHaveBeenCalledWith("isolated-recovery");
  });
  it("clears sensitive enrollment and recovery state when the account changes", async () => {
    await render();
    await click("Set Up Authenticator");
    await input("Authenticator Code", "123456");
    await click("Enable MFA");
    expect(container.textContent).toContain("ISOLATED-RECOVERY-CODE");
    mocks.app.data.session.profileId = "different-isolated-account";
    await render();
    expect(container.textContent).not.toContain("ISOLATED-RECOVERY-CODE");
    expect(container.querySelector(".authenticator-secret")).toBeNull();
  });
  it("fails closed when configuration is unavailable", async () => {
    mocks.status.mockResolvedValue({ ...configured, configured: false });
    await render();
    expect(button("Set Up Authenticator")).toBeUndefined();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "temporarily unavailable",
    );
  });
  it("keeps Security in the shared account navigation with its active destination", async () => {
    await render(createElement(AccountLayout));
    expect(
      container
        .querySelector('a[href="/workspace/security"]')
        ?.getAttribute("aria-current"),
    ).toBe("page");
    expect(
      container.querySelector('a[href="/workspace/account"]'),
    ).not.toBeNull();
  });
});

describe("Pending Sign-In", () => {
  beforeEach(() => {
    mocks.app.data.session.profileId = null;
    mocks.app.account = null;
    mocks.app.mfaChallenge = {
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      next: "/workspace/messages",
    };
  });
  it("accepts a recovery code, prevents concurrent submits, and returns to the server destination", async () => {
    let complete!: (value: { profileId: string; next: string }) => void;
    mocks.challenge.mockImplementation(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    );
    await render(createElement(MfaChallenge), "/sign-in/mfa");
    await input("Authenticator or Recovery Code", "isolated-code");
    await act(async () => {
      const form = container.querySelector("form")!;
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });
    expect(mocks.challenge).toHaveBeenCalledTimes(1);
    expect(mocks.challenge).toHaveBeenCalledWith("isolated-code");
    await act(async () => {
      complete({ profileId: "isolated-account", next: "/workspace/messages" });
    });
    expect(container.querySelector("[data-location]")?.textContent).toBe(
      "/workspace/messages",
    );
  });
  it("shows a failed factor and allows retry without granting a session", async () => {
    mocks.challenge.mockRejectedValueOnce(
      new Error("That code is invalid or has already been used."),
    );
    await render(createElement(MfaChallenge), "/sign-in/mfa");
    await input("Authenticator or Recovery Code", "123456");
    await click("Verify Sign-In");
    expect(container.textContent).toContain("invalid or has already been used");
    expect(container.querySelector<HTMLInputElement>("input")?.value).toBe("");
    expect(mocks.app.refresh).not.toHaveBeenCalled();
  });
  it("recovers a session-refresh failure without asking to reuse a consumed code", async () => {
    mocks.challenge.mockResolvedValueOnce({
      profileId: "isolated-account",
      next: "/workspace/messages",
    });
    mocks.session.mockRejectedValueOnce(new Error("Connection interrupted."));
    await render(createElement(MfaChallenge), "/sign-in/mfa");
    await input("Authenticator or Recovery Code", "isolated-recovery");
    await click("Verify Sign-In");
    expect(container.textContent).toContain("Your code was accepted.");
    expect(container.querySelector("form")).toBeNull();
    expect(container.textContent).toContain("Connection interrupted.");
    await click("Continue to Your Account");
    expect(mocks.challenge).toHaveBeenCalledTimes(1);
    expect(container.querySelector("[data-location]")?.textContent).toBe(
      "/workspace/messages",
    );
  });
  it("does not expose a challenge form when the pending sign-in has expired", async () => {
    mocks.app.mfaChallenge.expiresAt = new Date(
      Date.now() - 1000,
    ).toISOString();
    await render(createElement(MfaChallenge), "/sign-in/mfa");
    expect(container.querySelector("form")).toBeNull();
    expect(button("Return to Sign In")).toBeTruthy();
  });
});
