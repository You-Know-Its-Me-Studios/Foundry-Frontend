import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  CreditCard,
  IdentificationCard,
  LockSimple,
  ShieldCheck,
  Terminal,
  UserCircle,
  type Icon
} from "@/components/icons";
import { Link, Navigate } from "../components/ApplicationNavigation";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { ProfileNames } from "../components/ProfileNames";
import { DataState } from "../components/ExpansionUI";
import { Avatar, Badge, ErrorBox, Field } from "../components/ui";
import { profilePath } from "../domain/profile-path";
import { profileIssues, needsPublicationRequirements } from "../domain/profile-publication";
import type { Profile } from "../domain/models";
import { API_BASE, request } from "../services/api";
import { applicationUrl } from "../services/application";
import { AccountSettings } from "./AccountSettings";
import { Security } from "./Security";
import { Billing } from "./Billing";
import { NotificationPreferences } from "./NotificationPreferences";
import { AgentSettings } from "./AgentSettings";
import { Settings as PrivacySettings } from "./Workspace";
import "./foundry-workspace.css";
import "./foundry-settings.css";

export type UnifiedSettingsSection =
  | "profile"
  | "account"
  | "security"
  | "billing"
  | "notifications"
  | "agents"
  | "privacy";

export type UnifiedSettingsPageProps = {
  initialSection?: UnifiedSettingsSection;
};

type SectionDef = {
  id: UnifiedSettingsSection;
  label: string;
  shortLabel: string;
  summary: string;
  Icon: Icon;
};

const SECTIONS: readonly SectionDef[] = [
  {
    id: "profile",
    label: "Profile",
    shortLabel: "Profile",
    summary: "Display name, handle, bio, and public profile links.",
    Icon: UserCircle
  },
  {
    id: "account",
    label: "Account & sign-in",
    shortLabel: "Account",
    summary: "Email, sign-in providers, password, theme, sessions, and data export.",
    Icon: IdentificationCard
  },
  {
    id: "security",
    label: "Security",
    shortLabel: "Security",
    summary: "Two-step verification, recovery codes, passkeys, and ID verification.",
    Icon: ShieldCheck
  },
  {
    id: "billing",
    label: "Billing & plans",
    shortLabel: "Billing",
    summary: "Plan status, suites, Player Pass, Amity credits, Foundry fees, storage, and tax details.",
    Icon: CreditCard
  },
  {
    id: "notifications",
    label: "Notifications",
    shortLabel: "Notifications",
    summary: "In-app and email alerts across Foundry, Alloy, and Glint.",
    Icon: Bell
  },
  {
    id: "agents",
    label: "AI agents & MCP",
    shortLabel: "AI & MCP",
    summary: "MCP server endpoint, connected apps, tokens, webhooks, and access log.",
    Icon: Terminal
  },
  {
    id: "privacy",
    label: "Privacy & agreements",
    shortLabel: "Privacy",
    summary: "Profile visibility, blocked accounts, and signed agreements.",
    Icon: LockSimple
  }
];

const SECTION_IDS = new Set<UnifiedSettingsSection>(SECTIONS.map(item => item.id));

function resolveSectionTarget(
  initialSection: UnifiedSettingsSection | undefined,
  hash: string
): { section: UnifiedSettingsSection; elementId: string; shouldScroll: boolean } {
  const cleanHash = hash.replace(/^#/, "").toLowerCase();
  if (cleanHash === "identity") {
    return { section: "security", elementId: "identity", shouldScroll: true };
  }
  if (cleanHash === "agreements") {
    return { section: "privacy", elementId: "agreements", shouldScroll: true };
  }
  if (SECTION_IDS.has(cleanHash as UnifiedSettingsSection)) {
    const id = cleanHash as UnifiedSettingsSection;
    return { section: id, elementId: id, shouldScroll: true };
  }
  if (initialSection && SECTION_IDS.has(initialSection)) {
    return {
      section: initialSection,
      elementId: initialSection,
      shouldScroll: initialSection !== "profile"
    };
  }
  return { section: "profile", elementId: "profile", shouldScroll: false };
}

function scrollToTarget(elementId: string, smooth = true) {
  const target = document.getElementById(elementId);
  if (!target) return false;
  const reduced =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView?.({
    behavior: smooth && !reduced ? "smooth" : "auto",
    block: "start"
  });
  return true;
}

function ProfileQuickSection() {
  const person = usePerson();
  const { services } = useApp();
  const task = useTask();
  const [draft, setDraft] = useState<Profile | null>(person ?? null);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!person) return;
    setDraft(current => {
      if (!current || current.id !== person.id) return person;
      return current;
    });
  }, [person]);

  if (!person || !draft) return null;

  const dirty =
    draft.name !== person.name ||
    draft.handle !== person.handle ||
    (draft.headline || "") !== (person.headline || "") ||
    (draft.bio || "") !== (person.bio || "");

  const visibilityLabel =
    person.visibility === "public"
      ? "Public"
      : person.visibility === "members"
        ? "Members only"
        : "Private";

  const updateDraft = (patch: Partial<Profile>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    setSavedNotice(false);
    task.clearError();
    if (Object.keys(issues).length) {
      setIssues(profileIssues(next, needsPublicationRequirements(person, next)));
    }
  };

  return (
    <div className="unified-settings-subpage unified-profile-subpage">
      <div className="settings-stack">
        <section className="settings-band" aria-labelledby="settings-profile-basics-heading">
          <div className="settings-band-meta">
            <h3 id="settings-profile-basics-heading">Studio Identity</h3>
            <p className="settings-band-desc">
              Shown on your projects, devlogs, and tests across Foundry, Alloy, and Glint.
            </p>
          </div>
          <div className="settings-band-body settings-card">
            <div className="unified-profile-summary-row">
              <div className="unified-profile-identity">
                <Avatar person={person} size="portrait" />
                <div className="unified-profile-identity-copy">
                  <div className="unified-profile-name-line">
                    <strong>{person.name || "Your Profile"}</strong>
                    <Badge tone={person.visibility === "public" ? "active" : undefined}>
                      {visibilityLabel}
                    </Badge>
                  </div>
                  <span className="small muted unified-profile-handle">
                    @{person.handle || "handle"}
                  </span>
                </div>
              </div>
              <div className="actions">
                <Link className="button subtle small" to="/workspace/profile">
                  Edit Full Profile &amp; Resume
                </Link>
                <Link className="button subtle small" to={profilePath(person)}>
                  View Public Profile
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <form
              className="form-stack unified-profile-form"
              noValidate
              onSubmit={event => {
                event.preventDefault();
                if (task.pending || !dirty) return;
                const fieldIssues = profileIssues(
                  draft,
                  needsPublicationRequirements(person, draft)
                );
                const relevantIssues: Record<string, string> = {};
                for (const key of ["name", "handle", "headline", "bio"] as const) {
                  if (fieldIssues[key]) relevantIssues[key] = fieldIssues[key];
                }
                if (Object.keys(relevantIssues).length > 0) {
                  setIssues(relevantIssues);
                  return;
                }
                void task.run(async () => {
                  const {
                    notifications: _notifications,
                    portfolioUrl: _portfolioUrl,
                    ...profileInput
                  } = draft;
                  const saved = await services.profiles.update(profileInput);
                  setDraft(saved);
                  setIssues({});
                  setSavedNotice(true);
                }, "Profile basics saved.");
              }}
            >
              <ProfileNames
                name={draft.name}
                handle={draft.handle}
                errors={{ ...task.error?.fields, ...issues }}
                onChange={patch => updateDraft(patch)}
              />
              <Field
                name="headline"
                label="Headline"
                hint="Role, specialty, or studio focus."
                error={issues.headline || task.error?.fields?.headline}
              >
                <input
                  value={draft.headline || ""}
                  maxLength={140}
                  placeholder="Systems programmer & indie studio founder"
                  onChange={event => updateDraft({ headline: event.target.value })}
                />
              </Field>
              <Field
                name="bio"
                label="Studio / Bio"
                hint="Shown at the top of your public Foundry profile."
                error={issues.bio || task.error?.fields?.bio}
              >
                <textarea
                  rows={3}
                  value={draft.bio || ""}
                  maxLength={2000}
                  placeholder="Tell collaborators and players what you build."
                  onChange={event => updateDraft({ bio: event.target.value })}
                />
              </Field>
              <ErrorBox error={task.error} />
              <div className="unified-inline-save-bar">
                <div className="account-save-footer" data-dirty={dirty || undefined}>
                  <span className="muted small" role="status" aria-live="polite">
                    {task.pending
                      ? "Saving profile…"
                      : dirty
                        ? "Unsaved profile changes"
                        : savedNotice
                          ? "Profile saved"
                          : "Up to date"}
                  </span>
                  <div className="actions">
                    <button
                      type="button"
                      className="button subtle small"
                      disabled={task.pending || !dirty}
                      onClick={() => {
                        setDraft(person);
                        setIssues({});
                        setSavedNotice(false);
                        task.clearError();
                      }}
                    >
                      Reset
                    </button>
                    <button type="submit" className="button small" disabled={task.pending || !dirty}>
                      Save Profile
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </section>

        <section className="settings-band" aria-labelledby="settings-profile-presence-heading">
          <div className="settings-band-meta">
            <h3 id="settings-profile-presence-heading">Presence &amp; Links</h3>
            <p className="settings-band-desc">
              Open your full resume, portfolio, 3D card, or link page editor.
            </p>
          </div>
          <div className="settings-band-body settings-card">
            <div className="unified-presence-links">
              <Link className="unified-presence-tile" to="/workspace/profile">
                <span>
                  <strong>Profile &amp; Resume</strong>
                  <small>Skills, experience, work samples, and availability</small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link className="unified-presence-tile" to="/workspace/publishing">
                <span>
                  <strong>Portfolio</strong>
                  <small>Selected projects and custom domain publishing</small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link className="unified-presence-tile" to="/business-card">
                <span>
                  <strong>3D Business Card</strong>
                  <small>Shareable studio card and public token</small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link className="unified-presence-tile" to="/workspace/link-hub">
                <span>
                  <strong>Link-in-Bio</strong>
                  <small>Public links for Foundry, Alloy, and Glint</small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

type AgreementCopy = {
  id: string;
  policyId?: string;
  title?: string;
  role?: string;
  version?: string | number;
  at?: string;
  method?: string;
  url: string;
};

type AgreementDocuments = {
  page: number;
  nextPage: number | null;
  commercial: AgreementCopy[];
  accepted: AgreementCopy[];
  seller: AgreementCopy & { copies: AgreementCopy[] };
  projects: AgreementCopy[];
};

function EmbeddedAgreementsBand() {
  const [page, setPage] = useState(1);
  const state = useExpansion(`agreement-documents:${page}`, () =>
    request<AgreementDocuments>(`/agreements/documents?page=${page}`)
  );

  const rows = state.data
    ? [
        ...state.data.accepted
          .filter(row => !state.data?.commercial?.some(signed => signed.policyId === row.id))
          .map(row => ({
            ...row,
            status: "Accepted",
            badge: "Accepted" as const,
            key: `policy:${row.id}`
          })),
        ...(state.data.commercial || []).map(row => ({
          ...row,
          status: "Signed",
          badge: "Signed" as const,
          key: `commercial:${row.id}`
        })),
        ...(state.data.seller?.copies || []).map(row => ({
          ...row,
          title: "Marketplace Seller Agreement",
          status: row.method === "clickwrap" ? "Accepted electronically" : "Signed",
          badge: row.method === "clickwrap" ? ("Accepted" as const) : ("Signed" as const),
          key: `seller:${row.id}`
        })),
        ...(state.data.projects || []).map(row => ({
          ...row,
          status: "Accepted",
          badge: "Accepted" as const,
          key: `project:${row.id}`
        }))
      ].sort((a, b) => (b.at || "").localeCompare(a.at || ""))
    : [];

  return (
    <div id="agreements" className="unified-settings-subpage foundry-agreements">
      <div className="settings-stack">
        <section className="settings-band" aria-labelledby="settings-agreements-heading">
          <div className="settings-band-meta">
            <h3 id="settings-agreements-heading">Agreements</h3>
            <p className="settings-band-desc">
              Accepted platform terms, seller terms, and signed agreements.
            </p>
          </div>
          <div className="settings-band-body settings-card">
            <DataState
              loadingLabel="Loading Agreements…"
              loading={state.loading}
              error={state.error}
              hasData={!!state.data}
              retry={() => void state.refresh()}
            >
              {state.data && (
                <>
                  {rows.length === 0 ? (
                    <p className="muted small">No recorded agreements yet.</p>
                  ) : (
                    <div className="settings-table-wrap">
                      <table
                        className="settings-table settings-agreements-table"
                        aria-label="Accepted and signed agreements"
                      >
                        <thead>
                          <tr>
                            <th scope="col">Agreement</th>
                            <th scope="col">Status</th>
                            <th scope="col" className="is-actions">Copy</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map(row => {
                            const url = applicationUrl(`${API_BASE}${row.url}`);
                            const sep = url.includes("?") ? "&" : "?";
                            return (
                              <tr key={row.key}>
                                <td className="agreement-col-primary">
                                  <strong>
                                    {row.title || "Seller Agreement"}
                                    {row.role ? ` · ${row.role}` : ""}
                                  </strong>
                                  <div className="small muted">
                                    {row.version ? `Version ${row.version} · ` : ""}
                                    {row.status}
                                    {row.at ? ` · ${new Date(row.at).toLocaleDateString()}` : ""}
                                  </div>
                                </td>
                                <td className="agreement-col-status">
                                  <Badge tone="active">{row.badge}</Badge>
                                </td>
                                <td className="agreement-col-actions is-actions">
                                  <div className="actions">
                                    <a
                                      className="button subtle small"
                                      href={`${url}${sep}view=1`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      View
                                    </a>
                                    <a
                                      className="button subtle small agreement-download"
                                      href={`${url}${sep}download=1`}
                                      download
                                    >
                                      Download
                                    </a>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {(page > 1 || state.data.nextPage) && (
                    <nav className="actions" aria-label="Agreement Pages">
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={page === 1 || state.loading}
                        onClick={() => setPage(page - 1)}
                      >
                        Previous
                      </button>
                      <span className="small muted">Page {page}</span>
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={!state.data.nextPage || state.loading}
                        onClick={() => setPage(state.data!.nextPage!)}
                      >
                        More Agreements
                      </button>
                    </nav>
                  )}
                </>
              )}
            </DataState>
          </div>
        </section>
      </div>
    </div>
  );
}

/** Concept 9 + Concept 6 Unified Single-Scroll Settings page with sticky inner left jump rail
 * and deep-link section scroll synchronization across all real account & studio controls. */
export function UnifiedSettingsPage({ initialSection }: UnifiedSettingsPageProps) {
  const location = useLocation();
  const [params] = useSearchParams();
  const person = usePerson();
  const requestedTab = params.get("tab");

  // Preserve legacy `/workspace/settings?tab=portfolio|experience|availability|profile` redirects.
  const legacyProfileTab =
    !initialSection &&
    requestedTab &&
    ["profile", "portfolio", "experience", "availability"].includes(requestedTab);

  const resolved = resolveSectionTarget(initialSection, location.hash);
  const [activeSection, setActiveSection] = useState<UnifiedSettingsSection>(resolved.section);
  const suppressObserverUntil = useRef(0);
  const mobileNavRef = useRef<HTMLElement>(null);
  const streamRef = useRef<HTMLDivElement>(null);
  const cancelDeepLinkRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const next = resolveSectionTarget(initialSection, location.hash);
    setActiveSection(next.section);
    cancelDeepLinkRef.current?.();
    cancelDeepLinkRef.current = null;
    if (!next.shouldScroll) return;

    const HYDRATION_WINDOW_MS = 1200;
    suppressObserverUntil.current = Date.now() + HYDRATION_WINDOW_MS;

    let active = true;
    let pendingRaf: number | undefined;
    let resizeObserver: ResizeObserver | undefined;
    const timers: number[] = [];

    const align = () => {
      if (!active) return;
      scrollToTarget(next.elementId, false);
    };

    const scheduleAlign = () => {
      if (!active || pendingRaf !== undefined) return;
      let fired = false;
      const id = window.requestAnimationFrame(() => {
        fired = true;
        pendingRaf = undefined;
        align();
      });
      if (!fired) pendingRaf = id;
    };

    const stop = (fromUserInteraction = false) => {
      if (!active) return;
      active = false;
      if (pendingRaf !== undefined) {
        window.cancelAnimationFrame(pendingRaf);
        pendingRaf = undefined;
      }
      for (const timer of timers) window.clearTimeout(timer);
      timers.length = 0;
      resizeObserver?.disconnect();
      resizeObserver = undefined;
      window.removeEventListener("wheel", onUserInterrupt);
      window.removeEventListener("pointerdown", onUserInterrupt);
      window.removeEventListener("touchstart", onUserInterrupt);
      window.removeEventListener("keydown", onUserInterrupt);
      if (fromUserInteraction) {
        suppressObserverUntil.current = 0;
      }
      if (cancelDeepLinkRef.current === stopFromCleanup) {
        cancelDeepLinkRef.current = null;
      }
    };

    const onUserInterrupt = () => stop(true);
    const stopFromCleanup = () => stop(false);
    cancelDeepLinkRef.current = stopFromCleanup;

    window.addEventListener("wheel", onUserInterrupt, { passive: true });
    window.addEventListener("pointerdown", onUserInterrupt, { passive: true });
    window.addEventListener("touchstart", onUserInterrupt, { passive: true });
    window.addEventListener("keydown", onUserInterrupt);

    scheduleAlign();
    timers.push(window.setTimeout(scheduleAlign, 180));
    timers.push(window.setTimeout(scheduleAlign, 480));
    timers.push(window.setTimeout(() => stop(false), HYDRATION_WINDOW_MS));

    if (typeof ResizeObserver !== "undefined" && streamRef.current) {
      resizeObserver = new ResizeObserver(() => {
        scheduleAlign();
      });
      resizeObserver.observe(streamRef.current);
      for (const section of SECTIONS) {
        const chapter = document.getElementById(section.id);
        if (chapter) resizeObserver.observe(chapter);
      }
    }

    return stopFromCleanup;
  }, [initialSection, location.hash]);

  useEffect(() => {
    let rafId: number | undefined;

    const updateActiveFromScroll = () => {
      rafId = undefined;
      if (Date.now() < suppressObserverUntil.current) return;
      if (typeof window === "undefined" || typeof document === "undefined") return;

      const navRect = mobileNavRef.current?.getBoundingClientRect();
      const stickyBottom =
        navRect && navRect.height > 0 && navRect.bottom > 0 ? navRect.bottom + 18 : 112;

      const docEl = document.documentElement;
      const atBottom =
        docEl.scrollHeight > window.innerHeight + 32 &&
        window.scrollY + window.innerHeight >= docEl.scrollHeight - 24;
      if (atBottom) {
        const last = SECTIONS[SECTIONS.length - 1];
        if (last && document.getElementById(last.id)) {
          setActiveSection(prev => (prev === last.id ? prev : last.id));
          return;
        }
      }

      let current: UnifiedSettingsSection = SECTIONS[0].id;
      for (const section of SECTIONS) {
        const node = document.getElementById(section.id);
        if (!node) continue;
        if (node.getBoundingClientRect().top <= stickyBottom) {
          current = section.id;
        } else {
          break;
        }
      }
      setActiveSection(prev => (prev === current ? prev : current));
    };

    const scheduleUpdate = () => {
      if (rafId !== undefined) return;
      rafId = window.requestAnimationFrame(updateActiveFromScroll);
    };

    const releaseSuppression = () => {
      if (suppressObserverUntil.current > 0) {
        suppressObserverUntil.current = 0;
        scheduleUpdate();
      }
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    window.addEventListener("wheel", releaseSuppression, { passive: true });
    window.addEventListener("touchstart", releaseSuppression, { passive: true });

    return () => {
      if (rafId !== undefined) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("wheel", releaseSuppression);
      window.removeEventListener("touchstart", releaseSuppression);
    };
  }, []);

  useEffect(() => {
    const nav = mobileNavRef.current;
    if (!nav) return;
    const activePill = nav.querySelector<HTMLElement>(".unified-settings-jump-pill.is-active");
    if (!activePill) return;
    // Scroll ONLY the horizontal pill container; never call Element.scrollIntoView() on a sticky
    // nav child because Chromium scrolls the outer viewport and aborts smooth vertical jumps.
    const targetLeft = Math.max(
      0,
      activePill.offsetLeft - (nav.clientWidth - activePill.offsetWidth) / 2
    );
    if (typeof nav.scrollTo === "function") {
      const reduced =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      nav.scrollTo({ left: targetLeft, behavior: reduced ? "auto" : "smooth" });
    } else {
      nav.scrollLeft = targetLeft;
    }
  }, [activeSection]);

  const jumpToSection = useCallback((id: UnifiedSettingsSection) => {
    cancelDeepLinkRef.current?.();
    cancelDeepLinkRef.current = null;
    suppressObserverUntil.current = Date.now() + 900;
    setActiveSection(id);
    scrollToTarget(id, true);
    try {
      const nextUrl = `${window.location.pathname}${window.location.search}#${id}`;
      window.history.replaceState(window.history.state, "", nextUrl);
    } catch {
      /* History replacement is optional in restricted environments. */
    }
  }, []);

  if (legacyProfileTab) {
    const next = new URLSearchParams(params);
    if (requestedTab === "profile") next.delete("tab");
    const search = next.toString();
    return <Navigate replace to={`/workspace/profile${search ? `?${search}` : ""}`} />;
  }

  return (
    <section className="account-page unified-settings-page" aria-labelledby="unified-settings-title">
      <header className="unified-settings-header">
        <div>
          <h1 id="unified-settings-title">Settings</h1>
        </div>
        <div className="actions">
          <Link className="button subtle small" to="/pricing">
            Plans &amp; Pricing
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
          {person && (
            <Link className="button subtle small" to={profilePath(person)}>
              Public Profile
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          )}
        </div>
      </header>

      <nav
        ref={mobileNavRef}
        className="unified-settings-mobile-jump"
        aria-label="Settings sections"
      >
        {SECTIONS.map(({ id, shortLabel }) => (
          <a
            key={id}
            href={`#${id}`}
            className={`unified-settings-jump-pill${activeSection === id ? " is-active" : ""}`}
            aria-current={activeSection === id ? "location" : undefined}
            onClick={event => {
              event.preventDefault();
              jumpToSection(id);
            }}
          >
            {shortLabel}
          </a>
        ))}
      </nav>

      <div className="unified-settings-layout">
        <aside className="unified-settings-rail" aria-label="Settings sections">
          <nav className="unified-settings-rail-nav">
            {SECTIONS.map(({ id, label, Icon }) => (
              <a
                key={id}
                href={`#${id}`}
                className={`unified-settings-rail-link${activeSection === id ? " is-active" : ""}`}
                aria-current={activeSection === id ? "location" : undefined}
                onClick={event => {
                  event.preventDefault();
                  jumpToSection(id);
                }}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{label}</span>
              </a>
            ))}
          </nav>
          <div className="unified-settings-rail-foot">
            <Link className="unified-settings-rail-aux" to="/workspace/profile">
              <span>Profile &amp; Resume</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
            {person && (
              <Link className="unified-settings-rail-aux" to={profilePath(person)}>
                <span>Public Profile</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            )}
          </div>
        </aside>

        <div ref={streamRef} className="unified-settings-stream">
          <section id="profile" className="unified-settings-chapter" aria-labelledby="chapter-profile">
            <header className="unified-chapter-head">
              <h2 id="chapter-profile">Profile</h2>
              <p>{SECTIONS[0].summary}</p>
            </header>
            <ProfileQuickSection />
          </section>

          <section id="account" className="unified-settings-chapter" aria-labelledby="chapter-account">
            <header className="unified-chapter-head">
              <h2 id="chapter-account">Account &amp; sign-in</h2>
              <p>{SECTIONS[1].summary}</p>
            </header>
            <AccountSettings embedded />
          </section>

          <section id="security" className="unified-settings-chapter" aria-labelledby="chapter-security">
            <header className="unified-chapter-head">
              <h2 id="chapter-security">Security</h2>
              <p>{SECTIONS[2].summary}</p>
            </header>
            <Security embedded />
          </section>

          <section id="billing" className="unified-settings-chapter" aria-labelledby="chapter-billing">
            <header className="unified-chapter-head">
              <h2 id="chapter-billing">Billing &amp; plans</h2>
              <p>{SECTIONS[3].summary}</p>
            </header>
            <Billing embedded />
          </section>

          <section
            id="notifications"
            className="unified-settings-chapter"
            aria-labelledby="chapter-notifications"
          >
            <header className="unified-chapter-head">
              <h2 id="chapter-notifications">Notifications</h2>
              <p>{SECTIONS[4].summary}</p>
            </header>
            {person && <NotificationPreferences embedded />}
          </section>

          <section id="agents" className="unified-settings-chapter" aria-labelledby="chapter-agents">
            <header className="unified-chapter-head">
              <h2 id="chapter-agents">AI agents &amp; MCP</h2>
              <p>{SECTIONS[5].summary}</p>
            </header>
            <AgentSettings embedded />
          </section>

          <section id="privacy" className="unified-settings-chapter" aria-labelledby="chapter-privacy">
            <header className="unified-chapter-head">
              <h2 id="chapter-privacy">Privacy &amp; agreements</h2>
              <p>{SECTIONS[6].summary}</p>
            </header>
            {person && <PrivacySettings embedded />}
            <EmbeddedAgreementsBand />
          </section>
        </div>
      </div>
    </section>
  );
}

export default UnifiedSettingsPage;
