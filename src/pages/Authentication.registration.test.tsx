// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ServiceError } from "../domain/models";
const mock = vi.hoisted(() => ({
  shown: vi.fn(),
  register: vi.fn(),
  complete: vi.fn(),
  refresh: vi.fn(),
  registration: vi.fn(),
  names: vi.fn(),
  providers: [] as string[]
}));
vi.mock("../services/api", async importOriginal => ({
  ...(await importOriginal<typeof import("../services/api")>()),

  authClient: {
    registrationTerms: mock.shown,
    register: mock.register,
    completeRegistration: mock.complete,
    registration: mock.registration,
    names: mock.names,
    providerURL: (provider: string) => `/auth/${provider}`
  }
}));
vi.mock("../app/state", async () => {
  const { useState } = await import("react");
  return {
    useApp: () => ({
      application: "foundry",
      refresh: mock.refresh,
      providers: mock.providers,
      appLoading: false,
      data: { session: { profileId: null }, profiles: [] }
    }),
    useTask: () => {
      const [error, setError] = useState<Error>(),
        [pending, setPending] = useState(false);
      return {
        error,
        pending,
        clearError: () => setError(undefined),
        run: async (work: () => Promise<unknown>) => {
          setError(undefined);
          setPending(true);
          try {
            return await work();
          } catch (error) {
            setError(error as Error);
          } finally {
            setPending(false);
          }
          return undefined;
        }
      };
    }
  };
});
import { Authentication } from "./Authentication";
const statement =
  "By creating an account, you agree to the Terms of Service and the Community Guidelines.";
const first = {
  policyId: "terms:first",
  version: "first",
  digest: "a".repeat(64),
  url: "/terms?version=first",
  guidelinesPolicyId: "guidelines:first",
  guidelinesDigest: "c".repeat(64),
  guidelinesUrl: "/guidelines?version=first",
  statement
};
const second = {
  policyId: "terms:second",
  version: "second",
  digest: "b".repeat(64),
  url: "/terms?version=second",
  guidelinesPolicyId: "guidelines:first",
  guidelinesDigest: "c".repeat(64),
  guidelinesUrl: "/guidelines?version=first",
  statement
};
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
const createButton = () =>
  [...host.querySelectorAll<HTMLButtonElement>("button")].find(
    button => button.textContent === "Create Account"
  )!;
async function render(path = "/register") {
  await act(async () =>
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: [path] },
        createElement(Authentication, { register: true })
      )
    )
  );
}
async function change(label: string, value: string) {
  const input = [...host.querySelectorAll<HTMLInputElement>("input")].find(input =>
    input.labels?.[0]?.textContent?.includes(label)
  )!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function confirmAge() {
  const box = host.querySelector<HTMLInputElement>('input[name="adult"]')!;
  await act(async () => box.click());
}
async function submit() {
  await act(async () =>
    host
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  );
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  window.sessionStorage.clear();
  vi.clearAllMocks();
  mock.shown.mockReset().mockResolvedValue(first);
  mock.register.mockReset().mockResolvedValue({ emailStatus: "sent" });
  mock.complete.mockReset().mockResolvedValue({ next: "/workspace" });
  mock.refresh.mockResolvedValue(undefined);
  mock.registration.mockResolvedValue({ name: "Provider Member" });
  mock.names.mockResolvedValue({ name: true, handle: true });
  mock.providers = [];
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

/** The Terms of Service link in the agreement statement under Create Account. */
const adultError = () => host.querySelector("#authentication-adult-error")?.textContent;
const termsLink = () =>
  [...host.querySelectorAll<HTMLAnchorElement>("a")].find(
    link => link.textContent === "Terms of Service"
  );
it("keeps creation pending until actual Terms load and the age is confirmed, with an exact link", async () => {
  let resolve!: (value: typeof first) => void;
  mock.shown.mockImplementationOnce(
    () =>
      new Promise(value => {
        resolve = value;
      })
  );
  await render();
  expect(createButton().disabled).toBe(true);
  expect(host.textContent).toContain("Loading the Terms of Service");
  await submit();
  expect(mock.register).not.toHaveBeenCalled();
  await act(async () => resolve(first));
  // Once the Terms load the button stays usable: an attempt explains what is missing instead.
  expect(createButton().disabled).toBe(false);
  expect(termsLink()?.getAttribute("href")).toBe(first.url);
  // The only checkbox is the age confirmation; the Terms are accepted by the statement.
  expect(host.querySelectorAll('input[type="checkbox"]')).toHaveLength(1);
  expect(host.querySelector('input[name="adult"]')!.closest("label")!.textContent).toBe(
    "I am 18 or older"
  );
  await submit();
  expect(mock.register).not.toHaveBeenCalled();
  expect(adultError()).toBe("Confirm that you are 18 or older to create an account.");
  expect(document.activeElement).toBe(host.querySelector('input[name="adult"]'));
  await confirmAge();
  expect(adultError()).toBeUndefined();
  expect(createButton().disabled).toBe(false);
});

it("keeps Google and GitHub sign-up closed until the age is confirmed", async () => {
  mock.providers = ["google", "github"];
  await render();
  const links = () => [...host.querySelectorAll<HTMLAnchorElement>(".authentication-providers > a")];
  expect(links().map(link => link.getAttribute("href"))).toEqual(["/auth/google", "/auth/github"]);
  // Before the age is confirmed, choosing a provider goes nowhere and says what is missing.
  for (const link of links()) {
    const choose = new MouseEvent("click", { bubbles: true, cancelable: true });
    await act(async () => link.dispatchEvent(choose));
    expect(choose.defaultPrevented).toBe(true);
  }
  expect(adultError()).toBe("Confirm that you are 18 or older to create an account.");
  await confirmAge();
  expect(adultError()).toBeUndefined();
  expect(links().map(link => link.getAttribute("href"))).toEqual(["/auth/google", "/auth/github"]);
});

it("preserves input and requires a deliberate resubmit when Terms change", async () => {
  mock.shown.mockResolvedValueOnce(first).mockResolvedValue(second);
  mock.register.mockRejectedValueOnce(
    new ServiceError("CONFLICT", "Review the updated Terms.", { terms: "Terms changed" })
  );
  await render();
  await change("Display Name", "Retained Person");
  await change("Username", "retained_person");
  await change("Email", "retained@example.test");
  await change("Password", "A retained isolated password");
  await confirmAge();
  await submit();
  expect(mock.register).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain("Review the updated Terms.");
  expect(termsLink()?.getAttribute("href")).toBe(second.url);
  expect([...host.querySelectorAll<HTMLInputElement>("input")].map(input => input.value)).toEqual(
    expect.arrayContaining([
      "Retained Person",
      "retained_person",
      "retained@example.test",
      "A retained isolated password"
    ])
  );
  await submit();
  expect(mock.register).toHaveBeenCalledTimes(2);
  expect(mock.register.mock.calls[1][0].ageConfirmed).toBe(true);
  expect(mock.register.mock.calls[1][0].terms).toEqual({
    policyId: second.policyId,
    digest: second.digest,
    guidelinesPolicyId: second.guidelinesPolicyId,
    guidelinesDigest: second.guidelinesDigest,
    statement
  });
});

it("keeps entered work and retry available when the Terms read fails", async () => {
  mock.shown
    .mockRejectedValueOnce(new Error("Terms temporarily unavailable"))
    .mockResolvedValue(first);
  await render();
  await change("Email", "retry@example.test");
  expect(createButton().disabled).toBe(true);
  expect(host.textContent).toContain("Terms temporarily unavailable");
  const retry = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
    button => button.textContent === "Retry Terms of Service"
  )!;
  await act(async () => retry.click());
  await confirmAge();
  expect(createButton().disabled).toBe(false);
  expect(host.querySelector<HTMLInputElement>('input[type="email"]')!.value).toBe(
    "retry@example.test"
  );
});

it("binds the final OAuth create action to the shown Terms without creating another step", async () => {
  await render("/register?provider=connected");
  await change("Display Name", "Provider Member");
  await change("Username", "provider_member");
  await submit();
  // A new provider account confirms the age here too, even when it started from Sign In.
  expect(mock.complete).not.toHaveBeenCalled();
  await confirmAge();
  await submit();
  expect(mock.complete).toHaveBeenCalledWith(
    "Provider Member",
    "provider_member",
    {
      policyId: first.policyId,
      digest: first.digest,
      guidelinesPolicyId: first.guidelinesPolicyId,
      guidelinesDigest: first.guidelinesDigest,
      statement
    },
    true
  );
  expect(mock.register).not.toHaveBeenCalled();
});

it("preserves 18+ confirmation across OAuth signup, auto-suggests a handle, shows register banner copy, and hides Manage account when signed out", async () => {
  mock.providers = ["google"];
  await render("/register?next=%2Fprojects%2Fnew");
  expect(host.textContent).toContain("Create your free account to continue.");
  expect(host.textContent).not.toContain("Sign in to return to the page you requested.");
  expect(host.textContent).not.toContain("Manage account");

  await confirmAge();
  const googleLink = host.querySelector<HTMLAnchorElement>(".authentication-providers > a")!;
  await act(async () => {
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    click.preventDefault();
    googleLink.dispatchEvent(click);
  });

  await act(async () => root.unmount());
  root = createRoot(host);
  mock.registration.mockResolvedValueOnce({ name: "Ada Lovelace!" });
  await render("/register?provider=connected");

  const adultBox = host.querySelector<HTMLInputElement>('input[name="adult"]')!;
  expect(adultBox.checked).toBe(true);
  const handleInput = [...host.querySelectorAll<HTMLInputElement>("input")].find(input =>
    input.labels?.[0]?.textContent?.includes("Username")
  )!;
  expect(handleInput.value).toBe("ada_lovelace");

  await submit();
  expect(mock.complete).toHaveBeenCalledWith(
    "Ada Lovelace!",
    "ada_lovelace",
    {
      policyId: first.policyId,
      digest: first.digest,
      guidelinesPolicyId: first.guidelinesPolicyId,
      guidelinesDigest: first.guidelinesDigest,
      statement
    },
    true
  );
});
