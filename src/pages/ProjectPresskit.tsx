import { useState } from "react";
import { useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Copy, FileText } from "@/components/icons";
import { useExpansion } from "../app/expansion";
import { Link } from "../components/ApplicationNavigation";
import { DataState } from "../components/ExpansionUI";
import { PageFrame } from "../components/PageFrame";
import { Avatar, Badge, DateLabel, PageHead } from "../components/ui";
import { enumLabel } from "../domain/labels";
import { profilePath } from "../domain/profile-path";
import { API_BASE, request } from "../services/api";
import "./project-studio-tools.css";

interface PublicPresskit {
  project: {
    id: string;
    name: string;
    tagline: string;
    overview: string;
    category: string;
    categories: string[];
    stage: string;
    funding: string;
    platforms: string;
    stack: string[];
    nextMilestone: string;
    cover: string;
    coverMediaId?: string;
    coverAlt?: string;
    aiTools: string;
    humanReview: string;
    createdAt: string;
    updatedAt: string;
  };
  owner: {
    id: string;
    name: string;
    handle: string;
    slug?: string;
    headline: string;
  } | null;
  facts: {
    teamSize: number;
    openRoleCount: number;
    completedMilestones: number;
    totalMilestones: number;
    publishedUpdatesCount: number;
  };
  credits: {
    profileId: string;
    name: string;
    handle: string;
    slug?: string;
    roleTitle: string;
    isOwner: boolean;
  }[];
  milestones: {
    id: string;
    title: string;
    dueAt: string;
    status: string;
  }[];
  updates: {
    id: string;
    title: string;
    body: string;
    createdAt: string;
  }[];
  evidence: {
    id: string;
    title: string;
    kind: string;
    description: string;
    url?: string;
    mediaId?: string;
  }[];
  builtWith: { id: string; title: string; summary?: string }[];
}

function buildFactSheetMarkdown(kit: PublicPresskit, origin: string) {
  const projectUrl = `${origin}/projects/${encodeURIComponent(kit.project.id)}`;
  const presskitUrl = `${projectUrl}/presskit`;
  const lines = [
    `# ${kit.project.name} - Fact Sheet`,
    "",
    kit.project.tagline ? `> ${kit.project.tagline}` : "",
    "",
    `- Project Page: ${projectUrl}`,
    `- Presskit: ${presskitUrl}`,
    `- Creator: ${kit.owner ? `${kit.owner.name} (@${kit.owner.handle})` : "Private profile"}`,
    `- Stage: ${kit.project.stage}`,
    `- Funding: ${kit.project.funding}`,
    `- Platforms: ${kit.project.platforms || "Not specified"}`,
    `- Stack: ${kit.project.stack.length ? kit.project.stack.join(", ") : "Not specified"}`,
    `- Team Size: ${kit.facts.teamSize}`,
    `- Milestones: ${kit.facts.completedMilestones}/${kit.facts.totalMilestones} completed`,
    "",
    "## Overview",
    "",
    kit.project.overview || "No overview provided."
  ];
  if (kit.credits.length) {
    lines.push("", "## Team Credits", "");
    for (const member of kit.credits) {
      lines.push(`- ${member.name} (@${member.handle}) - ${member.roleTitle}`);
    }
  }
  if (kit.builtWith.length) {
    lines.push("", "## Built With", "");
    for (const item of kit.builtWith) lines.push(`- ${item.title}`);
  }
  lines.push("\nPowered by Foundry (https://joinfoundry.xyz)");
  return lines.filter(Boolean).join("\n");
}

export function ProjectPresskit() {
  const { projectId = "" } = useParams();
  const [copied, setCopied] = useState(false);
  const state = useExpansion(`public-presskit:${projectId}`, () =>
    request<PublicPresskit>(`/public/projects/${encodeURIComponent(projectId)}/presskit`)
  );
  const kit = state.data;

  async function copyFactSheet() {
    if (!kit) return;
    await navigator.clipboard.writeText(buildFactSheetMarkdown(kit, window.location.origin));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <PageFrame className="presskit-page">
      <Link className="back-link" to={`/projects/${encodeURIComponent(projectId)}`}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to Project
      </Link>
      <DataState
        variant="page"
        loading={state.loading}
        hasData={!!kit}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {kit && (
          <>
            <PageHead
              title={kit.project.name}
              body={kit.project.tagline}
              actions={
                <>
                  <Badge tone="active">Live Project Presskit</Badge>
                  <Badge>{enumLabel(kit.project.stage)}</Badge>
                  <button type="button" className="button subtle small" onClick={() => void copyFactSheet()}>
                    <Copy size={18} aria-hidden="true" />
                    {copied ? "Fact Sheet Copied" : "Copy Fact Sheet (Markdown)"}
                  </button>
                </>
              }
            />
            {kit.project.coverMediaId && (
              <img
                className="presskit-cover"
                src={`${API_BASE}/media/${encodeURIComponent(kit.project.coverMediaId)}`}
                alt={kit.project.coverAlt || kit.project.name}
              />
            )}
            <div className="presskit-grid">
              <aside className="presskit-facts" aria-label="Project fact sheet">
                <h2>Fact Sheet</h2>
                <dl>
                  <div>
                    <dt>Creator</dt>
                    <dd>
                      {kit.owner ? (
                        <Link to={profilePath({ id: kit.owner.id, slug: kit.owner.slug })}>
                          {kit.owner.name} (@{kit.owner.handle})
                        </Link>
                      ) : (
                        "Private profile"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Stage &amp; Funding</dt>
                    <dd>
                      {enumLabel(kit.project.stage)} · {enumLabel(kit.project.funding)}
                    </dd>
                  </div>
                  {kit.project.platforms && (
                    <div>
                      <dt>Platforms</dt>
                      <dd>{kit.project.platforms}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Team Size</dt>
                    <dd>{kit.facts.teamSize}</dd>
                  </div>
                  <div>
                    <dt>Milestones</dt>
                    <dd>
                      {kit.facts.completedMilestones} of {kit.facts.totalMilestones} completed
                    </dd>
                  </div>
                  {kit.project.stack.length > 0 && (
                    <div>
                      <dt>Stack &amp; Tools</dt>
                      <dd>{kit.project.stack.join(", ")}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Last Updated</dt>
                    <dd>
                      <DateLabel value={kit.project.updatedAt} />
                    </dd>
                  </div>
                </dl>
              </aside>
              <div className="presskit-main">
                <section className="panel">
                  <h2>Overview</h2>
                  <p>{kit.project.overview}</p>
                  {kit.project.nextMilestone && (
                    <>
                      <h3>Current Milestone</h3>
                      <p>{kit.project.nextMilestone}</p>
                    </>
                  )}
                </section>
                {kit.credits.length > 0 && (
                  <section className="panel">
                    <h2>Verified Team Credits</h2>
                    <ul className="presskit-credits">
                      {kit.credits.map(member => (
                        <li key={member.profileId}>
                          <Avatar person={{ name: member.name }} />
                          <span>
                            <Link to={profilePath({ id: member.profileId, slug: member.slug })}>
                              {member.name}
                            </Link>
                            <small>
                              @{member.handle} · {member.roleTitle}
                            </small>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {kit.builtWith.length > 0 && (
                  <section className="panel">
                    <h2>Built With</h2>
                    <ul className="presskit-list">
                      {kit.builtWith.map(item => (
                        <li key={item.id}>
                          <Link to={`/marketplace/products/${encodeURIComponent(item.id)}`}>
                            {item.title}
                          </Link>
                          {item.summary ? ` - ${item.summary}` : ""}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {kit.evidence.length > 0 && (
                  <section className="panel">
                    <h2>Public Work Samples</h2>
                    <ul className="presskit-evidence">
                      {kit.evidence.map(item => (
                        <li key={item.id}>
                          <FileText size={20} aria-hidden="true" />
                          <span>
                            <strong>{item.title}</strong>
                            <small>
                              {enumLabel(item.kind)}
                              {item.description ? ` · ${item.description}` : ""}
                            </small>
                          </span>
                          {item.url && (
                            <a
                              className="text-link"
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              View link <ArrowRight size={16} aria-hidden="true" />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {kit.updates.length > 0 && (
                  <section className="panel">
                    <h2>Recent Updates</h2>
                    {kit.updates.map(update => (
                      <article key={update.id}>
                        <h3>
                          {update.title} · <DateLabel value={update.createdAt} />
                        </h3>
                        <p>{update.body}</p>
                      </article>
                    ))}
                  </section>
                )}
              </div>
            </div>
            <aside
              className="panel"
              aria-label="Host your project on Foundry"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16,
                padding: "20px 24px"
              }}
            >
              <div style={{ flex: "1 1 280px", minWidth: 0 }}>
                <strong style={{ display: "block", fontSize: 16 }}>
                  Host your project &amp; auto-generated presskit free on Foundry
                </strong>
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
                  Share verified team credits, live milestones, public work samples, and copy-ready fact sheets.
                </p>
              </div>
              <Link className="button small" to="/register">
                Create Free Account <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </aside>
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
