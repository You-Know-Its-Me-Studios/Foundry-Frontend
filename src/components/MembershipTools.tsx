import { useRef, useState, type ReactNode } from "react";
import { Link } from "./ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { DataState } from "./ExpansionUI";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "./PurchaseConfirmation";
import { ErrorBox } from "./ui/errors";
import { Modal } from "./ui/core";
import {
  featurePricingMeta,
  tool,
  UpgradeLink,
  UsageWarnings,
  useUpgradeDraft,
  type FeatureDefinition,
  type FeatureId,
  type FeaturePricingMeta
} from "./UsageWarnings";
export {
  featurePricingMeta,
  tool,
  UpgradeLink,
  UsageWarnings,
  useUpgradeDraft,
  type FeatureDefinition,
  type FeatureId,
  type FeaturePricingMeta
};
import "./membership-tools.css";
export function useMembership() {
  const person = usePerson();
  return useExpansion(
    `membership-features:${person?.id || "guest"}`,
    () =>
      tool<{
        tier: string;
        fullAccess: boolean;
        features: Record<string, boolean>;
        definitions: FeatureDefinition[];
      }>("/entitlements"),
    { enabled: !!person }
  );
}
export function safeTaskReturn(value: string | null) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u0020\u007f]/.test(value) ||
    /%2f|%5c|%00/i.test(value)
  )
    return "/workspace";
  try {
    const parsed = new URL(value, window.location.origin);
    return parsed.origin === window.location.origin &&
      !/^\/(pricing|sign-in|register)(?:\/|$)/.test(parsed.pathname)
      ? parsed.pathname + parsed.search + parsed.hash
      : "/workspace";
  } catch {
    return "/workspace";
  }
}
const FALLBACK_FEATURE_COPY: Partial<
  Record<FeatureId, { title: string; shortLabel?: string; description: string; highlights?: string[] }>
> = {
  "basic-analytics": {
    title: "Creator & Project Analytics",
    shortLabel: "Analytics",
    description: "Track views, traffic sources, enrollments, and sales performance across your Foundry listings.",
    highlights: [
      "Daily views and engagement totals across profiles, projects, courses, and products",
      "Clear traffic and conversion snapshots without external trackers"
    ]
  },
  "advanced-reporting": {
    title: "Advanced Reporting & Exports",
    shortLabel: "Advanced Reporting",
    description: "Build custom breakdowns, track conversion funnels, and export scheduled performance reports.",
    highlights: [
      "Up to 366-day date-filtered sales, visitor, and repeat-buyer trends",
      "One-click CSV exports ready for bookkeeping and tax preparation"
    ]
  },
  "storefront-promotions": {
    title: "Storefront Promotions & Discounts",
    shortLabel: "Storefront Promotions",
    description: "Create discount codes, limited-time sales, and promotional campaigns for your products and courses.",
    highlights: [
      "Product bundles with Complete-the-Collection buyer credit",
      "Scheduled storefront sales and targeted discount codes"
    ]
  },
  "portfolio-publishing": {
    title: "Portfolio Publishing",
    shortLabel: "Portfolio Publishing",
    description: "Publish a dedicated Foundry portfolio site to showcase your work, projects, and case studies.",
    highlights: [
      "Dedicated portfolio site with automatic SSL and custom domain support",
      "Curate projects, case studies, and work samples in one link"
    ]
  },
  "white-label-portfolio": {
    title: "White-Label Portfolio",
    shortLabel: "White-Label Portfolio",
    description: "Remove Foundry footer branding from your published portfolio and present your own studio identity.",
    highlights: [
      "Clean studio presentation with Foundry footer branding hidden",
      "Built-in Hire Me lead capture form synced to your inbox"
    ]
  },
  "nda-portfolio-vault": {
    title: "NDA Portfolio Vault",
    shortLabel: "NDA Vault",
    description: "Protect confidential client projects behind a shareable passcode gate.",
    highlights: [
      "Passcode-gated case studies for publishers and hiring leads",
      "Revoke or rotate access codes anytime"
    ]
  },
  "link-in-bio-hub": {
    title: "Link-in-Bio Hub",
    shortLabel: "Link-in-Bio Hub",
    description: "Share one landing page linking your Business Card, Portfolio, Storefront, Glint games, and external channels.",
    highlights: [
      "Included free on every Foundry account",
      "Appears on your canonical /people/:handle hub and /links/:slug"
    ]
  },
  "link-hub-analytics": {
    title: "Link-in-Bio Click Analytics",
    shortLabel: "Link Click Analytics",
    description: "Track 30-day page views and per-link click counts across your Link-in-Bio and creator hub.",
    highlights: [
      "Privacy-safe 30-day view and click totals without third-party trackers",
      "Included with Pro ($19/mo) and Studio ($39/mo)"
    ]
  },
  "license-key-api": {
    title: "License Key API",
    shortLabel: "License Key API",
    description: "Issue, activate, and verify software license keys for your Marketplace products automatically.",
    highlights: [
      "Cryptographic keys with device activation limits and public verify endpoint",
      "Stable and beta release channels with buyer update notifications"
    ]
  },
  "private-playtests": {
    title: "Private Glint Playtests",
    shortLabel: "Playtest Vault",
    description: "Invite selected testers to private game builds and collect structured feedback before launch.",
    highlights: [
      "Gated invite keys for Glint browser or standalone desktop alpha builds",
      "Tester bug reports route straight into your Alloy Kanban board"
    ]
  },
  "game-jam-host-unlimited": {
    title: "Game Jam Hosting",
    shortLabel: "Game Jam Hosting",
    description: "Host community or launch game jams on Glint with submissions, voting, and participant badges.",
    highlights: [
      "Free for verified, good-standing creators",
      "Full submission gallery, voting, and participant badges included"
    ]
  },
  "outbound-webhooks": {
    title: "Outbound Webhooks",
    shortLabel: "Outbound Webhooks",
    description: "Send real-time event notifications from your storefront and studio tools to external services.",
    highlights: [
      "HMAC-SHA256 signed deliveries for orders, licenses, playtests, and milestones",
      "Built-in delivery history, test pings, and one-click replay"
    ]
  },
  "team-radar": {
    title: "Team Radar",
    shortLabel: "Team Radar",
    description: "Visualize team time-zone overlap, skill coverage, and active collaboration cadence.",
    highlights: [
      "24-hour UTC roster overlap histogram and peak sync window detection",
      "Spot uncovered skills, bus-factor-1 risks, and candidate fit flags"
    ]
  },
  "project-clearance": {
    title: "Project Clearance & IP Tracking",
    shortLabel: "Project Clearance",
    description: "Track contributor agreements, ownership clearances, and third-party asset provenance.",
    highlights: [
      "Verify Built With asset seats and Package X-Ray status for your team size",
      "Export signed Studio Credit Rolls and SHA-256 publisher clearance packs"
    ]
  },
  "project-presskit": {
    title: "Live Project Presskit",
    shortLabel: "Live Presskit",
    description: "Publish an always-current press kit with fact sheets, media assets, and verified team credits.",
    highlights: [
      "Auto-compiled public press page plus one-click Markdown fact sheet",
      "Stays synced with your project milestones, media, and verified credits"
    ]
  },
  "client-review-portals": {
    title: "Client Review Portals",
    shortLabel: "Client Review Portals",
    description: "Share milestone deliverables and collect sign-off from clients in a dedicated workspace.",
    highlights: [
      "Passcode-optional read-only links for Workbench builds and Kanban milestones",
      "Clients review and approve without needing a Foundry account"
    ]
  },
  "amity-studio-memory": {
    title: "Amity Studio Memory & Saved Prompts",
    shortLabel: "Amity Studio Memory",
    description: "Save persistent studio instructions, tech stack context, brand voice, and reusable prompt presets.",
    highlights: [
      "Automatically injected into Amity AI and MCP coding sessions",
      "Store up to 25 reusable Fast and Deep prompt presets"
    ]
  },
  "scheduled-posts": {
    title: "Scheduled Pulse Posts",
    shortLabel: "Scheduled Posts",
    description: "Schedule Alloy Pulse posts for launch windows and email opt-in followers on publish.",
    highlights: [
      "Queue launch updates ahead of time for exact release windows",
      "Included with Pro ($19/mo) and Studio ($39/mo)"
    ]
  }
};

export function FeatureGate({ feature, children }: { feature: FeatureId; children: ReactNode }) {
  const state = useMembership();
  if (state.data?.features[feature]) return <>{children}</>;
  if (!state.data)
    return (
      <DataState
        loading={state.loading}
        error={state.error}
        hasData={false}
        retry={() => void state.refresh()}
      />
    );
  const definition = state.data.definitions.find(row => row.id === feature);
  const fallback = FALLBACK_FEATURE_COPY[feature];
  const meta = featurePricingMeta(feature, definition);
  const title = definition?.title || fallback?.title || "Upgrade to Unlock This Feature";
  const ctaLabel = fallback?.shortLabel || title;
  const description =
    definition?.description ||
    fallback?.description ||
    "This tool is included with a paid Foundry membership plan.";
  const highlights = fallback?.highlights || [];
  return (
    <section
      className="panel membership-lock"
      style={{ display: "grid", gap: 14, padding: 24 }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10
        }}
      >
        <span
          className="badge"
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "4px 10px",
            borderRadius: "var(--radius-sm, 6px)",
            background: "var(--surface-2, var(--panel2))",
            fontSize: 12.5,
            fontWeight: 600
          }}
        >
          {meta.anchorText}
        </span>
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        <p style={{ margin: 0, color: "var(--muted)" }}>{description}</p>
      </div>
      {highlights.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: 14 }}>
          {highlights.map(item => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      <p className="small muted" style={{ margin: 0 }}>
        Your saved work is never lost.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <UpgradeLink feature={feature} variant="primary">
          Unlock {ctaLabel}
        </UpgradeLink>
      </div>
    </section>
  );
}

export function SandboxPreviewBanner({ feature }: { feature: FeatureId }) {
  const meta = featurePricingMeta(feature);
  return (
    <div
      role="status"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        padding: "12px 14px",
        borderRadius: "var(--radius-md, 8px)",
        border: "1px solid var(--accent, var(--line-strong))",
        background: "var(--surface-2, var(--panel2))",
        fontSize: 13.5,
        lineHeight: 1.45
      }}
    >
      <span>
        Requires <strong>{meta.tierName} ({meta.tierPrice})</strong> to publish.
      </span>
    </div>
  );
}

export function SandboxUnlockButton({
  feature,
  verb = "Publish",
  className = "button small"
}: {
  feature: FeatureId;
  verb?: string;
  className?: string;
}) {
  const meta = featurePricingMeta(feature);
  return (
    <UpgradeLink feature={feature} variant="primary" className={className}>
      Unlock &amp; {verb} with {meta.tierName} ({meta.tierPrice})
    </UpgradeLink>
  );
}
export function MembershipChangeButton({
  tier,
  returnTo
}: {
  tier: "solo" | "creator" | "studio" | "plus" | "pro";
  returnTo: string;
}) {
  const tierDisplay =
    tier === "solo"
      ? "Solo"
      : tier === "creator"
        ? "Creator"
        : tier === "studio"
          ? "Studio"
          : tier === "pro"
            ? "Pro"
            : "Plus";
  const [preview, setPreview] = useState<{
      amount: number;
      effectiveAt: string;
      plan: string;
      prepared: boolean;
    }>(),
    [error, setError] = useState<Error>(),
    [busy, setBusy] = useState(false),
    client = useRef(crypto.randomUUID()),
    { account } = useApp(),
    person = usePerson(),
    confirmation = usePurchaseConfirmationState();
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause : new Error("The membership change could not be completed.")
      );
    } finally {
      setBusy(false);
    }
  };
  const money = (value: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value / 100);
  return (
    <>
      <button
        className="button subtle"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const value = await request<NonNullable<typeof preview>>(
              `/commerce/membership-change?tier=${tier}`
            );
            confirmation.reset();
            setPreview(value);
          })
        }
      >
        Review {tierDisplay} change
      </button>
      <ErrorBox error={error} />
      {preview && (
        <Modal
          title={`Change to ${tierDisplay} at renewal`}
          onClose={() => setPreview(undefined)}
        >
          <p>
            Your current paid benefits remain through{" "}
            {new Date(preview.effectiveAt).toLocaleDateString()}. The next{" "}
            {preview.plan === "annual" ? "annual" : "monthly"} charge will be{" "}
            {money(preview.amount)} before applicable tax.{" "}
            {preview.plan === "annual"
              ? "The full year is charged once; allowances are issued monthly."
              : "Allowances are issued monthly."}
          </p>
          <p>
            You won't be charged today or billed twice. Your new plan starts after your next
            renewal payment goes through.
          </p>
          {preview.prepared ? (
            <p role="status">
              Your plan change is scheduled for your next renewal.{" "}
              <Link to={safeTaskReturn(returnTo)}>Go back</Link> ·{" "}
              <Link to="/workspace/billing?tab=plan">Billing and cancellation</Link>
            </p>
          ) : (
            <>
              <PurchaseConfirmationBox
                state={confirmation}
                itemTitle={`${tierDisplay} (${preview.plan})`}
                priceLabel={`${money(preview.amount)}/${preview.plan === "annual" ? "year" : "month"} before tax`}
                accountEmail={account?.email}
                recurring
                renewalLabel={`I agree that my membership will automatically renew as ${tierDisplay} at ${money(preview.amount)}/${preview.plan === "annual" ? "year" : "month"} before tax after ${new Date(preview.effectiveAt).toLocaleDateString()} until I cancel in Billing.`}
              />
              <button
                className="button"
                disabled={busy || !confirmation.isReady({ recurring: true })}
                onClick={() =>
                  void run(async () => {
                    const value = await request<NonNullable<typeof preview>>(
                      "/commerce/membership-change",
                      "POST",
                      {
                        tier,
                        clientId: client.current,
                        amount: preview.amount,
                        through: preview.effectiveAt,
                        purchaseConfirmation: confirmation.buildPayload({ recurring: true })
                      }
                    );
                    sessionStorage.setItem(
                      `membership-return:${person?.id}`,
                      JSON.stringify({ path: safeTaskReturn(returnTo), tier })
                    );
                    setPreview(value);
                  })
                }
              >
                Confirm {money(preview.amount)} {preview.plan === "annual" ? "annual" : "monthly"}{" "}
                renewal
              </button>
            </>
          )}
          <ErrorBox error={error} />
        </Modal>
      )}
    </>
  );
}

export type AnnualUpgradePreview = {
  tier: "pro" | "studio";
  tierName: string;
  currentTier: string;
  currentPlan: "monthly";
  annualPriceCents: number;
  firstYearIntroApplied: boolean;
  discountPercent: number;
  discountCode: string | null;
  discountCents: number;
  prorationCreditCents: number;
  estimatedTaxCents: number;
  subtotalBeforeTaxCents: number;
  amountDueNowCents: number;
  renewalPriceCents: number;
  prorationDate: number;
  nextRenewalAt: string;
};

export function AnnualUpgradeButton({
  tier,
  currentTier,
  eligibleForIntro,
  className = "button",
  label,
  onUpgraded
}: {
  tier: "pro" | "studio";
  currentTier?: string;
  eligibleForIntro?: boolean;
  className?: string;
  label?: string;
  onUpgraded?: () => void;
}) {
  const tierDisplay = tier === "studio" ? "Studio" : "Pro";
  const isSameTier = currentTier === tier;
  const [preview, setPreview] = useState<AnnualUpgradePreview>();
  const [done, setDone] = useState<{ amountPaidCents: number; nextRenewalAt: string }>();
  const [error, setError] = useState<Error>();
  const [busy, setBusy] = useState(false);
  const client = useRef(crypto.randomUUID());
  const { account, refresh, toast } = useApp();
  const confirmation = usePurchaseConfirmationState();

  const money = (value: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value / 100);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await work();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause : new Error("Could not complete the annual upgrade.")
      );
    } finally {
      setBusy(false);
    }
  };

  const buttonLabel =
    label ||
    (eligibleForIntro
      ? isSameTier
        ? `Switch to ${tierDisplay} Annual (50% off)`
        : `Upgrade to ${tierDisplay} Annual (50% off)`
      : isSameTier
        ? `Switch to ${tierDisplay} Annual`
        : `Upgrade to ${tierDisplay} Annual`);

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={busy}
        onClick={() =>
          void run(async () => {
            client.current = crypto.randomUUID();
            const value = await request<AnnualUpgradePreview>(
              `/commerce/annual-upgrade?tier=${tier}`
            );
            confirmation.reset();
            setDone(undefined);
            setPreview(value);
          })
        }
      >
        {busy && !preview ? "Calculating proration..." : buttonLabel}
      </button>
      {!preview && <ErrorBox error={error} />}
      {preview && (
        <Modal
          title={`${isSameTier ? "Switch" : "Upgrade"} to ${tierDisplay} Annual`}
          onClose={() => {
            if (!busy) {
              setPreview(undefined);
              setDone(undefined);
            }
          }}
        >
          {done ? (
            <div style={{ display: "grid", gap: 12 }}>
              <p role="status">
                Your membership is now <strong>{tierDisplay} Annual</strong>. Paid{" "}
                <strong>{money(done.amountPaidCents)}</strong> today. Next renewal is on{" "}
                <strong>{new Date(done.nextRenewalAt).toLocaleDateString()}</strong> at{" "}
                {money(preview.renewalPriceCents)}/year before tax.
              </p>
              <div className="actions">
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    setPreview(undefined);
                    setDone(undefined);
                  }}
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 14 }}>
              <p>
                Your plan switches immediately to <strong>{tierDisplay} Annual</strong>. Any unused
                time from your current monthly period is credited off today's charge.
              </p>
              <dl className="compact-definition">
                <div>
                  <dt>{tierDisplay} Annual (base yearly price)</dt>
                  <dd>{money(preview.annualPriceCents)}</dd>
                </div>
                {preview.discountCents > 0 && (
                  <div>
                    <dt>
                      {preview.firstYearIntroApplied
                        ? "First-year annual offer (50% off)"
                        : `Membership discount (${preview.discountPercent}% off)`}
                    </dt>
                    <dd>-{money(preview.discountCents)}</dd>
                  </div>
                )}
                {preview.prorationCreditCents > 0 && (
                  <div>
                    <dt>Unused monthly time credit (prorated)</dt>
                    <dd>-{money(preview.prorationCreditCents)}</dd>
                  </div>
                )}
                {preview.estimatedTaxCents > 0 && (
                  <div>
                    <dt>Estimated tax</dt>
                    <dd>{money(preview.estimatedTaxCents)}</dd>
                  </div>
                )}
                <div>
                  <dt>
                    <strong>Total due today</strong>
                  </dt>
                  <dd>
                    <strong>{money(preview.amountDueNowCents)}</strong>
                  </dd>
                </div>
              </dl>
              <p className="small muted">
                Renews automatically at {money(preview.renewalPriceCents)}/year before tax on{" "}
                {new Date(preview.nextRenewalAt).toLocaleDateString()} until you cancel in Billing.
              </p>
              <PurchaseConfirmationBox
                state={confirmation}
                itemTitle={`${tierDisplay} Annual`}
                priceLabel={`${money(preview.amountDueNowCents)} today, then ${money(preview.renewalPriceCents)}/year before tax`}
                accountEmail={account?.email}
                recurring
                renewalLabel={`I agree to switch immediately to ${tierDisplay} Annual for ${money(preview.amountDueNowCents)} today (charged to my card on file) and renew automatically at ${money(preview.renewalPriceCents)}/year before tax on ${new Date(preview.nextRenewalAt).toLocaleDateString()} until I cancel in Billing.`}
              />
              <button
                type="button"
                className="button"
                disabled={busy || !confirmation.isReady({ recurring: true })}
                onClick={() =>
                  void run(async () => {
                    const result = await request<{
                      upgraded: true;
                      amountPaidCents: number;
                      nextRenewalAt: string;
                    }>("/commerce/annual-upgrade", "POST", {
                      tier,
                      clientId: client.current,
                      prorationDate: preview.prorationDate,
                      amountDueNowCents: preview.amountDueNowCents,
                      purchaseConfirmation: confirmation.buildPayload({ recurring: true })
                    });
                    setDone({
                      amountPaidCents: result.amountPaidCents,
                      nextRenewalAt: result.nextRenewalAt
                    });
                    toast?.(`Switched to ${tierDisplay} Annual.`);
                    void refresh();
                    onUpgraded?.();
                  })
                }
              >
                {busy
                  ? "Charging card on file..."
                  : `Pay ${money(preview.amountDueNowCents)} & Switch to Annual`}
              </button>
              <ErrorBox error={error} />
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
