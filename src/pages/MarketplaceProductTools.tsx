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
import { Badge, ErrorBox, Field } from "../components/ui";
import type { MarketProductInput, PublicMarketStore } from "../domain/marketplace";
import { request } from "../services/api";
import { API_ROOT } from "../services/connection";
import "../styles/toolkit-primitives.css";

type LicenseKeyRow = {
  id: string;
  key: string;
  productId: string;
  buyerEmail?: string;
  orderId?: string;
  channel: string;
  status: string;
  activations: unknown[];
  maxActivations: number;
};

export function MarketplaceProductTools({
  productId,
  productTitle,
  category
}: {
  productId: string;
  productTitle: string;
  category: MarketProductInput["category"];
}) {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const licenseLocked = Boolean(membership.data) && !features["license-key-api"];

  const [maxActivations, setMaxActivations] = useState(3);
  const [buyerEmail, setBuyerEmail] = useState("");
  const [licenseKeys, setLicenseKeys] = useState<LicenseKeyRow[]>([]);
  const [releaseForm, setReleaseForm] = useState({
    channel: "stable" as "stable" | "beta",
    version: "1.1.0",
    changelog: ""
  });

  useEffect(() => {
    if (!productId || productId === "new") return;
    request<{ items: LicenseKeyRow[] }>(
      `/marketplace/licenses?productId=${encodeURIComponent(productId)}`
    )
      .then(r => setLicenseKeys((r.items || []).filter(item => item.productId === productId)))
      .catch(() => undefined);
  }, [productId]);

  const verifySnippet = `curl -X POST "${API_ROOT}/public/licenses/verify" \\
  -H "Content-Type: application/json" \\
  -d '{"key":"YOUR-LICENSE-KEY","productId":"${productId}","machineId":"device-01","activate":true}'`;

  return (
    <div className="toolkit-stack" style={{ marginTop: 20 }}>
      <ErrorBox error={task.error} />

      <details className="panel toolkit-card">
        <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 16 }}>
          License Keys, Release Notifications &amp; Co-Creator Splits
        </summary>
        <div className="toolkit-stack" style={{ marginTop: 14 }}>
          <div className="toolkit-card-head">
            <div>
              <h3>License Key API &amp; Release Channels</h3>
              <p className="toolkit-card-sub">
                Completed purchases of <strong>{productTitle || "this product"}</strong>{" "}
                automatically issue a verifiable license key to the buyer&apos;s Library while your
                Creator Suite or Foundry Complete plan is active. Issue manual keys or notify buyers of new releases
                below.
              </p>
            </div>
          </div>
          {licenseLocked && <SandboxPreviewBanner feature="license-key-api" />}

          <div className="toolkit-grid-2">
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
            <Field label="Recipient Email (Optional)">
              <input
                type="email"
                placeholder="buyer@example.com"
                value={buyerEmail}
                onChange={e => setBuyerEmail(e.target.value)}
              />
            </Field>
          </div>
          <div className="toolkit-actions">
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
                      maxActivations,
                      ...(buyerEmail.trim() ? { buyerEmail: buyerEmail.trim() } : {})
                    });
                    setLicenseKeys(prev => [created, ...prev]);
                    setBuyerEmail("");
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
                    activations {k.buyerEmail ? `· ${k.buyerEmail} ` : ""}
                    {k.orderId ? `· Order ${k.orderId.slice(-8)} ` : ""}
                    <Badge>{k.status}</Badge>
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

          <CoCreatorSplitLedger productId={productId} />
        </div>
      </details>

      {category === "small-games" && (
        <PlaytestVaultSection defaultBuildKind="desktop" compact />
      )}
    </div>
  );
}

export function StoreGrowthTools({ store }: { store: PublicMarketStore }) {
  const { toast } = useApp();
  const task = useTask();

  const [shieldEnabled, setShieldEnabled] = useState(true);
  const [shieldMaxIpHourly, setShieldMaxIpHourly] = useState(8);
  const [shieldMaxPending, setShieldMaxPending] = useState(3);
  const [shieldBlockFailed, setShieldBlockFailed] = useState(true);
  const [shieldBlocked30d, setShieldBlocked30d] = useState(0);

  useEffect(() => {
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

  return (
    <div className="toolkit-stack" style={{ marginTop: 20 }}>
      <ErrorBox error={task.error} />

      <section className="panel toolkit-card">
        <div className="toolkit-card-head">
          <div>
            <h2>Checkout Fraud Protection</h2>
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
          <strong style={{ fontSize: 14 }}>Co-Creator Revenue Splits &amp; Net Ledger</strong>
          <p className="toolkit-card-sub">
            Track signed collaborator percentages against settled net proceeds (after Stripe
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
                  {
                    target: newTarget.trim().replace(/^@+/, ""),
                    role: newRole.trim() || "Co-Creator",
                    sharePercent: newPct
                  }
                ]);
                setNewTarget("");
              }}
            >
              Add Co-Creator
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
                    {
                      collaborators: rows.map(r => ({
                        target: r.target,
                        role: r.role,
                        shareBps: Math.round(r.sharePercent * 100)
                      }))
                    }
                  );
                  setLedger(res.ledger);
                  toast?.("Co-creator revenue splits saved.");
                })
              }
            >
              Save Split Schedule ({totalPct}% allocated)
            </button>
          </div>
        </>
      )}
    </div>
  );
}
