import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ArrowRight } from "@/components/icons";
import { API_ROOT } from "../services/connection";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { dollars } from "../components/ExpansionUI";
import { Badge, Field } from "../components/ui";
import "../styles/toolkit-primitives.css";

type ProposalPayload = {
  proposal: {
    id: string;
    title: string;
    clientName: string;
    clientCompany: string;
    summary: string;
    deliverables: string[];
    milestones: { id: string; title: string; amountCents: number; dueLabel: string }[];
    totalCents: number;
    timeline: string;
    terms: string;
    status: string;
    viewCount: number;
    acceptedAt?: string;
    acceptedByName?: string;
  };
  sender: { name: string; handle: string; headline?: string } | null;
};

const recordedProposalViews = new Set<string>();

export function PublicProposal() {
  const { token = "" } = useParams();
  const [data, setData] = useState<ProposalPayload | null>(null);
  const [error, setError] = useState("");
  const [signerName, setSignerName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${API_ROOT}/public/proposals/${encodeURIComponent(token)}`, { credentials: "omit" })
      .then(async res => {
        if (!res.ok) throw new Error("This proposal link is invalid or unavailable.");
        return (await res.json()) as ProposalPayload;
      })
      .then(payload => {
        if (!active) return;
        setData(payload);
        setSignerName(payload.proposal.clientName || "");
        if (token && !recordedProposalViews.has(token)) {
          recordedProposalViews.add(token);
          void fetch(`${API_ROOT}/public/proposals/${encodeURIComponent(token)}/view`, {
            method: "POST",
            credentials: "omit"
          })
            .then(async viewRes => {
              if (!viewRes.ok) return null;
              return (await viewRes.json()) as { status?: string; viewCount?: number };
            })
            .then(recorded => {
              if (!active || !recorded) return;
              setData(prev =>
                prev
                  ? {
                      ...prev,
                      proposal: {
                        ...prev.proposal,
                        ...(recorded.status ? { status: recorded.status } : {}),
                        ...(typeof recorded.viewCount === "number"
                          ? { viewCount: recorded.viewCount }
                          : {})
                      }
                    }
                  : prev
              );
            })
            .catch(() => undefined);
        }
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : "Unavailable");
      });
    return () => {
      active = false;
    };
  }, [token]);

  const respond = async (decision: "accepted" | "declined") => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`${API_ROOT}/public/proposals/${encodeURIComponent(token)}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, signerName: signerName.trim(), note: note.trim() })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || "Could not submit response.");
      setDoneMsg(`Proposal ${decision}. Thank you!`);
      setData(prev => (prev ? { ...prev, proposal: { ...prev.proposal, status: decision } } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  };

  if (error && !data) {
    return (
      <PageFrame>
        <section className="panel" style={{ maxWidth: 640, margin: "40px auto" }}>
          <h1>Proposal Unavailable</h1>
          <p className="muted">{error}</p>
        </section>
      </PageFrame>
    );
  }
  if (!data) {
    return (
      <PageFrame>
        <p className="muted" style={{ padding: 48, textAlign: "center" }}>
          Loading proposal...
        </p>
      </PageFrame>
    );
  }

  const { proposal, sender } = data;
  const openForResponse = proposal.status === "sent" || proposal.status === "viewed";

  return (
    <PageFrame>
      <div className="studio-toolkit-root" style={{ maxWidth: 820, margin: "20px auto 0" }}>
        <article className="toolkit-card" style={{ gap: 20 }}>
          <header style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
            <div>
              <p className="eyebrow" style={{ margin: 0 }}>
                Statement of Work &amp; Proposal
              </p>
              <h1 style={{ margin: "6px 0 4px" }}>{proposal.title}</h1>
              <p className="muted" style={{ margin: 0 }}>
                Prepared for <strong>{proposal.clientName}</strong>
                {proposal.clientCompany ? ` (${proposal.clientCompany})` : ""}
                {sender ? ` · From ${sender.name} (@${sender.handle})` : ""}
              </p>
            </div>
            <div style={{ textAlign: "right", display: "grid", justifyItems: "end", gap: 6 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <Badge>{proposal.status}</Badge>
                <button
                  type="button"
                  className="button subtle small"
                  onClick={() => window.print()}
                >
                  Print / Save PDF
                </button>
              </div>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{dollars(proposal.totalCents)}</div>
              {proposal.timeline && <span className="muted">{proposal.timeline}</span>}
            </div>
          </header>

        {proposal.summary && <p style={{ whiteSpace: "pre-line", margin: 0 }}>{proposal.summary}</p>}

        {proposal.deliverables.length > 0 && (
          <section>
            <h2 style={{ fontSize: 17 }}>Deliverables</h2>
            <ul>
              {proposal.deliverables.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        )}

        {proposal.milestones.length > 0 && (
          <section>
            <h2 style={{ fontSize: 17 }}>Milestones &amp; Schedule</h2>
            <div style={{ display: "grid", gap: 8 }}>
              {proposal.milestones.map(m => (
                <div
                  key={m.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "10px 14px",
                    border: "1px solid var(--line)",
                    borderRadius: 8
                  }}
                >
                  <div>
                    <strong>{m.title}</strong>
                    {m.dueLabel && <span className="muted"> · {m.dueLabel}</span>}
                  </div>
                  <strong>{dollars(m.amountCents)}</strong>
                </div>
              ))}
            </div>
          </section>
        )}

        {proposal.terms && (
          <section>
            <h2 style={{ fontSize: 17 }}>Terms</h2>
            <p className="muted" style={{ whiteSpace: "pre-line", fontSize: 14 }}>
              {proposal.terms}
            </p>
          </section>
        )}

        {doneMsg && <p className="info-box">{doneMsg}</p>}
        {proposal.status === "accepted" && (
          <section
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              padding: "16px 18px",
              border: "1px solid var(--line)",
              borderRadius: 12,
              background: "var(--panel2, var(--bg))"
            }}
          >
            <div style={{ flex: "1 1 260px", minWidth: 0 }}>
              <strong style={{ display: "block", fontSize: 15 }}>
                Want to track milestones &amp; review builds together?
              </strong>
              <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
                Create a free Foundry account for Alloy to collaborate on milestones, boards, and shared reviews.
              </p>
            </div>
            <Link className="button small" to="/register">
              Create a free Foundry account for Alloy <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </section>
        )}
        {error && <p className="info-box">{error}</p>}

        {openForResponse && (
          <section style={{ paddingTop: 16, borderTop: "1px solid var(--line)", display: "grid", gap: 12 }}>
            <h2 style={{ fontSize: 17, margin: 0 }}>Respond to Proposal</h2>
            <Field label="Your Full Name">
              <input value={signerName} onChange={e => setSignerName(e.target.value)} />
            </Field>
            <Field label="Optional Note">
              <textarea rows={3} value={note} onChange={e => setNote(e.target.value)} />
            </Field>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                className="button"
                disabled={busy || signerName.trim().length < 2}
                onClick={() => void respond("accepted")}
              >
                Accept Proposal
              </button>
              <button
                type="button"
                className="button subtle"
                disabled={busy || signerName.trim().length < 2}
                onClick={() => void respond("declined")}
              >
                Decline
              </button>
            </div>
          </section>
        )}
        </article>
        <footer style={{ textAlign: "center", padding: "12px 0 24px" }}>
          <Link
            to="/"
            className="muted"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 13,
              textDecoration: "none"
            }}
          >
            Proposal &amp; SOW powered by <strong>Foundry</strong>
          </Link>
        </footer>
      </div>
    </PageFrame>
  );
}
