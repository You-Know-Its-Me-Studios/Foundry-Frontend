import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../../app/state";
import { glintPath } from "../../domain/origins";
import { request } from "../../services/api";
import { StudioSignedOut } from "./shared";
import "../../styles/toolkit-primitives.css";

const JAM_ACCENTS = [
  { hex: "#fcc800", label: "Signal Yellow" },
  { hex: "#0ea5e9", label: "Sky" },
  { hex: "#f59e0b", label: "Amber" },
  { hex: "#ec4899", label: "Pink" },
  { hex: "#10b981", label: "Emerald" },
  { hex: "#6366f1", label: "Indigo" }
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

export function StudioJamsPage() {
  const { account, toast } = useApp();
  const [jamSlugManual, setJamSlugManual] = useState(false);
  const [jamDurationDays, setJamDurationDays] = useState<2 | 7 | 14>(7);
  const [jamForm, setJamForm] = useState({
    title: "",
    slug: "",
    theme: "",
    format: "open" as "open" | "solo" | "team",
    hideThemeUntilStart: false,
    description: "",
    rules: "",
    startsAt: "",
    badgeTitle: "",
    accentColor: "#fcc800"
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
                <h2>Host a Glint Game Jam</h2>
                <p className="toolkit-card-sub">
                  Free for creators in good standing. Includes playable browser galleries,
                  community voting, and entrant profile badges.
                </p>
              </div>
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
                <label className="glint-check" style={{ marginTop: 6 }}>
                  <input
                    type="checkbox"
                    checked={jamForm.hideThemeUntilStart}
                    onChange={e =>
                      setJamForm(f => ({ ...f, hideThemeUntilStart: e.target.checked }))
                    }
                  />
                  <span>Hide theme until scheduled kickoff</span>
                </label>
              </label>
              <div className="glint-field">
                <span>Format &amp; submission window</span>
                <div className="glint-actions" style={{ marginBottom: 6 }}>
                  {(
                    [
                      ["open", "Solo or Teams"],
                      ["solo", "Solo Compo"],
                      ["team", "Teams Only"],
                    ] as const
                  ).map(([fmt, label]) => (
                    <button
                      key={fmt}
                      type="button"
                      className={
                        jamForm.format === fmt
                          ? "glint-button glint-button-accent glint-button-small"
                          : "glint-button glint-button-small"
                      }
                      aria-pressed={jamForm.format === fmt}
                      onClick={() => setJamForm(f => ({ ...f, format: fmt }))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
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
                      ...(jamForm.format !== "open" ? { format: jamForm.format } : {}),
                      ...(jamForm.hideThemeUntilStart ? { hideThemeUntilStart: true } : {}),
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
                      format: "open",
                      hideThemeUntilStart: false,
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
