import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { CaretDown, CaretRight, Check, Copy, X } from "@/components/icons";
import { MEMBERSHIP_FEATURES, PERSONA_PRESETS, RESTRICTION_KEYS } from "./presets";
import { PreviewBar } from "./PreviewBar";
import {
  buildStateDiffJson,
  countAxisChanges,
  hasActiveOverrides,
  previewStore,
  type AxisSection,
  type ClientPreviewOverrides,
  type ServerPreviewOverrides
} from "./previewStore";
import "./debug.css";

type TriBool = "real" | "true" | "false";

function toTriBool(value: boolean | undefined): TriBool {
  if (value === true) return "true";
  if (value === false) return "false";
  return "real";
}

function fromTriBool(value: TriBool): boolean | undefined {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

function TriControl({
  label,
  value,
  trueLabel = "On",
  falseLabel = "Off",
  onChange
}: {
  label: string;
  value: boolean | undefined;
  trueLabel?: string;
  falseLabel?: string;
  onChange: (next: boolean | undefined) => void;
}) {
  const current = toTriBool(value);
  return (
    <div className="dbg-field">
      <span className="dbg-field-label">{label}</span>
      <div className="dbg-segmented" role="group" aria-label={label}>
        {(
          [
            ["real", "Real"],
            ["true", trueLabel],
            ["false", falseLabel]
          ] as const
        ).map(([option, text]) => (
          <button
            key={option}
            type="button"
            className={`dbg-seg-btn ${current === option ? "dbg-seg-btn-active" : ""}`}
            aria-pressed={current === option}
            onClick={() => onChange(fromTriBool(option))}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function Accordion({
  id,
  title,
  count,
  open,
  onToggle,
  children
}: {
  id: AxisSection;
  title: string;
  count: number;
  open: boolean;
  onToggle: (id: AxisSection) => void;
  children: React.ReactNode;
}) {
  return (
    <section className="dbg-accordion">
      <button
        type="button"
        className="dbg-accordion-head"
        aria-expanded={open}
        onClick={() => onToggle(id)}
      >
        <span>{title}</span>
        <span className="dbg-accordion-meta">
          {count > 0 && (
            <span className="dbg-dot-badge" aria-label={`${count} active changes`}>
              <span className="dbg-dot" aria-hidden="true" />
              {count}
            </span>
          )}
          {open ? <CaretDown size={14} aria-hidden="true" /> : <CaretRight size={14} aria-hidden="true" />}
        </span>
      </button>
      {open && <div className="dbg-accordion-body">{children}</div>}
    </section>
  );
}

export default function DebugPanelHost() {
  const snapshot = useSyncExternalStore(
    previewStore.subscribe,
    previewStore.getSnapshot,
    previewStore.getSnapshot
  );
  const [open, setOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<AxisSection, boolean>>({
    plan: true,
    identity: false,
    perspective: false,
    testing: false,
    glint: false,
    platform: false
  });
  const [showFeatures, setShowFeatures] = useState(false);
  const [featureQuery, setFeatureQuery] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    previewStore.init();
    const openDrawer = () => setOpen(true);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "d") {
        event.preventDefault();
        setOpen(prev => !prev);
      } else if (event.key === "Escape") {
        setOpen(prev => (prev ? false : prev));
      }
    };
    window.addEventListener("foundry:open-debug-panel", openDrawer);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("foundry:open-debug-panel", openDrawer);
      window.removeEventListener("keydown", onKeyDown);
      previewStore.teardown();
    };
  }, []);

  const counts = useMemo(() => countAxisChanges(snapshot), [snapshot]);
  const totalChanges =
    counts.plan +
    counts.identity +
    counts.perspective +
    counts.testing +
    counts.glint +
    counts.platform;
  const active = hasActiveOverrides(snapshot);

  const filteredFeatures = useMemo(() => {
    const q = featureQuery.trim().toLowerCase();
    if (!q) return MEMBERSHIP_FEATURES;
    return MEMBERSHIP_FEATURES.filter(
      item => item.id.toLowerCase().includes(q) || item.title.toLowerCase().includes(q)
    );
  }, [featureQuery]);

  const toggleSection = (section: AxisSection) =>
    setOpenSections(prev => ({ ...prev, [section]: !prev[section] }));

  const s = snapshot.server;
  const c = snapshot.client;

  const updateAmity = (patch: Partial<NonNullable<ServerPreviewOverrides["amity"]>>) => {
    previewStore.updateServer(prev => ({
      ...prev,
      amity: { ...(prev.amity || {}), ...patch }
    }));
  };

  const updateSale = (
    mode: "real" | "off" | "active",
    extra?: Partial<NonNullable<ServerPreviewOverrides["sale"]>>
  ) => {
    if (mode === "real") {
      previewStore.updateServer(prev => ({ ...prev, sale: undefined }));
      return;
    }
    if (mode === "off") {
      previewStore.updateServer(prev => ({ ...prev, sale: { active: false } }));
      return;
    }
    previewStore.updateServer(prev => ({
      ...prev,
      sale: {
        active: true,
        percent: extra?.percent ?? prev.sale?.percent ?? 25,
        tiers: extra?.tiers ?? prev.sale?.tiers ?? ["complete"],
        periods: extra?.periods ?? prev.sale?.periods ?? ["monthly", "annual"]
      }
    }));
  };

  const toggleSaleList = (field: "tiers" | "periods", item: string) => {
    const current = s.sale?.[field] ?? (field === "tiers" ? ["complete"] : ["monthly", "annual"]);
    const exists = current.includes(item);
    const next = exists ? current.filter(entry => entry !== item) : [...current, item];
    updateSale("active", { [field]: next.length ? next : [item] });
  };

  const toggleActiveSuite = (suiteId: "suite-creator" | "suite-alloy" | "suite-live") => {
    previewStore.updateServer(prev => {
      const current = prev.activeSuites || [];
      const next = current.includes(suiteId)
        ? current.filter(id => id !== suiteId)
        : [...current, suiteId];
      return { ...prev, activeSuites: next.length ? next : undefined };
    });
  };

  const setFeatureOverride = (id: string, value: boolean | undefined) => {
    previewStore.updateServer(prev => {
      const nextFeatures = { ...(prev.featureOverrides || {}) };
      if (value === undefined) delete nextFeatures[id];
      else nextFeatures[id] = value;
      return {
        ...prev,
        featureOverrides: Object.keys(nextFeatures).length ? nextFeatures : undefined
      };
    });
  };

  const setRestriction = (
    key: (typeof RESTRICTION_KEYS)[number]["key"],
    value: boolean | undefined
  ) => {
    previewStore.updateServer(prev => {
      const nextRestrictions = { ...(prev.restrictions || {}) };
      if (value === undefined) delete nextRestrictions[key];
      else nextRestrictions[key] = value;
      return {
        ...prev,
        restrictions: Object.keys(nextRestrictions).length ? nextRestrictions : undefined
      };
    });
  };

  const copyStateJson = async () => {
    const text = buildStateDiffJson(snapshot);
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      /* Clipboard may be unavailable in restricted contexts. */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const amityModeValue = !s.amity?.allowedModes?.length
    ? "real"
    : s.amity.allowedModes.includes("deep")
      ? "fast_deep"
      : "fast";

  const saleMode: "real" | "off" | "active" = !s.sale
    ? "real"
    : s.sale.active
      ? "active"
      : "off";

  return (
    <>
      <PreviewBar
        snapshot={snapshot}
        onEdit={() => setOpen(true)}
        onReset={() => previewStore.reset()}
      />
      {open && (
        <aside className="dbg-drawer" role="dialog" aria-label="View As and Debug Panel">
          <header className="dbg-header">
            <div className="dbg-header-title-wrap">
              <h2 className="dbg-header-title">View As / Debug</h2>
              {totalChanges > 0 && (
                <span className="dbg-header-count">{totalChanges} active</span>
              )}
            </div>
            <div className="dbg-header-actions">
              {active && (
                <button
                  type="button"
                  className="dbg-icon-btn"
                  onClick={() => previewStore.reset()}
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                className="dbg-icon-btn"
                aria-label="Close Debug Panel"
                onClick={() => setOpen(false)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className="dbg-body">
            <div>
              <p className="dbg-section-label">Persona Presets</p>
              <div className="dbg-presets">
                {PERSONA_PRESETS.map(preset => {
                  const selected =
                    preset.id === "real" ? !active : snapshot.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.summary}
                      className={`dbg-preset-btn ${selected ? "dbg-preset-btn-active" : ""}`}
                      onClick={() => previewStore.applyPreset(preset.id)}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="dbg-accordions">
              <Accordion
                id="plan"
                title="Plan & Quotas"
                count={counts.plan}
                open={openSections.plan}
                onToggle={toggleSection}
              >
                <TriControl
                  label="fullAccess Entitlement"
                  value={s.fullAccess}
                  trueLabel="Real (ON)"
                  falseLabel="Simulated OFF"
                  onChange={next => previewStore.updateServer({ fullAccess: next })}
                />

                <div className="dbg-inline-grid">
                  <label className="dbg-field">
                    <span className="dbg-field-label">Membership Tier</span>
                    <select
                      className="dbg-select"
                      value={s.tier || ""}
                      onChange={event =>
                        previewStore.updateServer({
                          tier: (event.target.value || undefined) as ServerPreviewOverrides["tier"]
                        })
                      }
                    >
                      <option value="">Real</option>
                      <option value="free">Free</option>
                      <option value="complete">Foundry Complete</option>
                    </select>
                  </label>

                  <label className="dbg-field">
                    <span className="dbg-field-label">Subscription Status</span>
                    <select
                      className="dbg-select"
                      value={s.subscriptionStatus || ""}
                      onChange={event =>
                        previewStore.updateServer({
                          subscriptionStatus: (event.target.value ||
                            undefined) as ServerPreviewOverrides["subscriptionStatus"]
                        })
                      }
                    >
                      <option value="">Real</option>
                      <option value="none">None</option>
                      <option value="active">Active</option>
                      <option value="cancelAtPeriodEnd">Cancel at period end</option>
                      <option value="past_due">Past due</option>
                      <option value="unpaid">Unpaid</option>
                      <option value="incomplete">Incomplete</option>
                      <option value="cancelled_funded">Cancelled (funded)</option>
                      <option value="cancelled_ended">Cancelled (ended)</option>
                      <option value="pendingTerms">Pending terms</option>
                    </select>
                  </label>
                </div>

                <div className="dbg-subbox">
                  <p className="dbg-subbox-title">Active Modular Suites</p>
                  <div className="dbg-chip-row">
                    {(
                      [
                        ["suite-creator", "Creator Suite"],
                        ["suite-alloy", "Alloy Suite"],
                        ["suite-live", "Live Suite"]
                      ] as const
                    ).map(([id, labelText]) => {
                      const on = Boolean(s.activeSuites?.includes(id));
                      return (
                        <button
                          key={id}
                          type="button"
                          className={`dbg-seg-btn ${on ? "dbg-seg-btn-active" : ""}`}
                          onClick={() => toggleActiveSuite(id)}
                        >
                          {labelText}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="dbg-inline-grid">
                  <label className="dbg-field">
                    <span className="dbg-field-label">Player Pass</span>
                    <select
                      className="dbg-select"
                      value={s.glintPass || ""}
                      onChange={event =>
                        previewStore.updateServer({
                          glintPass: (event.target.value ||
                            undefined) as ServerPreviewOverrides["glintPass"]
                        })
                      }
                    >
                      <option value="">Real</option>
                      <option value="none">None</option>
                      <option value="monthly">Monthly</option>
                      <option value="annual">Annual</option>
                      <option value="cancelAtPeriodEnd">Cancel at period end</option>
                      <option value="includedVia">Included via Plan</option>
                    </select>
                  </label>

                  <label className="dbg-field">
                    <span className="dbg-field-label">+250 GB Storage Packs</span>
                    <select
                      className="dbg-select"
                      value={s.extraStoragePacks === undefined ? "" : String(s.extraStoragePacks)}
                      onChange={event =>
                        previewStore.updateServer({
                          extraStoragePacks:
                            event.target.value === "" ? undefined : Number(event.target.value)
                        })
                      }
                    >
                      <option value="">Real</option>
                      <option value="0">0 packs</option>
                      <option value="1">1 pack (+250 GB)</option>
                      <option value="2">2 packs (+500 GB)</option>
                      <option value="3">3 packs (+750 GB)</option>
                      <option value="4">4 packs (+1 TB)</option>
                    </select>
                  </label>
                </div>

                <div className="dbg-inline-grid">
                  <label className="dbg-field">
                    <span className="dbg-field-label">Storage Usage</span>
                    <select
                      className="dbg-select"
                      value={s.storageUsagePercent === undefined ? "" : String(s.storageUsagePercent)}
                      onChange={event =>
                        previewStore.updateServer({
                          storageUsagePercent:
                            event.target.value === ""
                              ? undefined
                              : (Number(event.target.value) as 10 | 85 | 100)
                        })
                      }
                    >
                      <option value="">Real</option>
                      <option value="10">Normal (10%)</option>
                      <option value="85">Warning (85%)</option>
                      <option value="100">Full (100%)</option>
                    </select>
                  </label>

                  <label className="dbg-field">
                    <span className="dbg-field-label">Project App Bids</span>
                    <select
                      className="dbg-select"
                      value={s.projectBidsRemaining || ""}
                      onChange={event =>
                        previewStore.updateServer({
                          projectBidsRemaining: (event.target.value ||
                            undefined) as ServerPreviewOverrides["projectBidsRemaining"]
                        })
                      }
                    >
                      <option value="">Real</option>
                      <option value="full">Full allowance</option>
                      <option value="low">Low (2 left)</option>
                      <option value="zero">Exhausted (0 left)</option>
                    </select>
                  </label>
                </div>

                <div className="dbg-subbox">
                  <p className="dbg-subbox-title">Membership Sale Banner</p>
                  <div className="dbg-segmented">
                    {(
                      [
                        ["real", "Real"],
                        ["off", "Off"],
                        ["active", "Active"]
                      ] as const
                    ).map(([mode, text]) => (
                      <button
                        key={mode}
                        type="button"
                        className={`dbg-seg-btn ${saleMode === mode ? "dbg-seg-btn-active" : ""}`}
                        onClick={() => updateSale(mode)}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                  {saleMode === "active" && (
                    <>
                      <label className="dbg-field">
                        <span className="dbg-field-label">Discount Percent (0 to 90)</span>
                        <input
                          type="number"
                          min={0}
                          max={90}
                          className="dbg-input"
                          value={s.sale?.percent ?? 25}
                          onChange={event =>
                            updateSale("active", {
                              percent: Math.round(
                                Math.min(90, Math.max(0, Number(event.target.value) || 0))
                              )
                            })
                          }
                        />
                      </label>
                      <div className="dbg-chip-row">
                        {(["complete"] as const).map(tier => {
                          const on = (s.sale?.tiers ?? ["complete"]).includes(tier);
                          return (
                            <button
                              key={tier}
                              type="button"
                              className={`dbg-seg-btn ${on ? "dbg-seg-btn-active" : ""}`}
                              onClick={() => toggleSaleList("tiers", tier)}
                            >
                              Tier: Foundry Complete
                            </button>
                          );
                        })}
                        {(["monthly", "annual"] as const).map(period => {
                          const on = (s.sale?.periods ?? ["monthly", "annual"]).includes(period);
                          return (
                            <button
                              key={period}
                              type="button"
                              className={`dbg-seg-btn ${on ? "dbg-seg-btn-active" : ""}`}
                              onClick={() => toggleSaleList("periods", period)}
                            >
                              {period}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                <div className="dbg-subbox">
                  <p className="dbg-subbox-title">Amity AI</p>
                  <TriControl
                    label="Amity Enabled"
                    value={s.amity?.enabled}
                    onChange={next => updateAmity({ enabled: next })}
                  />
                  <TriControl
                    label="Amity Support Enabled"
                    value={s.amity?.supportEnabled}
                    onChange={next => updateAmity({ supportEnabled: next })}
                  />
                  <TriControl
                    label="Eligible"
                    value={s.amity?.eligible}
                    trueLabel="Yes"
                    falseLabel="No"
                    onChange={next => updateAmity({ eligible: next })}
                  />
                  <div className="dbg-inline-grid">
                    <label className="dbg-field">
                      <span className="dbg-field-label">Allowed Modes</span>
                      <select
                        className="dbg-select"
                        value={amityModeValue}
                        onChange={event => {
                          const val = event.target.value;
                          updateAmity({
                            allowedModes:
                              val === "fast"
                                ? ["fast"]
                                : val === "fast_deep"
                                  ? ["fast", "deep"]
                                  : undefined
                          });
                        }}
                      >
                        <option value="real">Real</option>
                        <option value="fast">Fast only</option>
                        <option value="fast_deep">Fast + Deep</option>
                      </select>
                    </label>
                    <label className="dbg-field">
                      <span className="dbg-field-label">Credits State</span>
                      <select
                        className="dbg-select"
                        value={s.amity?.creditsState || ""}
                        onChange={event =>
                          updateAmity({
                            creditsState: (event.target.value || undefined) as NonNullable<
                              ServerPreviewOverrides["amity"]
                            >["creditsState"]
                          })
                        }
                      >
                        <option value="">Real</option>
                        <option value="normal">Normal</option>
                        <option value="low">Low</option>
                        <option value="zero">Zero</option>
                      </select>
                    </label>
                  </div>
                  <TriControl
                    label="80% Monthly Cap Warning"
                    value={s.amity?.capWarning80}
                    onChange={next => updateAmity({ capWarning80: next })}
                  />
                  <TriControl
                    label="Admin Disabled Override"
                    value={s.amity?.adminDisabled}
                    onChange={next => updateAmity({ adminDisabled: next })}
                  />
                </div>

                <div className="dbg-subbox">
                  <div className="dbg-field-row">
                    <span className="dbg-subbox-title">
                      29 Feature Flags ({Object.keys(s.featureOverrides || {}).length} set)
                    </span>
                    <button
                      type="button"
                      className="dbg-icon-btn"
                      onClick={() => setShowFeatures(prev => !prev)}
                    >
                      {showFeatures ? "Hide" : "Show"}
                    </button>
                  </div>
                  {showFeatures && (
                    <>
                      <input
                        type="search"
                        className="dbg-input"
                        placeholder="Filter features..."
                        value={featureQuery}
                        onChange={event => setFeatureQuery(event.target.value)}
                      />
                      <div className="dbg-feature-list">
                        {filteredFeatures.map(feature => {
                          const current = toTriBool(s.featureOverrides?.[feature.id]);
                          return (
                            <div key={feature.id} className="dbg-feature-item">
                              <span className="dbg-feature-name" title={feature.id}>
                                {feature.title}
                                <span className="dbg-feature-tier">{feature.minimum}</span>
                              </span>
                              <select
                                className="dbg-select"
                                aria-label={`Feature ${feature.id}`}
                                style={{ width: 78 }}
                                value={current}
                                onChange={event =>
                                  setFeatureOverride(
                                    feature.id,
                                    fromTriBool(event.target.value as TriBool)
                                  )
                                }
                              >
                                <option value="real">Real</option>
                                <option value="true">On</option>
                                <option value="false">Off</option>
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </Accordion>

              <Accordion
                id="identity"
                title="Identity, Payouts & Standing"
                count={counts.identity}
                open={openSections.identity}
                onToggle={toggleSection}
              >
                <label className="dbg-field">
                  <span className="dbg-field-label">Auth & Email State</span>
                  <select
                    className="dbg-select"
                    value={s.authState || "real"}
                    onChange={event =>
                      previewStore.updateServer({
                        authState: event.target.value as ServerPreviewOverrides["authState"]
                      })
                    }
                  >
                    <option value="real">Real</option>
                    <option value="signed_out">Signed Out (Cold Visitor)</option>
                    <option value="unverified_email">Unverified Email</option>
                    <option value="verified_email">Verified Email</option>
                  </select>
                </label>

                <div className="dbg-field">
                  <span className="dbg-field-label">MFA Challenge Header (Client)</span>
                  <div className="dbg-segmented" role="group" aria-label="MFA Challenge Header">
                    <button
                      type="button"
                      className={`dbg-seg-btn ${!c.mfaPending ? "dbg-seg-btn-active" : ""}`}
                      aria-pressed={!c.mfaPending}
                      onClick={() => previewStore.updateClient({ mfaPending: undefined })}
                    >
                      Real
                    </button>
                    <button
                      type="button"
                      className={`dbg-seg-btn ${c.mfaPending ? "dbg-seg-btn-active" : ""}`}
                      aria-pressed={Boolean(c.mfaPending)}
                      onClick={() => previewStore.updateClient({ mfaPending: true })}
                    >
                      MFA Pending
                    </button>
                  </div>
                </div>

                <label className="dbg-field">
                  <span className="dbg-field-label">Didit ID Verification</span>
                  <select
                    className="dbg-select"
                    value={s.identityStatus || ""}
                    onChange={event =>
                      previewStore.updateServer({
                        identityStatus: (event.target.value ||
                          undefined) as ServerPreviewOverrides["identityStatus"]
                      })
                    }
                  >
                    <option value="">Real</option>
                    <option value="not-started">Not Started</option>
                    <option value="pending">Pending</option>
                    <option value="in-review">In Review</option>
                    <option value="verified">Verified</option>
                    <option value="declined">Declined</option>
                    <option value="expired">Expired</option>
                    <option value="revoked">Revoked</option>
                  </select>
                </label>

                <div className="dbg-inline-grid">
                  <label className="dbg-field">
                    <span className="dbg-field-label">Stripe Connect Status</span>
                    <select
                      className="dbg-select"
                      value={s.payoutStatus || ""}
                      onChange={event =>
                        previewStore.updateServer({
                          payoutStatus: (event.target.value ||
                            undefined) as ServerPreviewOverrides["payoutStatus"]
                        })
                      }
                    >
                      <option value="">Real</option>
                      <option value="not-started">Not Started</option>
                      <option value="pending">Pending</option>
                      <option value="ready">Ready</option>
                      <option value="restricted">Restricted</option>
                      <option value="disconnected">Disconnected</option>
                    </select>
                  </label>

                  <label className="dbg-field">
                    <span className="dbg-field-label">Payout Setup State</span>
                    <select
                      className="dbg-select"
                      value={s.payoutSetupState || ""}
                      onChange={event =>
                        previewStore.updateServer({
                          payoutSetupState: event.target.value || undefined
                        })
                      }
                    >
                      <option value="">Real</option>
                      <option value="incomplete">Incomplete</option>
                      <option value="pending-verification">Pending Verification</option>
                      <option value="information-required">Information Required</option>
                      <option value="ready">Ready</option>
                    </select>
                  </label>
                </div>

                <TriControl
                  label="Seller Agreement"
                  value={s.sellerAgreementSigned}
                  trueLabel="Signed"
                  falseLabel="Unsigned"
                  onChange={next => previewStore.updateServer({ sellerAgreementSigned: next })}
                />

                <TriControl
                  label="Proofline Earned"
                  value={s.prooflineEarned}
                  trueLabel="Earned"
                  falseLabel="Not Earned"
                  onChange={next => previewStore.updateServer({ prooflineEarned: next })}
                />

                <TriControl
                  label="Commercial Suspended"
                  value={s.commercialSuspended}
                  trueLabel="Suspended"
                  falseLabel="Clear"
                  onChange={next => previewStore.updateServer({ commercialSuspended: next })}
                />

                <TriControl
                  label="Market Restricted"
                  value={s.marketRestricted}
                  trueLabel="Restricted"
                  falseLabel="Clear"
                  onChange={next => previewStore.updateServer({ marketRestricted: next })}
                />

                <div className="dbg-subbox">
                  <p className="dbg-subbox-title">Granular Restrictions</p>
                  {RESTRICTION_KEYS.map(item => (
                    <TriControl
                      key={item.key}
                      label={item.label}
                      value={s.restrictions?.[item.key]}
                      trueLabel="Restricted"
                      falseLabel="Clear"
                      onChange={next => setRestriction(item.key, next)}
                    />
                  ))}
                </div>

                <label className="dbg-field">
                  <span className="dbg-field-label">Workspace Areas</span>
                  <select
                    className="dbg-select"
                    value={s.workspaceAreasMode || "real"}
                    onChange={event =>
                      previewStore.updateServer({
                        workspaceAreasMode: event.target
                          .value as ServerPreviewOverrides["workspaceAreasMode"]
                      })
                    }
                  >
                    <option value="real">Real</option>
                    <option value="empty">Day-1 Empty (0 areas)</option>
                    <option value="active_creator">Active Creator</option>
                  </select>
                </label>

                <TriControl
                  label="Onboarding Complete"
                  value={s.onboardingComplete}
                  trueLabel="Complete"
                  falseLabel="Incomplete"
                  onChange={next => previewStore.updateServer({ onboardingComplete: next })}
                />

                <div className="dbg-inline-grid">
                  <label className="dbg-field">
                    <span className="dbg-field-label">Policy Notices (Client)</span>
                    <select
                      className="dbg-select"
                      value={c.policyNotice || "real"}
                      onChange={event =>
                        previewStore.updateClient({
                          policyNotice: event.target.value as ClientPreviewOverrides["policyNotice"]
                        })
                      }
                    >
                      <option value="real">Real</option>
                      <option value="none">Hidden</option>
                      <option value="material">Material Update</option>
                      <option value="express">Express Consent</option>
                    </select>
                  </label>

                  <label className="dbg-field">
                    <span className="dbg-field-label">Analytics Banner (Client)</span>
                    <select
                      className="dbg-select"
                      value={c.analyticsConsent || "real"}
                      onChange={event =>
                        previewStore.updateClient({
                          analyticsConsent: event.target
                            .value as ClientPreviewOverrides["analyticsConsent"]
                        })
                      }
                    >
                      <option value="real">Real</option>
                      <option value="undecided">Force Undecided</option>
                    </select>
                  </label>
                </div>
              </Accordion>

              <Accordion
                id="perspective"
                title="Page Perspective"
                count={counts.perspective}
                open={openSections.perspective}
                onToggle={toggleSection}
              >
                <div className="dbg-field">
                  <span className="dbg-field-label">View Current Page As</span>
                  <div className="dbg-segmented" role="group" aria-label="View Current Page As">
                    {(
                      [
                        ["default", "Default"],
                        ["visitor", "Visitor"],
                        ["buyer_member", "Buyer"],
                        ["staff_manager", "Staff"]
                      ] as const
                    ).map(([value, label]) => {
                      const activePerspective = (s.perspective || "default") === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          className={`dbg-seg-btn ${activePerspective ? "dbg-seg-btn-active" : ""}`}
                          aria-pressed={activePerspective}
                          onClick={() => previewStore.updateServer({ perspective: value })}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="dbg-field-hint">
                    Inspect your own storefront, product, game, course, project, hub, portfolio, or
                    test request as another viewer.
                  </p>
                </div>
              </Accordion>

              <Accordion
                id="testing"
                title="Testing"
                count={counts.testing}
                open={openSections.testing}
                onToggle={toggleSection}
              >
                <label className="dbg-field">
                  <span className="dbg-field-label">Tester Merit Rank</span>
                  <select
                    className="dbg-select"
                    value={s.testingRank || ""}
                    onChange={event =>
                      previewStore.updateServer({
                        testingRank: (event.target.value ||
                          undefined) as ServerPreviewOverrides["testingRank"]
                      })
                    }
                  >
                    <option value="">Real</option>
                    <option value="probation">Unreliable (Probation)</option>
                    <option value="unproven">Unproven</option>
                    <option value="proven">Proven</option>
                    <option value="trusted">Trusted</option>
                    <option value="top_tier">Top-Tier</option>
                  </select>
                </label>

                <TriControl
                  label="Paid-Test Creator Ban"
                  value={s.paidTestingBanned}
                  trueLabel="Banned"
                  falseLabel="Clear"
                  onChange={next => previewStore.updateServer({ paidTestingBanned: next })}
                />

                <TriControl
                  label="Creator Unfair Rater Flag"
                  value={s.creatorUnfairRater}
                  trueLabel="Flagged"
                  falseLabel="Clear"
                  onChange={next => previewStore.updateServer({ creatorUnfairRater: next })}
                />

                <TriControl
                  label="Paid Testing Enabled (TESTING_PAID_ENABLED)"
                  value={s.testingPaidEnabled}
                  trueLabel="Enabled"
                  falseLabel="Disabled"
                  onChange={next => previewStore.updateServer({ testingPaidEnabled: next })}
                />
              </Accordion>

              <Accordion
                id="glint"
                title="Glint & Device"
                count={counts.glint}
                open={openSections.glint}
                onToggle={toggleSection}
              >
                <label className="dbg-field">
                  <span className="dbg-field-label">Free Play & Demo Meter</span>
                  <select
                    className="dbg-select"
                    value={s.glintMeter || ""}
                    onChange={event =>
                      previewStore.updateServer({
                        glintMeter: (event.target.value ||
                          undefined) as ServerPreviewOverrides["glintMeter"]
                      })
                    }
                  >
                    <option value="">Real</option>
                    <option value="pass">Player Pass (Unlimited)</option>
                    <option value="guest_15m">Guest (15m)</option>
                    <option value="unverified_15m">Unverified Email (15m)</option>
                    <option value="free_5h">Free (5h)</option>
                    <option value="free_low">Free Low (15m left)</option>
                    <option value="free_exhausted">Free Exhausted (0m)</option>
                    <option value="demo_15m">Demo (15m)</option>
                    <option value="demo_exhausted">Demo Exhausted (0m)</option>
                  </select>
                </label>

                <div className="dbg-inline-grid">
                  <label className="dbg-field">
                    <span className="dbg-field-label">Screen & Device</span>
                    <select
                      className="dbg-select"
                      value={s.screenMode || "real"}
                      onChange={event =>
                        previewStore.updateServer({
                          screenMode: event.target.value as ServerPreviewOverrides["screenMode"]
                        })
                      }
                    >
                      <option value="real">Real</option>
                      <option value="desktop">Desktop</option>
                      <option value="tablet">Tablet</option>
                      <option value="mobile">Mobile</option>
                      <option value="mobile_app">Mobile App</option>
                    </select>
                  </label>

                  <label className="dbg-field">
                    <span className="dbg-field-label">Touch Input (Client)</span>
                    <select
                      className="dbg-select"
                      value={c.touchEmulation || "real"}
                      onChange={event =>
                        previewStore.updateClient({
                          touchEmulation: event.target
                            .value as ClientPreviewOverrides["touchEmulation"]
                        })
                      }
                    >
                      <option value="real">Real</option>
                      <option value="coarse">Coarse (Touch)</option>
                      <option value="fine">Fine (Pointer)</option>
                    </select>
                  </label>
                </div>

                <TriControl
                  label="Glint Kids Beta"
                  value={s.kidsBeta}
                  onChange={next => previewStore.updateServer({ kidsBeta: next })}
                />

                <label className="dbg-field">
                  <span className="dbg-field-label">Glint Kids Session (Client)</span>
                  <select
                    className="dbg-select"
                    value={c.kidsSession || "real"}
                    onChange={event =>
                      previewStore.updateClient({
                        kidsSession: event.target.value as ClientPreviewOverrides["kidsSession"]
                      })
                    }
                  >
                    <option value="real">Real</option>
                    <option value="null">No Session (Cleared)</option>
                    <option value="active">Active Kids Lock</option>
                    <option value="paused">Paused Kids Lock</option>
                  </select>
                </label>

                <TriControl
                  label="Room Voice Available"
                  value={s.voiceAvailable}
                  trueLabel="Available"
                  falseLabel="Unavailable"
                  onChange={next => previewStore.updateServer({ voiceAvailable: next })}
                />
              </Accordion>

              <Accordion
                id="platform"
                title="Platform & Appearance"
                count={counts.platform}
                open={openSections.platform}
                onToggle={toggleSection}
              >
                <div className="dbg-inline-grid">
                  <label className="dbg-field">
                    <span className="dbg-field-label">Theme (Client)</span>
                    <select
                      className="dbg-select"
                      value={c.theme || "real"}
                      onChange={event =>
                        previewStore.updateClient({
                          theme: event.target.value as ClientPreviewOverrides["theme"]
                        })
                      }
                    >
                      <option value="real">Real</option>
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </label>

                  <label className="dbg-field">
                    <span className="dbg-field-label">Reduced Motion (Client)</span>
                    <select
                      className="dbg-select"
                      value={c.reducedMotion || "real"}
                      onChange={event =>
                        previewStore.updateClient({
                          reducedMotion: event.target
                            .value as ClientPreviewOverrides["reducedMotion"]
                        })
                      }
                    >
                      <option value="real">Real</option>
                      <option value="reduce">Reduce</option>
                      <option value="no-preference">No Preference</option>
                    </select>
                  </label>
                </div>

                <div className="dbg-inline-grid">
                  <label className="dbg-field">
                    <span className="dbg-field-label">Alloy Text Size (Client)</span>
                    <select
                      className="dbg-select"
                      value={c.alloyTextSize || "real"}
                      onChange={event =>
                        previewStore.updateClient({
                          alloyTextSize: event.target
                            .value as ClientPreviewOverrides["alloyTextSize"]
                        })
                      }
                    >
                      <option value="real">Real</option>
                      <option value="small">Small</option>
                      <option value="standard">Standard</option>
                      <option value="large">Large</option>
                    </select>
                  </label>

                  <label className="dbg-field">
                    <span className="dbg-field-label">Alloy Density (Client)</span>
                    <select
                      className="dbg-select"
                      value={c.alloyDensity || "real"}
                      onChange={event =>
                        previewStore.updateClient({
                          alloyDensity: event.target.value as ClientPreviewOverrides["alloyDensity"]
                        })
                      }
                    >
                      <option value="real">Real</option>
                      <option value="comfortable">Comfortable</option>
                      <option value="compact">Compact</option>
                    </select>
                  </label>
                </div>

                <div className="dbg-subbox">
                  <p className="dbg-subbox-title">Maintenance Banner</p>
                  <select
                    className="dbg-select"
                    aria-label="Maintenance Banner Level"
                    value={s.maintenance?.level || ""}
                    onChange={event => {
                      const level = event.target.value as
                        | ""
                        | "off"
                        | "info"
                        | "warning"
                        | "critical";
                      if (!level) {
                        previewStore.updateServer({ maintenance: undefined });
                      } else if (level === "off") {
                        previewStore.updateServer({ maintenance: { level: "off" } });
                      } else {
                        previewStore.updateServer({
                          maintenance: {
                            level,
                            message:
                              s.maintenance?.message ||
                              "Scheduled maintenance preview banner."
                          }
                        });
                      }
                    }}
                  >
                    <option value="">Real</option>
                    <option value="off">Off</option>
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="critical">Critical (Sticky)</option>
                  </select>
                  {s.maintenance && s.maintenance.level !== "off" && (
                    <input
                      type="text"
                      maxLength={500}
                      className="dbg-input"
                      aria-label="Maintenance Banner Copy"
                      placeholder="Maintenance banner copy"
                      value={s.maintenance.message || ""}
                      onChange={event =>
                        previewStore.updateServer({
                          maintenance: {
                            level: s.maintenance!.level,
                            message: event.target.value
                          }
                        })
                      }
                    />
                  )}
                </div>

                <TriControl
                  label="Registration Open"
                  value={s.registrationOpen}
                  trueLabel="Open"
                  falseLabel="Closed"
                  onChange={next => previewStore.updateServer({ registrationOpen: next })}
                />

                <TriControl
                  label="Feature: partner-tools"
                  value={s.partnerToolsEnabled}
                  onChange={next => previewStore.updateServer({ partnerToolsEnabled: next })}
                />

                <TriControl
                  label="Feature: creator-partnerships"
                  value={s.creatorPartnershipsEnabled}
                  onChange={next => previewStore.updateServer({ creatorPartnershipsEnabled: next })}
                />

                <label className="dbg-field">
                  <span className="dbg-field-label">Payments Mode (PAYMENTS_MODE)</span>
                  <select
                    className="dbg-select"
                    value={s.paymentsMode || ""}
                    onChange={event =>
                      previewStore.updateServer({
                        paymentsMode: (event.target.value ||
                          undefined) as ServerPreviewOverrides["paymentsMode"]
                      })
                    }
                  >
                    <option value="">Real</option>
                    <option value="disabled">Disabled</option>
                    <option value="test">Test</option>
                    <option value="live">Live</option>
                  </select>
                </label>

                <TriControl
                  label="Marketplace Paid Enabled"
                  value={s.marketplacePaidEnabled}
                  trueLabel="Enabled"
                  falseLabel="Disabled"
                  onChange={next => previewStore.updateServer({ marketplacePaidEnabled: next })}
                />

                <TriControl
                  label="Turnstile Signup Check"
                  value={s.turnstileEnabled}
                  trueLabel="Enabled"
                  falseLabel="Disabled"
                  onChange={next => previewStore.updateServer({ turnstileEnabled: next })}
                />
              </Accordion>
            </div>
          </div>

          <footer className="dbg-footer">
            <div className="dbg-sync-row">
              <label className="dbg-sync-label">
                <input
                  type="checkbox"
                  checked={snapshot.crossAppSync}
                  onChange={event => previewStore.setCrossAppSync(event.target.checked)}
                />
                <span>Follow across Foundry / Alloy / Glint</span>
              </label>
              <span className="dbg-sync-status">
                {snapshot.crossAppSync
                  ? snapshot.syncStatus === "syncing"
                    ? "Syncing..."
                    : "Synced (2h)"
                  : "Tab-local"}
              </span>
            </div>
            {snapshot.syncError && <p className="dbg-sync-error">{snapshot.syncError}</p>}
            <div className="dbg-footer-actions">
              <button
                type="button"
                className="dbg-footer-btn"
                onClick={() => void copyStateJson()}
              >
                {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                <span>{copied ? "Copied JSON" : "Copy State Diff JSON"}</span>
              </button>
              <button
                type="button"
                className="dbg-footer-btn dbg-footer-btn-primary"
                onClick={() => previewStore.reset()}
              >
                Reset to Real
              </button>
            </div>
          </footer>
        </aside>
      )}
    </>
  );
}
