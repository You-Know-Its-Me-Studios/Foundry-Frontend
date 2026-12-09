import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useApp } from "../app/state";
import { glintPath } from "../domain/origins";
import { request } from "../services/api";
import "../styles/toolkit-primitives.css";
import "./glint.css";

export type PlaytestVaultKey = {
  code: string;
  uses: number;
  maxUses: number;
  label?: string;
  createdAt?: string;
};

export type PlaytestVault = {
  id: string;
  ownerId?: string;
  title: string;
  summary?: string;
  buildKind?: "glint" | "desktop";
  gameId?: string;
  buildUrl?: string;
  versionLabel: string;
  keys?: PlaytestVaultKey[];
  redeemedProfileIds?: string[];
  kanbanProjectId?: string;
  active?: boolean;
  updatedAt?: string;
};

export type PlaytestFeedback = {
  id: string;
  vaultId: string;
  testerId?: string;
  testerName: string;
  category: "bug" | "balance" | "ux" | "idea";
  severity: "low" | "medium" | "high" | "critical";
  summary: string;
  details: string;
  browserInfo?: string;
  kanbanTaskId?: string;
  status: "open" | "triaged" | "resolved";
  createdAt: string;
};

export type PlaytestsResponse = {
  entitled?: boolean;
  owned?: PlaytestVault[];
  joined?: PlaytestVault[];
};

const CATEGORY_LABELS: Record<PlaytestFeedback["category"], string> = {
  bug: "Bug",
  balance: "Balance",
  ux: "UX / Controls",
  idea: "Idea",
};

const SEVERITY_LABELS: Record<PlaytestFeedback["severity"], string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

function safeExternalUrl(value?: string): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch {
    return null;
  }
}

function detectBrowserInfo(): string {
  if (typeof navigator === "undefined") return "";
  return String(navigator.userAgent || "").slice(0, 240);
}

/** Expandable feedback & bug submission panel for a single playtest vault. */
export function PlaytestFeedbackPanel({
  vault,
  readOnly = false,
}: {
  vault: PlaytestVault;
  readOnly?: boolean;
}) {
  const { toast } = useApp();
  const [items, setItems] = useState<PlaytestFeedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [category, setCategory] = useState<PlaytestFeedback["category"]>("bug");
  const [severity, setSeverity] = useState<PlaytestFeedback["severity"]>("medium");
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submittedNotice, setSubmittedNotice] = useState("");

  useEffect(() => {
    let live = true;
    setLoading(true);
    setLoadError("");
    request<{ items?: PlaytestFeedback[] }>(`/glint/playtests/${encodeURIComponent(vault.id)}/feedback`)
      .then(res => {
        if (!live) return;
        setItems(res.items || []);
      })
      .catch(err => {
        if (!live) return;
        setLoadError(err instanceof Error ? err.message : "Could not load playtest feedback.");
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [vault.id]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanSummary = summary.trim();
    const cleanDetails = details.trim();
    if (cleanSummary.length < 4) {
      setSubmitError("Enter a short summary of at least 4 characters.");
      return;
    }
    if (cleanDetails.length < 5) {
      setSubmitError("Describe what happened in at least 5 characters.");
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    setSubmittedNotice("");
    try {
      const created = await request<PlaytestFeedback>(
        `/glint/playtests/${encodeURIComponent(vault.id)}/feedback`,
        "POST",
        {
          category,
          severity,
          summary: cleanSummary,
          details: cleanDetails,
          browserInfo: detectBrowserInfo(),
        },
      );
      setItems(prev => [created, ...prev]);
      setSummary("");
      setDetails("");
      const message = created.kanbanTaskId
        ? "Feedback submitted and added to the creator's Alloy Kanban board."
        : "Feedback submitted to the creator.";
      setSubmittedNotice(message);
      toast?.(message);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not submit playtest feedback.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="glint-playtest-feedback">
      {!readOnly && (
        <form className="toolkit-stack" style={{ gap: 12 }} onSubmit={e => void handleSubmit(e)}>
          <div className="toolkit-grid-2">
            <label className="glint-select">
              <span>Category</span>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as PlaytestFeedback["category"])}
              >
                <option value="bug">Bug</option>
                <option value="balance">Balance</option>
                <option value="ux">UX / Controls</option>
                <option value="idea">Idea</option>
              </select>
            </label>
            <label className="glint-select">
              <span>Severity</span>
              <select
                value={severity}
                onChange={e => setSeverity(e.target.value as PlaytestFeedback["severity"])}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </label>
          </div>
          <label className="glint-field">
            <span>Summary</span>
            <input
              value={summary}
              onChange={e => {
                setSummary(e.target.value);
                if (submitError) setSubmitError("");
              }}
              maxLength={180}
              placeholder="e.g. Character clips through floor on level 2 jump pad"
              required
            />
          </label>
          <label className="glint-field">
            <span>Details &amp; reproduction steps</span>
            <textarea
              rows={3}
              value={details}
              onChange={e => {
                setDetails(e.target.value);
                if (submitError) setSubmitError("");
              }}
              maxLength={4000}
              placeholder="What happened, what you expected, and how to reproduce it..."
              required
            />
          </label>
          {submitError && (
            <p className="glint-form-error" role="alert">
              {submitError}
            </p>
          )}
          {submittedNotice && (
            <p className="glint-note" role="status">
              {submittedNotice}
            </p>
          )}
          <div className="glint-actions">
            <button
              type="submit"
              className="glint-button glint-button-accent glint-button-small"
              disabled={submitting || summary.trim().length < 4 || details.trim().length < 5}
            >
              {submitting ? "Sending..." : "Submit Feedback"}
            </button>
          </div>
        </form>
      )}

      <div className="toolkit-stack" style={{ gap: 8, marginTop: readOnly ? 0 : 14 }}>
        <strong style={{ fontSize: 13.5 }}>
          {readOnly ? `Tester Reports (${items.length})` : `Your Submitted Reports (${items.length})`}
        </strong>
        {loading ? (
          <p className="glint-muted" style={{ margin: 0, fontSize: 13 }}>
            Loading reports...
          </p>
        ) : loadError ? (
          <p className="glint-form-error" role="alert">
            {loadError}
          </p>
        ) : items.length === 0 ? (
          <p className="glint-muted" style={{ margin: 0, fontSize: 13 }}>
            No feedback submitted yet.
          </p>
        ) : (
          <div className="toolkit-list">
            {items.map(item => (
              <div key={item.id} className="toolkit-row">
                <div className="toolkit-row-main">
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    <span className="glint-neutral-pill">{CATEGORY_LABELS[item.category] || item.category}</span>
                    <span className="glint-neutral-pill">{SEVERITY_LABELS[item.severity] || item.severity}</span>
                    {item.kanbanTaskId && <span className="glint-neutral-pill">Synced to Kanban</span>}
                    <strong>{item.summary}</strong>
                  </div>
                  <p className="glint-muted" style={{ margin: "6px 0 0", fontSize: 13, whiteSpace: "pre-wrap" }}>
                    {item.details}
                  </p>
                  <div className="glint-muted" style={{ fontSize: 12, marginTop: 4 }}>
                    {item.testerName} ·{" "}
                    {new Date(item.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** List of joined playtest vaults with build/game launch links and bug/feedback reporting. */
export function JoinedPlaytestsList({
  vaults,
  defaultExpandedId = null,
}: {
  vaults: PlaytestVault[];
  defaultExpandedId?: string | null;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(defaultExpandedId);

  useEffect(() => {
    if (defaultExpandedId) setExpandedId(defaultExpandedId);
  }, [defaultExpandedId]);

  if (vaults.length === 0) return null;

  return (
    <div className="toolkit-list">
      {vaults.map(vault => {
        const externalBuild = safeExternalUrl(vault.buildUrl);
        const expanded = expandedId === vault.id;
        return (
          <div key={vault.id} className="toolkit-card" style={{ gap: 12 }}>
            <div className="toolkit-row" style={{ padding: 0, border: 0 }}>
              <div className="toolkit-row-main">
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <strong>{vault.title}</strong>
                  <span className="glint-neutral-pill">{vault.versionLabel}</span>
                  <span className="glint-neutral-pill">
                    {vault.buildKind === "desktop" ? "Desktop Build" : "Glint Browser Build"}
                  </span>
                </div>
                {vault.summary && (
                  <p className="glint-muted" style={{ margin: "6px 0 0", fontSize: 13.5 }}>
                    {vault.summary}
                  </p>
                )}
              </div>
              <div className="glint-actions">
                {vault.gameId && (
                  <Link
                    className="glint-button glint-button-small"
                    to={glintPath(`/games/${encodeURIComponent(vault.gameId)}`)}
                  >
                    Open Game
                  </Link>
                )}
                {externalBuild && (
                  <a
                    className="glint-button glint-button-small"
                    href={externalBuild}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Download Build
                  </a>
                )}
                <button
                  type="button"
                  className={
                    expanded
                      ? "glint-button glint-button-small"
                      : "glint-button glint-button-accent glint-button-small"
                  }
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(current => (current === vault.id ? null : vault.id))}
                >
                  {expanded ? "Hide Feedback Form" : "Send Bug / Feedback"}
                </button>
              </div>
            </div>
            {expanded && <PlaytestFeedbackPanel vault={vault} />}
          </div>
        );
      })}
    </div>
  );
}

/** Arcade playtest tester hub (used inside Glint Library so players never need to hunt inside Studio). */
export function ArcadePlaytestsPanel() {
  const { account, toast } = useApp();
  const accountEmail = account?.email || "";
  const [joined, setJoined] = useState<PlaytestVault[]>([]);
  const [owned, setOwned] = useState<PlaytestVault[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [redeemCode, setRedeemCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [redeemError, setRedeemError] = useState("");
  const [recentVaultId, setRecentVaultId] = useState<string | null>(null);

  const loadVaults = useCallback(async () => {
    if (!accountEmail) return;
    setLoading(true);
    setLoadError("");
    try {
      const res = await request<PlaytestsResponse>("/glint/playtests");
      setJoined(res.joined || []);
      setOwned(res.owned || []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load your playtests.");
    } finally {
      setLoading(false);
    }
  }, [accountEmail]);

  useEffect(() => {
    void loadVaults();
  }, [loadVaults]);

  const handleRedeem = async (event: FormEvent) => {
    event.preventDefault();
    const code = redeemCode.trim();
    if (code.length < 6) return;
    setBusy(true);
    setRedeemError("");
    try {
      const res = await request<{
        vaultId: string;
        title: string;
        versionLabel: string;
        buildKind: "glint" | "desktop";
        gameId: string | null;
        buildUrl: string | null;
      }>("/glint/playtests/redeem", "POST", { code });
      setRedeemCode("");
      setRecentVaultId(res.vaultId);
      toast?.(`Unlocked playtest: ${res.title}`);
      await loadVaults();
    } catch (err) {
      setRedeemError(err instanceof Error ? err.message : "Could not redeem playtest code.");
    } finally {
      setBusy(false);
    }
  };

  const testableVaults = [...joined, ...owned.filter(v => v.id === recentVaultId)];

  return (
    <div className="toolkit-stack" style={{ gap: 20 }}>
      <section className="glint-card" aria-label="Redeem playtest invite code">
        <h2>Redeem a Playtest Invite Code</h2>
        <p className="glint-muted">
          Enter an invite key from a creator to unlock a private test build and submit bug reports directly from Glint.
        </p>
        <form className="glint-actions" onSubmit={e => void handleRedeem(e)}>
          <label className="glint-field" style={{ maxWidth: 300, flex: "1 1 220px" }}>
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
            type="submit"
            className="glint-button glint-button-accent"
            disabled={busy || redeemCode.trim().length < 6}
          >
            {busy ? "Redeeming..." : "Redeem Code"}
          </button>
        </form>
        {redeemError && (
          <p className="glint-form-error" role="alert">
            {redeemError}
          </p>
        )}
      </section>

      <section className="glint-card" aria-label="Joined playtests">
        <h2>Joined Playtests ({testableVaults.length})</h2>
        {loading && testableVaults.length === 0 ? (
          <p className="glint-muted">Loading your playtests...</p>
        ) : loadError ? (
          <p className="glint-form-error" role="alert">
            {loadError}
          </p>
        ) : testableVaults.length === 0 ? (
          <p className="glint-muted">
            You haven&apos;t joined any private playtests yet. Redeem an invite code above to get started.
          </p>
        ) : (
          <JoinedPlaytestsList vaults={testableVaults} defaultExpandedId={recentVaultId} />
        )}
      </section>
    </div>
  );
}
