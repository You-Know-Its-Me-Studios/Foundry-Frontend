import { useState } from "react";
import { Link } from "react-router-dom";
import { usePerson } from "../app/state";
import { usePageResource } from "../app/usePageResource";
import { ErrorBox, Field, RequireSession } from "../components/ui";
import { workApi } from "./api";
import type { WorkReportListing } from "./models";

export function FeedbackReport({ workId, feedbackId, authorId }: { workId: string; feedbackId: string; authorId: string }) {
  const person = usePerson(), [open, setOpen] = useState(false), [clientId] = useState(() => crypto.randomUUID()), [saved, setSaved] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<Error>();
  if (!person || person.id === authorId) return null;
  return <div>{saved ? <p role="status">Report added to the moderation queue. <Link to="/work-reports">Review its status</Link></p> : <><button onClick={() => setOpen(!open)} aria-expanded={open}>Report feedback</button>{open && <form className="work-form" onSubmit={event => { event.preventDefault(); if (busy) return; const data = new FormData(event.currentTarget); setBusy(true); setError(undefined); void workApi.reportFeedback(workId, feedbackId, { clientId, reason: data.get("reason"), details: data.get("details") }).then(() => setSaved(true)).catch(setError).finally(() => setBusy(false)); }}><p>Report conduct, deceptive claims or harmful material. Disagreement about the work is welcome. AI detectors alone do not establish authorship.</p><Field label="Reason"><select name="reason"><option value="harassment">Harassment or personal attacks</option><option value="spam">Spam or manufactured engagement</option><option value="deceptive-claims">Deceptive claims or evidence</option><option value="rights-or-privacy">Rights, attribution or privacy</option><option value="harmful-content">Harmful content</option><option value="other">Other concern</option></select></Field><Field label="What should a moderator examine?" required><textarea name="details" required minLength={20} maxLength={3000} /></Field><ErrorBox error={error} /><button disabled={busy}>Submit feedback report</button></form>}</>}</div>;
}

function ReportAction({ report, queue, refresh }: { report: WorkReportListing["items"][number]; queue: boolean; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<Error>(), [notice, setNotice] = useState("");
  const awaiting = report.status === "open" || report.status === "appealed";
  if (!queue && awaiting) return <p>Awaiting moderation. You can keep working while this is reviewed.</p>;
  return <form className="work-form" onSubmit={event => { event.preventDefault(); if (busy) return; const form = event.currentTarget, data = new FormData(form); setBusy(true); setError(undefined); void workApi.reportAction(report.id, queue ? "resolve" : "appeal", { revision: report.revision, note: data.get("note"), ...(queue ? { action: data.get("action"), feedbackRevision: report.feedbackRevision } : {}) }).then(async () => { setNotice(queue ? "Decision recorded." : "Appeal submitted for review."); form.reset(); await refresh(); }).catch(setError).finally(() => setBusy(false)); }}>
    {queue && <Field label="Decision"><select name="action"><option value="dismissed">Dismiss report</option><option value="hidden">Hide feedback</option><option value="restored">Restore hidden feedback</option></select></Field>}
    <Field label={queue ? "Explain the decision" : "Explain your appeal"} required><textarea name="note" required minLength={20} maxLength={3000} /></Field><p>This explanation is visible to the reporter and feedback author. Do not include unrelated private information.</p><ErrorBox error={error} />{notice && <p role="status">{notice}</p>}<button disabled={busy}>{queue ? "Record moderation decision" : "Submit appeal"}</button>
  </form>;
}

export function WorkReportList({ queue = false }: { queue?: boolean }) {
  const [page, setPage] = useState(1), result = usePageResource(`work:reports:${queue}:${page}`, signal => workApi.reports(queue, page, signal));
  return <section className="work-section"><h2>{queue ? "Feedback moderation" : "Reports and decisions"}</h2><p>{queue ? "Review the actual feedback and its scope. Report volume alone is not a reason to hide it." : "Follow reports you submitted and decisions affecting your feedback. Resolved decisions can be appealed."}</p>
    {result.error ? <><ErrorBox error={result.error} /><button onClick={() => void result.refresh()}>Retry reports</button></> : result.loading ? <p role="status">Loading reports…</p> : !result.data?.items.length ? <p>{queue ? "No feedback reports await review." : "No reports or decisions to show."}</p> : result.data.items.map(report => <article className="work-review" key={report.id}><h3>{report.reason.replaceAll("-", " ")} · {report.status}</h3><Link to={`/work/${report.workId}?version=${report.versionId}&feedback=${report.feedbackId}#feedback-${report.feedbackId}`}>Open feedback in its original context</Link>{report.details && <p>{report.details}</p>}{report.feedback && <blockquote><p>{report.feedback.body}</p><p>Examined: {report.feedback.examined || "Not specified"}</p><p>Not checked: {report.feedback.notChecked || "Not specified"}</p></blockquote>}<ol>{report.history.map((entry, index) => <li key={index}><strong>{entry.action}</strong> · <time dateTime={entry.at}>{new Date(entry.at).toLocaleDateString()}</time><p>{entry.note}</p></li>)}</ol><ReportAction report={report} queue={queue} refresh={result.refresh} /></article>)}
    <nav className="work-actions" aria-label="Report pages">{page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}{result.data?.next && <button onClick={() => setPage(result.data!.next!)}>More reports</button>}</nav>
  </section>;
}
export function WorkReportsPage() { return <RequireSession><div className="work-page"><h1>Keep critique useful and fair.</h1><WorkReportList /></div></RequireSession>; }
