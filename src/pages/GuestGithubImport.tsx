import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  Code,
  Copy,
  LinkSimple,
  Sparkle,
  Star,
  Users
} from "@/components/icons";
import { usePerson } from "../app/state";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { FoundryFooter } from "../components/FoundryFooter";
import { PageFrame } from "../components/PageFrame";
import { ErrorBox, Field, PageHead } from "../components/ui";
import { API_BASE } from "../services/api";
import "../styles/toolkit-primitives.css";

// Shared localStorage key with ProjectEditor.tsx.
const GUEST_GITHUB_DRAFT_KEY = "foundry:guest-github-import-draft:v1";

type GithubPreviewResponse = {
  name: string;
  tagline: string;
  overview: string;
  repoUrl: string;
  topics: string[];
  suggestedRoles: string[];
  links: { title: string; url: string }[];
  language: string | null;
  stars: number;
  license: string | null;
  truncated: boolean;
};

type StoredGithubImportDraft = {
  version: 1;
  savedAt: number;
  name: string;
  tagline: string;
  overview: string;
  repoUrl: string;
  topics: string[];
  suggestedRoles: string[];
  links: { title: string; url: string }[];
};

const EXAMPLE_REPOS = [
  { label: "godotengine/godot", url: "https://github.com/godotengine/godot" },
  { label: "mrdoob/three.js", url: "https://github.com/mrdoob/three.js" },
  { label: "modelcontextprotocol/servers", url: "https://github.com/modelcontextprotocol/servers" }
];

function pluralize(value: number, noun: string) {
  return `${value} ${noun}${value === 1 ? "" : "s"}`;
}

/** Live client preview mirroring Backend/src/member-tools/project-share.ts (440x124 SVG badge). */
function LiveReadmeBadgePreview({
  name,
  complete,
  total,
  openRoles
}: {
  name: string;
  complete: number;
  total: number;
  openRoles: number;
}) {
  const cleanName = (name.trim() || "Your Project").slice(0, 34);
  const progressText = total ? `${complete} of ${pluralize(total, "milestone")} complete` : "No milestones yet";
  const rolesText = openRoles > 0 ? pluralize(openRoles, "open role") : "Showcase";
  const track = 400;
  const filled = total ? Math.round((track * Math.min(complete, total)) / total) : 0;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="440"
      height="124"
      viewBox="0 0 440 124"
      role="img"
      aria-label={`${cleanName} Foundry README badge preview: ${progressText}, ${rolesText}`}
      style={{ width: "100%", maxWidth: 440, height: "auto", display: "block" }}
    >
      <rect x="1" y="1" width="438" height="122" rx="8" fill="#111719" stroke="#4e8ba1" />
      <g fill="#edf5f7" fontFamily="Arial, sans-serif">
        <text x="20" y="30" fontSize="12" fill="#82c6d2">
          FOUNDRY · PROJECT PROGRESS
        </text>
        <text x="20" y="57" fontSize="19" fontWeight="700">
          {cleanName}
        </text>
        <rect x="20" y="71" width={track} height="8" rx="4" fill="#26343a" />
        {filled > 0 && <rect x="20" y="71" width={filled} height="8" rx="4" fill="#82c6d2" />}
        <text x="20" y="103" fontSize="13" fill="#bdd5dc">
          {progressText}
        </text>
        <text x="420" y="103" fontSize="13" fill="#82c6d2" textAnchor="end">
          {rolesText}
        </text>
      </g>
    </svg>
  );
}

function saveDraftToLocalStorage(preview: GithubPreviewResponse, selectedRoles: string[]) {
  const payload: StoredGithubImportDraft = {
    version: 1,
    savedAt: Date.now(),
    name: preview.name,
    tagline: preview.tagline,
    overview: preview.overview,
    repoUrl: preview.repoUrl,
    topics: preview.topics,
    suggestedRoles: selectedRoles,
    links: preview.links
  };
  try {
    window.localStorage.setItem(GUEST_GITHUB_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // Storage unavailable.
  }
}

export function GuestGithubImport() {
  const person = usePerson();
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<GithubPreviewResponse | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [badgeMilestonesComplete, setBadgeMilestonesComplete] = useState(2);
  const [badgeMilestonesTotal, setBadgeMilestonesTotal] = useState(4);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  useEffect(() => {
    document.title = "GitHub Repo Importer & Live README Badges · Foundry";
  }, []);

  const runPreview = async (targetUrl: string) => {
    const clean = targetUrl.trim();
    if (!clean) {
      setError("Paste a public https://github.com/owner/repository URL.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/public/github-preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean })
      });
      const payload = (await response.json().catch(() => null)) as
        | GithubPreviewResponse
        | { error?: { message?: string } }
        | null;
      if (!response.ok || !payload || !("repoUrl" in payload)) {
        const message =
          payload && "error" in payload && payload.error?.message
            ? payload.error.message
            : "Could not preview that repository. Confirm it is a public GitHub URL.";
        setError(message);
        setPreview(null);
        return;
      }
      setPreview(payload);
      setSelectedRoles(payload.suggestedRoles);
    } catch {
      setError("Could not reach Foundry's GitHub preview endpoint. Check your connection and retry.");
      setPreview(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void runPreview(url);
  };

  const toggleRole = (role: string) => {
    setSelectedRoles(current =>
      current.includes(role) ? current.filter(item => item !== role) : [...current, role]
    );
  };

  const handleClaim = () => {
    if (!preview) return;
    saveDraftToLocalStorage(preview, selectedRoles);
    navigate(person ? "/projects/new" : "/register?next=/projects/new");
  };

  const slugHint = (preview?.name || "your-project")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "your-project";

  const markdownSnippet = `[![Project progress and open roles on Foundry](https://api.joinfoundry.xyz/api/public/project-badges/<your-project-id>.svg)](https://joinfoundry.xyz/projects/${slugHint})`;

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownSnippet);
      setCopiedMarkdown(true);
      window.setTimeout(() => setCopiedMarkdown(false), 2000);
    } catch {
      // Clipboard unavailable.
    }
  };

  return (
    <PageFrame>
      <div className="studio-toolkit-root">
        <PageHead
          eyebrow="Free Project Importer · No Login Required"
          title="Import Any GitHub Repo into Foundry"
          body="Paste a public GitHub URL to generate an instant Foundry Project Card, starter collaborator role suggestions, and a live SVG Milestone & Recruitment Badge for your README.md."
          actions={
            <div className="toolkit-actions">
              <Link className="button subtle" to="/projects">
                Explore Live Projects
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="button subtle" to="/try/package-xray">
                Try Package X-Ray
              </Link>
            </div>
          }
        />

        <section className="toolkit-card" aria-labelledby="github-import-form-heading">
          <div className="toolkit-card-head">
            <div>
              <h2 id="github-import-form-heading">Paste a public GitHub repository URL</h2>
              <p className="toolkit-card-sub">
                Reads only public repository metadata and README text. Nothing is saved to Foundry until you click
                Claim &amp; Publish Free.
              </p>
            </div>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
              <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                <Field label="Public GitHub Repository URL" hint="Example: https://github.com/owner/repository">
                  <input
                    type="url"
                    required
                    maxLength={2048}
                    placeholder="https://github.com/owner/repository"
                    value={url}
                    disabled={loading}
                    onChange={event => setUrl(event.target.value)}
                  />
                </Field>
              </div>
              <button type="submit" className="button" disabled={loading}>
                <Code size={16} aria-hidden="true" />
                {loading ? "Reading Repository…" : "Generate Preview"}
              </button>
            </div>
          </form>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span className="small muted">Or try an example public repo:</span>
            {EXAMPLE_REPOS.map(repo => (
              <button
                key={repo.url}
                type="button"
                className="button subtle small"
                disabled={loading}
                onClick={() => {
                  setUrl(repo.url);
                  void runPreview(repo.url);
                }}
              >
                {repo.label}
              </button>
            ))}
          </div>

          {error && <ErrorBox error={error} />}
        </section>

        {preview && (
          <section className="toolkit-split" aria-live="polite" aria-label="Imported project preview">
            <article className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <span className="badge" style={{ marginBottom: 8, display: "inline-block" }}>
                    Foundry Project Card Preview
                  </span>
                  <h2>{preview.name}</h2>
                  <p className="toolkit-card-sub">{preview.tagline}</p>
                </div>
                <div style={{ display: "inline-flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  {preview.language && <span className="badge">{preview.language}</span>}
                  {preview.license && <span className="badge">{preview.license}</span>}
                  {preview.stars > 0 && (
                    <span className="badge" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Star size={13} aria-hidden="true" />
                      {preview.stars.toLocaleString("en-US")}
                    </span>
                  )}
                </div>
              </div>

              {preview.topics.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {preview.topics.map(topic => (
                    <span
                      key={topic}
                      style={{
                        padding: "3px 9px",
                        borderRadius: "var(--radius-sm, 6px)",
                        border: "1px solid var(--line)",
                        background: "var(--surface-2)",
                        fontSize: 12.5,
                        fontWeight: 600
                      }}
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              )}

              <div className="toolkit-divider">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Users size={18} aria-hidden="true" />
                  <strong>Suggested Collaborator Roles</strong>
                </div>
                <p className="small muted" style={{ margin: 0 }}>
                  Click any starter role to toggle it in your preview and README badge:
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {preview.suggestedRoles.map(role => {
                    const active = selectedRoles.includes(role);
                    return (
                      <button
                        key={role}
                        type="button"
                        className={active ? "button small" : "button subtle small"}
                        aria-pressed={active}
                        onClick={() => toggleRole(role)}
                      >
                        {active && <Check size={14} aria-hidden="true" />}
                        {role}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="toolkit-divider">
                <strong>Cleaned README Overview</strong>
                <div
                  style={{
                    maxHeight: 260,
                    overflowY: "auto",
                    padding: 12,
                    borderRadius: "var(--radius-md, 8px)",
                    border: "1px solid var(--line)",
                    background: "var(--surface-2)",
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    fontSize: 13.5,
                    lineHeight: 1.55
                  }}
                >
                  {preview.overview.slice(0, 1800)}
                  {preview.overview.length > 1800 ? "\n\n…" : ""}
                </div>
              </div>

              <div className="toolkit-divider">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <LinkSimple size={16} aria-hidden="true" />
                  <strong>Source Repository</strong>
                </div>
                <a href={preview.repoUrl} target="_blank" rel="noopener noreferrer" className="text-link">
                  {preview.repoUrl}
                </a>
              </div>

              <div className="toolkit-divider">
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12
                  }}
                >
                  <div style={{ display: "grid", gap: 3 }}>
                    <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Sparkle size={16} aria-hidden="true" />
                      Ready to publish this project and open a free Alloy Hub?
                    </strong>
                    <span className="small muted">
                      Your imported draft carries straight into the Project Editor after sign-up.
                    </span>
                  </div>
                  <button type="button" className="button" onClick={handleClaim}>
                    {person ? "Open Draft in Project Editor" : "Claim & Publish Free"}
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>

            <aside className="toolkit-preview-sticky" aria-label="Dynamic GitHub README SVG Badge Preview">
              <div className="toolkit-card">
                <div className="toolkit-card-head">
                  <div>
                    <h3>Live GitHub README SVG Badge</h3>
                    <p className="toolkit-card-sub">
                      Embeds directly in your GitHub README. Updates automatically when you complete milestones or
                      open recruiting roles on Foundry.
                    </p>
                  </div>
                </div>

                <LiveReadmeBadgePreview
                  name={preview.name}
                  complete={badgeMilestonesComplete}
                  total={badgeMilestonesTotal}
                  openRoles={selectedRoles.length}
                />

                <div className="toolkit-grid-2">
                  <Field label="Preview Completed Milestones">
                    <input
                      type="number"
                      min={0}
                      max={badgeMilestonesTotal}
                      value={badgeMilestonesComplete}
                      onChange={event => {
                        const value = Math.max(0, Math.min(badgeMilestonesTotal, Number(event.target.value) || 0));
                        setBadgeMilestonesComplete(value);
                      }}
                    />
                  </Field>
                  <Field label="Preview Total Milestones">
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={badgeMilestonesTotal}
                      onChange={event => {
                        const nextTotal = Math.max(0, Math.min(20, Number(event.target.value) || 0));
                        setBadgeMilestonesTotal(nextTotal);
                        setBadgeMilestonesComplete(current => Math.min(current, nextTotal));
                      }}
                    />
                  </Field>
                </div>

                <div className="toolkit-code-box">
                  <pre>{markdownSnippet}</pre>
                  <button type="button" className="button subtle small" onClick={() => void copyMarkdown()}>
                    {copiedMarkdown ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                    {copiedMarkdown ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="small muted" style={{ margin: 0 }}>
                  Your unique badge URL is generated automatically once you publish your project in Foundry.
                </p>

                <button type="button" className="button full" onClick={handleClaim}>
                  {person ? "Open Draft in Project Editor" : "Claim & Publish Free"}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </aside>
          </section>
        )}
      </div>
      <FoundryFooter marketing />
    </PageFrame>
  );
}
