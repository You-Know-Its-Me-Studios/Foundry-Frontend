import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell, formatMoneyCents } from "./CreatorShell";
import {
  createCreatorKit,
  getCreatorKit,
  listCreatorKits,
  type CreatorKitDetail,
  type CreatorKitSummary,
} from "./api";

export function StyleKitDirectoryPage() {
  const { data } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<CreatorKitSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    slug: "",
    title: "",
    category: "Lighting & shaders",
    version: "v1.0",
    creatorRole: "Lighting art director · sole author of this kit",
    tagline: "",
    soloDollars: "84",
    studioDollars: "340",
    companyDollars: "1200",
  });

  useEffect(() => {
    listCreatorKits()
      .then((res) => setItems(res.items))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load kits."))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await createCreatorKit({
        slug: form.slug,
        title: form.title,
        category: form.category,
        version: form.version,
        creatorRole: form.creatorRole,
        tagline: form.tagline,
        showcaseFrames: [
          { label: "01 · Outpost, 17:40", engine: "Unreal Engine 5.4", imageUrl: null },
          { label: "02 · Harbor", engine: "Unity 6", imageUrl: null },
          { label: "03 · Interior", engine: "Godot 4.3", imageUrl: null },
          { label: "04 · Ramp study", engine: "Blender 4.2", imageUrl: null },
        ],
        pipelineStages: [
          {
            step: 1,
            title: "Sun rig",
            description: "Matched elevation presets with synchronized sky and fog.",
            artifactLabel: "SunRig · 6 presets",
          },
          {
            step: 2,
            title: "Three-tone ramp",
            description: "Editable material function snapping light, mid, and shadow.",
            artifactLabel: "RampMaterial · 12 instances",
          },
          {
            step: 3,
            title: "Shadow tint",
            description: "Post-process pass that shifts shadows without lifting blacks.",
            artifactLabel: "PP_ShadowTint",
          },
          {
            step: 4,
            title: "Look check agent",
            description: "Workflow rulebook that checks frames against your look bible.",
            artifactLabel: "lookcheck.workflow · agent",
          },
        ],
        alsoInBox: [
          { label: "Look bible", detail: "Complete ruleset with do and don't frames (PDF)." },
          { label: "Sample scene", detail: "Editable starter scene wired with every stage." },
          { label: "Updates", detail: "Every minor release included with a changelog." },
        ],
        compatibility: [
          {
            engine: "Unreal Engine",
            version: "5.4 and later",
            support: "native",
            shipsWith: "Material functions, sun rig blueprint, post-process volume",
          },
          {
            engine: "Unity",
            version: "6, URP",
            support: "native",
            shipsWith: "Shader Graph subgraphs, rig prefab, volume profile",
          },
          {
            engine: "Godot",
            version: "4.3 and later",
            support: "port",
            shipsWith: "Visual shaders and compositor pass",
          },
          {
            engine: "Blender",
            version: "4.2 and later",
            support: "lookdev",
            shipsWith: "EEVEE node groups and compositor setup",
          },
        ],
        licenses: [
          {
            tier: "solo",
            label: "Solo",
            seatsLabel: "1 seat, unlimited projects",
            priceCents: Math.round(Number(form.soloDollars) * 100),
          },
          {
            tier: "studio",
            label: "Studio",
            seatsLabel: "Up to 10 seats, one studio",
            priceCents: Math.round(Number(form.studioDollars) * 100),
          },
          {
            tier: "company",
            label: "Company",
            seatsLabel: "Unlimited seats, one company",
            priceCents: Math.round(Number(form.companyDollars) * 100),
          },
        ],
        plainLicense: {
          can: [
            "Use it in unlimited commercial games, films, and renders.",
            "Edit every source file to fit your production.",
            "Ship your work with no royalties and no required credit.",
            "Keep the version you bought for good.",
          ],
          cant: [
            "Resell, share, or re-upload the kit or its source files.",
            "Train or fine-tune an AI model on the kit, its look bible, or its sample frames.",
            "Publish a derived kit without the creator's written sign-off.",
          ],
          creatorKeeps: [
            "Full ownership of the kit and its name.",
            "Direct payout minus the transparent Foundry platform fee.",
            "The right to withdraw from future sale while existing licenses stay valid.",
          ],
        },
      });
      navigate(`/kits/${encodeURIComponent(res.kit.slug)}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not publish kit.");
    }
  }

  return (
    <CreatorShell
      surface="kits"
      register="editorial"
      rightSlot={
        data.session.profileId ? (
          <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? "Close" : "Sell a kit"}
          </button>
        ) : null
      }
    >
      <div className="cp-container">
        <div className="cp-header-row">
          <div>
            <div className="cp-kicker">STYLE KITS &amp; PIPELINES</div>
            <h1 className="cp-display cp-display-xl">Style Kits &amp; Pipelines</h1>
            <p className="cp-muted" style={{ margin: "4px 0 0", maxWidth: 640, fontSize: 13.5 }}>
              Creator-owned art pipelines, shader rigs, and workflow kits. Every listing includes Package X-Ray
              inspection, plain licensing, and payout splits.
            </p>
          </div>
          {data.session.profileId && (
            <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate((v) => !v)}>
              {showCreate ? "Cancel" : "Sell a kit"}
            </button>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && (
          <form className="cp-card cp-card-accent" style={{ marginBottom: 20 }} onSubmit={handleCreate}>
            <h2 className="cp-display cp-display-md" style={{ marginBottom: 12 }}>
              Publish a Creator Pipeline &amp; Style Kit
            </h2>
            <div className="cp-form-grid">
              <div className="cp-field">
                <label className="cp-label">Kit slug</label>
                <input
                  className="cp-input"
                  required
                  placeholder="low-sun"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Kit title</label>
                <input
                  className="cp-input"
                  required
                  placeholder="Low Sun"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Category</label>
                <input
                  className="cp-input"
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Solo price (USD)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={0}
                  value={form.soloDollars}
                  onChange={(e) => setForm({ ...form, soloDollars: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Studio price (USD)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={0}
                  value={form.studioDollars}
                  onChange={(e) => setForm({ ...form, studioDollars: e.target.value })}
                />
              </div>
              <div className="cp-field">
                <label className="cp-label">Company price (USD)</label>
                <input
                  className="cp-input"
                  type="number"
                  min={0}
                  value={form.companyDollars}
                  onChange={(e) => setForm({ ...form, companyDollars: e.target.value })}
                />
              </div>
            </div>
            <div className="cp-field">
              <label className="cp-label">Summary</label>
              <textarea
                className="cp-textarea"
                required
                placeholder="A full late-afternoon lighting pipeline you can re-run on any scene."
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              />
            </div>
            <button type="submit" className="cp-btn cp-btn-primary">
              Publish kit listing
            </button>
          </form>
        )}

        {loading ? (
          <p className="cp-muted">Loading style kits…</p>
        ) : items.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No style kits published yet.
            </span>
            {data.session.profileId ? (
              <button type="button" className="cp-btn cp-btn-primary cp-btn-sm" onClick={() => setShowCreate(true)}>
                Sell a kit
              </button>
            ) : (
              <Link to="/sign-in" className="cp-btn cp-btn-sm">
                Sign in to sell a kit
              </Link>
            )}
          </div>
        ) : (
          <div className="cp-grid-cards">
            {items.map((kit) => (
              <Link key={kit.id} to={`/kits/${encodeURIComponent(kit.slug)}`} className="cp-card cp-pillar-card">
                <div className="cp-stack-sm">
                  <div className="cp-row-between">
                    <span className="cp-kicker">{kit.category}</span>
                    <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                      {kit.listingCode} · {kit.version}
                    </span>
                  </div>
                  <h2 className="cp-display cp-display-md">{kit.title}</h2>
                  <p className="cp-muted" style={{ margin: 0, fontSize: 13 }}>
                    {kit.tagline}
                  </p>
                  <div className="cp-row">
                    <span className="cp-tag">{kit.pipelineStages.length} pipeline stages</span>
                    <span className="cp-tag">{kit.compatibility.length} engines</span>
                  </div>
                </div>
                <div className="cp-row-between" style={{ paddingTop: 10, borderTop: "1px solid var(--cp-border)" }}>
                  <strong className="cp-mono">From {formatMoneyCents(kit.startingPriceCents)}</strong>
                  <span className="cp-link-accent">Inspect kit &rarr;</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CreatorShell>
  );
}

export function StyleKitDetailPage() {
  const { slug = "" } = useParams();
  const [detail, setDetail] = useState<CreatorKitDetail | null>(null);
  const [selectedTier, setSelectedTier] = useState<"solo" | "studio" | "company">("solo");
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!slug) return;
    getCreatorKit(slug)
      .then((res) => {
        setDetail(res);
        setSelectedTier(res.licensesWithNet[0]?.tier ?? "solo");
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load kit."));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const kit = detail?.kit;
  const activeLicense =
    detail?.licensesWithNet.find((l) => l.tier === selectedTier) ?? detail?.licensesWithNet[0] ?? null;
  const frames = kit?.showcaseFrames ?? [];
  const activeFrame = frames[activeFrameIdx] ?? frames[0] ?? null;

  return (
    <CreatorShell surface="kits" register="editorial">
      <div className="cp-container">
        {error && <div className="cp-error">{error}</div>}
        {!detail || !kit ? (
          <p className="cp-muted">Loading style kit…</p>
        ) : (
          <div className="cp-stack" style={{ gap: 22 }}>
            {/* Top Meta + Editorial Header */}
            <div>
              <div className="cp-row-between" style={{ marginBottom: 10 }}>
                <Link to="/kits" className="cp-back-link">
                  &larr; KITS / {kit.category.toUpperCase()} / {kit.title.toUpperCase()}
                </Link>
                <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                  LISTING {kit.listingCode} · {kit.version} · UPDATED{" "}
                  {new Date(kit.updatedAt)
                    .toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })
                    .toUpperCase()}
                </span>
              </div>

              <div className="cp-grid-2">
                {/* Showcase Gallery */}
                <div className="cp-stack">
                  <div>
                    <div className="cp-kicker" style={{ color: "var(--cp-accent-text)", marginBottom: 4 }}>
                      {kit.category.toUpperCase()}
                    </div>
                    <h1 className="cp-display cp-display-xl">{kit.title}</h1>
                    <p className="cp-muted" style={{ fontSize: 14.5, lineHeight: 1.55, margin: "6px 0 0" }}>
                      {kit.tagline}
                    </p>
                  </div>

                  <div className="cp-card cp-card-flush">
                    <div
                      className="cp-showcase-stage"
                      style={
                        activeFrame?.imageUrl
                          ? { background: `center / cover url(${activeFrame.imageUrl})` }
                          : undefined
                      }
                    >
                      <div className="cp-row-between">
                        <span className="cp-showcase-badge">
                          {activeFrame ? activeFrame.engine : "Multi-engine source"}
                        </span>
                        <span className="cp-showcase-badge">{kit.version}</span>
                      </div>
                      {!activeFrame?.imageUrl && (
                        <div style={{ textAlign: "center", padding: "20px 12px" }}>
                          <div className="cp-kicker">RAW ENGINE FRAME</div>
                          <div className="cp-display cp-display-lg" style={{ marginTop: 4 }}>
                            {activeFrame ? activeFrame.label : kit.title}
                          </div>
                        </div>
                      )}
                      <span className="cp-showcase-badge">
                        {activeFrame ? `${activeFrame.label} · ${activeFrame.engine}` : "Editable source files"}
                      </span>
                    </div>
                    {frames.length > 1 && (
                      <div className="cp-row" style={{ padding: 10, background: "var(--cp-surface-2)", borderTop: "1px solid var(--cp-border)" }}>
                        {frames.map((frame, idx) => (
                          <button
                            key={frame.label}
                            type="button"
                            className={`cp-btn cp-btn-sm ${idx === activeFrameIdx ? "cp-btn-primary" : ""}`}
                            onClick={() => setActiveFrameIdx(idx)}
                          >
                            {frame.engine}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Rail: Creator + License Selector + Transparent Fee & Payout Split */}
                <div className="cp-stack">
                  <div className="cp-card">
                    <div className="cp-row-between">
                      <div>
                        <strong style={{ fontSize: 15 }}>{detail.creator.name}</strong>
                        <div className="cp-muted" style={{ fontSize: 12.5 }}>
                          {kit.creatorRole}
                        </div>
                      </div>
                      <span className={`cp-pill ${detail.provenance.verifiedCreatorOwned ? "cp-pill-success" : ""}`}>
                        {detail.provenance.verifiedCreatorOwned ? "Verified creator-owned" : "Creator authored"}
                      </span>
                    </div>
                  </div>

                  {activeLicense && (
                    <section className="cp-card cp-card-accent">
                      <div className="cp-kicker" style={{ marginBottom: 10 }}>
                        CHOOSE A LICENSE
                      </div>
                      <div className="cp-stack-sm" style={{ marginBottom: 14 }}>
                        {detail.licensesWithNet.map((lic) => (
                          <button
                            key={lic.tier}
                            type="button"
                            className={`cp-license-option ${selectedTier === lic.tier ? "is-selected" : ""}`}
                            onClick={() => setSelectedTier(lic.tier)}
                          >
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{lic.label}</div>
                              <div style={{ fontSize: 12, opacity: 0.82 }}>{lic.seatsLabel}</div>
                            </div>
                            <strong className="cp-mono" style={{ fontSize: 16 }}>
                              {formatMoneyCents(lic.priceCents)}
                            </strong>
                          </button>
                        ))}
                      </div>

                      {detail.checkoutHref ? (
                        <Link
                          to={detail.checkoutHref}
                          className="cp-btn cp-btn-primary"
                          style={{ width: "100%", justifyContent: "space-between", padding: "11px 14px" }}
                        >
                          <span>Buy {activeLicense.label} license</span>
                          <span className="cp-mono">{formatMoneyCents(activeLicense.priceCents)}</span>
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="cp-btn cp-btn-primary"
                          style={{ width: "100%", justifyContent: "space-between", padding: "11px 14px" }}
                          disabled
                        >
                          <span>Attach Marketplace product to enable checkout</span>
                          <span className="cp-mono">{formatMoneyCents(activeLicense.priceCents)}</span>
                        </button>
                      )}

                      {/* Transparent Fee & Payout Split Bar + Rows */}
                      <div className="cp-split-bar" aria-label="Payout split">
                        <div className="cp-split-creator" style={{ width: `${activeLicense.creatorSharePct}%` }} />
                        <div className="cp-split-fee" style={{ width: `${100 - activeLicense.creatorSharePct}%` }} />
                      </div>
                      <div className="cp-fee-rows" aria-label="Fee and payout breakdown">
                        <div className="cp-fee-row">
                          <span className="cp-muted">License total</span>
                          <strong className="cp-mono">{formatMoneyCents(activeLicense.priceCents)}</strong>
                        </div>
                        <div className="cp-fee-row">
                          <span>
                            <strong>{detail.creator.name} receives</strong>{" "}
                            <span className="cp-mono cp-muted">({activeLicense.creatorSharePct}%)</span>
                          </span>
                          <strong className="cp-mono">{formatMoneyCents(activeLicense.creatorReceivesCents)}</strong>
                        </div>
                        <div className="cp-fee-row">
                          <span className="cp-muted">
                            Foundry platform fee ({(activeLicense.commissionBps / 100).toFixed(0)}%)
                          </span>
                          <span className="cp-mono cp-muted">{formatMoneyCents(activeLicense.foundryFeeCents)}</span>
                        </div>
                      </div>
                    </section>
                  )}
                </div>
              </div>
            </div>

            {/* Package X-Ray Inspection Breakdown */}
            <section className="cp-card cp-card-flush" aria-label="Package X-Ray">
              <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--cp-border)", background: "var(--cp-surface-2)" }}>
                <div className="cp-row-between">
                  <div>
                    <div className="cp-kicker">PACKAGE X-RAY · SOURCE MANIFEST</div>
                    <h2 className="cp-display cp-display-lg" style={{ marginTop: 2 }}>
                      What ships inside {kit.title}
                    </h2>
                  </div>
                  <div className="cp-row">
                    <span className="cp-tag">{kit.pipelineStages.length} pipeline stages</span>
                    <span className="cp-tag">{kit.alsoInBox.length} box artifacts</span>
                    <span className="cp-tag">{kit.compatibility.length} engines</span>
                  </div>
                </div>
              </div>

              <div className="cp-table-wrap">
                <table className="cp-table">
                  <thead>
                    <tr>
                      <th>Step / Slot</th>
                      <th>Component</th>
                      <th>Artifact / Deliverable</th>
                      <th>Specification</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kit.pipelineStages.map((stage) => (
                      <tr key={`stage-${stage.step}`}>
                        <td className="cp-mono">
                          <span className="cp-stage-num">{String(stage.step).padStart(2, "0")}</span>
                        </td>
                        <td>
                          <strong>{stage.title}</strong>
                        </td>
                        <td className="cp-mono">{stage.artifactLabel}</td>
                        <td className="cp-muted">{stage.description}</td>
                      </tr>
                    ))}
                    {kit.alsoInBox.map((extra) => (
                      <tr key={`box-${extra.label}`}>
                        <td className="cp-mono cp-subtle">EXTRA</td>
                        <td>
                          <strong>{extra.label}</strong>
                        </td>
                        <td className="cp-mono">Included in download</td>
                        <td className="cp-muted">{extra.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Pipeline Visual Cards */}
            <section>
              <div className="cp-row-between" style={{ marginBottom: 12 }}>
                <h2 className="cp-display cp-display-md">Pipeline stages</h2>
                <span className="cp-muted" style={{ fontSize: 13 }}>
                  {kit.pipelineStages.length} stages, shipped as editable source files.
                </span>
              </div>
              <div className="cp-stage-grid">
                {kit.pipelineStages.map((stage) => (
                  <div key={stage.step} className="cp-stage-card">
                    <span className="cp-stage-num">{String(stage.step).padStart(2, "0")}</span>
                    <strong style={{ fontSize: 15 }}>{stage.title}</strong>
                    <p className="cp-muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.5, flex: 1 }}>
                      {stage.description}
                    </p>
                    <div
                      className="cp-mono cp-subtle"
                      style={{ fontSize: 11.5, paddingTop: 8, borderTop: "1px solid var(--cp-border)" }}
                    >
                      {stage.artifactLabel}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Compatibility + Light/Dark Compliant Provenance Record */}
            <section className="cp-grid-2">
              <div className="cp-card cp-card-flush">
                <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--cp-border)", background: "var(--cp-surface-2)" }}>
                  <div className="cp-kicker">ENGINE MATRIX</div>
                  <h2 className="cp-display cp-display-md" style={{ marginTop: 2 }}>
                    Works with
                  </h2>
                </div>
                <div className="cp-table-wrap">
                  <table className="cp-table">
                    <thead>
                      <tr>
                        <th>Engine or tool</th>
                        <th>Version</th>
                        <th>Support</th>
                        <th>What ships for it</th>
                      </tr>
                    </thead>
                    <tbody>
                      {kit.compatibility.map((row) => (
                        <tr key={`${row.engine}:${row.version}`}>
                          <td>
                            <strong>{row.engine}</strong>
                          </td>
                          <td className="cp-mono">{row.version}</td>
                          <td>
                            <span className={`cp-pill ${row.support === "native" ? "cp-pill-success" : ""}`}>
                              {row.support.toUpperCase()}
                            </span>
                          </td>
                          <td className="cp-muted">{row.shipsWith}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <aside className="cp-card-recessed">
                <div className="cp-row-between" style={{ marginBottom: 8 }}>
                  <span className="cp-kicker">PROVENANCE RECORD</span>
                  <span className={`cp-pill ${detail.provenance.verifiedCreatorOwned ? "cp-pill-success" : ""}`}>
                    {detail.provenance.verifiedCreatorOwned ? "VERIFIED" : "RECORDED"}
                  </span>
                </div>
                <h3 className="cp-display cp-display-md" style={{ margin: "0 0 12px" }}>
                  {detail.provenance.verifiedCreatorOwned ? "Verified creator-owned" : "Creator provenance record"}
                </h3>
                <div className="cp-fee-rows" style={{ borderTopColor: "var(--cp-border-strong)" }}>
                  <div className="cp-fee-row">
                    <span className="cp-muted">Author</span>
                    <strong>{detail.creator.name}</strong>
                  </div>
                  <div className="cp-fee-row">
                    <span className="cp-muted">Identity check</span>
                    <span className="cp-mono">
                      {detail.provenance.identityConfirmed ? "Verified" : "Pending"}
                    </span>
                  </div>
                  <div className="cp-fee-row">
                    <span className="cp-muted">Payout account</span>
                    <span className="cp-mono">
                      {detail.provenance.payoutAccountConfirmed ? "Active" : "Pending"}
                    </span>
                  </div>
                  <div className="cp-fee-row">
                    <span className="cp-muted">Date mark</span>
                    <span className="cp-mono">{detail.provenance.verifiedYear}</span>
                  </div>
                </div>
                <p className="cp-muted" style={{ margin: "12px 0 0", fontSize: 13, lineHeight: 1.5 }}>
                  {detail.provenance.statement}
                </p>
              </aside>
            </section>

            {/* The License, In Plain Words */}
            <section className="cp-card">
              <h2 className="cp-display cp-display-lg" style={{ marginBottom: 14 }}>
                The license, in plain words
              </h2>
              <div className="cp-license-cols">
                <div>
                  <div className="cp-kicker" style={{ marginBottom: 10 }}>
                    YOU CAN
                  </div>
                  <div className="cp-stack-sm">
                    {kit.plainLicense.can.map((line) => (
                      <div key={line} style={{ fontSize: 13 }}>
                        ✓ {line}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="cp-kicker" style={{ marginBottom: 10 }}>
                    YOU CAN&apos;T
                  </div>
                  <div className="cp-stack-sm">
                    {kit.plainLicense.cant.map((line) => (
                      <div key={line} style={{ fontSize: 13 }}>
                        ✕ {line}
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="cp-kicker" style={{ marginBottom: 10 }}>
                    {detail.creator.name.toUpperCase()} KEEPS
                  </div>
                  <div className="cp-stack-sm">
                    {kit.plainLicense.creatorKeeps.map((line) => (
                      <div key={line} style={{ fontSize: 13 }}>
                        ■ {line}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </CreatorShell>
  );
}
