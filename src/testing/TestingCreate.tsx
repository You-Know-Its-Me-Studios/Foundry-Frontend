import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Plus, ShieldCheck, Trash } from "@/components/icons";
import { usePerson } from "../app/state";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, ErrorBox, Field, PageHead } from "../components/ui";
import { isRequestCancelled } from "../services/connection";
import { openStripeWindow } from "../services/stripe-window";
import {
  TESTING_LIMITS,
  WEB_DEVICE_TARGET_LABELS,
  calculateLocalFundingQuote,
  formatCents,
  testingApi,
  type AlloyHubOption,
  type CreatorEscrowCap,
  type FundingQuote,
  type GlintGameOption,
  type MinTesterTier,
  type PublicTestRequestCard,
  type TestTargetKind,
  type TestVisibility,
  type TesterPayoutReadiness,
  type TesterTier,
  type TestingConfigResponse,
  type WebDeviceTarget
} from "../services/testing";
import {
  PackageXRaySafetyCard,
  loadStripeJs,
  type StripeElementsInstance,
  type StripeJsInstance
} from "./shared";
import "./testing.css";

type ScenarioDraft = { id: string; title: string; instructions: string };

const TARGET_CHOICES: Array<{ id: TestTargetKind; label: string; hint: string }> = [
  { id: "glint", label: "Glint Build", hint: "Draft or published HTML5/WebGL with verified playtime" },
  { id: "web", label: "Web URL", hint: "Staging or production web app" },
  { id: "testflight", label: "TestFlight URL", hint: "iOS TestFlight public link" },
  { id: "apk", label: "Android APK", hint: "Scanned by Package X-Ray before download" },
  { id: "desktop_zip", label: "Desktop ZIP", hint: "Windows/macOS/Linux archive via Package X-Ray" }
];

const WEB_DEVICE_OPTIONS: readonly WebDeviceTarget[] = ["mobile", "desktop", "either"];

function createEmptyScenario(index: number): ScenarioDraft {
  return { id: `sc_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`, title: "", instructions: "" };
}

function isCreatorProvenOrAbove(tier: TesterTier | null): boolean {
  return tier === "proven" || tier === "trusted" || tier === "top_tier";
}

function allowedMinTiers(bountyCents: number, creatorTier: TesterTier | null): MinTesterTier[] {
  if (bountyCents === 0) {
    return isCreatorProvenOrAbove(creatorTier) ? ["open", "proven"] : ["open"];
  }
  if (bountyCents < 1000) {
    return ["open", "proven", "trusted"];
  }
  return ["open", "proven", "trusted", "top_tier"];
}

export function TestingCreate() {
  const person = usePerson();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const initialHubId = params.get("hubId") || "";
  const initialGlintGameId = params.get("glintGameId") || "";

  const [config, setConfig] = useState<TestingConfigResponse | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [glintGames, setGlintGames] = useState<GlintGameOption[]>([]);
  const [alloyHubs, setAlloyHubs] = useState<AlloyHubOption[]>([]);
  const [creatorTier, setCreatorTier] = useState<TesterTier | null>(null);
  const [payoutReadiness, setPayoutReadiness] = useState<TesterPayoutReadiness | null>(null);
  const [escrowCap, setEscrowCap] = useState<CreatorEscrowCap | null>(null);
  const [payoutSetupBusy, setPayoutSetupBusy] = useState(false);

  const [targetKind, setTargetKind] = useState<TestTargetKind>(initialGlintGameId ? "glint" : "web");
  const [webDeviceTarget, setWebDeviceTarget] = useState<WebDeviceTarget>("desktop");
  const [gameId, setGameId] = useState(initialGlintGameId);
  const [targetUrl, setTargetUrl] = useState("");
  const [buildFile, setBuildFile] = useState<File | null>(null);

  const [title, setTitle] = useState("");
  const [versionLabel, setVersionLabel] = useState("0.1.0");
  const [instructions, setInstructions] = useState("");
  const [scenarios, setScenarios] = useState<ScenarioDraft[]>(() => [
    createEmptyScenario(1),
    createEmptyScenario(2)
  ]);

  const [pricingMode, setPricingMode] = useState<"free" | "paid">("free");
  const [bountyDollars, setBountyDollars] = useState("10");
  const [totalSlots, setTotalSlots] = useState(5);
  const [minTesterTier, setMinTesterTier] = useState<MinTesterTier>("open");
  const [claimTtlHours, setClaimTtlHours] = useState<12 | 24 | 48 | 72>(24);
  const [durationDays, setDurationDays] = useState(14);
  const [minGlintMinutes, setMinGlintMinutes] = useState(5);
  const [visibility, setVisibility] = useState<TestVisibility>("public");
  const [initialInviteCodeCount, setInitialInviteCodeCount] = useState(5);
  const [alloyHubId, setAlloyHubId] = useState(initialHubId);

  const [serverQuote, setServerQuote] = useState<FundingQuote | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<Error | string>();

  // Post-create state for paid funding or X-Ray binary inspection preview
  const [createdRequest, setCreatedRequest] = useState<PublicTestRequestCard | null>(null);
  const [stripeLoading, setStripeLoading] = useState(false);
  const [stripeReady, setStripeReady] = useState(false);
  const [stripeError, setStripeError] = useState("");
  const [fundingBusy, setFundingBusy] = useState(false);
  const stripeRef = useRef<StripeJsInstance | null>(null);
  const elementsRef = useRef<StripeElementsInstance | null>(null);
  const paymentMountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.title = "Post a Test Request · Foundry Testing";
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setConfigLoading(true);
    Promise.all([
      testingApi.config(controller.signal).catch(() => null),
      person ? testingApi.listMyGlintGames(controller.signal) : Promise.resolve([]),
      person ? testingApi.listMyAlloyHubs(controller.signal) : Promise.resolve([]),
      person
        ? testingApi
            .reputation(person.id, controller.signal)
            .then(res => res.reputation.tier)
            .catch(() => null)
        : Promise.resolve(null),
      person
        ? testingApi
            .me(controller.signal)
            .catch(() => null)
        : Promise.resolve(null)
    ]).then(([cfg, games, hubs, tier, me]) => {
      if (controller.signal.aborted) return;
      setConfig(cfg);
      setGlintGames(games);
      setAlloyHubs(hubs);
      setCreatorTier(tier ?? me?.reputation?.tier ?? null);
      setPayoutReadiness(me?.payoutReadiness ?? null);
      setEscrowCap(me?.escrowCap ?? null);
      setConfigLoading(false);
    });
    return () => controller.abort();
  }, [person]);

  const bountyPerTesterCents = useMemo(() => {
    if (pricingMode === "free") return 0;
    const parsed = Number(bountyDollars);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.round(parsed * 100);
  }, [pricingMode, bountyDollars]);

  const poolCents = bountyPerTesterCents * totalSlots;
  const permittedTiers = useMemo(
    () => allowedMinTiers(bountyPerTesterCents, creatorTier),
    [bountyPerTesterCents, creatorTier]
  );

  useEffect(() => {
    if (!permittedTiers.includes(minTesterTier)) {
      setMinTesterTier(permittedTiers[0] || "open");
    }
  }, [permittedTiers, minTesterTier]);

  // Fetch exact backend funding quote whenever paid pool changes.
  useEffect(() => {
    if (pricingMode !== "paid" || poolCents < TESTING_LIMITS.minPoolCents) {
      setServerQuote(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void testingApi
        .quote(poolCents, undefined, controller.signal)
        .then(q => {
          if (!controller.signal.aborted) setServerQuote(q);
        })
        .catch(err => {
          if (!isRequestCancelled(err) && !controller.signal.aborted) setServerQuote(null);
        });
    }, 150);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [pricingMode, poolCents]);

  const displayQuote = useMemo(() => {
    if (pricingMode !== "paid" || poolCents <= 0) return null;
    if (serverQuote && serverQuote.poolCents === poolCents) return serverQuote;
    return calculateLocalFundingQuote(poolCents);
  }, [pricingMode, poolCents, serverQuote]);

  // Mount Stripe Payment Element only when paidEnabled=true, request is pending_funding, and publishableKey is present.
  useEffect(() => {
    if (
      !createdRequest ||
      createdRequest.status !== "pending_funding" ||
      !config?.paidEnabled ||
      !config.stripePublishableKey ||
      !paymentMountRef.current
    ) {
      return;
    }
    let cancelled = false;
    let mountedElement: { unmount: () => void; destroy?: () => void } | null = null;
    const targetNode = paymentMountRef.current;
    const amountCents =
      (displayQuote?.domesticUs.grossChargedCents || createdRequest.poolCents) || 1000;

    setStripeLoading(true);
    setStripeError("");
    void loadStripeJs(config.stripePublishableKey)
      .then(stripe => {
        if (cancelled) return;
        stripeRef.current = stripe;
        const elements = stripe.elements({
          mode: "payment",
          currency: "usd",
          amount: amountCents,
          paymentMethodCreation: "manual"
        });
        elementsRef.current = elements;
        const paymentElement = elements.create("payment", { layout: "tabs" });
        paymentElement.mount(targetNode);
        mountedElement = paymentElement;
        setStripeReady(true);
      })
      .catch(err => {
        if (!cancelled) {
          setStripeError(err instanceof Error ? err.message : "Could not load Stripe Payment Element.");
        }
      })
      .finally(() => {
        if (!cancelled) setStripeLoading(false);
      });

    return () => {
      cancelled = true;
      setStripeReady(false);
      try {
        mountedElement?.unmount();
        mountedElement?.destroy?.();
      } catch {
        /* ignore cleanup error */
      }
      elementsRef.current = null;
    };
  }, [createdRequest, config?.paidEnabled, config?.stripePublishableKey, displayQuote?.domesticUs.grossChargedCents]);

  const paidEnabled = config?.paidEnabled === true;
  const stripeAccountReady = payoutReadiness?.ready === true;
  const exceedsEscrowCap = Boolean(escrowCap && poolCents > escrowCap.remainingCapCents);

  async function handleConnectStripe() {
    if (payoutSetupBusy) return;
    setPayoutSetupBusy(true);
    setError(undefined);
    try {
      const href = window.location.href;
      await openStripeWindow(() => testingApi.payoutSetup({ returnUrl: href, refreshUrl: href }));
    } catch (err) {
      setError(err instanceof Error ? err : "Could not open Stripe onboarding.");
    } finally {
      setPayoutSetupBusy(false);
    }
  }

  async function handleCreateSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError(undefined);

    if (pricingMode === "paid") {
      if (!config?.paidEnabled) {
        setError("Paid bounties are currently unavailable. You can still post a free ($0) test.");
        return;
      }
      if (!stripeAccountReady) {
        setError(
          payoutReadiness?.connected
            ? "Finish setting up your Stripe account before posting a paid test."
            : "Connect your Stripe account before posting a paid test."
        );
        return;
      }
      if (bountyPerTesterCents < TESTING_LIMITS.minBountyCents || bountyPerTesterCents > TESTING_LIMITS.maxBountyCents) {
        setError("Paid bounties must be between $3.00 and $500.00 per tester.");
        return;
      }
      if (poolCents < TESTING_LIMITS.minPoolCents) {
        setError("Total paid bounty pool must be at least $10.00.");
        return;
      }
      if (exceedsEscrowCap && escrowCap) {
        setError(
          `This paid pool (${formatCents(poolCents)}) exceeds your remaining active funding cap (${formatCents(escrowCap.remainingCapCents)}).`
        );
        return;
      }
    }

    if ((targetKind === "apk" || targetKind === "desktop_zip") && !buildFile) {
      setError(`Upload your ${targetKind === "apk" ? "APK" : "ZIP"} build file before publishing.`);
      return;
    }

    const cleanedScenarios = scenarios
      .map(s => ({ title: s.title.trim(), instructions: s.instructions.trim() }))
      .filter(s => s.title || s.instructions);
    if (cleanedScenarios.length < TESTING_LIMITS.minScenarios || cleanedScenarios.length > TESTING_LIMITS.maxScenarios) {
      setError("Add between 2 and 6 concrete test scenarios.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await testingApi.create({
        title: title.trim(),
        versionLabel: versionLabel.trim() || "0.1.0",
        targetKind,
        ...(targetKind === "web" ? { webDeviceTarget } : {}),
        ...(targetKind === "glint" ? { gameId: gameId.trim() } : {}),
        ...(targetKind === "web" || targetKind === "testflight" ? { targetUrl: targetUrl.trim() } : {}),
        instructions: instructions.trim(),
        scenarios: cleanedScenarios,
        totalSlots,
        bountyPerTesterCents,
        minTesterTier,
        claimTtlHours,
        durationDays,
        minGlintSeconds: minGlintMinutes * 60,
        visibility,
        ...(visibility === "invite_only" ? { initialInviteCodeCount } : {}),
        ...(alloyHubId.trim() ? { alloyHubId: alloyHubId.trim() } : {})
      });

      let latestRequest = created.request;
      if ((targetKind === "apk" || targetKind === "desktop_zip") && buildFile) {
        const uploaded = await testingApi.uploadBuild(latestRequest.id, buildFile);
        latestRequest = uploaded.request;
      }

      if (latestRequest.bountyPerTesterCents > 0 && latestRequest.status === "pending_funding") {
        setCreatedRequest(latestRequest);
        if (created.quote) setServerQuote(created.quote);
      } else {
        navigate(`/testing/manage/${latestRequest.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err : "Could not create test request.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmFunding() {
    if (!createdRequest || !stripeRef.current || !elementsRef.current || fundingBusy) return;
    setStripeError("");
    setFundingBusy(true);
    try {
      const submitRes = await elementsRef.current.submit();
      if (submitRes.error) {
        setStripeError(submitRes.error.message || "Check your payment details and retry.");
        return;
      }
      const tokenRes = await stripeRef.current.createConfirmationToken({
        elements: elementsRef.current
      });
      if (tokenRes.error || !tokenRes.confirmationToken?.id) {
        setStripeError(tokenRes.error?.message || "Could not verify your card country and payment details.");
        return;
      }

      const funded = await testingApi.createFundingIntent(createdRequest.id, {
        confirmationTokenId: tokenRes.confirmationToken.id
      });
      setServerQuote(funded.quote);

      if (funded.requires3ds && funded.clientSecret && stripeRef.current.handleNextAction) {
        const actionRes = await stripeRef.current.handleNextAction({
          clientSecret: funded.clientSecret
        });
        if (actionRes.error) {
          setStripeError(actionRes.error.message || "3D Secure authentication did not complete.");
          return;
        }
      }
      navigate(`/testing/manage/${createdRequest.id}`);
    } catch (err) {
      setStripeError(err instanceof Error ? err.message : "Funding could not be completed.");
    } finally {
      setFundingBusy(false);
    }
  }

  if (!person) {
    const nextUrl = encodeURIComponent(`${location.pathname}${location.search}`);
    return (
      <PageFrame>
        <div className="testing-root">
          <PageHead
            eyebrow="Foundry Testing"
            title="Post a Test Request"
            body="Sign in with a verified Foundry account to post a $0 community test or fund a paid bounty pool."
          />
          <section className="testing-panel">
            <div className="testing-row">
              <Link className="button" to={`/sign-in?next=${nextUrl}`}>
                Sign In
              </Link>
              <Link className="button subtle" to={`/register?next=${nextUrl}`}>
                Create Account
              </Link>
              <Link className="text-link" to="/testing">
                Back to Open Tests
              </Link>
            </div>
          </section>
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <div className="testing-root">
        <PageHead
          eyebrow="Foundry Testing · 0% Platform Fee"
          title="Post a Test Request"
          body="Define test scenarios, pick your build target, and publish your request."
          actions={
            <Link className="button subtle" to="/testing">
              <ArrowLeft size={15} aria-hidden="true" />
              All Open Tests
            </Link>
          }
        />

        {configLoading ? (
          <ContentLoading label="Loading testing configuration..." />
        ) : createdRequest ? (
          <section className="testing-panel" aria-label="Fund Paid Bounty Pool">
            <div className="testing-row-between">
              <div>
                <h2>Fund Bounty Pool: {createdRequest.title}</h2>
                <p className="testing-muted">
                  Your test request is saved as pending funding. Confirm card funding upfront to open slots immediately.
                </p>
              </div>
              <Link className="button subtle small" to={`/testing/manage/${createdRequest.id}`}>
                Open Manage Desk
              </Link>
            </div>

            {createdRequest.xraySummary && (
              <PackageXRaySafetyCard
                requestId={createdRequest.id}
                scanState={createdRequest.buildScanState}
                xraySummary={createdRequest.xraySummary}
              />
            )}

            {displayQuote && (
              <div className="testing-quote-box">
                <div className="testing-quote-line">
                  <span>Bounty Pool ({createdRequest.totalSlots} x {formatCents(createdRequest.bountyPerTesterCents)})</span>
                  <strong className="testing-num">{formatCents(displayQuote.poolCents)}</strong>
                </div>
                <div className="testing-quote-line">
                  <span>Foundry Platform Fee</span>
                  <strong className="testing-num">$0.00 (0%)</strong>
                </div>
                <div className="testing-quote-line">
                  <span>US Card Processing Pass-Through (2.9% + $0.30)</span>
                  <span className="testing-num">
                    {formatCents(displayQuote.domesticUs.processingFeePassThroughCents)} (Total {formatCents(displayQuote.domesticUs.grossChargedCents)})
                  </span>
                </div>
                <div className="testing-quote-line">
                  <span>International Card Processing Pass-Through (4.4% + $0.30)</span>
                  <span className="testing-num">
                    {formatCents(displayQuote.international.processingFeePassThroughCents)} (Total {formatCents(displayQuote.international.grossChargedCents)})
                  </span>
                </div>
                <p className="testing-muted">{displayQuote.nonRefundableFeeNotice}</p>
              </div>
            )}

            {stripeError && <ErrorBox error={stripeError} />}

            {config?.stripePublishableKey ? (
              <div className="testing-stack-sm">
                <div ref={paymentMountRef} className="testing-stripe-box" aria-label="Stripe Payment Element">
                  {stripeLoading && <p className="testing-muted">Loading Stripe Payment Element...</p>}
                </div>
                <div className="testing-row">
                  <button
                    type="button"
                    className="button"
                    disabled={!stripeReady || fundingBusy}
                    onClick={() => void handleConfirmFunding()}
                  >
                    {fundingBusy ? "Authorizing & Funding..." : "Fund Bounty Pool & Publish"}
                  </button>
                  <Link className="button subtle" to={`/testing/manage/${createdRequest.id}`}>
                    Finish Later in Manage Desk
                  </Link>
                </div>
              </div>
            ) : (
              <div className="testing-banner is-info" role="status">
                <strong>Stripe checkout key is not configured on this server</strong>
                <p>
                  Paid funding mode is enabled, and your request is saved with exact zero-loss pass-through math above. Add STRIPE_PUBLISHABLE_KEY to complete card confirmation, or manage this request directly.
                </p>
                <div className="testing-row">
                  <Link className="button small" to={`/testing/manage/${createdRequest.id}`}>
                    Open Manage Desk
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
          </section>
        ) : (
          <form className="testing-stack" onSubmit={event => void handleCreateSubmit(event)}>
            <ErrorBox error={error} />

            {(initialHubId || initialGlintGameId) && (
              <div className="testing-banner is-info">
                <strong>Prefilled from your workspace</strong>
                <p>
                  {initialHubId && `Linked Alloy Hub: ${initialHubId}. `}
                  {initialGlintGameId && `Selected Glint Build: ${initialGlintGameId}.`}
                </p>
              </div>
            )}

            {/* 1. Target Picker */}
            <section className="testing-panel" aria-labelledby="create-target-heading">
              <h2 id="create-target-heading">1. Build Target</h2>
              <div className="testing-target-grid" role="group" aria-label="Target platform">
                {TARGET_CHOICES.map(choice => (
                  <button
                    key={choice.id}
                    type="button"
                    className="testing-target-option"
                    aria-pressed={targetKind === choice.id}
                    onClick={() => setTargetKind(choice.id)}
                  >
                    <strong>{choice.label}</strong>
                    <span>{choice.hint}</span>
                  </button>
                ))}
              </div>

              {targetKind === "glint" && (
                <div className="testing-form-grid">
                  <Field
                    label="Glint Game (Draft or Published)"
                    name="gameId"
                    required
                    hint="Active testers receive a claim-scoped launch grant even for unpublished drafts."
                  >
                    {glintGames.length > 0 ? (
                      <select value={gameId} onChange={e => setGameId(e.target.value)} required>
                        <option value="">Select a Glint game...</option>
                        {glintGames.map(game => (
                          <option key={game.id} value={game.id}>
                            {game.title} ({game.state})
                          </option>
                        ))}
                        {initialGlintGameId && !glintGames.some(g => g.id === initialGlintGameId) && (
                          <option value={initialGlintGameId}>{initialGlintGameId}</option>
                        )}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={gameId}
                        onChange={e => setGameId(e.target.value)}
                        placeholder="Enter Glint game ID"
                        required
                      />
                    )}
                  </Field>

                  <Field
                    label="Minimum Verified Playtime (minutes)"
                    name="minGlintMinutes"
                    hint="Range: 3 to 15 minutes of server-verified active Glint playtime."
                  >
                    <input
                      type="number"
                      min={3}
                      max={15}
                      value={minGlintMinutes}
                      onChange={e => setMinGlintMinutes(Math.min(15, Math.max(3, Number(e.target.value) || 5)))}
                    />
                  </Field>
                </div>
              )}

              {targetKind === "web" && (
                <Field
                  label="Required Tester Device"
                  name="webDeviceTarget"
                  required
                  hint={
                    webDeviceTarget === "desktop"
                      ? "Enforced: mobile browsers are blocked from claiming or submitting. Testers must use a desktop browser."
                      : webDeviceTarget === "mobile"
                        ? "Enforced: desktop browsers are blocked from claiming or submitting. Testers must use a mobile browser."
                        : "Testers may run and submit from either a mobile or desktop browser."
                  }
                >
                  <div className="testing-row" role="group" aria-label="Required tester device">
                    {WEB_DEVICE_OPTIONS.map(option => (
                      <button
                        key={option}
                        type="button"
                        className="testing-pill"
                        aria-pressed={webDeviceTarget === option}
                        onClick={() => setWebDeviceTarget(option)}
                      >
                        {WEB_DEVICE_TARGET_LABELS[option]}
                      </button>
                    ))}
                  </div>
                </Field>
              )}

              {(targetKind === "web" || targetKind === "testflight") && (
                <Field
                  label={targetKind === "testflight" ? "TestFlight Public URL" : "Web App URL"}
                  name="targetUrl"
                  required
                  hint="Use an HTTPS URL accessible to claimed testers."
                >
                  <input
                    type="url"
                    value={targetUrl}
                    onChange={e => setTargetUrl(e.target.value)}
                    placeholder={
                      targetKind === "testflight"
                        ? "https://testflight.apple.com/join/..."
                        : "https://staging.yourapp.dev"
                    }
                    required
                  />
                </Field>
              )}

              {(targetKind === "apk" || targetKind === "desktop_zip") && (
                <div className="testing-subpanel">
                  <Field
                    label={targetKind === "apk" ? "Upload Android APK (max 100 MB)" : "Upload Desktop ZIP (max 100 MB)"}
                    name="buildFile"
                    required
                    hint="Uploaded binaries stay quarantined until Package X-Ray static inspection passes."
                  >
                    <input
                      type="file"
                      accept={targetKind === "apk" ? ".apk,application/vnd.android.package-archive" : ".zip,application/zip"}
                      onChange={e => setBuildFile(e.target.files?.[0] || null)}
                      required
                    />
                  </Field>
                  {buildFile && (
                    <div className="testing-row">
                      <ShieldCheck size={16} aria-hidden="true" />
                      <span className="testing-mono">{buildFile.name}</span>
                      <span className="testing-chip is-info">Ready for Package X-Ray scan on submit</span>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* 2. Brief & Concrete Scenarios */}
            <section className="testing-panel" aria-labelledby="create-brief-heading">
              <h2 id="create-brief-heading">2. Test Brief &amp; Concrete Scenarios</h2>
              <div className="testing-form-grid">
                <Field label="Test Title" name="title" required>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Boss Rush Demo: Controller Flow & Combat Balance"
                    minLength={3}
                    maxLength={140}
                    required
                  />
                </Field>

                <Field label="Build Version Label" name="versionLabel" required>
                  <input
                    type="text"
                    value={versionLabel}
                    onChange={e => setVersionLabel(e.target.value)}
                    placeholder="0.4.2-rc1"
                    maxLength={40}
                    required
                  />
                </Field>
              </div>

              <Field
                label="Testing Instructions"
                name="instructions"
                required
                hint="Tell testers what matters most, known issues to ignore, and any test credentials."
              >
                <textarea
                  rows={4}
                  value={instructions}
                  onChange={e => setInstructions(e.target.value)}
                  placeholder="Walk through onboarding, complete the first mission, and call out anything that breaks flow or stalls performance."
                  minLength={10}
                  maxLength={6000}
                  required
                />
              </Field>

              <div className="testing-stack-sm">
                <div className="testing-row-between">
                  <div>
                    <strong>Test Scenarios ({scenarios.length} / {TESTING_LIMITS.maxScenarios})</strong>
                    <p className="testing-muted">
                      Require 2 to 6 concrete checks. Testers must mark Pass/Fail/Blocked and write 40+ chars per scenario.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button subtle small"
                    disabled={scenarios.length >= TESTING_LIMITS.maxScenarios}
                    onClick={() => setScenarios(prev => [...prev, createEmptyScenario(prev.length + 1)])}
                  >
                    <Plus size={14} aria-hidden="true" />
                    Add Scenario
                  </button>
                </div>

                {scenarios.map((scenario, idx) => (
                  <div key={scenario.id} className="testing-scenario-row">
                    <span className="testing-scenario-num">{idx + 1}</span>
                    <div className="testing-stack-sm">
                      <input
                        type="text"
                        aria-label={`Scenario ${idx + 1} title`}
                        value={scenario.title}
                        onChange={e =>
                          setScenarios(prev =>
                            prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                          )
                        }
                        placeholder={`Scenario ${idx + 1} title (min 3 chars)`}
                        minLength={3}
                        maxLength={140}
                        required
                      />
                      <textarea
                        rows={2}
                        aria-label={`Scenario ${idx + 1} instructions`}
                        value={scenario.instructions}
                        onChange={e =>
                          setScenarios(prev =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, instructions: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Exact steps to test and what expected behavior looks like (min 10 chars)"
                        minLength={10}
                        maxLength={1000}
                        required
                      />
                    </div>
                    <button
                      type="button"
                      className="button subtle small"
                      aria-label={`Remove scenario ${idx + 1}`}
                      disabled={scenarios.length <= TESTING_LIMITS.minScenarios}
                      onClick={() => setScenarios(prev => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* 3. Bounty, Merit Gating & Schedule */}
            <section className="testing-panel" aria-labelledby="create-bounty-heading">
              <h2 id="create-bounty-heading">3. Bounty, Merit Gating &amp; Logistics</h2>

              <div className="testing-row" role="group" aria-label="Bounty type">
                <button
                  type="button"
                  className="testing-pill"
                  aria-pressed={pricingMode === "free"}
                  onClick={() => setPricingMode("free")}
                >
                  $0 Free Community Test
                </button>
                <button
                  type="button"
                  className="testing-pill"
                  aria-pressed={pricingMode === "paid"}
                  onClick={() => setPricingMode("paid")}
                >
                  Paid Bounty Pool (0% Foundry Fee)
                </button>
              </div>

              <div className="testing-form-grid-3">
                <Field label="Tester Slots (1 to 50)" name="totalSlots" required>
                  <input
                    type="number"
                    min={TESTING_LIMITS.minSlots}
                    max={TESTING_LIMITS.maxSlots}
                    value={totalSlots}
                    onChange={e =>
                      setTotalSlots(
                        Math.min(TESTING_LIMITS.maxSlots, Math.max(TESTING_LIMITS.minSlots, Number(e.target.value) || 1))
                      )
                    }
                    required
                  />
                </Field>

                {pricingMode === "paid" ? (
                  <Field
                    label="Bounty Per Tester (USD, $3 to $500)"
                    name="bountyPerTester"
                    required
                    hint="Minimum $10.00 total pool across all slots."
                  >
                    <input
                      type="number"
                      min={3}
                      max={500}
                      step="1"
                      value={bountyDollars}
                      onChange={e => setBountyDollars(e.target.value)}
                      required
                    />
                  </Field>
                ) : (
                  <div className="testing-subpanel">
                    <span className="testing-stat-label">Bounty Per Tester</span>
                    <strong className="testing-stat-value">$0.00 Free</strong>
                    <span className="testing-muted">Zero Stripe setup required.</span>
                  </div>
                )}

                <Field
                  label="Minimum Tester Tier"
                  name="minTesterTier"
                  hint={
                    pricingMode === "free" && !isCreatorProvenOrAbove(creatorTier)
                      ? "Free tests are Open to All unless you hold Proven+ Tester Rank yourself."
                      : pricingMode === "paid" && bountyPerTesterCents < 1000
                        ? "Top-Tier gating unlocks at $10+ per tester."
                        : "Filter by earned merit rank."
                  }
                >
                  <select
                    value={minTesterTier}
                    onChange={e => setMinTesterTier(e.target.value as MinTesterTier)}
                  >
                    <option value="open">Open to All</option>
                    <option value="proven" disabled={!permittedTiers.includes("proven")}>
                      Proven+ {!permittedTiers.includes("proven") ? "(Earn Proven rank or fund a bounty)" : ""}
                    </option>
                    <option value="trusted" disabled={!permittedTiers.includes("trusted")}>
                      Trusted+ {!permittedTiers.includes("trusted") ? "(Paid bounty required)" : ""}
                    </option>
                    <option value="top_tier" disabled={!permittedTiers.includes("top_tier")}>
                      Top-Tier Only {!permittedTiers.includes("top_tier") ? "($10+ paid bounty required)" : ""}
                    </option>
                  </select>
                </Field>
              </div>

              {pricingMode === "paid" && displayQuote && (
                <div className="testing-quote-box" aria-label="Paid bounty fee breakdown">
                  <strong>Upfront Pool Breakdown (0% Foundry Fee)</strong>
                  <div className="testing-quote-line">
                    <span>
                      Bounty Pool ({totalSlots} x {formatCents(bountyPerTesterCents)})
                    </span>
                    <strong className="testing-num">{formatCents(displayQuote.poolCents)}</strong>
                  </div>
                  <div className="testing-quote-line">
                    <span>Foundry Platform Fee</span>
                    <strong className="testing-num">$0.00 (0%)</strong>
                  </div>
                  <div className="testing-quote-line">
                    <span>Stripe Card Processing Pass-Through (US 2.9% + $0.30)</span>
                    <span className="testing-num">
                      +{formatCents(displayQuote.domesticUs.processingFeePassThroughCents)} ={" "}
                      <strong>{formatCents(displayQuote.domesticUs.grossChargedCents)}</strong>
                    </span>
                  </div>
                  <div className="testing-quote-line">
                    <span>Stripe Card Processing Pass-Through (Intl 4.4% + $0.30)</span>
                    <span className="testing-num">
                      +{formatCents(displayQuote.international.processingFeePassThroughCents)} ={" "}
                      <strong>{formatCents(displayQuote.international.grossChargedCents)}</strong>
                    </span>
                  </div>
                  {poolCents < TESTING_LIMITS.minPoolCents && (
                    <p className="testing-muted" role="alert">
                      Increase slots or per-tester bounty to reach the $10.00 minimum paid pool.
                    </p>
                  )}
                  <p className="testing-muted">{displayQuote.nonRefundableFeeNotice}</p>
                </div>
              )}

              {pricingMode === "paid" && paidEnabled && !stripeAccountReady && (
                <div className="testing-banner is-warning" role="status">
                  <strong>
                    {payoutReadiness?.connected
                      ? "Finish Stripe Setup to Post a Paid Test"
                      : "Connect Stripe to Post a Paid Test"}
                  </strong>
                  <p>
                    {payoutReadiness?.connected
                      ? "Finish setting up your Stripe account before posting a paid test. You can still post a free ($0) test right now."
                      : "You need a connected Stripe account before posting a paid test. You can still post a free ($0) test without Stripe."}
                  </p>
                  <div className="testing-row">
                    <button
                      type="button"
                      className="button small"
                      disabled={payoutSetupBusy}
                      onClick={() => void handleConnectStripe()}
                    >
                      {payoutSetupBusy
                        ? "Opening Stripe..."
                        : payoutReadiness?.connected
                          ? "Finish Stripe Setup"
                          : "Connect Stripe Account"}
                    </button>
                    <Link className="button subtle small" to="/workspace/billing?tab=payouts">
                      Billing &amp; Payouts
                    </Link>
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() => setPricingMode("free")}
                    >
                      Switch to $0 Free Test
                    </button>
                  </div>
                </div>
              )}

              {pricingMode === "paid" && paidEnabled && stripeAccountReady && exceedsEscrowCap && escrowCap && (
                <div className="testing-banner is-warning" role="status">
                  <strong>Active Paid Test Cap Reached</strong>
                  <p>
                    Your active funding cap is {formatCents(escrowCap.capCents)} ({formatCents(escrowCap.remainingCapCents)}{" "}
                    remaining). {escrowCap.reason}
                  </p>
                  {!escrowCap.verifiedTier && (
                    <div className="testing-row">
                      <Link className="button small" to="/workspace/settings?verify=1">
                        Verify Identity (Raise Cap to $500)
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {pricingMode === "paid" && !paidEnabled && (
                <div className="testing-banner is-warning" role="status">
                  <strong>Paid Bounties Unavailable</strong>
                  <p>
                    Paid bounties are currently unavailable. You can still post a free ($0) test.
                  </p>
                  <div className="testing-row">
                    <button
                      type="button"
                      className="button small"
                      onClick={() => setPricingMode("free")}
                    >
                      Switch to $0 Free Test
                    </button>
                  </div>
                </div>
              )}

              <div className="testing-form-grid-3">
                <Field label="Claim TTL" name="claimTtlHours" hint="Time allowed to finish after claiming.">
                  <select
                    value={claimTtlHours}
                    onChange={e => setClaimTtlHours(Number(e.target.value) as 12 | 24 | 48 | 72)}
                  >
                    <option value={12}>12 hours</option>
                    <option value={24}>24 hours (default)</option>
                    <option value={48}>48 hours</option>
                    <option value={72}>72 hours</option>
                  </select>
                </Field>

                <Field label="Open Duration (days, max 21)" name="durationDays">
                  <input
                    type="number"
                    min={1}
                    max={TESTING_LIMITS.maxDurationDays}
                    value={durationDays}
                    onChange={e =>
                      setDurationDays(
                        Math.min(TESTING_LIMITS.maxDurationDays, Math.max(1, Number(e.target.value) || 14))
                      )
                    }
                  />
                </Field>

                <Field label="Visibility" name="visibility">
                  <select
                    value={visibility}
                    onChange={e => setVisibility(e.target.value as TestVisibility)}
                  >
                    <option value="public">Public Directory</option>
                    <option value="invite_only">Invite-Only (Private Codes)</option>
                  </select>
                </Field>
              </div>

              <div className="testing-form-grid">
                <Field
                  label="Linked Alloy Hub (Optional)"
                  name="alloyHubId"
                  hint="Enables 1-click Send to Alloy Kanban on every bug reported."
                >
                  {alloyHubs.length > 0 ? (
                    <select value={alloyHubId} onChange={e => setAlloyHubId(e.target.value)}>
                      <option value="">No linked Alloy Hub</option>
                      {alloyHubs.map(hub => (
                        <option key={hub.id} value={hub.id}>
                          {hub.name}
                        </option>
                      ))}
                      {initialHubId && !alloyHubs.some(h => h.id === initialHubId) && (
                        <option value={initialHubId}>{initialHubId}</option>
                      )}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={alloyHubId}
                      onChange={e => setAlloyHubId(e.target.value)}
                      placeholder="Optional Alloy Hub ID"
                    />
                  )}
                </Field>

                {visibility === "invite_only" && (
                  <Field
                    label="Initial Invite Codes"
                    name="initialInviteCodeCount"
                    hint="Generate 1 to 50 single-use codes immediately."
                  >
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={initialInviteCodeCount}
                      onChange={e => setInitialInviteCodeCount(Math.min(50, Math.max(1, Number(e.target.value) || 5)))}
                    />
                  </Field>
                )}
              </div>

              <div className="testing-row">
                <button
                  type="submit"
                  className="button"
                  disabled={
                    submitting ||
                    (pricingMode === "paid" &&
                      (!paidEnabled ||
                        !stripeAccountReady ||
                        exceedsEscrowCap ||
                        poolCents < TESTING_LIMITS.minPoolCents))
                  }
                >
                  {submitting
                    ? "Publishing..."
                    : pricingMode === "paid"
                      ? "Create & Continue to Stripe Funding"
                      : "Publish $0 Free Test Request"}
                </button>
                <Link className="button subtle" to="/testing">
                  Cancel
                </Link>
              </div>
            </section>
          </form>
        )}
      </div>
    </PageFrame>
  );
}
