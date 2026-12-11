import {
  applicationHeaders,
  applicationRequestScope,
  broadcastLogout,
  broadcastSecurityRevocation,
  currentApplication,
  dispatchAccountEvent,
  subscribeSessionControl,
  type Application
} from "./application";
import { safeApplicationDestination } from "../domain/application";
import { isGlintHostname } from "../domain/origins";
import { bindPendingSave, clearPendingSave } from "../domain/pending-library-save";
import { clearAccountRefundIntents } from "./refundIntent";
import { ServiceError, type ErrorCode, type Profile } from "../domain/models";
import { announceUsageLimit, parseUsageLimit } from "../usage/events";
import { uploadManager } from "../uploads/manager";
import type { MediaAttachment } from "../domain/models";
import type { AccountDeletionStatus } from "../domain/account-deletion";
import type { FoundryServices } from "./contracts";
import type { AccountIdentity } from "../domain/identity";
import {
  requestPasskey,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON
} from "./webauthn";
import {
  API_ROOT,
  captureReadOptions,
  fetchJsonWithRecovery,
  previewApiUrl,
  withReadScope,
  type RequestOptions
} from "./connection";
import {
  getClientPreviewOverrides,
  getPreviewHeaders,
  isRealDebugCapable,
  registerSessionResetter,
  setClientPreviewOverrides,
  setRealDebugCapable
} from "../debug/bridge";
export { API_ROOT } from "./connection";
export {
  getClientPreviewOverrides,
  isPreviewModeActive,
  isRealDebugCapable,
  setClientPreviewOverrides,
  setPreviewHeaderProvider,
  subscribeClientPreviewOverrides,
  subscribeDebugCapable,
  type ClientPreviewOverrides,
  type PreviewHeaderProvider,
  type PreviewHeaderValue
} from "../debug/bridge";

export const API_BASE = API_ROOT;

export type RegistrationTermsInput = { policyId: string; digest: string; guidelinesPolicyId: string; guidelinesDigest: string; statement: string };
export type RegistrationTerms = RegistrationTermsInput & {
  version: string;
  publicVersion?: string;
  url: string;
  guidelinesUrl: string;
};
export type RegistrationAttribution = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  ref?: string;
  referrerDomain?: string;
  landingPath?: string;
  capturedAt?: string;
};
export type Account = AccountIdentity & {
  email: string;
  emailVerified: boolean;
  hasPassword: boolean;
  providers: string[];
  emailNotifications: boolean;
  fullAccess?: boolean;
};
export type AuthSession = {
  application: Application;
  providers: ("google" | "github")[];
  profileId: string | null;
  csrfToken: string;
  account: Account | null;
  mfaChallenge?: { expiresAt: string; next: string };
  /** Present when sign-up requires the Turnstile human check. */
  turnstileSiteKey?: string | null;
  debugCapable?: boolean;
  previewActive?: boolean;
};

function dispatchPreviewBlocked(message: string | undefined, path: string, method: string) {
  if (typeof window === "undefined") return;
  const text =
    message || "Blocked in Preview Mode (read-only). Reset to Real Account to make changes.";
  window.dispatchEvent(
    new CustomEvent("foundry:preview-blocked", { detail: { message: text, path, method } })
  );
}
export type MfaStatus = {
  enabled: boolean;
  configured: boolean;
  recoveryRemaining: number;
  enrolledAt?: string;
  adminRequired: boolean;
  recentPrimaryAuthentication: boolean;
  setupPending: boolean;
  emailConfirmation?: { confirmationId: string; expiresAt: string };
  revision: number;
};
export type MfaEnrollment = {
  enrollmentId: string;
  secret: string;
  uri: string;
  expiresAt: string;
  replacing: boolean;
};
export type MfaEnrollmentStart = MfaEnrollment | { confirmationRequired: true };
export type Passkey = { id: string; name: string; createdAt: string; lastUsedAt?: string };
/** Adding a passkey, or removing the one named. */
export type PasskeyChange = { action: "add" } | { action: "remove"; id: string };
export type PasskeyStatus = {
  passkeys: Passkey[];
  limit: number;
  /** A change waiting for the member to confirm their sign-in. */
  pending?: PasskeyChange;
};
export type PendingRegistration = { registrationId: string; email: string; expiresAt: string };
export type LoginResult =
  | { profileId: string; emailVerified: boolean; next?: string; mfaRequired?: false }
  | { mfaRequired: true; expiresAt: string; next: string };

type SessionFlight = {
  promise: Promise<AuthSession>;
  controller: AbortController;
  users: number;
};
type ApplicationSession = {
  profileId?: string | null;
  csrfToken?: string;
  epoch: number;
  initialization?: SessionFlight;
};
const sessions: Record<Application, ApplicationSession> = {
  foundry: { epoch: 0 },
  alloy: { epoch: 0 }
};
type MediaFlight = { promise: Promise<string>; controller: AbortController; users: number };
const mediaReferences: Record<Application, Map<string, { url: string; expires: number }>> = {
  foundry: new Map(),
  alloy: new Map()
};
const mediaFlights: Record<Application, Map<string, MediaFlight>> = {
  foundry: new Map(),
  alloy: new Map()
};
function clearMediaReferences(application: Application) {
  mediaReferences[application].clear();
  for (const flight of mediaFlights[application].values()) flight.controller.abort();
  mediaFlights[application].clear();
}
export const applicationProfile = (application: Application) => sessions[application].profileId;
const abortSession = () => new DOMException("The account request was superseded.", "AbortError");
function clearSession(application = currentApplication()) {
  const state = sessions[application];
  state.epoch++;
  clearMediaReferences(application);
  state.csrfToken = undefined;
  state.initialization?.controller.abort(abortSession());
  state.initialization = undefined;
}
/** Resets cached session flight state without clearing real debug capability. */
export function clearSessionState(application = currentApplication()) {
  clearSession(application);
}
registerSessionResetter(clearSession);
subscribeSessionControl((applications, profileId, reason) => {
  if (reason === "logout") {
    setRealDebugCapable(false);
    setClientPreviewOverrides(null);
  }
  applications.forEach(application => clearAccountRefundIntents(application, profileId));
  const affected = applications.filter(
    application => !profileId || sessions[application].profileId === profileId
  );
  if (reason === "logout" && affected.includes("alloy") && sessions.alloy.profileId) {
    try {
      sessionStorage.removeItem(`foundry:alloy:account-edit:${sessions.alloy.profileId}`);
    } catch {
      /* No persisted draft can be read when browser storage is unavailable. */
    }
  }
  affected.forEach(clearSession);
  return affected;
});
function validSession(value: unknown, application: Application): value is AuthSession {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<AuthSession>;
  if (
    s.application !== application ||
    !Array.isArray(s.providers) ||
    !s.providers.every(provider => provider === "google" || provider === "github") ||
    typeof s.csrfToken !== "string" ||
    !s.csrfToken ||
    !(s.profileId === null || (typeof s.profileId === "string" && !!s.profileId))
  )
    return false;
  if (
    s.profileId === null
      ? s.account !== null
      : !s.account || typeof s.account !== "object" || Array.isArray(s.account)
  )
    return false;
  if (
    s.mfaChallenge != null &&
    (s.profileId !== null ||
      typeof s.mfaChallenge !== "object" ||
      typeof s.mfaChallenge.next !== "string" ||
      !s.mfaChallenge.next.startsWith("/") ||
      !Number.isFinite(Date.parse(s.mfaChallenge.expiresAt)))
  )
    return false;
  return true;
}
async function session(signal?: AbortSignal, supplied?: RequestOptions): Promise<AuthSession> {
  const application = supplied?.application || currentApplication(),
    state = sessions[application];
  const options = captureReadOptions({
    ...supplied,
    application,
    signal: signal || supplied?.signal
  });
  if (options.signal?.aborted) throw options.signal.reason || abortSession();
  if (!state.initialization) {
    const controller = new AbortController(),
      epoch = state.epoch,
      appScope = applicationRequestScope(application, controller.signal);
    const promise = Promise.resolve()
      .then(async () => {
        const { response, data } = await fetchJsonWithRecovery<unknown>(
          `${API_BASE}/auth/session`,
          {
            credentials: "include",
            cache: "no-store",
            headers: {
              ...applicationHeaders(application),
              ...getPreviewHeaders()
            }
          },
          { ...options, signal: appScope.signal }
        );
        if (!response.ok || !validSession(data, application))
          throw new ServiceError(
            "STORAGE",
            `${application === "alloy" ? "Alloy" : "Foundry"} could not open your session. Please retry.`
          );
        if (epoch !== state.epoch || appScope.signal.aborted) throw abortSession();
        if (data.debugCapable === true) setRealDebugCapable(true);
        else if (!data.previewActive) setRealDebugCapable(false);
        if (state.profileId !== undefined && state.profileId !== data.profileId) {
          state.epoch++;
          clearMediaReferences(application);
        }
        state.csrfToken = data.csrfToken;
        state.profileId = data.profileId;
        return data;
      })
      .finally(() => {
        appScope.dispose();
        if (state.initialization === flight) state.initialization = undefined;
      });
    const flight: SessionFlight = { controller, users: 0, promise };
    state.initialization = flight;
  }
  const flight = state.initialization;
  flight.users++;
  return new Promise<AuthSession>((resolve, reject) => {
    let finished = false;
    const finish = (value?: AuthSession, error?: unknown) => {
      if (finished) return;
      finished = true;
      options.signal?.removeEventListener("abort", abort);
      flight.users--;
      if (!flight.users && state.initialization === flight) {
        state.initialization = undefined;
        flight.controller.abort(abortSession());
      }
      if (error) reject(error);
      else if (value) resolve(value);
      else reject(new Error("Couldn't start your session. Please try again."));
    };
    const abort = () => finish(undefined, options.signal?.reason || abortSession());
    options.signal?.addEventListener("abort", abort, { once: true });
    flight.promise.then(
      value => finish(value),
      error => finish(undefined, error)
    );
    if (options.signal?.aborted) abort();
  });
}
async function ready(options?: RequestOptions) {
  if (!sessions[options?.application || currentApplication()].csrfToken)
    await session(options?.signal, options);
}
function responseError(value: unknown) {
  if (!value || typeof value !== "object" || !("error" in value)) return;
  const error = value.error;
  if (!error || typeof error !== "object") return;
  const fields =
    "fields" in error && error.fields && typeof error.fields === "object"
      ? Object.fromEntries(
          Object.entries(error.fields).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string"
          )
        )
      : {};
  return {
    code: "code" in error && typeof error.code === "string" ? error.code : undefined,
    message: "message" in error && typeof error.message === "string" ? error.message : undefined,
    fields,
    usageLimit: "usageLimit" in error ? error.usageLimit : undefined
  };
}
export async function request<T = void>(
  path: string,
  method = "GET",
  body?: unknown,
  supplied: RequestOptions = {}
): Promise<T> {
  const inherited = captureReadOptions(supplied);
  const application = inherited.application || currentApplication();
  const options = { ...inherited, application };
  if (!options.scope && (method.toUpperCase() === "GET" || options.safeRead))
    return withReadScope(options.signal, () => request<T>(path, method, body, options));
  if (method.toUpperCase() === "GET" || options.safeRead) options.scope?.onRead?.(path);
  const appScope = options.keepalive
    ? { signal: options.signal, dispose: () => undefined }
    : applicationRequestScope(application, options.signal);
  try {
    const captured = { ...options, signal: appScope.signal };
    // Requests that carry the CSRF token wait for the session. A GET sends the same cookie either
    // way, so it starts alongside the session request, except after a known session was cleared
    // (logout, expiry): re-establishing it changes the account epoch, so the read waits for that.
    const state = sessions[application];
    if (method.toUpperCase() !== "GET" || (!state.csrfToken && state.profileId !== undefined)) await ready(captured);
    const epoch = sessions[application].epoch,
      profileId = sessions[application].profileId;
    const { response, data } = await fetchJsonWithRecovery<unknown>(
      `${API_BASE}${path}`,
      {
        method,
        credentials: "include",
        ...(options.noStore ? { cache: "no-store" } : {}),
        ...(options.keepalive ? { keepalive: true } : {}),
        headers: {
          ...applicationHeaders(application),
          ...getPreviewHeaders(),
          ...(body instanceof FormData || body === undefined
            ? {}
            : { "Content-Type": "application/json" }),
          ...(method === "GET" ? {} : { "X-CSRF-Token": sessions[application].csrfToken! })
        },
        ...(body === undefined
          ? {}
          : { body: body instanceof FormData ? body : JSON.stringify(body) })
      },
      captured
    );
    if (appScope.signal?.aborted || epoch !== sessions[application].epoch) throw abortSession();
    if (!response.ok) {
      const error = responseError(data);
      if (response.status === 401) {
        clearSession(application);
        dispatchAccountEvent("foundry-session-expired", application);
      }
      if (response.status === 409 && error?.code === "PREVIEW_MODE_READ_ONLY") {
        dispatchPreviewBlocked(error.message, path, method);
      }
      const uncertain = method !== "GET" && [408, 502, 503, 504].includes(response.status);
      const usageLimit =
        error?.code === "USAGE_LIMIT" ? parseUsageLimit(error.usageLimit) : undefined;
      if (usageLimit && profileId)
        announceUsageLimit({ application, profileId, notice: usageLimit });
      throw new ServiceError(
        (error?.code || "STORAGE") as ErrorCode,
        error?.message ||
          (uncertain
            ? "We couldn't confirm whether this went through. Check before trying again."
            : "The request failed. Please retry."),
        error?.fields || {},
        usageLimit
      );
    }
    if (
      method !== "GET" &&
      /^\/auth\/(?:login|register|logout|reset-password|password|registration|alloy\/email\/confirm|passkeys\/authentication\/verify|mfa\/(?:enrollment\/confirm|recovery-codes|disable|challenge|cancel))$/.test(
        path
      )
    )
      clearSession(application);
    if (
      method !== "GET" &&
      /^\/auth\/(?:mfa\/(?:enrollment\/confirm|recovery-codes|disable)|alloy\/email\/confirm)$/.test(
        path
      )
    )
      broadcastSecurityRevocation(profileId);
    if (method.toUpperCase() !== "GET" && !options.safeRead) {
      if (/^\/(?:media|files)(?:\/|$)/.test(path)) {
        clearMediaReferences("foundry");
        clearMediaReferences("alloy");
      }
      const reads: Promise<unknown>[] = [];
      window.dispatchEvent(
        new CustomEvent("foundry-data-mutated", {
          detail: {
            application,
            path,
            method,
            waitUntil: (read: Promise<unknown>) => reads.push(read)
          }
        })
      );
      await Promise.all(reads);
    }
    const clientPreview = getClientPreviewOverrides();
    if (
      isRealDebugCapable() &&
      method.toUpperCase() === "GET" &&
      /^\/glint\/me(?:\?|$)/.test(path) &&
      clientPreview.kidsSession &&
      clientPreview.kidsSession !== "real" &&
      data &&
      typeof data === "object" &&
      !Array.isArray(data)
    ) {
      return {
        ...(data as Record<string, unknown>),
        kidsSession:
          clientPreview.kidsSession === "null" ? null : clientPreview.kidsSession
      } as T;
    }
    return data as T;
  } finally {
    appScope.dispose();
  }
}
/** Deduplicate URL lookup only. Protected byte endpoints still authorize every read. */
async function resolveMediaUrl(id: string): Promise<string> {
  const options = captureReadOptions(),
    application = options.application || currentApplication();
  options.scope?.onRead?.(`/media/${id}/url`);
  await ready({ ...options, application });
  const epoch = sessions[application].epoch,
    profile = sessions[application].profileId;
  const valid = () =>
    epoch === sessions[application].epoch && profile === sessions[application].profileId;
  const cache = mediaReferences[application],
    flights = mediaFlights[application];
  const key = `${epoch}:${profile || "anonymous"}:${id}`;
  const cached = cache.get(key);
  if (options.signal?.aborted) throw options.signal.reason || abortSession();
  if (cached && cached.expires > Date.now()) return cached.url;
  if (cached) cache.delete(key);
  let flight = flights.get(key);
  if (!flight) {
    const controller = new AbortController();
    const next: MediaFlight = { controller, users: 0, promise: Promise.resolve("") };
    next.promise = withReadScope(
      controller.signal,
      () =>
        request<{ url: string; expiresAt?: string }>(
          `/media/${encodeURIComponent(id)}/url`,
          "GET",
          undefined,
          { application, signal: controller.signal }
        ),
      () => {}
    )
      .then(result => {
        if (!valid() || controller.signal.aborted) throw abortSession();
        const url = previewApiUrl(result.url);
        const expires = result.expiresAt ? Date.parse(result.expiresAt) - 10_000 : 0;
        if (Number.isFinite(expires) && expires > Date.now()) {
          if (cache.size >= 256) {
            const oldest = cache.keys().next().value;
            if (oldest !== undefined) cache.delete(oldest);
          }
          cache.set(key, { url, expires: Math.min(expires, Date.now() + 290_000) });
        }
        return url;
      })
      .finally(() => {
        if (flights.get(key) === next) flights.delete(key);
      });
    flights.set(key, next);
    flight = next;
  }
  const active = flight;
  active.users++;
  return new Promise<string>((resolve, reject) => {
    let complete = false;
    const finish = (url?: string, error?: unknown) => {
      if (complete) return;
      complete = true;
      options.signal?.removeEventListener("abort", abort);
      active.users--;
      if (!active.users && flights.get(key) === active) {
        flights.delete(key);
        active.controller.abort();
      }
      if (error) reject(error);
      else if (!valid()) reject(abortSession());
      else if (url) resolve(url);
      else reject(new Error("This file isn't available right now."));
    };
    const abort = () => finish(undefined, options.signal?.reason || abortSession());
    options.signal?.addEventListener("abort", abort, { once: true });
    active.promise.then(
      url => finish(url),
      error => finish(undefined, error)
    );
    if (options.signal?.aborted) abort();
  });
}
const reinitialize = async (application = currentApplication()) => {
  if (application !== currentApplication()) throw abortSession();
  clearSession(application);
  const value = await session(undefined, { application });
  if (application !== currentApplication()) throw abortSession();
  dispatchAccountEvent("foundry-account-changed", application);
  return value;
};
/** Upload bodies stay in an app-session scope, independent of route read scopes. */
export async function uploadBody<T>(
  path: string,
  file: File,
  clientId: string,
  application: Application,
  profileId: string,
  signal: AbortSignal,
  progress: (loaded: number, total: number) => void,
  processing: () => void
): Promise<T> {
  await ready({ application, signal });
  if (sessions[application].profileId !== profileId) throw abortSession();
  const epoch = sessions[application].epoch,
    scope = applicationRequestScope(application, signal);
  try {
    return await new Promise<T>((resolve, reject) => {
      const xhr = new XMLHttpRequest(),
        abort = () => xhr.abort();
      const finish = () => scope.signal.removeEventListener("abort", abort);
      scope.signal.addEventListener("abort", abort, { once: true });
      xhr.open("POST", `${API_BASE}${path}`);
      xhr.withCredentials = true;
      xhr.setRequestHeader("X-Foundry-App", application);
      for (const [name, value] of Object.entries(getPreviewHeaders())) {
        xhr.setRequestHeader(name, value);
      }
      xhr.setRequestHeader("X-CSRF-Token", sessions[application].csrfToken!);
      xhr.setRequestHeader("X-Upload-Id", clientId);
      xhr.upload.onprogress = event => {
        if (event.lengthComputable) progress(event.loaded, event.total);
      };
      xhr.upload.onload = () => processing();
      xhr.onabort = () => {
        finish();
        reject(scope.signal.reason || new DOMException("Upload canceled.", "AbortError"));
      };
      xhr.onerror = () => {
        finish();
        reject(new Error("Connection lost. Retry the upload."));
      };
      xhr.onload = () => {
        finish();
        if (scope.signal.aborted || sessions[application].epoch !== epoch) {
          reject(abortSession());
          return;
        }
        let data: {
          error?: {
            code?: ErrorCode;
            message?: string;
            fields?: Record<string, string>;
            usageLimit?: unknown;
          };
        };
        try {
          data = JSON.parse(xhr.responseText);
        } catch {
          reject(new Error("We couldn't confirm your upload. Try again to check its status."));
          return;
        }
        if (xhr.status >= 200 && xhr.status < 300) resolve(data as T);
        else {
          const error = data.error;
          if (xhr.status === 401) {
            clearSession(application);
            dispatchAccountEvent("foundry-session-expired", application);
          }
          if (xhr.status === 409 && String(error?.code) === "PREVIEW_MODE_READ_ONLY") {
            dispatchPreviewBlocked(error?.message, path, "POST");
          }
          const usageLimit =
            error?.code === "USAGE_LIMIT" ? parseUsageLimit(error.usageLimit) : undefined;
          if (usageLimit) announceUsageLimit({ application, profileId, notice: usageLimit });
          reject(
            new ServiceError(
              error?.code || "STORAGE",
              error?.message || "This file could not be uploaded.",
              error?.fields,
              usageLimit
            )
          );
        }
      };
      if (scope.signal.aborted) {
        finish();
        reject(scope.signal.reason);
        return;
      }
      const body = new FormData();
      body.set("file", file);
      xhr.send(body);
    });
  } finally {
    scope.dispose();
  }
}
export type DevicePage = {
  items: {
    id: string;
    current: boolean;
    savedSignIn?: boolean;
    applications: string[];
    browser?: string;
    os?: string;
    ip?: string;
    signedInAt?: string;
    lastActivityAt?: string;
  }[];
  page: number;
  nextPage?: number;
  activityIntervalMinutes: number;
};
export const accountDeletionClient = {
  status: () => request<AccountDeletionStatus>("/account/deletion"),
  request: (timeZone: string) => request<AccountDeletionStatus>("/account/deletion", "POST", { timeZone }),
  stop: (keepMembership: boolean) =>
    request<AccountDeletionStatus>("/account/deletion/stop", "POST", { keepMembership })
};
export const authClient = {
  names: (name: string, handle: string) =>
    request<{ name: boolean; handle: boolean }>(
      `/auth/names?${new URLSearchParams({ name, handle })}`
    ),
  registration: () =>
    request<{ name: string; suggestedHandle?: string; next: string }>("/auth/registration"),
  registrationTerms: (signal?: AbortSignal) =>
    request<RegistrationTerms>("/auth/registration-terms", "GET", undefined, { signal }),
  async completeRegistration(
    name: string,
    handle: string,
    terms: RegistrationTermsInput,
    ageConfirmed: true,
    attribution?: RegistrationAttribution
  ) {
    const application = currentApplication();
    const result = await request<{ next: string }>(
      "/auth/registration",
      "POST",
      { name, handle, terms, ageConfirmed, ...(attribution ? { attribution } : {}) },
      { application }
    );
    await reinitialize(application);
    const created = sessions[application].profileId;
    if (created) bindPendingSave(created);
    return result;
  },
  session: (signal?: AbortSignal, application = currentApplication()) =>
    session(signal, { application }),
  reconcileIdentity: () => request<AccountIdentity>("/auth/identity/reconcile", "POST"),
  async login(email: string, password: string, next?: string) {
    const application = currentApplication();
    const value = await request<LoginResult>(
      "/auth/login",
      "POST",
      {
        email,
        password,
        ...(next ? { next: safeApplicationDestination(next, application) } : {})
      },
      { application }
    );
    clearPendingSave();
    await reinitialize(application);
    return value;
  },
  /** Sign-up step 1: emails a code. No account exists until verifyRegistration. */
  register: (input: {
    email: string;
    password: string;
    name: string;
    handle: string;
    intent: Profile["intent"];
    next?: string;
    terms: RegistrationTermsInput;
    ageConfirmed: true;
    humanToken?: string;
    attribution?: RegistrationAttribution;
  }) =>
    request<PendingRegistration>("/auth/register", "POST", input, { application: currentApplication() }),
  resendRegistration: (registrationId: string) =>
    request<PendingRegistration>("/auth/register/resend", "POST", { registrationId }, { application: currentApplication() }),
  /** Sign-up step 2: the emailed code creates the verified account and signs in. */
  async verifyRegistration(
    registrationId: string,
    code: string,
    attribution?: RegistrationAttribution
  ) {
    const application = currentApplication();
    const value = await request<LoginResult & { profile: Profile }>(
      "/auth/register/verify",
      "POST",
      { registrationId, code, ...(attribution ? { attribution } : {}) },
      { application }
    );
    bindPendingSave(value.profile.id);
    await reinitialize(application);
    return value;
  },
  /** Signs this browser out of Foundry, Alloy and Glint together: one sign-in covers all three. */
  async logout() {
    const application = currentApplication();
    await request("/auth/logout", "POST", undefined, { application });
    setRealDebugCapable(false);
    setClientPreviewOverrides(null);
    clearPendingSave();
    broadcastLogout(["foundry", "alloy"]);
  },
  devices: (page = 1) => request<DevicePage>(`/auth/devices?page=${page}`),
  async signOutDevice(id: string) {
    const result = await request<{ current: boolean }>(
      `/auth/devices/${encodeURIComponent(id)}/logout`,
      "POST"
    );
    if (result.current) broadcastLogout([currentApplication()]);
    return result;
  },
  async signOutAllDevices() {
    const profileId = sessions[currentApplication()].profileId;
    const result = await request<{ current: boolean }>("/auth/devices/logout-all", "POST", {
      confirmed: true
    });
    broadcastSecurityRevocation(profileId);
    return result;
  },
  verify: (token: string) =>
    request<{ verified: true; next: string }>("/auth/verify", "POST", { token }),
  resend: (next?: string) =>
    request("/auth/verification", "POST", {
      ...(next ? { next: safeApplicationDestination(next, currentApplication()) } : {})
    }),
  /** `nextRequestAt` is when this address can ask again; `waiting` means an earlier request (from
   * any browser) is still inside its 10 minutes, so this one sent nothing. */
  forgot: (email: string, next?: string) =>
    request<{ message: string; nextRequestAt: string; waiting: boolean }>("/auth/forgot-password", "POST", {
      email,
      ...(next ? { next: safeApplicationDestination(next, currentApplication()) } : {})
    }),
  checkResetToken: (token: string) =>
    request<{ valid: boolean }>(
      "/auth/reset-password/check",
      "POST",
      { token },
      { application: currentApplication(), safeRead: true }
    ),
  async reset(token: string, password: string) {
    const application = currentApplication();
    const result = await request<{ reset: true; next: string }>(
      "/auth/reset-password",
      "POST",
      { token, password },
      { application }
    );
    broadcastSecurityRevocation();
    return result;
  },
  async password(currentPassword: string, password: string) {
    const application = currentApplication();
    const profileId = sessions[application].profileId;
    await request("/auth/password", "POST", { currentPassword, password }, { application });
    broadcastSecurityRevocation(profileId);
  },
  settings: (emailNotifications: boolean) =>
    request("/auth/settings", "PATCH", { emailNotifications }),
  reauthenticate: (password: string) => request("/auth/reauthenticate", "POST", { password }),
  link: (provider: "google" | "github") =>
    request<{ url: string }>(`/auth/link/${provider}`, "POST"),
  providerURL: (provider: "google" | "github", next: string) =>
    `${API_BASE}/auth/${provider}?${new URLSearchParams({ app: currentApplication(), ...(next ? { next: safeApplicationDestination(next, currentApplication()) } : {}), ...(isGlintHostname(window.location.hostname) ? { site: "glint" } : {}) })}`,
  reauthenticationURL: (
    provider: "google" | "github",
    next:
      | "/workspace/security"
      | "/workspace/account"
      | "/workspace/agents"
      | "/alloy/settings"
      | "/alloy/settings/profile"
      | "/settings"
      | "/settings/profile" = "/workspace/security"
  ) =>
    `${API_BASE}/auth/${provider}?${new URLSearchParams({ app: currentApplication(), reauth: "true", next: safeApplicationDestination(next, currentApplication()) })}`,
  passkeys: {
    status: () => request<PasskeyStatus>("/auth/passkeys"),
    /** States the change wanted. `confirmationRequired` means the sign-in must be confirmed first;
     * the change then waits with this session. */
    change: (change: PasskeyChange) =>
      request<{ confirmationRequired: boolean }>("/auth/passkeys/change", "POST", change),
    cancelChange: () => request("/auth/passkeys/change/cancel", "POST"),
    /** What the browser needs to create a passkey. An account with an authenticator sends a
     * code from it, or a recovery code. */
    async registrationOptions(code?: string) {
      const result = await request<{ options: PublicKeyCredentialCreationOptionsJSON }>(
        "/auth/passkeys/registration/options",
        "POST",
        { code }
      );
      return result.options;
    },
    async register(name: string, response: RegistrationResponseJSON) {
      const result = await request<{ passkey: Passkey }>(
        "/auth/passkeys/registration/verify",
        "POST",
        { name, response }
      );
      return result.passkey;
    },
    async rename(id: string, name: string) {
      const result = await request<{ passkey: Passkey }>(
        `/auth/passkeys/${encodeURIComponent(id)}`,
        "PATCH",
        { name }
      );
      return result.passkey;
    },
    remove: (id: string) => request(`/auth/passkeys/${encodeURIComponent(id)}`, "DELETE"),
    /** Signs in with a passkey this device holds: the same result as `login`. */
    async signIn(next?: string) {
      const application = currentApplication();
      const { options } = await request<{ options: PublicKeyCredentialRequestOptionsJSON }>(
        "/auth/passkeys/authentication/options",
        "POST",
        undefined,
        { application }
      );
      const response = await requestPasskey(options);
      const value = await request<LoginResult>(
        "/auth/passkeys/authentication/verify",
        "POST",
        { response, ...(next ? { next: safeApplicationDestination(next, application) } : {}) },
        { application }
      );
      clearPendingSave();
      await reinitialize(application);
      return value;
    }
  },
  mfa: {
    status: () => request<MfaStatus>("/auth/mfa"),
    enrollment: (code?: string) =>
      request<MfaEnrollmentStart>("/auth/mfa/enrollment", "POST", { code }),
    cancelEnrollment: () => request("/auth/mfa/enrollment/cancel", "POST"),
    confirmEmail: (confirmationId: string, code: string) =>
      request<{ confirmed: true }>("/auth/mfa/confirmation/email", "POST", {
        confirmationId,
        code
      }),
    async confirm(enrollmentId: string, code: string) {
      const result = await request<{ recoveryCodes: string[] }>(
        "/auth/mfa/enrollment/confirm",
        "POST",
        { enrollmentId, code }
      );
      return result;
    },
    async recoveryCodes(code: string) {
      const result = await request<{ recoveryCodes: string[] }>(
        "/auth/mfa/recovery-codes",
        "POST",
        { code }
      );
      return result;
    },
    async disable(code: string) {
      await request("/auth/mfa/disable", "POST", { code });
    },
    async challenge(code: string) {
      const result = await request<{ profileId: string; next: string }>(
        "/auth/mfa/challenge",
        "POST",
        { code }
      );
      return result;
    },
    async cancel() {
      const application = currentApplication();
      await request("/auth/mfa/cancel", "POST", undefined, { application });
      await reinitialize(application);
    }
  }
};
export class HttpFoundry implements FoundryServices {
  async view(signal?: AbortSignal) {
    return request<Awaited<ReturnType<FoundryServices["view"]>>>("/view", "GET", undefined, {
      signal,
      noStore: true
    });
  }

  catalog: FoundryServices["catalog"] = {
    projects: f => request("/catalog/projects", "POST", f || {}, { safeRead: true }),
    people: f => request("/catalog/people", "POST", f || {}, { safeRead: true })
  };
  profiles: FoundryServices["profiles"] = {
    update: b => request("/profiles/me", "PATCH", b),
    block: (id, blocked) => request(`/profiles/${id}/block`, "POST", { blocked })
  };
  projects: FoundryServices["projects"] = {
    save: (input, roles, id, advanceTo, expectedRevision) =>
      request(`/projects${id ? `/${id}` : ""}`, id ? "PATCH" : "POST", {
        input,
        roles,
        ...(advanceTo === undefined ? {} : { advanceTo }),
        ...(expectedRevision === undefined ? {} : { expectedRevision })
      }),
    publish: id => request(`/projects/${id}/publish`, "POST"),
    setRecruitment: (id, state) => request(`/projects/${id}/recruitment`, "PATCH", { state }),
    archive: id => request(`/projects/${id}/archive`, "POST"),
    deleteDraft: id => request(`/projects/${id}`, "DELETE"),
    setRoleStatus: (id, state) => request(`/roles/${id}`, "PATCH", { state }),
    updateTerms: (id, b) => request(`/projects/${id}/terms`, "POST", b)
  };
  recruitment: FoundryServices["recruitment"] = {
    expressInterest: b => request("/interest", "POST", b),
    reviewInterest: (id, action) => request(`/interest/${id}`, "PATCH", { action }),
    apply: b => request("/applications", "POST", b),
    review: (id, status) => request(`/applications/${id}`, "PATCH", { status }),
    withdraw: id => request(`/applications/${id}/withdraw`, "POST"),
    invite: b => request("/invitations", "POST", b),
    respondInvitation: (id, accept) => request(`/invitations/${id}/respond`, "POST", { accept }),
    offer: (b, id) => request(`/offers${id ? `/${id}/revisions` : ""}`, "POST", b),
    respondOffer: (id, revision, action, note) =>
      request(`/offers/${id}/respond`, "POST", { revision, action, note }),
    withdrawOffer: id => request(`/offers/${id}/withdraw`, "POST")
  };
  progress: FoundryServices["progress"] = {
    saveUpdate: (pid, b, id) =>
      request(`/projects/${pid}/updates${id ? `/${id}` : ""}`, id ? "PATCH" : "POST", b),
    milestone: (pid, b, id) =>
      request(`/projects/${pid}/milestones${id ? `/${id}` : ""}`, id ? "PATCH" : "POST", b)
  };
  messaging: FoundryServices["messaging"] = {
    start: (projectId, personId, roleId) =>
      request("/conversations", "POST", { projectId, personId, roleId })
  };
  library: FoundryServices["library"] = {
    saveSearch: b => request("/saved-searches", "POST", b),
    removeSearch: id => request(`/saved-searches/${id}`, "DELETE"),
    save: (kind, targetId, saved) => request("/saved", "POST", { kind, targetId, saved })
  };
  notifications: FoundryServices["notifications"] = {
    read: id => request("/notifications/read", "POST", { id }),
    readAll: ids => request("/notifications/read-all", "POST", { ids })
  };
  media: FoundryServices["media"] = {
    upload: async (file, options) => {
      const application = currentApplication(),
        expected = sessions[application].profileId,
        destination = {
          ...(options?.destination || {
            key: `route:${window.location.pathname}`,
            label: "Attachments",
            href: window.location.pathname + window.location.search
          })
        };
      const auth = await session(undefined, { application });
      if (!auth.profileId) throw new ServiceError("PERMISSION", "Sign in before uploading a file.");
      if (expected && expected !== auth.profileId) throw abortSession();
      return uploadManager.enqueue<MediaAttachment>(
        file,
        application,
        auth.profileId,
        destination,
        async transfer => {
          const media = await uploadBody<MediaAttachment>(
            "/media",
            file,
            transfer.clientId,
            application,
            auth.profileId!,
            transfer.signal,
            transfer.progress,
            transfer.processing
          );
          clearMediaReferences("foundry");
          clearMediaReferences("alloy");
          if (options?.folderId)
            await request(
              "/files/actions",
              "POST",
              {
                items: [{ source: "media", id: media.id }],
                action: "move",
                target: options.folderId
              },
              { signal: transfer.signal, application }
            );
          if (destination.key.startsWith("my-files:")) uploadManager.acknowledge(transfer.clientId);
          return media;
        },
        (media, signal, retry) =>
          request<MediaAttachment>(
            `/media/${encodeURIComponent(media.id)}/${retry ? "validation/retry" : "status"}`,
            retry ? "POST" : "GET",
            undefined,
            { application, signal }
          )
      );
    },
    url: resolveMediaUrl,
    status: (id, signal) =>
      request(`/media/${encodeURIComponent(id)}/status`, "GET", undefined, { signal }),
    retryValidation: id => request(`/media/${encodeURIComponent(id)}/validation/retry`, "POST"),
    remove: id => request(`/media/${id}`, "DELETE")
  };
  moderation: FoundryServices["moderation"] = {
    report: b => request("/reports", "POST", b)
  };
}
