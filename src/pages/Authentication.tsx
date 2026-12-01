import { BookmarkSimple } from "@/components/icons";
import { GitHubLogo, GoogleLogo } from "../components/ProviderLogos";
import { currentApplication } from "../services/application";
import { ProfileNames } from "../components/ProfileNames";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import { useApp, useTask } from "../app/state";
import { authClient, type LoginResult, type PendingRegistration, type RegistrationTerms } from "../services/api";
import { Turnstile } from "../components/Turnstile";
import { VerificationCode } from "../components/ui/verification";
import { ServiceError } from "../domain/models";
import { ErrorBox, Field } from "../components/ui";
import { AuthenticationFrame, AuthenticationPassword } from "../components/AuthenticationFrame";
import {
  authenticationPath,
  authenticationResultDestination,
  onboardingPath,
  safeApplicationDestination
} from "../domain/application";
import { InlineLoader } from "../components/loading/Loaders";
import { usePlaySurface } from "../play/surface";
import { ConsentBox, ConsentStatement } from "../components/ConsentText";
import { foundryUrl } from "../domain/origins";
import { passkeysSupported } from "../services/webauthn";
/** Legal pages live on Foundry's host; on Play's and Alloy's hosts they open there in a new tab. */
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
export function Authentication({ register = false }: { register?: boolean }) {
  const [params] = useSearchParams(),
    providerRegistration = register && params.get("provider") === "connected",
    navigate = useNavigate(),
    app = useApp(),
    task = useTask();
  const { application, refresh, mfaChallenge, providers, appLoading, loadError, turnstileSiteKey } = app;
  const play = usePlaySurface(),
    appName = play ? "Play" : application === "alloy" ? "Alloy" : "Foundry",
    next = safeApplicationDestination(params.get("next"), application),
    requestedNext =
      params.get("next") &&
      safeApplicationDestination(params.get("next"), application) === params.get("next")
        ? next
        : undefined;
  const [providerError, setProviderError] = useState<Error>(),
    [ssoNotice, setSsoNotice] = useState("");
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [handle, setHandle] = useState("");
  // Email sign-up: the human check token (single use) and, once submitted, the emailed-code step.
  const [humanToken, setHumanToken] = useState<string | null>(null),
    [humanReset, setHumanReset] = useState(0),
    [pendingSignUp, setPendingSignUp] = useState<PendingRegistration>();
  const humanCheck = register && !providerRegistration && !!turnstileSiteKey;
  // Sign-up stays closed, for email and every provider, until the person confirms their age.
  // The controls stay usable so an attempt explains what is missing instead of doing nothing.
  const [adult, setAdult] = useState(false),
    [adultRequired, setAdultRequired] = useState(false),
    adultInput = useRef<HTMLInputElement>(null),
    signUpBlocked = register && !adult;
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
      .then(value => {
        if (active) setName(value.name);
      })
      .catch(error => {
        if (active) setProviderError(error);
      });
    return () => {
      active = false;
    };
  }, [providerRegistration]);
  async function finish(result: LoginResult) {
    await refresh();
    if (currentApplication() !== application) return;
    if (result.mfaRequired) {
      navigate(authenticationPath("/sign-in/mfa", application, next));
      return;
    }
    navigate(
      result.emailVerified || (application === "foundry" && result.next?.startsWith("/onboarding"))
        ? authenticationResultDestination(
            result.next,
            application,
            application === "foundry" ? requestedNext : next
          )
        : authenticationPath("/verify-email", application, next)
    );
  }
  const ssoControl = (
    <div className="authentication-sso">
      <button
        type="button"
        className="button subtle full"
        disabled={task.pending || appLoading}
        onClick={() =>
          void task.run(async () => {
            setSsoNotice("");
            try {
              await finish(await authClient.sso(application === "foundry" ? requestedNext : next));
            } catch (error) {
              if (
                error &&
                typeof error === "object" &&
                "code" in error &&
                error.code === "NO_SSO_SESSION"
              )
                setSsoNotice(
                  providers.length
                    ? "Enter your email and password, or use a sign-in provider below."
                    : "Enter your email and password to continue."
                );
              else throw error;
            }
          })
        }
      >
        Continue with Your Signed-In Account
      </button>
      <p role={ssoNotice ? "status" : undefined}>
        {ssoNotice ||
          `Already signed in to ${application === "alloy" ? "Foundry" : "Alloy"}? Continue without entering your password.`}
      </p>
    </div>
  );
  // A provider link waits for the session bootstrap so both requests share this browser's cookies.
  // Foundry's provider buttons carry each provider's mark, so they take Google's required button
  // colours (auth.css).
  const providerClass = application === "foundry" ? "button subtle provider-button" : "button subtle";
  const providerLink = (provider: (typeof providers)[number], destination: string, label: ReactNode) =>
    appLoading ? (
      <button key={provider} type="button" className={providerClass} disabled>
        {label}
      </button>
    ) : (
      <a
        key={provider}
        className={providerClass}
        href={authClient.providerURL(provider, destination)}
        onClick={event => {
          if (!signUpBlocked) return;
          event.preventDefault();
          requireAdult();
        }}
      >
        {label}
      </a>
    );
  const providerControls =
    !providerRegistration && providers.length > 0 ? (
      application === "foundry" ? (
        <>
          <div className="authentication-providers">
            {providers.map(provider =>
              providerLink(
                provider,
                requestedNext || "",
                <>
                  {provider === "google" ? <GoogleLogo /> : <GitHubLogo />}
                  Continue with {provider === "google" ? "Google" : "GitHub"}
                </>
              )
            )}
          </div>
          <div className="authentication-divider">or use email</div>
        </>
      ) : (
        <>
          <div className="authentication-divider">Or Continue with</div>
          <div className="authentication-providers">
            {providers.map(provider =>
              providerLink(provider, next, provider === "google" ? "Google" : "GitHub")
            )}
          </div>
        </>
      )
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
  if (mfaChallenge)
    return <Navigate replace to={authenticationPath("/sign-in/mfa", application, next)} />;
  if (pendingSignUp)
    return (
      <AuthenticationFrame>
        <h1>Check Your Email</h1>
        <VerificationCode
          title="Enter Your Sign-Up Code"
          showTitle={false}
          description={
            <>
              Enter the 6-digit code we sent to <strong>{pendingSignUp.email}</strong>. Your account is
              created once the code is confirmed.
            </>
          }
          verifyLabel="Create Account"
          cancelLabel="Edit Email"
          onVerify={async code => {
            const result = await authClient.verifyRegistration(pendingSignUp.registrationId, code);
            await finish(result);
          }}
          onResend={async () =>
            setPendingSignUp(await authClient.resendRegistration(pendingSignUp.registrationId))
          }
          onCancel={() => {
            setPendingSignUp(undefined);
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
          Continue to your selected destination after signing in.
        </p>
      )}
      <h1>
        {register
          ? `Create Your ${appName} Account`
          : application === "foundry" && !play
            ? "Welcome Back"
            : `Sign In to ${appName}`}
      </h1>
      <p className="authentication-intro">
        {register
          ? play ? "One account works across Play, Foundry and Alloy." : "Use one account for Foundry and Alloy."
          : play
            ? "Sign in to keep playing."
            : application === "foundry"
            ? "Sign in to continue to Foundry."
            : "Welcome back. Continue with your account."}
      </p>
      <ErrorBox error={providerError} />
      {params.get("error") && (
        <p role="alert" className="error-box">
          {providerErrors[params.get("error")!] || "Sign-in could not be completed."}
        </p>
      )}
      {application === "alloy" && !register && ssoControl}
      {adultConfirmation}
      {application === "foundry" && providerControls}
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
              if (providerRegistration) {
                const result = await authClient.completeRegistration(name, handle, acceptedTerms!, true);
                await refresh();
                if (currentApplication() !== application) return;
                navigate(
                  authenticationResultDestination(
                    result.next,
                    application,
                    application === "foundry" ? requestedNext : next
                  )
                );
              } else if (register) {
                try {
                  setPendingSignUp(
                    await authClient.register({
                      email,
                      password,
                      name,
                      handle,
                      intent: "explore",
                      next: application === "foundry" ? requestedNext : next,
                      terms: acceptedTerms!,
                      ageConfirmed: true,
                      ...(humanToken ? { humanToken } : {})
                    })
                  );
                } finally {
                  // A Turnstile token works once, so every attempt needs a new check.
                  if (humanCheck) setHumanReset(value => value + 1);
                }
              } else
                await finish(
                  await authClient.login(
                    email,
                    password,
                    application === "foundry" ? requestedNext : next
                  )
                );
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
              if (value.name !== undefined) setName(value.name);
              if (value.handle !== undefined) setHandle(value.handle);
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
        {humanCheck && (
          <Turnstile
            siteKey={turnstileSiteKey!}
            action="register"
            resetKey={humanReset}
            onToken={setHumanToken}
          />
        )}
        <ErrorBox error={task.error} />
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
              void task.run(async () =>
                finish(
                  await authClient.passkeys.signIn(application === "foundry" ? requestedNext : next)
                )
              )
            }
          >
            Sign In with a Passkey
          </button>
        )}
        {register && (
          <ConsentBox>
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
                . Accounts are for adults aged 18 and older.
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
      </form>
      {application === "alloy" && providerControls}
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
      <p className="authentication-alternative">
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
      {application === "foundry" && !register && (
        <details className="authentication-sso-disclosure">
          <summary>Already Signed In to Alloy?</summary>
          {ssoControl}
        </details>
      )}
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
                        : session.account?.onboardingRequired
                          ? onboardingPath(
                              application,
                              application === "foundry" ? result.next || requestedNext : final
                            )
                          : final
                    );
                    setDone(true);
                  } else await authClient.resend(application === "foundry" ? requestedNext : next);
                },
                token ? undefined : "Verification email accepted for delivery."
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
                A link for <strong>{sent.email}</strong> was already requested in the last 10 minutes, on this or another
                device. If it has a Foundry account, check that inbox, including spam. The link works for one hour.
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
              To protect your inbox, Foundry sends one password email per account every 10 minutes. You can request another
              link in <strong className="authentication-wait-clock">{waitClock(sent.until - now)}</strong>.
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
              : "Use your existing account email to set your first password or reset it. Google, GitHub and email sign in to the same account when enabled."}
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
                A link was already sent for this email. Foundry sends one password email per account every 10 minutes, so you
                can request another in <strong className="authentication-wait-clock">{waitClock(waitFor(email))}</strong>.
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
export { AccountSettings } from "./AccountSettings";
