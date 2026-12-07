import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { API_ROOT } from "../services/connection";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { Badge, Field } from "../components/ui";
import "../styles/toolkit-primitives.css";

type PortalPayload = {
  locked: boolean;
  title?: string;
  clientName?: string;
  portal?: { id: string; title: string; clientName: string; includeWorkbench: boolean; includeKanban: boolean };
  project?: { id: string; name: string; summary: string } | null;
  milestones?: { id: string; title: string; status: string; dueDate?: string }[];
  tasks?: { id: string; title: string; status: string; priority?: string }[];
  artifacts?: { id: string; title: string; kind: string; updatedAt: string }[];
  comments?: { id: string; authorName: string; decision: string; body: string; createdAt: string }[];
};

export function PublicReviewPortal() {
  const { token = "" } = useParams();
  const [data, setData] = useState<PortalPayload | null>(null);
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [decision, setDecision] = useState<"comment" | "approved" | "changes-requested">("comment");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (code?: string) => {
      setError("");
      try {
        const res = await fetch(`${API_ROOT}/public/review-portals/${encodeURIComponent(token)}`, {
          credentials: "omit",
          headers: code ? { "X-Portal-Passcode": code } : undefined
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message || "Review portal unavailable.");
        setData(json as PortalPayload);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unavailable");
      }
    },
    [token]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch(
        `${API_ROOT}/public/review-portals/${encodeURIComponent(token)}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            authorName: authorName.trim(),
            decision,
            body: body.trim(),
            ...(passcode ? { passcode } : {})
          })
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || "Could not post review note.");
      setBody("");
      await load(passcode || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  if (error && !data) {
    return (
      <PageFrame>
        <section className="panel" style={{ maxWidth: 560, margin: "40px auto" }}>
          <h1>Review Portal Unavailable</h1>
          <p className="muted">{error}</p>
        </section>
      </PageFrame>
    );
  }
  if (!data) {
    return (
      <PageFrame>
        <p className="muted" style={{ padding: 48, textAlign: "center" }}>
          Loading client review portal...
        </p>
      </PageFrame>
    );
  }

  if (data.locked) {
    return (
      <PageFrame>
        <section className="panel" style={{ maxWidth: 460, margin: "48px auto", display: "grid", gap: 14 }}>
          <h1 style={{ margin: 0 }}>{data.title || "Protected Client Review"}</h1>
          <p className="muted" style={{ margin: 0 }}>
            Enter the portal passcode shared by the studio to inspect milestones and iterations.
          </p>
          <Field label="Passcode">
            <input
              type="password"
              value={passcode}
              onChange={e => setPasscode(e.target.value)}
              placeholder="Enter passcode"
            />
          </Field>
          {error && <p className="info-box">{error}</p>}
          <button type="button" className="button" onClick={() => void load(passcode)}>
            Unlock Review Portal
          </button>
        </section>
        <footer style={{ textAlign: "center", padding: "8px 0 24px" }}>
          <Link
            to="/"
            className="muted"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, textDecoration: "none" }}
          >
            Client Review Portal powered by <strong>Foundry &amp; Alloy</strong>
          </Link>
        </footer>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <div className="studio-toolkit-root" style={{ maxWidth: 920, margin: "20px auto 0" }}>
        <header className="toolkit-card" style={{ gap: 6 }}>
          <p className="eyebrow" style={{ margin: 0 }}>
            External Client &amp; Publisher Review Portal
          </p>
          <h1 style={{ margin: "4px 0" }}>{data.portal?.title}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {data.project?.name} · Prepared for {data.portal?.clientName}
          </p>
        </header>

        {data.portal?.includeKanban && (
          <section className="toolkit-card">
            <h2 style={{ margin: 0, fontSize: 18 }}>Milestone &amp; Kanban Progress</h2>
            {(data.milestones?.length || 0) > 0 && (
              <div style={{ display: "grid", gap: 8 }}>
                {data.milestones!.map(m => (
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
                    <strong>{m.title}</strong>
                    <Badge>{m.status}</Badge>
                  </div>
                ))}
              </div>
            )}
            {(data.tasks?.length || 0) > 0 && (
              <div style={{ display: "grid", gap: 6 }}>
                <h3 style={{ fontSize: 14, margin: "8px 0 2px" }}>Recent Kanban Cards</h3>
                {data.tasks!.map(t => (
                  <div
                    key={t.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      padding: "8px 12px",
                      border: "1px solid var(--line)",
                      borderRadius: 8,
                      fontSize: 14
                    }}
                  >
                    <span>{t.title}</span>
                    <Badge>{t.status || "open"}</Badge>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {data.portal?.includeWorkbench && (data.artifacts?.length || 0) > 0 && (
          <section className="toolkit-card">
            <h2 style={{ margin: 0, fontSize: 18 }}>Workbench Iterations</h2>
            {data.artifacts!.map(art => (
              <div
                key={art.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "10px 14px",
                  border: "1px solid var(--line)",
                  borderRadius: 8
                }}
              >
                <strong>{art.title}</strong>
                <Badge>{art.kind}</Badge>
              </div>
            ))}
          </section>
        )}

        <section className="toolkit-card">
          <h2 style={{ margin: 0, fontSize: 18 }}>Leave Review Feedback or Sign-Off</h2>
          <form onSubmit={submitComment} style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Field label="Your Name">
                <input value={authorName} onChange={e => setAuthorName(e.target.value)} required />
              </Field>
              <Field label="Decision">
                <select
                  value={decision}
                  onChange={e =>
                    setDecision(e.target.value as "comment" | "approved" | "changes-requested")
                  }
                >
                  <option value="comment">General Feedback</option>
                  <option value="approved">Approve Milestone / Iteration</option>
                  <option value="changes-requested">Request Changes</option>
                </select>
              </Field>
            </div>
            <Field label="Review Notes">
              <textarea rows={3} value={body} onChange={e => setBody(e.target.value)} required />
            </Field>
            {error && <p className="info-box">{error}</p>}
            <div className="toolkit-actions">
              <button className="button" disabled={busy || authorName.trim().length < 2 || body.trim().length < 3}>
                Submit Feedback
              </button>
            </div>
          </form>

          {(data.comments?.length || 0) > 0 && (
            <div style={{ display: "grid", gap: 10, paddingTop: 12, borderTop: "1px solid var(--line)" }}>
              {data.comments!.map(c => (
                <div
                  key={c.id}
                  style={{
                    padding: 12,
                    border: "1px solid var(--line)",
                    borderRadius: 8
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <strong>{c.authorName}</strong>
                    <Badge>{c.decision}</Badge>
                  </div>
                  <p style={{ margin: 0, fontSize: 14 }}>{c.body}</p>
                </div>
              ))}
            </div>
          )}
        </section>
        <footer style={{ textAlign: "center", padding: "12px 0 24px" }}>
          <Link
            to="/"
            className="muted"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, textDecoration: "none" }}
          >
            Client Review Portal powered by <strong>Foundry &amp; Alloy</strong>
          </Link>
        </footer>
      </div>
    </PageFrame>
  );
}
