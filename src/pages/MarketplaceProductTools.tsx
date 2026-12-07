import { useEffect, useState } from "react";
import { useApp, useTask } from "../app/state";
import { dollars } from "../components/ExpansionUI";
import {
  SandboxPreviewBanner,
  SandboxUnlockButton,
  useMembership
} from "../components/MembershipTools";
import { PlaytestVaultSection } from "../components/PlaytestVaultSection";
import { CopyTextButton } from "../components/PresenceHubBar";
import { Badge, DateLabel, ErrorBox, Field, HintTip } from "../components/ui";
import type { MarketProductInput, PublicMarketStore } from "../domain/marketplace";
import { request } from "../services/api";
import { API_ROOT } from "../services/connection";
import "../styles/toolkit-primitives.css";

type LicenseKeyRow = {
  id: string;
  key: string;
  productId: string;
  channel: string;
  status: string;
  activations: unknown[];
  maxActivations: number;
};

type CompanionProduct = {
  id: string;
  title: string;
  priceCents: number;
};

export function MarketplaceProductTools({
  productId,
  productTitle,
  category,
  companionProducts
}: {
  productId: string;
  productTitle: string;
  category: MarketProductInput["category"];
  companionProducts: CompanionProduct[];
}) {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const licenseLocked = Boolean(membership.data) && !features["license-key-api"];
  const watermarkLocked = Boolean(membership.data) && !features["buyer-watermarking"];
  const bumpLocked = Boolean(membership.data) && !features["checkout-order-bumps"];
  const waitlistLocked = Boolean(membership.data) && !features["prelaunch-waitlists"];

  const [maxActivations, setMaxActivations] = useState(3);
  const [licenseKeys, setLicenseKeys] = useState<LicenseKeyRow[]>([]);
  const [releaseForm, setReleaseForm] = useState({
    channel: "stable" as "stable" | "beta",
    version: "1.1.0",
    changelog: ""
  });

  const [watermarkEnabled, setWatermarkEnabled] = useState(false);
  const [watermarkTemplate, setWatermarkTemplate] = useState(
    "Licensed to {{buyerName}} · Order {{orderId}}"
  );

  const [bumpProductId, setBumpProductId] = useState("");
  const [bumpHeadline, setBumpHeadline] = useState("Add the bonus starter kit (20% off)");
  const [bumpDiscount, setBumpDiscount] = useState(20);

  const [waitlistCount, setWaitlistCount] = useState<number | null>(null);
  const [waitlistSubject, setWaitlistSubject] = useState("");
  const [waitlistBody, setWaitlistBody] = useState("");

  useEffect(() => {
    if (!productId || productId === "new") return;
    request<{ items: LicenseKeyRow[] }>("/marketplace/licenses")
      .then(r => setLicenseKeys((r.items || []).filter(item => item.productId === productId)))
      .catch(() => undefined);
    request<{ watermark?: { enabled: boolean; template: string } }>(
      `/marketplace/watermark/${encodeURIComponent(productId)}`
    )
      .then(r => {
        if (r.watermark) {
          setWatermarkEnabled(Boolean(r.watermark.enabled));
          setWatermarkTemplate(
            r.watermark.template || "Licensed to {{buyerName}} · Order {{orderId}}"
          );
        }
      })
      .catch(() => undefined);
    request<{
      bump?: { enabled: boolean; bumpProductId: string; headline: string; discountPercent: number };
    }>(`/marketplace/growth/order-bumps/${encodeURIComponent(productId)}`)
      .then(r => {
        if (r.bump) {
          setBumpProductId(r.bump.bumpProductId || "");
          setBumpHeadline(r.bump.headline || "Add the bonus starter kit (20% off)");
          setBumpDiscount(r.bump.discountPercent ?? 20);
        }
      })
      .catch(() => undefined);
    request<{ count?: number; subscribers?: unknown[] }>(
      `/marketplace/growth/waitlists/${encodeURIComponent(productId)}`
    )
      .then(r =>
        setWaitlistCount(typeof r.count === "number" ? r.count : (r.subscribers?.length ?? 0))
      )
      .catch(() => setWaitlistCount(null));
  }, [productId]);

  const candidates = companionProducts.filter(p => p.id !== productId);
  const selectedBumpProduct = candidates.find(p => p.id === bumpProductId);
  const renderedWatermark = watermarkTemplate
    .replace(/\{\{buyerName\}\}/g, "Alex Rivera")
    .replace(/\{\{orderId\}\}/g, "ORD-2048")
    .replace(/\{\{buyerEmail\}\}/g, "alex@orbitgames.io");

  const verifySnippet = `curl -X POST "${API_ROOT}/public/licenses/verify" \\
  -H "Content-Type: application/json" \\
  -d '{"key":"YOUR-LICENSE-KEY","productId":"${productId}","machineId":"device-01","activate":true}'`;

  return (
    <div className="toolkit-stack" style={{ marginTop: 20 }}>
      <ErrorBox error={task.error} />

      <details className="panel toolkit-card">
        <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 16 }}>
          Licensing, Release Notifications &amp; Buyer Watermarking
        </summary>
        <div className="toolkit-stack" style={{ marginTop: 14 }}>
          <div className="toolkit-card-head">
            <div>
              <h3>License Key API &amp; Release Channels</h3>
              <p className="toolkit-card-sub">
                Issue verifiable license keys for <strong>{productTitle || "this product"}</strong>{" "}
                and email buyers when a new stable or beta release ships.
              </p>
            </div>
          </div>
          {licenseLocked && <SandboxPreviewBanner feature="license-key-api" />}

          <div className="toolkit-actions">
            <Field label="Max Device Activations">
              <select
                value={maxActivations}
                onChange={e => setMaxActivations(Number(e.target.value))}
              >
                <option value={1}>1 device</option>
                <option value={3}>3 devices (Standard)</option>
                <option value={5}>5 devices</option>
                <option value={10}>10 devices (Studio)</option>
              </select>
            </Field>
            {licenseLocked ? (
              <SandboxUnlockButton feature="license-key-api" verb="Publish" />
            ) : (
              <button
                type="button"
                className="button small"
                disabled={task.pending || membership.loading}
                onClick={() =>
                  void task.run(async () => {
                    const created = await request<LicenseKeyRow>("/marketplace/licenses", "POST", {
                      productId,
                      channel: releaseForm.channel,
                      maxActivations
                    });
                    setLicenseKeys(prev => [created, ...prev]);
                    toast?.(`Issued key ${created.key}`);
                  })
                }
              >
                Generate License Key
              </button>
            )}
          </div>

          {licenseKeys.length > 0 && (
            <div className="toolkit-list">
              {licenseKeys.map(k => (
                <div key={k.id} className="toolkit-row">
                  <div className="toolkit-row-main">
                    <code>{k.key}</code> · {k.channel} · {k.activations.length}/{k.maxActivations}{" "}
                    activations <Badge>{k.status}</Badge>
                  </div>
                  <div className="toolkit-row-actions">
                    <CopyTextButton value={k.key} label="Copy Key" />
                    {k.status === "active" && (
                      <button
                        type="button"
                        className="button subtle small"
                        onClick={() =>
                          void task.run(async () => {
                            await request(`/marketplace/licenses/${k.id}/revoke`, "PATCH");
                            setLicenseKeys(prev =>
                              prev.map(x => (x.id === k.id ? { ...x, status: "revoked" } : x))
                            );
                          })
                        }
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="toolkit-divider">
            <strong style={{ fontSize: 14 }}>Notify Buyers of a New Release</strong>
            <div className="toolkit-grid-2">
              <Field label="Release Channel">
                <select
                  value={releaseForm.channel}
                  onChange={e =>
                    setReleaseForm(r => ({
                      ...r,
                      channel: e.target.value as "stable" | "beta"
                    }))
                  }
                >
                  <option value="stable">Stable</option>
                  <option value="beta">Beta</option>
                </select>
              </Field>
              <Field label="Version">
                <input
                  value={releaseForm.version}
                  onChange={e => setReleaseForm(r => ({ ...r, version: e.target.value }))}
                />
              </Field>
            </div>
            <Field label="Changelog Announcement to Buyers">
              <textarea
                rows={3}
                value={releaseForm.changelog}
                onChange={e => setReleaseForm(r => ({ ...r, changelog: e.target.value }))}
                placeholder="Bug fixes, performance improvements, new assets..."
              />
            </Field>
            <div className="toolkit-actions">
              {licenseLocked ? (
                <SandboxUnlockButton feature="license-key-api" verb="Publish" />
              ) : (
                <button
                  type="button"
                  className="button subtle small"
                  disabled={task.pending || membership.loading || releaseForm.changelog.trim().length < 5}
                  onClick={() =>
                    void task.run(async () => {
                      const res = await request<{ notifiedBuyers: number }>(
                        `/marketplace/licenses/channels/${encodeURIComponent(productId)}/notify`,
                        "POST",
                        releaseForm
                      );
                      toast?.(`Queued changelog email for ${res.notifiedBuyers} buyer(s).`);
                      setReleaseForm(r => ({ ...r, changelog: "" }));
                    })
                  }
                >
                  Notify Buyers of New Release
                </button>
              )}
            </div>
          </div>

          <div className="toolkit-divider">
            <strong style={{ fontSize: 13.5 }}>Public License Verification Endpoint</strong>
            <div className="toolkit-code-box">
              <pre>{verifySnippet}</pre>
              <CopyTextButton value={verifySnippet} label="Copy curl" />
            </div>
          </div>

          <div className="toolkit-divider">
            <div className="toolkit-card-head">
              <div>
                <h3>Buyer Download Watermarking</h3>
                <p className="toolkit-card-sub">
                  Stamp buyer details and order ID onto PDF and image downloads.
                </p>
              </div>
            </div>
            {watermarkLocked && <SandboxPreviewBanner feature="buyer-watermarking" />}
            <label className="toolkit-check-line">
              <input
                type="checkbox"
                checked={watermarkEnabled}
                onChange={e => setWatermarkEnabled(e.target.checked)}
              />
              Stamp buyer details &amp; order ID on PDF/image downloads
            </label>
            <Field
              label="Watermark Stamp Template"
              hint="Supports {{buyerName}}, {{orderId}}, and {{buyerEmail}}."
            >
              <input
                value={watermarkTemplate}
                onChange={e => setWatermarkTemplate(e.target.value)}
              />
            </Field>
            <div className="toolkit-watermark-preview" aria-label="Live watermark preview">
              <strong style={{ fontSize: 13.5 }}>
                {productTitle || "Sample Asset Pack"}.pdf
              </strong>
              <span className="muted" style={{ fontSize: 12.5 }}>
                Buyer download preview with live diagonal stamp overlay
              </span>
              <div
                className="toolkit-watermark-stamp"
                style={{ opacity: watermarkEnabled ? 0.4 : 0.14 }}
              >
                {renderedWatermark}
              </div>
            </div>
            <div className="toolkit-actions">
              {watermarkLocked ? (
                <SandboxUnlockButton feature="buyer-watermarking" verb="Publish" />
              ) : (
                <button
                  type="button"
                  className="button subtle small"
                  disabled={task.pending || membership.loading}
                  onClick={() =>
                    void task.run(async () => {
                      await request(
                        `/marketplace/watermark/${encodeURIComponent(productId)}`,
                        "PUT",
                        {
                          enabled: watermarkEnabled,
                          template: watermarkTemplate,
                          opacity: 0.35
                        }
                      );
                      toast?.("Buyer watermarking settings saved.");
                    })
                  }
                >
                  Save Watermark Settings
                </button>
              )}
            </div>
          </div>

          <CoCreatorSplitLedger productId={productId} />
        </div>
      </details>

      <details className="panel toolkit-card">
        <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 16 }}>
          Launch Waitlist &amp; Checkout Order Bump
        </summary>
        <div className="toolkit-stack" style={{ marginTop: 14 }}>
          <div className="toolkit-card-head">
            <div>
              <h3>Checkout Order Bump</h3>
              <p className="toolkit-card-sub">
                Offer a companion product at a discount during checkout.
              </p>
            </div>
          </div>
          {bumpLocked && <SandboxPreviewBanner feature="checkout-order-bumps" />}

          <div className="toolkit-grid-2">
            <Field label="Companion Add-On Product">
              <select value={bumpProductId} onChange={e => setBumpProductId(e.target.value)}>
                <option value="">Choose a companion product...</option>
                {candidates.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.priceCents ? dollars(p.priceCents) : "Free"})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Discount (%)">
              <input
                type="number"
                min={0}
                max={60}
                value={bumpDiscount}
                onChange={e => setBumpDiscount(Number(e.target.value))}
              />
            </Field>
          </div>
          <Field label="Order Bump Headline">
            <input value={bumpHeadline} onChange={e => setBumpHeadline(e.target.value)} />
          </Field>
          {selectedBumpProduct && (
            <div className="toolkit-row" style={{ borderColor: "var(--accent)" }}>
              <div className="toolkit-row-main">
                <Badge>Checkout Preview</Badge>
                <div style={{ marginTop: 6 }}>
                  <strong>{bumpHeadline || selectedBumpProduct.title}</strong>
                </div>
                <span className="muted" style={{ fontSize: 12.5 }}>
                  Add {selectedBumpProduct.title} with {bumpDiscount}% off when buying{" "}
                  {productTitle || "this product"}
                </span>
              </div>
              <strong>
                {dollars(Math.round((selectedBumpProduct.priceCents * (100 - bumpDiscount)) / 100))}
              </strong>
            </div>
          )}
          <div className="toolkit-actions">
            {bumpLocked ? (
              <SandboxUnlockButton feature="checkout-order-bumps" verb="Publish" />
            ) : (
              <button
                type="button"
                className="button subtle small"
                disabled={task.pending || membership.loading || !bumpProductId}
                onClick={() =>
                  void task.run(async () => {
                    await request(
                      `/marketplace/growth/order-bumps/${encodeURIComponent(productId)}`,
                      "PUT",
                      {
                        enabled: true,
                        bumpProductId,
                        headline: bumpHeadline.trim(),
                        pitch: "",
                        discountPercent: bumpDiscount
                      }
                    );
                    toast?.("Checkout order bump saved!");
                  })
                }
              >
                Save Order Bump
              </button>
            )}
          </div>

          <div className="toolkit-divider">
            <div className="toolkit-card-head">
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <h3>Pre-Launch Waitlist Drop Broadcast</h3>
                {waitlistCount !== null && (
                  <Badge>
                    {waitlistCount} {waitlistCount === 1 ? "subscriber" : "subscribers"}
                  </Badge>
                )}
              </div>
            </div>
            {waitlistLocked && <SandboxPreviewBanner feature="prelaunch-waitlists" />}
            <Field label="Drop Email Subject">
              <input
                placeholder="It's live! Download v1.0 now"
                value={waitlistSubject}
                onChange={e => setWaitlistSubject(e.target.value)}
              />
            </Field>
            <Field label="Launch Message">
              <textarea
                rows={2}
                placeholder="Write your launch update to waitlist subscribers..."
                value={waitlistBody}
                onChange={e => setWaitlistBody(e.target.value)}
              />
            </Field>
            <div className="toolkit-actions">
              {waitlistLocked ? (
                <SandboxUnlockButton feature="prelaunch-waitlists" verb="Publish" />
              ) : (
                <button
                  type="button"
                  className="button subtle small"
                  disabled={task.pending || membership.loading || waitlistSubject.trim().length < 4}
                  onClick={() =>
                    void task.run(async () => {
                      const res = await request<{ queued: number }>(
                        `/marketplace/growth/waitlists/${encodeURIComponent(productId)}/broadcast`,
                        "POST",
                        {
                          subject: waitlistSubject.trim(),
                          message: waitlistBody.trim()
                        }
                      );
                      toast?.(`Broadcast queued for ${res.queued} waitlist subscriber(s).`);
                      setWaitlistSubject("");
                      setWaitlistBody("");
                    })
                  }
                >
                  Send Waitlist Broadcast
                </button>
              )}
            </div>
          </div>
        </div>
      </details>

      {category === "small-games" && (
        <PlaytestVaultSection defaultBuildKind="desktop" compact />
      )}
    </div>
  );
}

export function StoreGrowthTools({
  store,
  products
}: {
  store: PublicMarketStore;
  products: { id: string; title: string }[];
}) {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const affiliateLocked = Boolean(membership.data) && !features["creator-affiliates"];

  const [affiliateEnabled, setAffiliateEnabled] = useState(true);
  const [affiliatePct, setAffiliatePct] = useState(20);
  const [affiliateCookieDays, setAffiliateCookieDays] = useState(30);
  const [affiliateTerms, setAffiliateTerms] = useState("Standard Foundry creator affiliate terms.");

  const [spotlightProductId, setSpotlightProductId] = useState(products[0]?.id || "");
  const [spotlightChannel, setSpotlightChannel] = useState<"marketplace" | "glint">("marketplace");
  const [activeSpotlights, setActiveSpotlights] = useState<
    { id: string; productId: string; channel: string; expiresAt: string; status: string }[]
  >([]);
  const [shieldEnabled, setShieldEnabled] = useState(true);
  const [shieldMaxIpHourly, setShieldMaxIpHourly] = useState(8);
  const [shieldMaxPending, setShieldMaxPending] = useState(3);
  const [shieldBlockFailed, setShieldBlockFailed] = useState(true);
  const [shieldBlocked30d, setShieldBlocked30d] = useState(0);

  useEffect(() => {
    if (!spotlightProductId && products.length > 0) setSpotlightProductId(products[0].id);
  }, [products, spotlightProductId]);

  useEffect(() => {
    request<{
      programs: {
        storefrontId: string;
        enabled: boolean;
        commissionPercent: number;
        cookieDays: number;
        terms: string;
      }[];
    }>("/marketplace/growth/affiliates/program")
      .then(r => {
        const match = (r.programs || []).find(p => p.storefrontId === store.id);
        if (match) {
          setAffiliateEnabled(Boolean(match.enabled));
          setAffiliatePct(match.commissionPercent || 20);
          setAffiliateCookieDays(match.cookieDays || 30);
          setAffiliateTerms(match.terms || "Standard Foundry creator affiliate terms.");
        }
      })
      .catch(() => undefined);
    request<{ items: typeof activeSpotlights }>("/marketplace/spotlights/mine")
      .then(r => setActiveSpotlights(r.items || []))
      .catch(() => undefined);
    request<{
      config: {
        enabled: boolean;
        maxCheckoutsPerIpPerHour: number;
        maxPendingPerBuyer: number;
        blockRapidFailedAttempts: boolean;
      };
      blockedCount30d: number;
    }>(`/marketplace/stores/${encodeURIComponent(store.id)}/velocity-shield`)
      .then(r => {
        if (r.config) {
          setShieldEnabled(Boolean(r.config.enabled));
          setShieldMaxIpHourly(r.config.maxCheckoutsPerIpPerHour || 8);
          setShieldMaxPending(r.config.maxPendingPerBuyer || 3);
          setShieldBlockFailed(Boolean(r.config.blockRapidFailedAttempts));
        }
        setShieldBlocked30d(r.blockedCount30d || 0);
      })
      .catch(() => undefined);
  }, [store.id]);

  const productTitles = new Map(products.map(p => [p.id, p.title]));

  return (
    <div className="toolkit-stack" style={{ marginTop: 20 }}>
      <ErrorBox error={task.error} />

      <section className="panel toolkit-card">
        <div className="toolkit-card-head">
          <div>
            <h2>Creator Affiliate Program (10% to 30%)</h2>
            <p className="toolkit-card-sub">
              Reward creators and partners with tracked referral payouts on{" "}
              <strong>{store.name}</strong> sales.
            </p>
          </div>
        </div>
        {affiliateLocked && <SandboxPreviewBanner feature="creator-affiliates" />}

        <div className="toolkit-grid-2">
          <Field label="Referral Commission (%)">
            <input
              type="number"
              min={10}
              max={30}
              value={affiliatePct}
              onChange={e => setAffiliatePct(Number(e.target.value))}
            />
          </Field>
          <Field label="Attribution Cookie Window (days)">
            <input
              type="number"
              min={7}
              max={90}
              value={affiliateCookieDays}
              onChange={e => setAffiliateCookieDays(Number(e.target.value))}
            />
          </Field>
        </div>

        <label className="toolkit-check-line">
          <input
            type="checkbox"
            checked={affiliateEnabled}
            onChange={e => setAffiliateEnabled(e.target.checked)}
          />
          Accept affiliate referrals ({affiliatePct}% payout)
        </label>

        <div className="toolkit-actions">
          {affiliateLocked ? (
            <SandboxUnlockButton feature="creator-affiliates" verb="Publish" />
          ) : (
            <button
              type="button"
              className="button subtle small"
              disabled={task.pending || membership.loading}
              onClick={() =>
                void task.run(async () => {
                  await request("/marketplace/growth/affiliates/program", "PUT", {
                    storefrontId: store.id,
                    enabled: affiliateEnabled,
                    commissionPercent: affiliatePct,
                    cookieDays: affiliateCookieDays,
                    terms: affiliateTerms
                  });
                  toast?.(
                    affiliateEnabled
                      ? `Affiliate program saved at ${affiliatePct}% commission.`
                      : "Affiliate program paused."
                  );
                })
              }
            >
              Save Affiliate Program
            </button>
          )}
        </div>
      </section>

      <section className="panel toolkit-card">
        <div className="toolkit-card-head">
          <div>
            <h2>7-Day Featured Spotlights</h2>
            <p className="toolkit-card-sub">
              Activate a capped, clearly labeled 7-day Featured Spotlight slot for a published
              release.
            </p>
          </div>
        </div>

        {products.length === 0 ? (
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            Publish a product first to activate a 7-day Featured Spotlight.
          </p>
        ) : (
          <div className="toolkit-actions">
            <select
              value={spotlightProductId}
              onChange={e => setSpotlightProductId(e.target.value)}
              style={{ maxWidth: 320 }}
              aria-label="Product to spotlight"
            >
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <select
              value={spotlightChannel}
              onChange={e => setSpotlightChannel(e.target.value as "marketplace" | "glint")}
              style={{ width: "auto" }}
              aria-label="Spotlight channel"
            >
              <option value="marketplace">Marketplace Spotlight</option>
              <option value="glint">Glint Spotlight</option>
            </select>
            <button
              type="button"
              className="button subtle small"
              disabled={task.pending || !spotlightProductId}
              onClick={() =>
                void task.run(async () => {
                  await request("/marketplace/spotlights/activate", "POST", {
                    productId: spotlightProductId,
                    channel: spotlightChannel
                  });
                  toast?.("7-Day Featured Spotlight activated!");
                  const fresh = await request<{ items: typeof activeSpotlights }>(
                    "/marketplace/spotlights/mine"
                  );
                  setActiveSpotlights(fresh.items || []);
                })
              }
            >
              Activate 7-Day Spotlight
            </button>
          </div>
        )}

        {activeSpotlights.length > 0 && (
          <div className="toolkit-list">
            {activeSpotlights.map(sp => (
              <div key={sp.id} className="toolkit-row">
                <span>
                  <strong>{productTitles.get(sp.productId) || sp.productId}</strong> · {sp.channel}{" "}
                  <Badge>{sp.status}</Badge>
                </span>
                <span className="muted" style={{ fontSize: 12.5 }}>
                  Ends <DateLabel value={sp.expiresAt} />
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel toolkit-card">
        <div className="toolkit-card-head">
          <div>
            <h2>
              Checkout Fraud Protection <HintTip term="velocity-shield" align="start" />
            </h2>
            <p className="toolkit-card-sub">
              Protects your connected Stripe account from automated stolen-card testing and dispute
              fees by blocking suspicious bursts before Stripe is called.
            </p>
          </div>
          <Badge tone={shieldEnabled ? "active" : "neutral"}>
            {shieldBlocked30d} blocked (30d)
          </Badge>
        </div>

        <label className="toolkit-check-line">
          <input
            type="checkbox"
            checked={shieldEnabled}
            onChange={e => setShieldEnabled(e.target.checked)}
          />
          Enable Checkout Fraud Protection (free for all sellers)
        </label>

        <div className="toolkit-grid-2">
          <Field label="Max Checkouts per IP / Hour">
            <input
              type="number"
              min={2}
              max={100}
              value={shieldMaxIpHourly}
              onChange={e => setShieldMaxIpHourly(Number(e.target.value))}
            />
          </Field>
          <Field label="Max Open Pending Checkouts / Buyer">
            <input
              type="number"
              min={1}
              max={20}
              value={shieldMaxPending}
              onChange={e => setShieldMaxPending(Number(e.target.value))}
            />
          </Field>
        </div>

        <label className="toolkit-check-line">
          <input
            type="checkbox"
            checked={shieldBlockFailed}
            onChange={e => setShieldBlockFailed(e.target.checked)}
          />
          Auto-cool-off accounts after 4 expired/cancelled payment attempts in 30 minutes
        </label>

        <div className="toolkit-actions">
          <button
            type="button"
            className="button subtle small"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                await request(
                  `/marketplace/stores/${encodeURIComponent(store.id)}/velocity-shield`,
                  "PUT",
                  {
                    enabled: shieldEnabled,
                    maxCheckoutsPerIpPerHour: shieldMaxIpHourly,
                    maxPendingPerBuyer: shieldMaxPending,
                    blockRapidFailedAttempts: shieldBlockFailed
                  }
                );
                toast?.("Checkout fraud protection settings saved.");
              })
            }
          >
            Save Fraud Protection
          </button>
        </div>
      </section>
    </div>
  );
}

function CoCreatorSplitLedger({ productId }: { productId: string }) {
  const { toast } = useApp();
  const task = useTask();
  const [rows, setRows] = useState<{ target: string; role: string; sharePercent: number }[]>([]);
  const [newTarget, setNewTarget] = useState("");
  const [newRole, setNewRole] = useState("Co-Creator");
  const [newPct, setNewPct] = useState(25);
  const [ledger, setLedger] = useState<{
    orderCount: number;
    grossCents: number;
    netProceedsCents: number;
    ownerRetainedCents: number;
    collaborators: {
      profileId: string;
      handle: string;
      name: string;
      role: string;
      shareBps: number;
      acceptedAt: string | null;
      owedCents: number;
    }[];
  } | null>(null);
  const [isOwner, setIsOwner] = useState(true);

  useEffect(() => {
    request<{
      isOwner: boolean;
      ledger: NonNullable<typeof ledger>;
    }>(`/member-tools/revenue-splits/${encodeURIComponent(productId)}`)
      .then(res => {
        setIsOwner(res.isOwner);
        setLedger(res.ledger);
        setRows(
          (res.ledger.collaborators || []).map(c => ({
            target: c.handle || c.profileId,
            role: c.role,
            sharePercent: c.shareBps / 100
          }))
        );
      })
      .catch(() => undefined);
  }, [productId]);

  const totalPct = rows.reduce((s, r) => s + Number(r.sharePercent || 0), 0);

  return (
    <div className="toolkit-divider">
      <div className="toolkit-card-head">
        <div>
          <strong style={{ fontSize: 14 }}>
            Co-Creator Revenue Splits &amp; Net Ledger <HintTip term="revenue-splits" align="start" />
          </strong>
          <p className="toolkit-card-sub">
            Track signed collaborator percentages against real settled net proceeds (after Stripe
            and platform fees) and export cent-accurate payout CSVs.
          </p>
        </div>
        {ledger && (
          <a
            className="button subtle small"
            href={`/api/member-tools/revenue-splits/${encodeURIComponent(productId)}/export.csv`}
          >
            Export Ledger CSV
          </a>
        )}
      </div>

      {ledger && (
        <div className="toolkit-row">
          <span>
            <strong>{ledger.orderCount}</strong> settled sales · Gross{" "}
            <strong>{dollars(ledger.grossCents)}</strong> · Net Proceeds{" "}
            <strong>{dollars(ledger.netProceedsCents)}</strong> · Owner Retained{" "}
            <strong>{dollars(ledger.ownerRetainedCents)}</strong>
          </span>
        </div>
      )}

      {rows.length > 0 && (
        <div className="toolkit-list">
          {rows.map((row, idx) => {
            const liveCollab = ledger?.collaborators[idx];
            return (
              <div key={`${row.target}-${idx}`} className="toolkit-row">
                <div className="toolkit-row-main">
                  <strong>@{row.target}</strong> · {row.role} · <strong>{row.sharePercent}%</strong>
                  {liveCollab && (
                    <>
                      {" "}
                      · Owed <strong>{dollars(liveCollab.owedCents)}</strong>{" "}
                      <Badge tone={liveCollab.acceptedAt ? "active" : "neutral"}>
                        {liveCollab.acceptedAt ? "Accepted" : "Pending Acceptance"}
                      </Badge>
                    </>
                  )}
                </div>
                {isOwner && (
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() => setRows(prev => prev.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isOwner && (
        <>
          <div className="toolkit-grid-3">
            <Field label="Collaborator @Handle">
              <input
                value={newTarget}
                placeholder="@collaborator"
                onChange={e => setNewTarget(e.target.value)}
              />
            </Field>
            <Field label="Role">
              <input value={newRole} onChange={e => setNewRole(e.target.value)} />
            </Field>
            <Field label="Net Share (%)">
              <input
                type="number"
                min={1}
                max={100}
                step={0.5}
                value={newPct}
                onChange={e => setNewPct(Number(e.target.value))}
              />
            </Field>
          </div>
          <div className="toolkit-actions">
            <button
              type="button"
              className="button subtle small"
              disabled={!newTarget.trim() || newPct <= 0 || totalPct + newPct > 100}
              onClick={() => {
                setRows(prev => [
                  ...prev,
                  { target: newTarget.trim().replace(/^@/, ""), role: newRole.trim() || "Co-Creator", sharePercent: newPct }
                ]);
                setNewTarget("");
              }}
            >
              Add Co-Creator ({Math.max(0, 100 - totalPct).toFixed(1)}% owner remaining)
            </button>
            <button
              type="button"
              className="button small"
              disabled={task.pending || totalPct > 100}
              onClick={() =>
                void task.run(async () => {
                  const res = await request<{ ledger: NonNullable<typeof ledger> }>(
                    `/member-tools/revenue-splits/${encodeURIComponent(productId)}`,
                    "PUT",
                    { collaborators: rows, notes: "" }
                  );
                  setLedger(res.ledger);
                  toast?.("Co-creator revenue-split schedule saved.");
                })
              }
            >
              Save Split Schedule
            </button>
          </div>
        </>
      )}
    </div>
  );
}
