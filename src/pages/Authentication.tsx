import { BookmarkSimple } from "@/components/icons";
import { GitHubLogo, GoogleLogo } from "../components/ProviderLogos";
import { currentApplication } from "../services/application";
import { ProfileNames } from "../components/ProfileNames";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import { useApp, useTask } from "../app/state";
import { authClient, type LoginResult, type PendingRegistration, type RegistrationTerms } from "../services/api";
import { Turnstile } from "../components/Turnstile";
import { VerificationCode } from "../components/ui/verification";
import { ServiceError } from "../domain/models";
import { ErrorBox } from "../components/ui/errors";
import { Field } from "../components/ui/field";
import { AuthenticationFrame, AuthenticationPassword } from "../components/AuthenticationFrame";
import {
  authenticationPath,
  authenticationResultDestination,
  safeApplicationDestination
} from "../domain/application";
import { InlineLoader } from "../components/loading/Loaders";
import { useGlintSurface } from "../glint/surface";
import { ConsentBox, ConsentStatement } from "../components/ConsentText";
import { foundryUrl } from "../domain/origins";
import { passkeysSupported } from "../services/webauthn";
import { readFirstTouchAttribution } from "../app/activityClient";
/** Legal pages live on Foundry's host; on Glint's and Alloy's hosts they open there in a new tab. */
const legalLink = (phrase: string, path: string) => {
  const to = foundryUrl(path);
  return { phrase, to, external: /^https?:\/\//.test(to) };
};
const providerErrors: Record<string, string> = {
  "oauth-state": "Your sign-in request expired. Please try again.",
  "oauth-cancelled": "Sign-in was canceled.",
  "oauth-failed": "Provider sign-in could not be completed. Please try again.",
  "verified-email-required": "Your provider must share a verified email address.",
  "account-link-required":
    "Sign in to your existing account, then link this provider in Account Settings.",
  "registration-closed":
    "New registrations are currently paused. Please try again later."
};
const OAUTH_ADULT_CONFIRMED_KEY = "foundry:oauth-adult-confirmed";
const OAUTH_ADULT_TTL_MS = 30 * 60_000;
const PENDING_SIGNUP_KEY = "foundry:pending-email-signup:v1";
// Shared key with GuestCardTryout.tsx and BusinessCardSettings.tsx (kept literal to avoid importing Fabric.js here).
const GUEST_CARD_DRAFT_KEY = "foundry:guest-business-card-draft:v1";
const pendingAutoVerifications = new Map<
  string,
  ReturnType<typeof authClient.verifyRegistration>
>();

type StoredPendingSignUp = PendingRegistration & {
  next?: string;
  application?: string;
};

function readOAuthAdultConfirmed(): boolean {
  try {
    const raw =
      window.localStorage.getItem(OAUTH_ADULT_CONFIRMED_KEY) ||
      window.sessionStorage.getItem(OAUTH_ADULT_CONFIRMED_KEY);
    if (!raw) return false;
    const at = Number(raw);
    if (!Number.isFinite(at) || Date.now() - at > OAUTH_ADULT_TTL_MS) {
      window.localStorage.removeItem(OAUTH_ADULT_CONFIRMED_KEY);
      window.sessionStorage.removeItem(OAUTH_ADULT_CONFIRMED_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function writeOAuthAdultConfirmed(confirmed: boolean) {
  try {
    if (confirmed) {
      const stamp = String(Date.now());
      window.localStorage.setItem(OAUTH_ADULT_CONFIRMED_KEY, stamp);
      window.sessionStorage.setItem(OAUTH_ADULT_CONFIRMED_KEY, stamp);
    } else {
      window.localStorage.removeItem(OAUTH_ADULT_CONFIRMED_KEY);
      window.sessionStorage.removeItem(OAUTH_ADULT_CONFIRMED_KEY);
    }
  } catch {
    // Storage unavailable; the checkbox on the return screen remains usable.
  }
}

function readPendingSignUp(application: string): StoredPendingSignUp | undefined {
  try {
    const raw = window.localStorage.getItem(PENDING_SIGNUP_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<StoredPendingSignUp>;
    if (
      !parsed ||
      typeof parsed.registrationId !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.expiresAt !== "string"
    ) {
      window.localStorage.removeItem(PENDING_SIGNUP_KEY);
      return undefined;
    }
    const expiresMs = Date.parse(parsed.expiresAt);
    if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
      window.localStorage.removeItem(PENDING_SIGNUP_KEY);
      return undefined;
    }
    if (parsed.application && parsed.application !== application) return undefined;
    return {
      registrationId: parsed.registrationId,
      email: parsed.email,
      expiresAt: parsed.expiresAt,
      ...(typeof parsed.next === "string" ? { next: parsed.next } : {}),
      application: parsed.application || application
    };
  } catch {
    return undefined;
  }
}

function writePendingSignUp(pending: StoredPendingSignUp | undefined) {
  try {
    if (!pending) {
      window.localStorage.removeItem(PENDING_SIGNUP_KEY);
      return;
    }
    if (!pending.registrationId || !pending.email || !pending.expiresAt) return;
    window.localStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify(pending));
  } catch {
    // Storage unavailable; in-memory pendingSignUp state still works in the active tab.
  }
}

function hasGuestCardDraft(): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(GUEST_CARD_DRAFT_KEY) ||
        window.sessionStorage.getItem(GUEST_CARD_DRAFT_KEY)
    );
  } catch {
    return false;
  }
}

function suggestHandle(displayName?: string, emailAddress?: string): string {
  const clean = (raw: string) =>
    raw
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .replace(/_+/g, "_")
      .slice(0, 30)
      .replace(/_+$/g, "");
  const fromName = displayName ? clean(displayName) : "";
  if (fromName.length >= 3) return fromName;
  const emailPrefix = emailAddress ? clean(emailAddress.split("@")[0] || "") : "";
  if (emailPrefix.length >= 3) return emailPrefix;
  const base = fromName || emailPrefix;
  if (!base) return "";
  return `${base}_maker`.slice(0, 30);
}
const INLINE_REGISTER_ERROR_FIELDS = new Set(["name", "handle"]);

async function resolveAvailableHandle(displayName: string, candidate: string): Promise<string> {
  if (!candidate || candidate.length < 3) return candidate;
  try {
    const availability = await authClient.names(displayName, candidate);
    if (availability.handle === false) {
      const suffix = String(Math.floor(100 + Math.random() * 900));
      return `${candidate.slice(0, 30 - suffix.length - 1).replace(/_+$/g, "")}_${suffix}`;
    }
  } catch {
    // Advisory availability check only; server validation stays authoritative.
  }
  return candidate;
}

export function Authentication({ register = false }: { register?: boolean }) {
  const [params, setSearchParams] = useSearchParams(),
    providerRegistration = register && params.get("provider") === "connected",
    navigate = useNavigate(),
    app = useApp(),
    task = useTask();
  const { application, refresh, mfaChallenge, providers, appLoading, loadError, turnstileSiteKey } = app;
  const glint = useGlintSurface(),
    appName = glint ? "Glint" : application === "alloy" ? "Alloy" : "Foundry",
    next = safeApplicationDestination(params.get("next"), application),
    requestedNext =
      params.get("next") &&
      safeApplicationDestination(params.get("next"), application) === params.get("next")
        ? next
        : undefined,
    // Foundry sends a return page only when one was asked for, so the server's default
    // (/workspace) applies. Alloy and Glint always send their own; without a requested page,
    // Glint's is its home, since Glint has no /workspace.
    sentNext = application === "foundry" && !glint ? requestedNext : next;
  const [providerError, setProviderError] = useState<Error>();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [handle, setHandle] = useState("");
  // Email sign-up: the human check token (single use) and, once submitted, the emailed-code step.
  // Persist pendingSignUp in localStorage so mobile users switching to Gmail and reloading /register
  // return directly to the code-entry screen instead of losing their progress.
  const [humanToken, setHumanToken] = useState<string | null>(null),
    [humanReset, setHumanReset] = useState(0),
    [pendingSignUp, setPendingSignUp] = useState<StoredPendingSignUp | undefined>(() =>
      register && !providerRegistration ? readPendingSignUp(application) : undefined
    ),
    [autoVerifying, setAutoVerifying] = useState(false),
    [autoVerifyError, setAutoVerifyError] = useState<Error>(),
    autoVerifySettledRef = useRef<string | null>(null),
    finishRef = useRef<(result: LoginResult, isRegistration?: boolean, replace?: boolean) => Promise<void>>(
      async () => {}
    );
  const humanCheck = register && !providerRegistration && !!turnstileSiteKey;
  // Preserve prior 18+ confirmation across the Google/GitHub OAuth round-trip started on /register.
  const [adult, setAdult] = useState(() => providerRegistration && readOAuthAdultConfirmed()),
    [adultRequired, setAdultRequired] = useState(false),
    adultInput = useRef<HTMLInputElement>(null),
    handleTouchedRef = useRef(false),
    signUpBlocked = register && !adult;
  useEffect(() => {
    if (providerRegistration && readOAuthAdultConfirmed()) setAdult(true);
  }, [providerRegistration]);
  useEffect(() => {
    if (!register || providerRegistration) return;
    setPendingSignUp(current => current ?? readPendingSignUp(application));
  }, [register, providerRegistration, application]);
  // Auto-suggest an available handle on email sign-up as the user types Display Name,
  // unless they manually edited Username.
  useEffect(() => {
    if (!register || providerRegistration || handleTouchedRef.current) return;
    if (!handle || handle.length < 3) return;
    let active = true;
    const candidate = handle;
    const timer = window.setTimeout(async () => {
      const resolved = await resolveAvailableHandle(name, candidate);
      if (active && !handleTouchedRef.current && resolved !== candidate) {
        setHandle(current => (current === candidate ? resolved : current));
      }
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [register, providerRegistration, name, handle]);
  const verifyIdParam = register && !providerRegistration ? params.get("verifyId")?.trim() || "" : "";
  const verifyCodeParam = register && !providerRegistration ? params.get("code")?.trim() || "" : "";
  const hasClickableVerifyLink =
    /^[0-9a-f-]{36}$/i.test(verifyIdParam) && /^\d{6}$/.test(verifyCodeParam);
  useEffect(() => {
    if (!hasClickableVerifyLink || appLoading) return;
    const attemptKey = `${verifyIdParam}:${verifyCodeParam}`;
    if (autoVerifySettledRef.current === attemptKey) return;
    let active = true;
    setAutoVerifying(true);
    setAutoVerifyError(undefined);
    let verifyPromise = pendingAutoVerifications.get(attemptKey);
    if (!verifyPromise) {
      const attribution = readFirstTouchAttribution();
      verifyPromise = attribution
        ? authClient.verifyRegistration(verifyIdParam, verifyCodeParam, attribution)
        : authClient.verifyRegistration(verifyIdParam, verifyCodeParam);
      if (pendingAutoVerifications.size >= 20) {
        const oldestKey = pendingAutoVerifications.keys().next().value;
        if (oldestKey) pendingAutoVerifications.delete(oldestKey);
      }
      pendingAutoVerifications.set(attemptKey, verifyPromise);
      void verifyPromise.catch(() => {
        // Clear rejected verification attempts so the user can retry or inspect the error cleanly.
        if (pendingAutoVerifications.get(attemptKey) === verifyPromise) {
          pendingAutoVerifications.delete(attemptKey);
        }
      });
    }
    void verifyPromise.then(
      async result => {
        writePendingSignUp(undefined);
        if (!active || autoVerifySettledRef.current === attemptKey) return;
        autoVerifySettledRef.current = attemptKey;
        try {
          await finishRef.current(result, true, true);
        } catch (error) {
          if (!active) return;
          setAutoVerifying(false);
          setAutoVerifyError(
            error instanceof Error
              ? error
              : new Error("Your email was verified, but we could not finish signing you in. Sign in to continue.")
          );
        }
      },
      error => {
        if (!active || autoVerifySettledRef.current === attemptKey) return;
        autoVerifySettledRef.current = attemptKey;
        setAutoVerifying(false);
        setAutoVerifyError(
          error instanceof Error
            ? error
            : new Error("That verification link is invalid or has expired. Enter the 6-digit code or start again.")
        );
      }
    );
    return () => {
      active = false;
    };
  }, [hasClickableVerifyLink, verifyIdParam, verifyCodeParam, appLoading]);
  const requireAdult = () => {
    setAdultRequired(true);
    adultInput.current?.focus();
  };
  const [terms, setTerms] = useState<RegistrationTerms>(),
    [termsError, setTermsError] = useState<Error>(),
    [termsRevision, setTermsRevision] = useState(0);
  const reloadTerms = () => {
    setTerms(undefined);
    setTermsError(undefined);
    setTermsRevision(value => value + 1);
  };
  useEffect(() => {
    if (!register) return;
    const controller = new AbortController();
    setTerms(undefined);
    setTermsError(undefined);
    void authClient
      .registrationTerms(controller.signal)
      .then(value => {
        if (!controller.signal.aborted) setTerms(value);
      })
      .catch(error => {
        if (!controller.signal.aborted) setTermsError(error);
      });
    return () => controller.abort();
  }, [register, application, termsRevision]);
  useEffect(() => {
    if (!providerRegistration) return;
    let active = true;
    void authClient
      .registration()
      .then(async value => {
        if (!active) return;
        setName(current => current || value.name);
        const serverSuggested =
          typeof value.suggestedHandle === "string" ? value.suggestedHandle.trim() : "";
        const suggested =
          serverSuggested ||
          suggestHandle(value.name, (value as { name: string; email?: string }).email);
        if (!suggested || handleTouchedRef.current) return;
        setHandle(current => current || suggested);
        if (serverSuggested) return;
        try {
          const availability = await authClient.names(value.name, suggested);
          if (active && !handleTouchedRef.current && availability.handle === false) {
            const suffix = String(Math.floor(100 + Math.random() * 900));
            const fallback = `${suggested.slice(0, 30 - suffix.length - 1)}_${suffix}`;
            setHandle(current => (current === suggested ? fallback : current));
          }
        } catch {
          // Advisory availability check only; server validation stays authoritative.
        }
      })
      .catch(error => {
        if (active) setProviderError(error);
      });
    return () => {
      active = false;
    };
  }, [providerRegistration]);
  const registrationDestination = (serverNext?: string) => {
    const resolved = authenticationResultDestination(serverNext, application, sentNext);
    if (application !== "foundry" || glint) return resolved;
    const isDefaultOrHome = !resolved || resolved === "/" || resolved === "/workspace";
    if (!isDefaultOrHome) return resolved;
    return hasGuestCardDraft() ? "/business-card" : "/welcome";
  };
  async function finish(result: LoginResult, isRegistration = false, replace = false) {
    const verifiedProfileId = "profileId" in result ? result.profileId : undefined;
    if (!verifiedProfileId || app.data?.session?.profileId !== verifiedProfileId) {
      await refresh();
    }
    if (currentApplication() !== application) return;
    if (result.mfaRequired) {
      navigate(authenticationPath("/sign-in/mfa", application, next), { replace });
      return;
    }
    const target = isRegistration
      ? registrationDestination(result.next)
      : authenticationResultDestination(result.next, application, sentNext);
    navigate(
      result.emailVerified
        ? target
        : authenticationPath("/verify-email", application, isRegistration ? target : next),
      { replace }
    );
  }
  finishRef.current = finish;
  // A provider link waits for the session bootstrap so both requests share this browser's cookies.
  // Every app shows the same provider buttons, each with its provider's mark, so they take Google's
  // required button colours (auth.css). Foundry returns to the page that was asked for; Alloy and
  // Glint return to their own destination.
  const providerDestination = sentNext || "";
  const providerLink = (provider: (typeof providers)[number]) => {
    const label = (
      <>
        {provider === "google" ? <GoogleLogo /> : <GitHubLogo />}
        Continue with {provider === "google" ? "Google" : "GitHub"}
      </>
    );
    return appLoading ? (
      <button key={provider} type="button" className="button subtle provider-button" disabled>
        {label}
      </button>
    ) : (
      <a
        key={provider}
        className="button subtle provider-button"
        href={authClient.providerURL(provider, providerDestination)}
        onClick={() => {
          if (register) writeOAuthAdultConfirmed(adult);
        }}
      >
        {label}
      </a>
    );
  };
  const providerControls =
    !providerRegistration && providers.length > 0 ? (
      <>
        <div className="authentication-providers">{providers.map(providerLink)}</div>
        <div className="authentication-divider">or use email</div>
      </>
    ) : null;
  const adultConfirmation = register && (
    <div className="authentication-adult">
      <label className="checkbox-label">
        <input
          ref={adultInput}
          name="adult"
          type="checkbox"
          required
          checked={adult}
          aria-invalid={adultRequired && !adult ? true : undefined}
          aria-describedby={adultRequired && !adult ? "authentication-adult-error" : undefined}
          onChange={event => setAdult(event.target.checked)}
        />
        <span>I am 18 or older</span>
      </label>
      {adultRequired && !adult && (
        <small className="field-error" id="authentication-adult-error" role="alert">
          Confirm that you are 18 or older to create an account.
        </small>
      )}
    </div>
  );
  const formBannerError = (() => {
    const err = task.error;
    if (!err || !register || !(err instanceof ServiceError) || !err.fields) return err;
    const entries = Object.entries(err.fields);
    if (!entries.length) return err;
    const remaining = entries.filter(([key]) => !INLINE_REGISTER_ERROR_FIELDS.has(key));
    if (remaining.length === 0) return undefined;
    if (remaining.length === entries.length) return err;
    return new ServiceError(err.code, err.message, Object.fromEntries(remaining));
  })();
  if (mfaChallenge)
    return <Navigate replace to={authenticationPath("/sign-in/mfa", application, next)} />;
  if (autoVerifying)
    return (
      <AuthenticationFrame>
        <h1>Confirming Your Email</h1>
        <p>
          <InlineLoader status label="Creating your Foundry account..." />
        </p>
      </AuthenticationFrame>
    );
  if (pendingSignUp)
    return (
      <AuthenticationFrame>
        <h1>Check Your Email</h1>
        <ErrorBox error={autoVerifyError} />
        <VerificationCode
          title="Enter Your Sign-Up Code"
          showTitle={false}
          description={
            <>
              Enter the 6-digit code we sent to <strong>{pendingSignUp.email}</strong> (or tap the
              link in that email). Your account is created once the code is confirmed. Check your
              spam or junk folder if you don't see it within a minute.
            </>
          }
          verifyLabel="Create Account"
          cancelLabel="Edit Email"
          onVerify={async code => {
            const attribution = readFirstTouchAttribution();
            const result = attribution
              ? await authClient.verifyRegistration(pendingSignUp.registrationId, code, attribution)
              : await authClient.verifyRegistration(pendingSignUp.registrationId, code);
            const fallbackNext = pendingSignUp.next;
            writePendingSignUp(undefined);
            await finish(
              result.next || !fallbackNext ? result : { ...result, next: fallbackNext },
              true
            );
          }}
          onResend={async () => {
            const updated = await authClient.resendRegistration(pendingSignUp.registrationId);
            const stored: StoredPendingSignUp = {
              ...updated,
              ...(pendingSignUp.next ? { next: pendingSignUp.next } : {}),
              application
            };
            writePendingSignUp(stored);
            setPendingSignUp(stored);
          }}
          onCancel={() => {
            writePendingSignUp(undefined);
            setPendingSignUp(undefined);
            setAutoVerifyError(undefined);
            if (params.has("verifyId") || params.has("code")) {
              const cleaned = new URLSearchParams(params);
              cleaned.delete("verifyId");
              cleaned.delete("code");
              setSearchParams(cleaned, { replace: true });
            }
            task.clearError();
          }}
        />
      </AuthenticationFrame>
    );
  return (
    <AuthenticationFrame>
      {application === "foundry" && params.has("next") && (
        <p className="authentication-return-context">
          <BookmarkSimple size={19} aria-hidden="true" />
          {register
            ? "Create your free account to continue."
            : "Sign in to return to the page you requested."}
        </p>
      )}
      <h1>{register ? `Create Your ${appName} Account` : `Sign In to ${appName}`}</h1>
      <p className="authentication-intro">
        {register
          ? glint ? "One account works across Glint, Foundry, and Alloy." : "Use one account for Foundry, Alloy, and Glint."
          : glint
            ? "Sign in to keep playing."
            : `Sign in to continue to ${appName}.`}
      </p>
      <ErrorBox error={providerError || autoVerifyError} />
      {params.get("error") && (
        <p role="alert" className="error-box">
          {providerErrors[params.get("error")!] || "Sign-in could not be completed."}
        </p>
      )}
      {providerControls}
      <form
        className="form-stack"
        onSubmit={event => {
          event.preventDefault();
          if (signUpBlocked) {
            requireAdult();
            return;
          }
          if (register && !terms) return;
          void task.run(async () => {
            try {
              const acceptedTerms = terms && {
                policyId: terms.policyId,
                digest: terms.digest,
                guidelinesPolicyId: terms.guidelinesPolicyId,
                guidelinesDigest: terms.guidelinesDigest,
                statement: terms.statement
              };
              const attribution = register ? readFirstTouchAttribution() : undefined;
              if (providerRegistration) {
                const result = attribution
                  ? await authClient.completeRegistration(name, handle, acceptedTerms!, true, attribution)
                  : await authClient.completeRegistration(name, handle, acceptedTerms!, true);
                writeOAuthAdultConfirmed(false);
                await refresh();
                if (currentApplication() !== application) return;
                navigate(registrationDestination(result.next));
              } else if (register) {
                try {
                  let submitHandle = handle;
                  if (!handleTouchedRef.current && submitHandle.length >= 3) {
                    const resolved = await resolveAvailableHandle(name, submitHandle);
                    if (resolved !== submitHandle) {
                      submitHandle = resolved;
                      setHandle(resolved);
                    }
                  }
                  const emailNext =
                    application === "foundry" && !glint
                      ? requestedNext && requestedNext !== "/" && requestedNext !== "/workspace"
                        ? requestedNext
                        : hasGuestCardDraft()
                          ? "/business-card"
                          : "/welcome"
                      : sentNext;
                  const created = await authClient.register({
                    email,
                    password,
                    name,
                    handle: submitHandle,
                    intent: "explore",
                    next: emailNext,
                    terms: acceptedTerms!,
                    ageConfirmed: true,
                    ...(humanToken ? { humanToken } : {}),
                    ...(attribution ? { attribution } : {})
                  });
                  const stored: StoredPendingSignUp = {
                    ...created,
                    ...(emailNext ? { next: emailNext } : {}),
                    application
                  };
                  writePendingSignUp(stored);
                  setPendingSignUp(stored);
                } finally {
                  // A Turnstile token works once, so every attempt needs a new check.
                  if (humanCheck) setHumanReset(value => value + 1);
                }
              } else
                await finish(await authClient.login(email, password, sentNext));
            } catch (error) {
              if (register && error instanceof ServiceError && error.fields?.terms) reloadTerms();
              throw error;
            }
          });
        }}
      >
        {register && (
          <ProfileNames
            name={name}
            handle={handle}
            errors={task.error?.fields}
            onChange={value => {
              if (value.name !== undefined) {
                setName(value.name);
                if (!providerRegistration && !handleTouchedRef.current) {
                  setHandle(suggestHandle(value.name));
                }
              }
              if (value.handle !== undefined) {
                handleTouchedRef.current = true;
                setHandle(value.handle);
              }
              task.clearError();
            }}
          />
        )}
        {!providerRegistration && (
          <>
            <Field label="Email" required>
              <input
                type="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                autoComplete="email"
                maxLength={254}
                required
              />
            </Field>
            <AuthenticationPassword
              value={password}
              onChange={setPassword}
              newPassword={register}
            />
            {!register && (
              <div className="authentication-recovery">
                <Link to={authenticationPath("/forgot-password", application, next)}>
                  Forgot password?
                </Link>
              </div>
            )}
          </>
        )}
        {adultConfirmation}
        {humanCheck && (
          <Turnstile
            siteKey={turnstileSiteKey!}
            action="register"
            resetKey={humanReset}
            onToken={setHumanToken}
          />
        )}
        <ErrorBox error={formBannerError} />
        {register && (
          <ConsentBox plain>
            {terms ? (
              <p>
                <ConsentStatement
                  text={terms.statement}
                  links={[
                    legalLink("Terms of Service", terms.url),
                    legalLink("Community Guidelines", terms.guidelinesUrl)
                  ]}
                />{" "}
                See our{" "}
                <a href={foundryUrl("/privacy")} target="_blank" rel="noopener noreferrer">
                  Privacy Policy
                </a>
                .
              </p>
            ) : termsError ? (
              <>
                <ErrorBox error={termsError} />
                <button type="button" className="button subtle" onClick={reloadTerms}>
                  Retry Terms of Service
                </button>
              </>
            ) : (
              <p>
                <InlineLoader status label="Loading the Terms of Service…" />
              </p>
            )}
          </ConsentBox>
        )}
        <button
          className="button full"
          disabled={
            task.pending || appLoading || (register && !terms) || (humanCheck && !humanToken)
          }
        >
          {register ? "Create Account" : "Sign In"}
        </button>
        {!register && passkeysSupported() && (
          <button
            type="button"
            className="button subtle full"
            disabled={task.pending || appLoading}
            onClick={() =>
              void task.run(async () => finish(await authClient.passkeys.signIn(sentNext)))
            }
          >
            Sign In with a Passkey
          </button>
        )}
      </form>
      {appLoading && !loadError && (
        <p className="small muted">
          <InlineLoader status label="Loading Sign-In Options…" />
        </p>
      )}
      {loadError && (
        <>
          <ErrorBox error={loadError} />
          <button className="button subtle" onClick={() => void refresh()}>
            Retry Sign-In Options
          </button>
        </>
      )}
      <p className="authentication-alternative authentication-switch">
        {register ? "Already have an account?" : "New here?"}{" "}
        <Link
          to={authenticationPath(
            register ? "/sign-in" : "/register",
            application,
            application === "foundry" ? requestedNext : next
          )}
        >
          {register ? "Sign In" : "Create an Account"}
        </Link>
      </p>
    </AuthenticationFrame>
  );
}
export function EmailVerification() {
  const [params] = useSearchParams(),
    [done, setDone] = useState(false),
    [continueTo, setContinueTo] = useState<string>(),
    task = useTask(),
    { application, refresh } = useApp();
  const token = params.get("token"),
    next = safeApplicationDestination(params.get("next"), application),
    requestedNext =
      params.get("next") &&
      safeApplicationDestination(params.get("next"), application) === params.get("next")
        ? next
        : undefined;
  return (
    <AuthenticationFrame>
      <h1>Verify Your Email</h1>
      {done ? (
        <>
          <p>Your email is verified.</p>
          <Link
            className="button full"
            to={
              continueTo ||
              authenticationPath(
                "/sign-in",
                application,
                application === "foundry" ? requestedNext : next
              )
            }
          >
            Continue
          </Link>
        </>
      ) : (
        <>
          <p>
            {params.get("delivery") === "failed"
              ? "Your verification email could not be sent. Try again below."
              : token
                ? "Confirm the email address for your account."
                : "Check your inbox for a verification link."}
          </p>
          <button
            className="button full"
            disabled={task.pending}
            onClick={() =>
              void task.run(
                async () => {
                  if (token) {
                    const result = await authClient.verify(token);
                    const session = await authClient.session();
                    await refresh();
                    const final = safeApplicationDestination(result.next || next, application);
                    setContinueTo(
                      !session.profileId
                        ? authenticationPath(
                            "/sign-in",
                            application,
                            application === "foundry" ? result.next || requestedNext : final
                          )
                        : final
                    );
                    setDone(true);
                  } else await authClient.resend(application === "foundry" ? requestedNext : next);
                },
                token ? undefined : "Verification email sent. Check your inbox."
              )
            }
          >
            {token ? "Verify Email" : "Resend Verification Email"}
          </button>
          <ErrorBox error={task.error} />
          <p className="authentication-alternative">
            <Link
              to={authenticationPath(
                "/sign-in",
                application,
                application === "foundry" ? requestedNext : next
              )}
            >
              Back to Sign In
            </Link>
          </p>
        </>
      )}
    </AuthenticationFrame>
  );
}
/** The server sends one password email per address every 10 minutes and reports when the next request
 * is allowed (Backend auth.ts, /forgot-password), including to a browser that didn't make the first
 * request. This browser remembers that time for each address it asked for, so the wait and its
 * countdown survive a refresh or a later visit. Every address gets the same wait whether or not it
 * has an account, so the countdown reveals nothing about which addresses are registered. */
const PASSWORD_LINK_WAIT = 10 * 60_000;
const PASSWORD_LINK_REQUESTS = "foundry:password-link-requests";
const normalEmail = (value: string) => value.trim().toLowerCase();
/** Address → when it can ask again, keeping only waits still running. */
function passwordLinkRequests(now = Date.now()): Record<string, number> {
  try {
    const stored = JSON.parse(localStorage.getItem(PASSWORD_LINK_REQUESTS) || "{}") as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(stored).filter((entry): entry is [string, number] => typeof entry[1] === "number" && entry[1] > now)
    );
  } catch {
    return {};
  }
}
/** Remembers when `email` can ask again: the server's time, or 10 minutes from now without one. */
function rememberPasswordLinkRequest(email: string, nextRequestAt?: string) {
  const reported = nextRequestAt ? Date.parse(nextRequestAt) : NaN;
  const until = Number.isFinite(reported) && reported > Date.now() ? reported : Date.now() + PASSWORD_LINK_WAIT;
  try {
    localStorage.setItem(PASSWORD_LINK_REQUESTS, JSON.stringify({ ...passwordLinkRequests(), [normalEmail(email)]: until }));
  } catch {
    // Without storage the wait still shows until the page is left.
  }
  return until;
}
const waitClock = (milliseconds: number) => {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

export function PasswordRecovery({ reset = false }: { reset?: boolean }) {
  const { application, account } = useApp();
  const [params] = useSearchParams(),
    token = params.get("token") || "",
    [email, setEmail] = useState(account?.email || ""),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    [resetNext, setResetNext] = useState<string>(),
    [linkStatus, setLinkStatus] = useState<"checking" | "valid" | "invalid">(() =>
      reset ? (token ? "checking" : "invalid") : "valid"
    ),
    /** The address a link was last requested for, when it can ask again, and whether an earlier
     * request (from this or another browser) was still inside its 10 minutes. */
    [sent, setSent] = useState<{ email: string; until: number; earlier?: boolean }>(),
    [waits, setWaits] = useState<Record<string, number>>({}),
    [now, setNow] = useState(() => Date.now()),
    task = useTask();
  useEffect(() => {
    if (account?.email) setEmail(account.email);
  }, [account?.email]);
  // A request made earlier in this browser comes back with its countdown after a refresh or a later visit.
  useEffect(() => {
    if (reset) return;
    const stored = passwordLinkRequests();
    setWaits(stored);
    const [latest] = Object.entries(stored).sort((a, b) => b[1] - a[1]);
    if (latest) setSent({ email: latest[0], until: latest[1] });
  }, [reset]);
  const waitFor = (address: string) => Math.max(0, (waits[normalEmail(address)] || 0) - now);
  const waiting = !reset && (Object.values(waits).some(until => until > now) || (!!sent && sent.until > now));
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [waiting]);
  useEffect(() => {
    if (!reset) {
      setLinkStatus("valid");
      return;
    }
    if (!token) {
      setLinkStatus("invalid");
      return;
    }
    let active = true;
    setLinkStatus("checking");
    void authClient
      .checkResetToken(token)
      .then(result => {
        if (active) setLinkStatus(result.valid ? "valid" : "invalid");
      })
      .catch(() => {
        if (active) setLinkStatus("valid");
      });
    return () => {
      active = false;
    };
  }, [reset, token, application]);
  const next = safeApplicationDestination(params.get("next"), application);
  const requestNewLinkPath = authenticationPath("/forgot-password", application, next);
  return (
    <AuthenticationFrame>
      <h1>{reset ? "Choose Your Password" : "Set or Reset Your Password"}</h1>
      {!reset && sent ? (
        <>
          <p role="status">
            {sent.earlier ? (
              <>
                A password link for <strong>{sent.email}</strong> was already sent in the last 10 minutes. Check your inbox and
                spam folder if this email has a Foundry account. The link expires in one hour.
              </>
            ) : (
              <>
                If <strong>{sent.email}</strong> has a Foundry account, a link to set or reset its password is on its way. The
                link works for one hour.
              </>
            )}
          </p>
          {sent.until > now ? (
            <p className="authentication-wait">
              You can request another password link in{" "}
              <strong className="authentication-wait-clock">{waitClock(sent.until - now)}</strong>.
            </p>
          ) : (
            <>
              <p className="authentication-wait">Didn't get it? Check your spam folder, then request another link.</p>
              <button
                type="button"
                className="button full"
                onClick={() => {
                  setEmail(sent.email);
                  setSent(undefined);
                }}
              >
                Request Another Link
              </button>
            </>
          )}
          <Link
            className={`button full${sent.until > now ? "" : " subtle"}`}
            to={authenticationPath("/sign-in", application, next)}
          >
            Sign In
          </Link>
          <p className="authentication-alternative">
            <button
              type="button"
              className="authentication-text-button"
              onClick={() => {
                setEmail("");
                setSent(undefined);
              }}
            >
              Use a different email
            </button>
          </p>
        </>
      ) : message ? (
        <>
          <p role="status">{message}</p>
          <Link
            className="button full"
            to={resetNext || authenticationPath("/sign-in", application, next)}
          >
            Sign In
          </Link>
        </>
      ) : reset && linkStatus === "checking" ? (
        <p>
          <InlineLoader status label="Checking password link…" />
        </p>
      ) : reset && linkStatus === "invalid" ? (
        <>
          <p role="alert">
            This password link has expired or has already been used. Request a new link to continue.
          </p>
          <Link className="button full" to={requestNewLinkPath}>
            Request a New Link
          </Link>
          <p className="authentication-alternative">
            <Link to={authenticationPath("/sign-in", application, next)}>Back to Sign In</Link>
          </p>
        </>
      ) : (
        <>
          <p>
            {reset
              ? "Choose a password with at least 12 characters."
              : "Enter your account email to set a password or reset an existing one. Google, GitHub, and email all sign in to the same account."}
          </p>
          <p>{account ? `Your account email: ${account.email}` : ""}</p>
          <form
            className="form-stack"
            onSubmit={event => {
              event.preventDefault();
              void task.run(async () => {
                if (reset) {
                  const result = await authClient.reset(token, password);
                  if (result.next.startsWith("/sign-in?")) {
                    const restored = new URLSearchParams(result.next.split("?")[1]);
                    setResetNext(
                      authenticationPath("/sign-in", application, restored.get("next") || next)
                    );
                  }
                  setMessage("Your password has been updated. Sign in again.");
                } else {
                  const result = await authClient.forgot(email, next);
                  const until = rememberPasswordLinkRequest(email, result.nextRequestAt);
                  setWaits({ ...passwordLinkRequests(), [normalEmail(email)]: until });
                  setNow(Date.now());
                  setSent({ email: email.trim(), until, earlier: result.waiting });
                }
              });
            }}
          >
            {reset ? (
              <AuthenticationPassword
                label="New Password"
                value={password}
                onChange={setPassword}
                newPassword
              />
            ) : (
              <Field label="Email" required>
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  required
                  maxLength={254}
                />
              </Field>
            )}
            {!reset && waitFor(email) > 0 && (
              <p className="authentication-wait">
                A password link was already sent to this email. You can request another in{" "}
                <strong className="authentication-wait-clock">{waitClock(waitFor(email))}</strong>.
              </p>
            )}
            <ErrorBox error={task.error} />
            <button className="button full" disabled={task.pending || (!reset && waitFor(email) > 0)}>
              {reset ? "Update Password" : "Email a Password Link"}
            </button>
          </form>
          <p className="authentication-alternative">
            {reset && task.error && (
              <>
                <Link to={requestNewLinkPath}>Request a New Link</Link> ·{" "}
              </>
            )}
            <Link to={authenticationPath("/sign-in", application, next)}>Back to Sign In</Link>
          </p>
        </>
      )}
    </AuthenticationFrame>
  );
}
