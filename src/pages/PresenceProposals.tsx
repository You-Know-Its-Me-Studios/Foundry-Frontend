import { useEffect, useState } from "react";
import { AccountPage } from "../app/AccountLayout";
import { useApp, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { dollars } from "../components/ExpansionUI";
import {
  SandboxPreviewBanner,
  SandboxUnlockButton,
  useMembership,
  useUpgradeDraft
} from "../components/MembershipTools";
import { CopyTextButton, PresenceHubBar } from "../components/PresenceHubBar";
import { Badge, DateLabel, ErrorBox, Field } from "../components/ui";
import { request } from "../services/api";
import "../styles/toolkit-primitives.css";

type PortfolioLead = {
  id: string;
  senderName: string;
  senderEmail: string;
  company: string;
  budget: string;
  message: string;
  status: string;
  createdAt: string;
};

type ProposalItem = {
  id: string;
  shareToken: string;
  title: string;
  clientName: string;
  totalCents: number;
  status: string;
  viewCount: number;
  firstViewedAt?: string;
  convertedEngagementId?: string;
};

export function PresenceProposals() {
  const { toast } = useApp();
  const task = useTask();
  const membership = useMembership();
  const features = membership.data?.features || {};
  const proposalsLocked = Boolean(membership.data) && !features["freelance-proposals"];

  const [leads, setLeads] = useState<PortfolioLead[]>([]);
  const [proposals, setProposals] = useState<ProposalItem[]>([]);
  const [propForm, setPropForm] = useState({
    title: "",
    clientName: "",
    clientEmail: "",
    clientCompany: "",
    summary: "",
    deliverablesText: "",
    totalDollars: "1500",
    timeline: "2 weeks",
    terms: "50% upfront, 50% upon milestone approval."
  });
  const [propMilestones, setPropMilestones] = useState<
    { id: string; title: string; amountDollars: string; dueLabel: string }[]
  >([]);
  const [msTitle, setMsTitle] = useState("");
  const [msDollars, setMsDollars] = useState("");
  const [msDue, setMsDue] = useState("");

  useUpgradeDraft(
    "freelance-proposal",
    { propForm, propMilestones },
    saved => {
      if (saved?.propForm) setPropForm(saved.propForm);
      if (Array.isArray(saved?.propMilestones)) setPropMilestones(saved.propMilestones);
    },
    Boolean(membership.data)
  );

  useEffect(() => {
    request<{ items: PortfolioLead[] }>("/member-tools/portfolio-leads")
      .then(r => setLeads(r.items || []))
      .catch(() => undefined);
    request<{ items: ProposalItem[] }>("/member-tools/proposals")
      .then(r => setProposals(r.items || []))
      .catch(() => undefined);
  }, []);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://joinfoundry.xyz";
  const parsedDeliverables = propForm.deliverablesText
    .split("\n")
    .map(s => s.trim())
    .filter(Boolean);

  return (
    <AccountPage
      title="Leads & Proposals"
      body="Review Hire Me inquiries from your portfolio and send shareable Statements of Work with view receipts."
    >
      <PresenceHubBar active="proposals" />
      <div className="studio-toolkit-root">
        <ErrorBox error={task.error} />

        <section className="toolkit-card">
          <div className="toolkit-card-head">
            <div>
              <h2>Hire Me Lead Inbox ({leads.length})</h2>
              <p className="toolkit-card-sub">
                Client inquiries submitted from your published portfolio appear here.
              </p>
            </div>
            <Link className="button subtle small" to="/workspace/publishing">
              Portfolio &amp; Lead Form Settings
            </Link>
          </div>
          {leads.length === 0 ? (
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              No portfolio inquiries received yet. Enable the Hire Me inquiry form on your portfolio
              to collect client leads directly here.
            </p>
          ) : (
            <div className="toolkit-list">
              {leads.map(lead => (
                <div key={lead.id} className="toolkit-row">
                  <div className="toolkit-row-main">
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <strong>{lead.senderName}</strong>
                      <span className="muted" style={{ fontSize: 13 }}>
                        {lead.senderEmail}
                      </span>
                      {lead.company && <Badge>{lead.company}</Badge>}
                      {lead.budget && <Badge>{lead.budget}</Badge>}
                      <Badge>{lead.status}</Badge>
                    </div>
                    <p style={{ margin: "6px 0 0", fontSize: 14 }}>{lead.message}</p>
                  </div>
                  <div className="toolkit-row-actions">
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() => {
                        setPropForm(f => ({
                          ...f,
                          clientName: lead.senderName,
                          clientEmail: lead.senderEmail,
                          clientCompany: lead.company || f.clientCompany,
                          summary: f.summary || lead.message
                        }));
                        toast("Prefilled proposal draft from inquiry.");
                      }}
                    >
                      Draft Proposal
                    </button>
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() =>
                        void task.run(async () => {
                          await request(`/member-tools/portfolio-leads/${lead.id}`, "PATCH", {
                            status: "replied"
                          });
                          setLeads(prev =>
                            prev.map(l => (l.id === lead.id ? { ...l, status: "replied" } : l))
                          );
                        })
                      }
                    >
                      Mark Replied
                    </button>
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() =>
                        void task.run(async () => {
                          await request(`/member-tools/portfolio-leads/${lead.id}`, "PATCH", {
                            status: "archived"
                          });
                          setLeads(prev =>
                            prev.map(l => (l.id === lead.id ? { ...l, status: "archived" } : l))
                          );
                        })
                      }
                    >
                      Archive
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="toolkit-split">
          <section className="toolkit-card">
            <div className="toolkit-card-head">
              <div>
                <h2>Create Proposal / Statement of Work</h2>
                <p className="toolkit-card-sub">
                  Send a shareable SOW link with real-time view receipts and 1-click conversion into
                  a Foundry engagement.
                </p>
              </div>
            </div>
            {proposalsLocked && <SandboxPreviewBanner feature="freelance-proposals" />}

            <div className="toolkit-grid-2">
              <Field label="Proposal Title">
                <input
                  value={propForm.title}
                  onChange={e => setPropForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="Multiplayer Netcode & UI Sprint"
                />
              </Field>
              <Field label="Client Name">
                <input
                  value={propForm.clientName}
                  onChange={e => setPropForm(f => ({ ...f, clientName: e.target.value }))}
                  placeholder="Client Name"
                />
              </Field>
              <Field label="Client Company (optional)">
                <input
                  value={propForm.clientCompany}
                  onChange={e => setPropForm(f => ({ ...f, clientCompany: e.target.value }))}
                  placeholder="Client Studio"
                />
              </Field>
              <Field label="Client Email (optional)">
                <input
                  type="email"
                  value={propForm.clientEmail}
                  onChange={e => setPropForm(f => ({ ...f, clientEmail: e.target.value }))}
                  placeholder="client@example.com"
                />
              </Field>
              <Field label="Total Quote (USD)">
                <input
                  type="number"
                  min={0}
                  value={propForm.totalDollars}
                  onChange={e => setPropForm(f => ({ ...f, totalDollars: e.target.value }))}
                />
              </Field>
              <Field label="Timeline">
                <input
                  value={propForm.timeline}
                  onChange={e => setPropForm(f => ({ ...f, timeline: e.target.value }))}
                />
              </Field>
            </div>

            <Field label="Scope Summary">
              <textarea
                rows={2}
                value={propForm.summary}
                onChange={e => setPropForm(f => ({ ...f, summary: e.target.value }))}
                placeholder="Brief overview of the work, goals, and key constraints..."
              />
            </Field>

            <Field label="Deliverables (one per line)">
              <textarea
                rows={3}
                value={propForm.deliverablesText}
                onChange={e => setPropForm(f => ({ ...f, deliverablesText: e.target.value }))}
                placeholder={
                  "Authoritative lobby & room sync\nPlayable UI prototype\nDeployment handoff"
                }
              />
            </Field>

            <div className="toolkit-divider">
              <strong style={{ fontSize: 13.5 }}>Payment Milestones (optional)</strong>
              {propMilestones.map(m => (
                <div key={m.id} className="toolkit-row">
                  <div className="toolkit-row-main">
                    <strong>{m.title}</strong> ·{" "}
                    {dollars(Math.round(Number(m.amountDollars || 0) * 100))}
                    {m.dueLabel ? ` · ${m.dueLabel}` : ""}
                  </div>
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() => setPropMilestones(prev => prev.filter(x => x.id !== m.id))}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <div className="toolkit-grid-2">
                <input
                  placeholder="Milestone title (e.g., Kickoff Deposit)"
                  value={msTitle}
                  onChange={e => setMsTitle(e.target.value)}
                />
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="number"
                    min={0}
                    placeholder="USD"
                    value={msDollars}
                    onChange={e => setMsDollars(e.target.value)}
                    style={{ width: 100 }}
                  />
                  <input
                    placeholder="Due (e.g., Week 1)"
                    value={msDue}
                    onChange={e => setMsDue(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="button subtle small"
                    disabled={!msTitle.trim()}
                    onClick={() => {
                      setPropMilestones(prev => [
                        ...prev,
                        {
                          id: `ms-${Date.now()}`,
                          title: msTitle.trim(),
                          amountDollars: msDollars || "0",
                          dueLabel: msDue.trim()
                        }
                      ]);
                      setMsTitle("");
                      setMsDollars("");
                      setMsDue("");
                    }}
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            <Field label="Terms">
              <textarea
                rows={2}
                value={propForm.terms}
                onChange={e => setPropForm(f => ({ ...f, terms: e.target.value }))}
              />
            </Field>

            <div className="toolkit-actions">
              {proposalsLocked ? (
                <SandboxUnlockButton feature="freelance-proposals" verb="Publish" />
              ) : (
                <button
                  type="button"
                  className="button small"
                  disabled={
                    task.pending ||
                    membership.loading ||
                    !propForm.title.trim() ||
                    !propForm.clientName.trim()
                  }
                  onClick={() =>
                    void task.run(async () => {
                      const created = await request<ProposalItem>(
                        "/member-tools/proposals",
                        "POST",
                        {
                          title: propForm.title.trim(),
                          clientName: propForm.clientName.trim(),
                          clientEmail: propForm.clientEmail.trim(),
                          clientCompany: propForm.clientCompany.trim(),
                          summary: propForm.summary.trim(),
                          deliverables: parsedDeliverables,
                          milestones: propMilestones.map(m => ({
                            id: m.id,
                            title: m.title,
                            amountCents: Math.round(Number(m.amountDollars || 0) * 100),
                            dueLabel: m.dueLabel
                          })),
                          totalCents: Math.round(Number(propForm.totalDollars || 0) * 100),
                          timeline: propForm.timeline.trim(),
                          terms: propForm.terms.trim(),
                          status: "sent"
                        }
                      );
                      setProposals(prev => [created, ...prev]);
                      setPropForm(f => ({
                        ...f,
                        title: "",
                        clientName: "",
                        clientCompany: "",
                        clientEmail: "",
                        summary: "",
                        deliverablesText: ""
                      }));
                      setPropMilestones([]);
                      toast(
                        "Proposal created! Copy its share link below to track client view receipts."
                      );
                    })
                  }
                >
                  Create Shareable Proposal
                </button>
              )}
            </div>
          </section>

          <aside className="toolkit-preview-sticky" aria-label="Live proposal preview">
            <div className="toolkit-preview-chrome">
              <strong>Client Document Preview</strong>
              <span>Live SOW</span>
            </div>
            <div className="toolkit-doc-preview">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  alignItems: "flex-start"
                }}
              >
                <div>
                  <div className="eyebrow" style={{ margin: 0, fontSize: 11 }}>
                    Statement of Work
                  </div>
                  <h3 style={{ marginTop: 4 }}>{propForm.title || "Proposal Title"}</h3>
                  <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
                    Prepared for <strong>{propForm.clientName || "Client Name"}</strong>
                    {propForm.clientCompany ? ` (${propForm.clientCompany})` : ""}
                  </p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <strong style={{ fontSize: 20 }}>
                    {dollars(Math.round(Number(propForm.totalDollars || 0) * 100))}
                  </strong>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {propForm.timeline}
                  </div>
                </div>
              </div>
              {propForm.summary && <p style={{ margin: 0, fontSize: 13.5 }}>{propForm.summary}</p>}
              {parsedDeliverables.length > 0 && (
                <div>
                  <strong style={{ fontSize: 13 }}>Deliverables</strong>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 13 }}>
                    {parsedDeliverables.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
              {propMilestones.length > 0 && (
                <div style={{ display: "grid", gap: 6 }}>
                  <strong style={{ fontSize: 13 }}>Milestones</strong>
                  {propMilestones.map(m => (
                    <div
                      key={m.id}
                      style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}
                    >
                      <span>
                        {m.title}
                        {m.dueLabel ? ` (${m.dueLabel})` : ""}
                      </span>
                      <strong>{dollars(Math.round(Number(m.amountDollars || 0) * 100))}</strong>
                    </div>
                  ))}
                </div>
              )}
              {propForm.terms && (
                <p
                  className="muted"
                  style={{
                    margin: 0,
                    fontSize: 12.5,
                    paddingTop: 10,
                    borderTop: "1px solid var(--line)"
                  }}
                >
                  {propForm.terms}
                </p>
              )}
            </div>
          </aside>
        </div>

        <section className="toolkit-card">
          <div className="toolkit-card-head">
            <h2>Sent Proposals &amp; View Receipts ({proposals.length})</h2>
          </div>
          {proposals.length === 0 ? (
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              No proposals created yet. Draft one above to get a shareable link with view tracking.
            </p>
          ) : (
            <div className="toolkit-list">
              {proposals.map(p => {
                const shareUrl = `${origin}/proposal/${encodeURIComponent(p.shareToken)}`;
                return (
                  <div key={p.id} className="toolkit-row">
                    <div className="toolkit-row-main">
                      <strong>{p.title}</strong> · {p.clientName} ·{" "}
                      <strong>{dollars(p.totalCents)}</strong> <Badge>{p.status}</Badge>
                      <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                        {p.viewCount > 0 ? (
                          <>
                            Viewed {p.viewCount}x
                            {p.firstViewedAt ? (
                              <>
                                {" "}
                                (first opened <DateLabel value={p.firstViewedAt} />)
                              </>
                            ) : (
                              ""
                            )}
                          </>
                        ) : (
                          "Not opened yet"
                        )}
                      </div>
                    </div>
                    <div className="toolkit-row-actions">
                      <CopyTextButton value={shareUrl} label="Copy Link" />
                      <Link
                        className="button subtle small"
                        to={`/proposal/${encodeURIComponent(p.shareToken)}`}
                      >
                        Open
                      </Link>
                      {!p.convertedEngagementId && (
                        <button
                          type="button"
                          className="button subtle small"
                          onClick={() =>
                            void task.run(async () => {
                              const res = await request<{ engagementId: string }>(
                                `/member-tools/proposals/${p.id}/convert`,
                                "POST",
                                {}
                              );
                              setProposals(prev =>
                                prev.map(x =>
                                  x.id === p.id
                                    ? {
                                        ...x,
                                        status: "converted",
                                        convertedEngagementId: res.engagementId
                                      }
                                    : x
                                )
                              );
                              toast("Converted to engagement draft!");
                            })
                          }
                        >
                          Convert to Engagement
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AccountPage>
  );
}
