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
    description: "Share one customizable landing page linking your storefront, portfolio, games, and social channels.",
    highlights: [
      "Auto-links your Business Card, Portfolio, Storefront, and Glint games",
      "Privacy-safe 30-day view and click analytics"
    ]
  },
  "freelance-proposals": {
    title: "Client Proposals",
    shortLabel: "Client Proposals",
    description: "Draft structured scope, milestone, and pricing proposals and share them directly with prospective clients.",
    highlights: [
      "Branded Statement of Work links with client view receipts",
      "Convert accepted proposals into Foundry engagements in one click"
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
  "creator-affiliates": {
    title: "Creator Affiliates & Drops",
    shortLabel: "Affiliate Program",
    description: "Partner with affiliates, track referrals, and run time-limited product drops.",
    highlights: [
      "10% to 30% referral links with automated attribution tracking",
      "Configurable cookie windows per storefront"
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
  "game-jam-host-quarterly": {
    title: "Host Game Jams",
    shortLabel: "Game Jam Hosting",
    description: "Organize community game jams on Glint with submissions, voting, and leaderboards.",
    highlights: [
      "Countdown timers, playable browser submission galleries, and voting",
      "Automatic participant profile badges for entrants"
    ]
  },
  "game-jam-host-unlimited": {
    title: "Unlimited Game Jam Hosting",
    shortLabel: "Unlimited Game Jams",
    description: "Host unlimited branded game jams with custom rules, prizes, and team submissions.",
    highlights: [
      "Run as many community or launch jams as you want at no per-jam charge",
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
  "recruiting-shortlists": {
    title: "Recruiting Shortlists",
    shortLabel: "Recruiting Shortlists",
    description: "Save and organize promising candidates into private shortlists across open project roles.",
    highlights: [
      "Compare up to three candidates side by side with private notes",
      "Feeds directly into Team Radar overlap and skill coverage analysis"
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
  "custom-storefront-domain": {
    title: "Custom Storefront Domain",
    shortLabel: "Custom Domain",
    description: "Connect your own domain directly to your Foundry storefront.",
    highlights: [
      "Serve your Marketplace storefront and courses on your studio domain",
      "Automatic SSL provisioning and white-label buyer receipts"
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
    title: "Scheduled Pulse Posts & Devlog Digests",
    shortLabel: "Scheduled Posts",
    description: "Schedule Alloy Pulse posts for launch windows and email opt-in followers on publish.",
    highlights: [
      "Queue launch updates ahead of time for exact release windows",
      "Optional devlog email digests to opt-in followers and buyers"
    ]
  },
  "buyer-watermarking": {
    title: "Buyer Download Watermarking",
    shortLabel: "Buyer Watermarking",
    description: "Automatically stamp buyer details and order ID onto PDF and image downloads.",
    highlights: [
      "Custom stamp template with buyer name, email, and order ID variables",
      "Applied automatically on download without altering your source files"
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
        {meta.packId?.startsWith("pack-") && (
          <UpgradeLink feature={feature} tab="custom" className="button subtle">
            Or build a Custom Plan ({meta.packLabel})
          </UpgradeLink>
        )}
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
        <strong>Interactive preview:</strong> test everything freely, then unlock to publish.{" "}
        <span className="muted">{meta.anchorText}.</span>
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
