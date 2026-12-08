import { useEffect, useId, useMemo, useState } from "react";
import {
  ArrowRight,
  DownloadSimple,
  FileText,
  LockSimple,
  Plus,
  SealCheck,
  Trash
} from "@/components/icons";
import { usePerson } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { FoundryFooter } from "../components/FoundryFooter";
import { PageFrame } from "../components/PageFrame";
import { ErrorBox, Field, PageHead } from "../components/ui";
import {
  cleanText,
  displayUrl,
  resumeHref,
  type ResumeDocument,
  type ResumeEntry,
  type ResumeFormat,
  type ResumeLink,
  type ResumeSection
} from "../member-tools/resume/model";
import { ResumePreview } from "../member-tools/resume/ResumePreview";
import "../member-tools/member-tools.css";
import "../styles/toolkit-primitives.css";

const GUEST_RESUME_DRAFT_KEY = "foundry:guest-resume-draft:v1";

type ExperienceItem = {
  id: string;
  role: string;
  organization: string;
  dates: string;
  bullets: string;
  url: string;
};

type ProjectItem = {
  id: string;
  title: string;
  role: string;
  dates: string;
  tools: string;
  description: string;
  url: string;
};

type EducationItem = {
  id: string;
  title: string;
  provider: string;
  dates: string;
};

type GuestResumeState = {
  name: string;
  headline: string;
  email: string;
  website: string;
  github: string;
  summary: string;
  skillsCore: string;
  skillsTools: string;
  experience: ExperienceItem[];
  projects: ProjectItem[];
  education: EducationItem[];
};

const EXAMPLE_RESUME: GuestResumeState = {
  name: "Alex Rivera",
  headline: "Indie Game & Tools Engineer (TypeScript, Godot, WebGL)",
  email: "alex@northstar.studio",
  website: "https://northstar.studio",
  github: "https://github.com/alexrivera",
  summary:
    "Full-stack indie engineer focused on fast browser games, deterministic multiplayer netcode, and developer workflow tooling.",
  skillsCore: "TypeScript, C#, GDScript, GLSL Shaders, React, Node.js",
  skillsTools: "Godot 4, Three.js, Vite, Git, Blender, Claude Code MCP",
  experience: [
    {
      id: "exp-1",
      role: "Lead Gameplay & Tools Programmer",
      organization: "Northstar Interactive",
      dates: "Jan 2024 – Present",
      bullets:
        "- Built deterministic 60 FPS browser arcade engine with sub-2 MB initial boot payload.\n- Authored automated asset validation pipeline cutting build regressions by 70%.",
      url: "https://northstar.studio"
    }
  ],
  projects: [
    {
      id: "proj-1",
      title: "Orbital Drift (WebGL Arcade)",
      role: "Solo Developer",
      dates: "Oct 2025",
      tools: "TypeScript, Three.js, Web Audio",
      description:
        "- Shipped zero-install 4-player browser racer with cloud saves and ghost leaderboards.",
      url: "https://glint.joinfoundry.xyz"
    }
  ],
  education: [
    {
      id: "edu-1",
      title: "B.S. in Computer Science",
      provider: "State Technical University",
      dates: "2019 – 2023"
    }
  ]
};

const EMPTY_RESUME: GuestResumeState = {
  name: "",
  headline: "",
  email: "",
  website: "",
  github: "",
  summary: "",
  skillsCore: "",
  skillsTools: "",
  experience: [],
  projects: [],
  education: []
};

function readInitialResume(): GuestResumeState {
  try {
    const raw = window.localStorage.getItem(GUEST_RESUME_DRAFT_KEY);
    if (!raw) return EXAMPLE_RESUME;
    const parsed = JSON.parse(raw) as Partial<GuestResumeState>;
    if (!parsed || typeof parsed !== "object") return EXAMPLE_RESUME;
    return {
      name: typeof parsed.name === "string" ? parsed.name : "",
      headline: typeof parsed.headline === "string" ? parsed.headline : "",
      email: typeof parsed.email === "string" ? parsed.email : "",
      website: typeof parsed.website === "string" ? parsed.website : "",
      github: typeof parsed.github === "string" ? parsed.github : "",
      summary: typeof parsed.summary === "string" ? parsed.summary : "",
      skillsCore: typeof parsed.skillsCore === "string" ? parsed.skillsCore : "",
      skillsTools: typeof parsed.skillsTools === "string" ? parsed.skillsTools : "",
      experience: Array.isArray(parsed.experience) ? parsed.experience : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      education: Array.isArray(parsed.education) ? parsed.education : []
    };
  } catch {
    return EXAMPLE_RESUME;
  }
}

function splitBulletsAndParagraphs(raw: string): { paragraphs: string[]; bullets: string[] } {
  const paragraphs: string[] = [];
  const bullets: string[] = [];
  const bulletRegex = /^(?:[-*•‣▪◦–]|\d{1,2}[.)])\s+/;
  for (const line of cleanText(raw).split("\n").filter(Boolean)) {
    if (bulletRegex.test(line)) bullets.push(line.replace(bulletRegex, "").trim());
    else paragraphs.push(line);
  }
  return { paragraphs, bullets: bullets.filter(Boolean) };
}

function splitCsv(raw: string): string[] {
  const seen = new Set<string>();
  return raw
    .split(",")
    .map(item => cleanText(item))
    .filter(item => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()));
}

function normalizeLink(label: string, raw: string, origin: string): ResumeLink | undefined {
  const trimmed = cleanText(raw);
  if (!trimmed) return undefined;
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const href = resumeHref(candidate, origin);
  return href ? { label, text: displayUrl(href), href } : undefined;
}

function toResumeDocument(state: GuestResumeState, origin: string): ResumeDocument {
  const contact: ResumeLink[] = [];
  const email = cleanText(state.email);
  if (email && /^[^\s@]+@[^\s@]+$/.test(email)) {
    contact.push({ label: "Email", text: email, href: `mailto:${email}` });
  }
  const website = normalizeLink("Website", state.website, origin);
  if (website) contact.push(website);
  const github = normalizeLink("GitHub", state.github, origin);
  if (github) contact.push(github);

  const sections: ResumeSection[] = [];
  const summaryLines = cleanText(state.summary).split("\n").filter(Boolean);
  if (summaryLines.length) {
    sections.push({
      id: "summary",
      title: "Summary",
      paragraphs: summaryLines,
      groups: [],
      entries: []
    });
  }

  const experienceEntries: ResumeEntry[] = state.experience.flatMap(item => {
    const title = cleanText(item.role) || cleanText(item.organization);
    if (!title) return [];
    const parsed = splitBulletsAndParagraphs(item.bullets);
    return [
      {
        id: item.id,
        title,
        subtitle: cleanText(item.role) ? cleanText(item.organization) || undefined : undefined,
        dates: cleanText(item.dates) || undefined,
        paragraphs: parsed.paragraphs,
        bullets: parsed.bullets,
        details: [],
        link: normalizeLink("Link", item.url, origin)
      }
    ];
  });
  if (experienceEntries.length) {
    sections.push({
      id: "experience",
      title: "Professional Experience",
      paragraphs: [],
      groups: [],
      entries: experienceEntries
    });
  }

  const projectEntries: ResumeEntry[] = state.projects.flatMap(item => {
    const title = cleanText(item.title);
    if (!title) return [];
    const parsed = splitBulletsAndParagraphs(item.description);
    const tools = splitCsv(item.tools);
    return [
      {
        id: item.id,
        title,
        subtitle: cleanText(item.role) || undefined,
        dates: cleanText(item.dates) || undefined,
        paragraphs: parsed.paragraphs,
        bullets: parsed.bullets,
        details: tools.length ? [{ label: "Tools", text: tools.join(", ") }] : [],
        link: normalizeLink("Release", item.url, origin)
      }
    ];
  });
  if (projectEntries.length) {
    sections.push({
      id: "projects",
      title: "Shipped Projects",
      paragraphs: [],
      groups: [],
      entries: projectEntries
    });
  }

  const coreSkills = splitCsv(state.skillsCore);
  const toolSkills = splitCsv(state.skillsTools);
  const skillGroups = [
    ...(coreSkills.length ? [{ label: "Skills & Languages", items: coreSkills }] : []),
    ...(toolSkills.length ? [{ label: "Engines & Tools", items: toolSkills }] : [])
  ];
  if (skillGroups.length) {
    sections.push({
      id: "skills",
      title: "Skills",
      paragraphs: [],
      groups: skillGroups,
      entries: []
    });
  }

  const educationEntries: ResumeEntry[] = state.education.flatMap(item => {
    const title = cleanText(item.title) || cleanText(item.provider);
    if (!title) return [];
    return [
      {
        id: item.id,
        title,
        subtitle: cleanText(item.title) ? cleanText(item.provider) || undefined : undefined,
        dates: cleanText(item.dates) || undefined,
        paragraphs: [],
        bullets: [],
        details: []
      }
    ];
  });
  if (educationEntries.length) {
    sections.push({
      id: "education",
      title: "Education & Training",
      paragraphs: [],
      groups: [],
      entries: educationEntries
    });
  }

  return {
    name: cleanText(state.name) || "Your Name",
    headline: cleanText(state.headline) || undefined,
    contact,
    sections
  };
}

export function GuestResumeBuilder() {
  const person = usePerson();
  const previewId = useId();
  const [state, setState] = useState<GuestResumeState>(() => readInitialResume());
  const [exporting, setExporting] = useState<ResumeFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Free Local-Only PDF & Word Resume Builder · Foundry";
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(GUEST_RESUME_DRAFT_KEY, JSON.stringify(state));
    } catch {
      // Storage unavailable.
    }
  }, [state]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://joinfoundry.xyz";
  const doc = useMemo(() => toResumeDocument(state, origin), [state, origin]);

  const handleDownload = async (format: ResumeFormat) => {
    setError(null);
    setStatus(null);
    setExporting(format);
    try {
      const { downloadResume } = await import("../member-tools/resume/download");
      await downloadResume(doc, format);
      setStatus(format === "pdf" ? "Downloaded clean PDF resume." : "Downloaded clean Word (.docx) resume.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate the resume file. Please retry.");
    } finally {
      setExporting(null);
    }
  };

  return (
    <PageFrame>
      <div className="studio-toolkit-root">
        <PageHead
          eyebrow="100% Local-Only · Zero Watermarks · No Login Required"
          title="Free PDF & Word Resume Builder"
          body="Draft your developer or game-dev resume right in your browser and export clean, ATS-friendly PDF and Word (.docx) files. Your resume is generated locally on your device and never uploaded to any server."
          actions={
            <div className="toolkit-actions">
              <button
                type="button"
                className="button"
                disabled={exporting !== null}
                onClick={() => void handleDownload("pdf")}
              >
                <DownloadSimple size={16} aria-hidden="true" />
                {exporting === "pdf" ? "Building PDF…" : "Download PDF"}
              </button>
              <button
                type="button"
                className="button subtle"
                disabled={exporting !== null}
                onClick={() => void handleDownload("docx")}
              >
                <FileText size={16} aria-hidden="true" />
                {exporting === "docx" ? "Building Word…" : "Download Word (.docx)"}
              </button>
            </div>
          }
        />

        <div className="info-box" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <LockSimple size={16} aria-hidden="true" />
            <span>
              <strong>Private by design:</strong> Everything stays in your browser&apos;s local storage. Nothing is
              sent to our servers, and exports have zero watermarks.
            </span>
          </span>
          <div className="toolkit-actions">
            <button type="button" className="button subtle small" onClick={() => setState(EXAMPLE_RESUME)}>
              Load Example
            </button>
            <button type="button" className="button subtle small" onClick={() => setState(EMPTY_RESUME)}>
              Clear All
            </button>
          </div>
        </div>

        {error && <ErrorBox error={error} />}
        {status && (
          <p className="small" role="status" style={{ margin: 0, color: "var(--success)" }}>
            {status}
          </p>
        )}

        <div className="toolkit-split" data-clarity-mask="true">
          <div className="toolkit-stack">
            <section className="toolkit-card">
              <h2>Header &amp; Contact</h2>
              <div className="toolkit-grid-2">
                <Field label="Full Name" required>
                  <input
                    type="text"
                    value={state.name}
                    placeholder="Alex Rivera"
                    onChange={event => setState(prev => ({ ...prev, name: event.target.value }))}
                  />
                </Field>
                <Field label="Headline / Role">
                  <input
                    type="text"
                    value={state.headline}
                    placeholder="Indie Game & Tools Engineer"
                    onChange={event => setState(prev => ({ ...prev, headline: event.target.value }))}
                  />
                </Field>
                <Field label="Email (optional)">
                  <input
                    type="email"
                    value={state.email}
                    placeholder="you@studio.com"
                    onChange={event => setState(prev => ({ ...prev, email: event.target.value }))}
                  />
                </Field>
                <Field label="Portfolio / Website">
                  <input
                    type="url"
                    value={state.website}
                    placeholder="https://yourstudio.com"
                    onChange={event => setState(prev => ({ ...prev, website: event.target.value }))}
                  />
                </Field>
              </div>
              <Field label="GitHub or Profile URL">
                <input
                  type="url"
                  value={state.github}
                  placeholder="https://github.com/yourhandle"
                  onChange={event => setState(prev => ({ ...prev, github: event.target.value }))}
                />
              </Field>
              <Field label="Professional Summary">
                <textarea
                  rows={3}
                  value={state.summary}
                  placeholder="Short 1-2 sentence overview of what you build and ship."
                  onChange={event => setState(prev => ({ ...prev, summary: event.target.value }))}
                />
              </Field>
            </section>

            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <h2>Professional Experience</h2>
                <button
                  type="button"
                  className="button subtle small"
                  onClick={() =>
                    setState(prev => ({
                      ...prev,
                      experience: [
                        ...prev.experience,
                        { id: `exp-${crypto.randomUUID()}`, role: "", organization: "", dates: "", bullets: "", url: "" }
                      ]
                    }))
                  }
                >
                  <Plus size={15} aria-hidden="true" />
                  Add Role
                </button>
              </div>
              {state.experience.length === 0 && (
                <p className="small muted" style={{ margin: 0 }}>
                  No experience entries yet. Click Add Role to include work history.
                </p>
              )}
              {state.experience.map((item, idx) => (
                <div key={item.id} className="toolkit-doc-preview">
                  <div className="toolkit-grid-2">
                    <Field label="Role / Title">
                      <input
                        type="text"
                        value={item.role}
                        placeholder="Gameplay Programmer"
                        onChange={event =>
                          setState(prev => ({
                            ...prev,
                            experience: prev.experience.map((row, i) =>
                              i === idx ? { ...row, role: event.target.value } : row
                            )
                          }))
                        }
                      />
                    </Field>
                    <Field label="Company or Studio">
                      <input
                        type="text"
                        value={item.organization}
                        placeholder="Northstar Interactive"
                        onChange={event =>
                          setState(prev => ({
                            ...prev,
                            experience: prev.experience.map((row, i) =>
                              i === idx ? { ...row, organization: event.target.value } : row
                            )
                          }))
                        }
                      />
                    </Field>
                    <Field label="Dates">
                      <input
                        type="text"
                        value={item.dates}
                        placeholder="Jan 2024 – Present"
                        onChange={event =>
                          setState(prev => ({
                            ...prev,
                            experience: prev.experience.map((row, i) =>
                              i === idx ? { ...row, dates: event.target.value } : row
                            )
                          }))
                        }
                      />
                    </Field>
                    <Field label="Supporting Link (optional)">
                      <input
                        type="url"
                        value={item.url}
                        placeholder="https://"
                        onChange={event =>
                          setState(prev => ({
                            ...prev,
                            experience: prev.experience.map((row, i) =>
                              i === idx ? { ...row, url: event.target.value } : row
                            )
                          }))
                        }
                      />
                    </Field>
                  </div>
                  <Field label="Accomplishments (prefix lines with - for bullets)">
                    <textarea
                      rows={3}
                      value={item.bullets}
                      placeholder="- Shipped multiplayer room sync..."
                      onChange={event =>
                        setState(prev => ({
                          ...prev,
                          experience: prev.experience.map((row, i) =>
                            i === idx ? { ...row, bullets: event.target.value } : row
                          )
                        }))
                      }
                    />
                  </Field>
                  <div>
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() =>
                        setState(prev => ({
                          ...prev,
                          experience: prev.experience.filter((_, i) => i !== idx)
                        }))
                      }
                    >
                      <Trash size={14} aria-hidden="true" />
                      Remove Role
                    </button>
                  </div>
                </div>
              ))}
            </section>

            <section className="toolkit-card">
              <div className="toolkit-card-head">
                <h2>Shipped Projects</h2>
                <button
                  type="button"
                  className="button subtle small"
                  onClick={() =>
                    setState(prev => ({
                      ...prev,
                      projects: [
                        ...prev.projects,
                        { id: `proj-${crypto.randomUUID()}`, title: "", role: "", dates: "", tools: "", description: "", url: "" }
                      ]
                    }))
                  }
                >
                  <Plus size={15} aria-hidden="true" />
                  Add Project
                </button>
              </div>
              {state.projects.length === 0 && (
                <p className="small muted" style={{ margin: 0 }}>
                  Add indie games, open-source tools, or dev packages you have shipped.
                </p>
              )}
              {state.projects.map((item, idx) => (
                <div key={item.id} className="toolkit-doc-preview">
                  <div className="toolkit-grid-2">
                    <Field label="Project Name">
                      <input
                        type="text"
                        value={item.title}
                        placeholder="Orbital Drift"
                        onChange={event =>
                          setState(prev => ({
                            ...prev,
                            projects: prev.projects.map((row, i) =>
                              i === idx ? { ...row, title: event.target.value } : row
                            )
                          }))
                        }
                      />
                    </Field>
                    <Field label="Your Role">
                      <input
                        type="text"
                        value={item.role}
                        placeholder="Solo Developer"
                        onChange={event =>
                          setState(prev => ({
                            ...prev,
                            projects: prev.projects.map((row, i) =>
                              i === idx ? { ...row, role: event.target.value } : row
                            )
                          }))
                        }
                      />
                    </Field>
                    <Field label="Release Date">
                      <input
                        type="text"
                        value={item.dates}
                        placeholder="Oct 2025"
                        onChange={event =>
                          setState(prev => ({
                            ...prev,
                            projects: prev.projects.map((row, i) =>
                              i === idx ? { ...row, dates: event.target.value } : row
                            )
                          }))
                        }
                      />
                    </Field>
                    <Field label="Tools (comma-separated)">
                      <input
                        type="text"
                        value={item.tools}
                        placeholder="TypeScript, Godot, GLSL"
                        onChange={event =>
                          setState(prev => ({
                            ...prev,
                            projects: prev.projects.map((row, i) =>
                              i === idx ? { ...row, tools: event.target.value } : row
                            )
                          }))
                        }
                      />
                    </Field>
                  </div>
                  <Field label="Project Link">
                    <input
                      type="url"
                      value={item.url}
                      placeholder="https://"
                      onChange={event =>
                        setState(prev => ({
                          ...prev,
                          projects: prev.projects.map((row, i) =>
                            i === idx ? { ...row, url: event.target.value } : row
                          )
                        }))
                      }
                    />
                  </Field>
                  <Field label="What You Shipped (prefix lines with - for bullets)">
                    <textarea
                      rows={2}
                      value={item.description}
                      onChange={event =>
                        setState(prev => ({
                          ...prev,
                          projects: prev.projects.map((row, i) =>
                            i === idx ? { ...row, description: event.target.value } : row
                          )
                        }))
                      }
                    />
                  </Field>
                  <div>
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() =>
                        setState(prev => ({
                          ...prev,
                          projects: prev.projects.filter((_, i) => i !== idx)
                        }))
                      }
                    >
                      <Trash size={14} aria-hidden="true" />
                      Remove Project
                    </button>
                  </div>
                </div>
              ))}
            </section>

            <section className="toolkit-card">
              <h2>Skills &amp; Education</h2>
              <Field label="Skills & Languages (comma-separated)">
                <input
                  type="text"
                  value={state.skillsCore}
                  placeholder="TypeScript, Rust, C#, Shaders"
                  onChange={event => setState(prev => ({ ...prev, skillsCore: event.target.value }))}
                />
              </Field>
              <Field label="Engines & Tools (comma-separated)">
                <input
                  type="text"
                  value={state.skillsTools}
                  placeholder="Godot, Unity, Blender, Figma"
                  onChange={event => setState(prev => ({ ...prev, skillsTools: event.target.value }))}
                />
              </Field>
              <div className="toolkit-divider">
                <div className="toolkit-card-head">
                  <h3>Education &amp; Training</h3>
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() =>
                      setState(prev => ({
                        ...prev,
                        education: [
                          ...prev.education,
                          { id: `edu-${crypto.randomUUID()}`, title: "", provider: "", dates: "" }
                        ]
                      }))
                    }
                  >
                    <Plus size={15} aria-hidden="true" />
                    Add Education
                  </button>
                </div>
                {state.education.map((item, idx) => (
                  <div key={item.id} className="toolkit-doc-preview">
                    <div className="toolkit-grid-2">
                      <Field label="Degree, Course, or Certificate">
                        <input
                          type="text"
                          value={item.title}
                          onChange={event =>
                            setState(prev => ({
                              ...prev,
                              education: prev.education.map((row, i) =>
                                i === idx ? { ...row, title: event.target.value } : row
                              )
                            }))
                          }
                        />
                      </Field>
                      <Field label="Institution or Provider">
                        <input
                          type="text"
                          value={item.provider}
                          onChange={event =>
                            setState(prev => ({
                              ...prev,
                              education: prev.education.map((row, i) =>
                                i === idx ? { ...row, provider: event.target.value } : row
                              )
                            }))
                          }
                        />
                      </Field>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 12 }}>
                      <div style={{ flex: "1 1 180px" }}>
                        <Field label="Dates">
                          <input
                            type="text"
                            value={item.dates}
                            placeholder="2019 – 2023"
                            onChange={event =>
                              setState(prev => ({
                                ...prev,
                                education: prev.education.map((row, i) =>
                                  i === idx ? { ...row, dates: event.target.value } : row
                                )
                              }))
                            }
                          />
                        </Field>
                      </div>
                      <button
                        type="button"
                        className="button subtle small"
                        onClick={() =>
                          setState(prev => ({
                            ...prev,
                            education: prev.education.filter((_, i) => i !== idx)
                          }))
                        }
                      >
                        <Trash size={14} aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="toolkit-preview-sticky" aria-label="Live Resume Preview">
            <div className="toolkit-card">
              <div className="toolkit-card-head">
                <div>
                  <h2 id={previewId}>Live Resume Preview</h2>
                  <p className="toolkit-card-sub">
                    Rendered from the exact same document model that builds your PDF and .docx export.
                  </p>
                </div>
              </div>
              <ResumePreview document={doc} labelledBy={previewId} />
              <div className="toolkit-actions">
                <button
                  type="button"
                  className="button"
                  disabled={exporting !== null}
                  onClick={() => void handleDownload("pdf")}
                >
                  <DownloadSimple size={16} aria-hidden="true" />
                  {exporting === "pdf" ? "Building PDF…" : "Download PDF"}
                </button>
                <button
                  type="button"
                  className="button subtle"
                  disabled={exporting !== null}
                  onClick={() => void handleDownload("docx")}
                >
                  <FileText size={16} aria-hidden="true" />
                  {exporting === "docx" ? "Building Word…" : "Download Word (.docx)"}
                </button>
              </div>
            </div>

            <div className="toolkit-card">
              <h3 style={{ display: "inline-flex", alignItems: "center", gap: 8, margin: 0 }}>
                <SealCheck size={18} aria-hidden="true" />
                Attach Cryptographically Signed Contribution Receipts
              </h3>
              <p className="small muted" style={{ margin: 0, lineHeight: 1.55 }}>
                With a free Foundry account, every milestone accepted by a project owner in Alloy generates a
                tamper-evident public Contribution Receipt you can embed straight into your PDF and Word resumes.
              </p>
              <div className="toolkit-actions">
                <Link className="button" to={person ? "/workspace/settings" : "/register?next=/workspace/settings"}>
                  {person ? "Open My Profile Resume" : "Create Free Account"}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link className="text-link" to="/try/business-card">
                  Try 3D Business Card Free <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </div>
      <FoundryFooter marketing />
    </PageFrame>
  );
}
