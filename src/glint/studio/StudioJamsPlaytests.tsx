import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../../app/state";
import { foundryUrl, glintPath } from "../../domain/origins";
import { request } from "../../services/api";
import {
  JoinedPlaytestsList,
  PlaytestFeedbackPanel,
  type PlaytestVault,
  type PlaytestsResponse,
} from "../playtests";
import { Section, StudioSignedOut } from "./shared";
import "../../styles/toolkit-primitives.css";

const JAM_ACCENTS = [
  { hex: "#a3e635", label: "Lime" },
  { hex: "#6366f1", label: "Indigo" },
  { hex: "#0ea5e9", label: "Sky" },
  { hex: "#f59e0b", label: "Amber" },
  { hex: "#ec4899", label: "Pink" },
  { hex: "#10b981", label: "Emerald" }
] as const;

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function normalizeSlugInput(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 48);
}

function formatScheduledStart(localDateTime: string) {
  if (!localDateTime) return "Starts immediately on publish";
  const parsed = new Date(localDateTime);
  if (Number.isNaN(parsed.getTime())) return "Invalid start date";
  return `Starts ${parsed.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  })}`;
}

export function StudioPlaytestsPage() {
  const { account, toast } = useApp();
  const [vaults, setVaults] = useState<PlaytestVault[]>([]);
  const [joinedVaults, setJoinedVaults] = useState<PlaytestVault[]>([]);
  const [recentJoinedId, setRecentJoinedId] = useState<string | null>(null);
  const [expandedOwnedId, setExpandedOwnedId] = useState<string | null>(null);
  const [games, setGames] = useState<{ id: string; title: string; state: string }[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [vaultForm, setVaultForm] = useState({
    title: "",
    versionLabel: "0.1.0-alpha",
    buildKind: "glint" as "glint" | "desktop",
    gameId: "",
    kanbanProjectId: ""
  });
  const [redeemCode, setRedeemCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [redeemError, setRedeemError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const accountEmail = account?.email || "";

  const loadPlaytests = useCallback(() => {
    if (!accountEmail) return Promise.resolve();
    return request<PlaytestsResponse>("/glint/playtests")
      .then(r => {
        setVaults(r.owned || []);
        setJoinedVaults(r.joined || []);
      })
      .catch(() => undefined);
  }, [accountEmail]);

  useEffect(() => {
    if (!accountEmail) return;
    void loadPlaytests();
    request<{
      games?: { id: string; title: string; state: string }[];
      projects?: { id: string; name: string }[];
    }>("/member-tools/toolkit-context")
      .then(ctx => {
        setGames(ctx.games || []);
        setProjects(ctx.projects || []);
      })
      .catch(() => undefined);
  }, [accountEmail, loadPlaytests]);

  if (!account) return <StudioSignedOut />;

  return (
    <div className="glint-page studio-sheet">
      <header className="studio-head">
        <div className="studio-head-copy">
          <h1>Playtests</h1>
          <p className="glint-muted">
            Share gated alpha invite keys for your Glint browser builds or standalone desktop
            builds, and route tester bug reports straight onto your Alloy Kanban board.
          </p>
        </div>
        <a className="glint-button" href={foundryUrl("/pricing?feature=private-playtests")}>
          Plans &amp; Game Dev Pack
        </a>
      </header>

      <div className="studio-entries">
        <Section title="Create Private Playtest Vault" id="create-playtest">
          <div className="toolkit-grid-2">
            <label className="glint-field">
              <span>Playtest title</span>
              <input
                value={vaultForm.title}
                onChange={e => setVaultForm(v => ({ ...v, title: e.target.value }))}
                placeholder="Combat Alpha Build"
              />
            </label>
            <label className="glint-field">
              <span>Version</span>
              <input
                value={vaultForm.versionLabel}
                onChange={e => setVaultForm(v => ({ ...v, versionLabel: e.target.value }))}
              />
            </label>
            <label className="glint-select">
              <span>Build type</span>
              <select
                value={vaultForm.buildKind}
                onChange={e =>
                  setVaultForm(v => ({ ...v, buildKind: e.target.value as "glint" | "desktop" }))
                }
              >
                <option value="glint">Glint Browser Build</option>
                <option value="desktop">Standalone / Desktop Build</option>
              </select>
            </label>
            <label className="glint-select">
              <span>Linked Foundry Project (auto Kanban cards)</span>
              <select
                value={vaultForm.kanbanProjectId}
                onChange={e => setVaultForm(v => ({ ...v, kanbanProjectId: e.target.value }))}
              >
                <option value="">No linked Kanban board</option>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            {vaultForm.buildKind === "glint" && (
              <label className="glint-select">
                <span>Glint browser game (optional)</span>
                <select
                  value={vaultForm.gameId}
                  onChange={e => setVaultForm(v => ({ ...v, gameId: e.target.value }))}
                >
                  <option value="">Select a Glint game...</option>
                  {games.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.state})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {error && (
            <p className="glint-form-error" role="alert">
              {error}
            </p>
          )}

          <div className="glint-actions" style={{ marginTop: 12 }}>
            <button
              type="button"
              className="glint-button glint-button-accent"
              disabled={busy || vaultForm.title.trim().length < 3}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  const created = await request<PlaytestVault>("/glint/playtests", "POST", {
                    title: vaultForm.title.trim(),
                    versionLabel: vaultForm.versionLabel.trim(),
                    buildKind: vaultForm.buildKind,
                    ...(vaultForm.gameId ? { gameId: vaultForm.gameId } : {}),
                    ...(vaultForm.kanbanProjectId
                      ? { kanbanProjectId: vaultForm.kanbanProjectId }
                      : {}),
                    initialKeyCount: 5,
                    keyMaxUses: 1
                  });
                  setVaults(prev => [created, ...prev]);
                  setVaultForm(v => ({ ...v, title: "" }));
                  toast?.("Playtest vault created with 5 invite keys!");
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Could not create playtest vault.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Create Private Playtest Vault
            </button>
          </div>
        </Section>

        <Section title="Redeem Playtest Invite Code" id="redeem-playtest">
          <div className="glint-actions">
            <label className="glint-field" style={{ maxWidth: 280 }}>
              <span>Invite code</span>
              <input
                placeholder="PLAY-XXXX-XXXX-XXXX"
                value={redeemCode}
                onChange={e => {
                  setRedeemCode(e.target.value);
                  if (redeemError) setRedeemError("");
                }}
              />
            </label>
            <button
              type="button"
              className="glint-button"
              disabled={busy || redeemCode.trim().length < 6}
              onClick={async () => {
                setBusy(true);
                setRedeemError("");
                try {
                  const res = await request<{ vaultId?: string; title: string }>(
                    "/glint/playtests/redeem",
                    "POST",
                    {
                      code: redeemCode.trim()
                    }
                  );
                  setRedeemCode("");
                  if (res.vaultId) setRecentJoinedId(res.vaultId);
                  toast?.(`Unlocked playtest: ${res.title}`);
                  await loadPlaytests();
                } catch (err) {
                  setRedeemError(err instanceof Error ? err.message : "Could not redeem code.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Redeem Code
            </button>
          </div>
          {redeemError && (
            <p className="glint-form-error" role="alert" style={{ marginTop: 10 }}>
              {redeemError}
            </p>
          )}
        </Section>

        {joinedVaults.length > 0 && (
          <Section title={`Joined Playtests (${joinedVaults.length})`} id="joined-playtests">
            <JoinedPlaytestsList vaults={joinedVaults} defaultExpandedId={recentJoinedId} />
          </Section>
        )}

        {vaults.length > 0 && (
          <Section title={`Active Playtest Vaults (${vaults.length})`} id="vault-list">
            <div className="toolkit-list">
              {vaults.map(v => {
                const keys = v.keys || [];
                const testers = v.redeemedProfileIds?.length || 0;
                const showingFeedback = expandedOwnedId === v.id;
                return (
                  <div key={v.id} className="toolkit-card" style={{ gap: 12 }}>
                    <div className="toolkit-row" style={{ padding: 0, border: 0 }}>
                      <div className="toolkit-row-main">
                        <strong>{v.title}</strong> ({v.versionLabel}) · {testers} tester(s)
                        {keys.length > 0 && (
                          <div className="glint-muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                            Invite keys: {keys.slice(0, 5).map(k => k.code).join(" · ")}
                          </div>
                        )}
                      </div>
                      <div className="glint-actions">
                        <button
                          type="button"
                          className="glint-button glint-button-small"
                          aria-expanded={showingFeedback}
                          onClick={() =>
                            setExpandedOwnedId(current => (current === v.id ? null : v.id))
                          }
                        >
                          {showingFeedback ? "Hide Feedback" : "Feedback"}
                        </button>
                        {keys[0] && (
                          <button
                            type="button"
                            className="glint-button glint-button-small"
                            onClick={() => {
                              void navigator.clipboard
                                ?.writeText(keys.map(k => k.code).join("\n"))
                                .then(() => {
                                  setCopiedId(v.id);
                                  window.setTimeout(() => setCopiedId(null), 1800);
                                });
                            }}
                          >
                            {copiedId === v.id ? "Copied" : "Copy Keys"}
                          </button>
                        )}
                      </div>
                    </div>
                    {showingFeedback && <PlaytestFeedbackPanel vault={v} />}
                  </div>
                );
              })}
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}

export function StudioJamsPage() {
  const { account, toast } = useApp();
  const [jamSlugManual, setJamSlugManual] = useState(false);
  const [jamDurationDays, setJamDurationDays] = useState<2 | 7 | 14>(7);
  const [jamForm, setJamForm] = useState({
    title: "",
    slug: "",
    theme: "",
    description: "",
    rules: "",
    startsAt: "",
    badgeTitle: "",
    accentColor: "#a3e635"
  });
  const [existingJams, setExistingJams] = useState<
    {
      id: string;
      slug: string;
      title: string;
      theme: string;
      accentColor: string;
      submissionCount?: number;
    }[]
  >([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!account) return;
    request<{ items: typeof existingJams }>("/glint/jams")
      .then(r => setExistingJams(r.items || []))
      .catch(() => undefined);
  }, [account]);

  if (!account) return <StudioSignedOut />;

  return (
    <div className="glint-page studio-sheet">
      <header className="studio-head">
        <div className="studio-head-copy">
          <h1>Game Jams</h1>
          <p className="glint-muted">
            Host branded browser game jams on Glint with instant playable galleries, voting, and
            participant profile badges.
          </p>
        </div>
        <Link className="glint-button" to={glintPath("/jams")}>
          Browse Public Jams
        </Link>
      </header>

      <div className="studio-toolkit-root">
        <div className="toolkit-split">
          <section className="toolkit-card">
            <div className="toolkit-card-head">
              <div>
                <h2>Host a Branded Glint Game Jam</h2>
                <p className="toolkit-card-sub">
                  Included unlimited on Studio, 1 free per quarter on Creator / Game Dev Pack, or
                  via a Game Jam Host Pass.
                </p>
              </div>
              <a className="glint-link-button" href={foundryUrl("/pricing?tab=passes")}>
                Jam Passes
              </a>
            </div>

            <label className="glint-field">
              <span>Jam title</span>
              <input
                value={jamForm.title}
                onChange={e => {
                  const title = e.target.value;
                  if (error) setError("");
                  setJamForm(f => ({
                    ...f,
                    title,
                    ...(!jamSlugManual ? { slug: slugify(title) } : {})
                  }));
                }}
                placeholder="Winter Browser Jam 2026"
              />
            </label>

            <div className="toolkit-grid-2">
              <label className="glint-field">
                <span>Theme (optional)</span>
                <input
                  value={jamForm.theme}
                  onChange={e => {
                    if (error) setError("");
                    setJamForm(f => ({ ...f, theme: e.target.value }));
                  }}
                  placeholder="One Room, Endless Loops"
                />
                <small className="glint-muted">Leave blank for an open theme.</small>
              </label>
              <div className="glint-field">
                <span>Submission window</span>
                <div className="glint-actions">
                  {([2, 7, 14] as const).map(days => (
                    <button
                      key={days}
                      type="button"
                      className={
                        jamDurationDays === days
                          ? "glint-button glint-button-accent glint-button-small"
                          : "glint-button glint-button-small"
                      }
                      aria-pressed={jamDurationDays === days}
                      onClick={() => setJamDurationDays(days)}
                    >
                      {days === 2 ? "48h Weekend" : `${days} Days`}
                    </button>
                  ))}
                </div>
                <small className="glint-muted">
                  Community voting runs for 7 days after submissions close.
                </small>
              </div>
            </div>

            <label className="glint-field">
              <span>Description (optional)</span>
              <textarea
                rows={3}
                value={jamForm.description}
                onChange={e => {
                  if (error) setError("");
                  setJamForm(f => ({ ...f, description: e.target.value }));
                }}
                placeholder="Overview of the jam, theme inspiration, and prizes..."
              />
            </label>

            <div className="toolkit-divider">
              <strong className="toolkit-section-label">
                Schedule, Web Address &amp; Participant Badge (Optional)
              </strong>

              <div className="toolkit-grid-2">
                <label className="glint-field">
                  <span>Start date &amp; time</span>
                  <input
                    type="datetime-local"
                    value={jamForm.startsAt}
                    onChange={e => {
                      if (error) setError("");
                      setJamForm(f => ({ ...f, startsAt: e.target.value }));
                    }}
                  />
                  <small className="glint-muted">
                    Leave blank to start as soon as you publish.
                    {jamForm.startsAt && (
                      <>
                        {" "}
                        <button
                          type="button"
                          className="glint-link-button"
                          onClick={() => setJamForm(f => ({ ...f, startsAt: "" }))}
                        >
                          Start now instead
                        </button>
                      </>
                    )}
                  </small>
                </label>

                <label className="glint-field">
                  <span>Jam web address</span>
                  <div className="toolkit-prefix-input">
                    <span className="toolkit-prefix-label" aria-hidden="true">
                      /jams/
                    </span>
                    <input
                      value={jamForm.slug}
                      onChange={e => {
                        if (error) setError("");
                        setJamSlugManual(true);
                        setJamForm(f => ({ ...f, slug: normalizeSlugInput(e.target.value) }));
                      }}
                      placeholder="winter-browser-jam"
                    />
                  </div>
                  <small className="glint-muted">
                    Auto-filled from your jam title. Edit to customize the link.
                  </small>
                </label>
              </div>

              <div className="toolkit-grid-2">
                <label className="glint-field">
                  <span>Participant badge label</span>
                  <input
                    value={jamForm.badgeTitle}
                    onChange={e => setJamForm(f => ({ ...f, badgeTitle: e.target.value }))}
                    placeholder="Winter Jam Finisher"
                  />
                  <small className="glint-muted">
                    Shown on entrants&apos; Foundry profiles after they submit.
                  </small>
                </label>

                <div className="glint-field">
                  <span>
                    Badge color (
                    {JAM_ACCENTS.find(accent => accent.hex === jamForm.accentColor)?.label ||
                      "Custom"}
                    )
                  </span>
                  <div className="toolkit-accent-row">
                    {JAM_ACCENTS.map(({ hex, label }) => (
                      <button
                        key={hex}
                        type="button"
                        className="toolkit-accent-dot"
                        aria-label={`${label} badge color`}
                        aria-pressed={jamForm.accentColor === hex}
                        style={{ background: hex }}
                        onClick={() => setJamForm(f => ({ ...f, accentColor: hex }))}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <label className="glint-field">
                <span>Rules &amp; guidelines</span>
                <textarea
                  rows={4}
                  maxLength={3000}
                  value={jamForm.rules}
                  onChange={e => setJamForm(f => ({ ...f, rules: e.target.value }))}
                  placeholder="Team size limits, engine rules, asset guidelines, and judging criteria..."
                />
              </label>
            </div>

            {error && (
              <p className="glint-form-error" role="alert">
                {error}
              </p>
            )}

            <div className="glint-actions">
              <button
                type="button"
                className="glint-button glint-button-accent"
                disabled={busy}
                onClick={async () => {
                  const title = jamForm.title.trim();
                  const slug = slugify(jamForm.slug.trim() || title);
                  if (title.length < 4) {
                    setError("Enter a jam title with at least 4 characters.");
                    return;
                  }
                  if (slug.length < 4) {
                    setError("Enter a jam web address with at least 4 letters or numbers.");
                    return;
                  }
                  const startMs = jamForm.startsAt
                    ? new Date(jamForm.startsAt).getTime()
                    : Date.now();
                  if (Number.isNaN(startMs)) {
                    setError("Choose a valid start date and time.");
                    return;
                  }
                  setBusy(true);
                  setError("");
                  try {
                    await request("/glint/jams", "POST", {
                      title,
                      slug,
                      theme: jamForm.theme.trim() || "Open Theme",
                      description:
                        jamForm.description.trim() ||
                        "Build and publish a browser-playable game on Glint.",
                      rules: jamForm.rules.trim(),
                      accentColor: jamForm.accentColor,
                      badgeTitle: jamForm.badgeTitle.trim() || undefined,
                      startsAt: new Date(startMs).toISOString(),
                      submissionsCloseAt: new Date(
                        startMs + jamDurationDays * 86400000
                      ).toISOString(),
                      votingClosesAt: new Date(
                        startMs + (jamDurationDays + 7) * 86400000
                      ).toISOString()
                    });
                    toast?.("Branded Glint Game Jam published!");
                    setJamForm({
                      title: "",
                      slug: "",
                      theme: "",
                      description: "",
                      rules: "",
                      startsAt: "",
                      badgeTitle: "",
                      accentColor: jamForm.accentColor
                    });
                    setJamSlugManual(false);
                    const fresh = await request<{ items: typeof existingJams }>("/glint/jams");
                    setExistingJams(fresh.items || []);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Could not publish game jam.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy
                  ? "Publishing..."
                  : `Publish ${jamDurationDays === 2 ? "48-Hour" : `${jamDurationDays}-Day`} Game Jam`}
              </button>
            </div>
          </section>

          <aside className="toolkit-preview-sticky" aria-label="Live game jam card preview">
            <div className="toolkit-preview-chrome">
              <strong>Public Directory Preview</strong>
              <span>/jams/{jamForm.slug || "your-jam"}</span>
            </div>
            <div className="toolkit-jam-preview">
              <strong style={{ fontSize: 18 }}>
                {jamForm.title || "Your Branded Game Jam"}
              </strong>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "center",
                  fontSize: 13
                }}
              >
                <span>
                  <strong>Theme:</strong> {jamForm.theme || "Set a jam theme"}
                </span>
                <span
                  className="glint-neutral-pill"
                  style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: jamForm.accentColor,
                      flexShrink: 0
                    }}
                  />
                  {jamForm.badgeTitle || "Jam Finisher"} Badge
                </span>
              </div>
              <p className="glint-muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5 }}>
                {jamForm.description ||
                  "Entries are playable right in the browser on Glint with community voting."}
              </p>
              {jamForm.rules.trim() && (
                <p
                  className="glint-muted"
                  style={{ margin: 0, fontSize: 12.5, lineHeight: 1.45, whiteSpace: "pre-wrap" }}
                >
                  <strong>Rules:</strong> {jamForm.rules.trim()}
                </p>
              )}
              <div className="glint-muted" style={{ fontSize: 12 }}>
                {formatScheduledStart(jamForm.startsAt)} ·{" "}
                {jamDurationDays === 2 ? "48 hours" : `${jamDurationDays} days`} to submit · 7
                days community voting
              </div>
            </div>
          </aside>
        </div>

        {existingJams.length > 0 && (
          <section className="toolkit-card">
            <div className="toolkit-card-head">
              <h2>Live Game Jams ({existingJams.length})</h2>
            </div>
            <div className="toolkit-list">
              {existingJams.map(j => (
                <div key={j.id} className="toolkit-row">
                  <div className="toolkit-row-main">
                    <strong>{j.title}</strong> · <span className="glint-muted">{j.theme}</span>{" "}
                    <span className="glint-neutral-pill">{j.submissionCount ?? 0} entries</span>
                  </div>
                  <Link
                    className="glint-button glint-button-small"
                    to={glintPath(`/jams/${encodeURIComponent(j.slug)}`)}
                  >
                    Open Jam
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
