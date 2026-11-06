import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { usePageResource } from "../app/usePageResource";
import { ErrorBox, Field } from "../components/ui";
import { PRACTICAL_ACTIVITIES, type LearningSubmission } from "./models";
import { workApi } from "./api";

export function LearningProgress({ workId, versionId }: { workId: string; versionId: string }) {
  const [page, setPage] = useState(1), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<Error>();
  const records = usePageResource(`work:learning:${workId}:${page}`, signal => workApi.learning(workId, page, signal));
  const operation = useRef({ key: "", id: crypto.randomUUID() });
  const [sourceValue, setSource] = useState("");
  const choices = [...Object.entries(PRACTICAL_ACTIVITIES).map(([id, title]) => ({ kind: "practical" as const, id, title })), ...new Map((records.data?.items || []).filter(row => row.source.kind === "challenge").map(row => [row.source.id, row.source])).values()];
  const chosen = choices.find(value => `${value.kind}:${value.id}` === sourceValue) || records.data?.items[0]?.source || choices[0];
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const data = new FormData(event.currentTarget), value = { source: { kind: chosen.kind, id: chosen.id }, versionId, notes: data.get("notes"), state: data.get("state"), shareWithAuthor: data.get("share") === "on" };
    const key = JSON.stringify(value); if (operation.current.key !== key) operation.current = { key, id: crypto.randomUUID() };
    setBusy(true); setError(undefined);
    try { await workApi.submitLearning(workId, { ...value, clientId: operation.current.id }); await records.refresh(); setOpen(false); }
    catch (error) { setError(error as Error); } finally { setBusy(false); }
  }
  return <section className="work-section"><h2>Your learning record</h2><p>Private progress connected to exact versions. You can keep revising while waiting for feedback.</p>
    {records.loading && <p role="status">Loading learning progress…</p>}<ErrorBox error={records.error || error} />
    {records.error && <button onClick={() => void records.refresh()}>Retry learning progress</button>}
    <ol className="work-history">{records.data?.items.map(row => <li key={row.id}><strong>{row.source.title}</strong><p>{row.state === "self-checked" ? "Learner self-check recorded" : "In progress"} · {new Date(row.createdAt).toLocaleDateString()}</p><p>{row.notes}</p><Link to={`?version=${row.versionId}`}>Inspect this submission's version</Link>{row.shareWithAuthor && <p>Shared with the challenge author while this work version is public. A response is not guaranteed.</p>}{row.review && <blockquote>{row.review.note}<footer>Challenge author feedback · {new Date(row.review.createdAt).toLocaleDateString()} · This submission only</footer></blockquote>}</li>)}</ol>
    {!records.loading && !records.error && !records.data?.items.length && <p>No learning activity is connected yet. Record what this version helped you learn.</p>}
    <div className="work-actions"><button aria-expanded={open} onClick={() => setOpen(!open)}>Record learning progress</button>{page > 1 && <button onClick={() => setPage(page - 1)}>Newer records</button>}{records.data?.next && <button onClick={() => setPage(records.data!.next!)}>Older records</button>}</div>
    {open && <form className="work-form" onSubmit={submit}><Field label="Practical activity"><select value={`${chosen.kind}:${chosen.id}`} onChange={event => setSource(event.target.value)}>{choices.map(value => <option key={`${value.kind}:${value.id}`} value={`${value.kind}:${value.id}`}>{value.title}</option>)}</select></Field><Field label="What did you make, inspect or learn?"><textarea name="notes" required minLength={10} maxLength={4000} /></Field><Field label="Learning state"><select name="state"><option value="in-progress">Still working</option><option value="self-checked">I performed the completion self-check</option></select></Field>{chosen.kind === "challenge" && <label className="work-check"><input type="checkbox" name="share" />Share these notes and this public version with the challenge author for optional feedback</label>}<p>This records your own learning. It does not certify competence or claim an independent assessment.</p><button disabled={busy}>Save learning progress</button></form>}
  </section>;
}
export function ChallengeReviews({ challengeId }: { challengeId: string }) {
  const [page, setPage] = useState(1), queue = usePageResource(`work:challenge-reviews:${challengeId}:${page}`, signal => workApi.learningQueue(challengeId, page, signal));
  return <section><h2>Work shared for feedback</h2><p>Learners choose whether to share a public version. They can continue without a response.</p>{queue.loading && <p role="status">Loading submissions…</p>}<ErrorBox error={queue.error} />{queue.error && <button onClick={() => void queue.refresh()}>Retry submissions</button>}{!queue.loading && !queue.error && !queue.data?.items.length && <p>No accessible submissions on this page.</p>}{queue.data?.items.map(row => <SubmissionReview key={row.id} row={row} refresh={queue.refresh} />)}<div className="work-actions">{page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}{queue.data?.next && <button onClick={() => setPage(queue.data!.next!)}>More submissions</button>}</div></section>;
}
function SubmissionReview({ row, refresh }: { row: LearningSubmission; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<Error>();
  return <article className="work-form"><Link to={`/work/${row.workId}?version=${row.versionId}`}>Inspect the submitted version</Link><p>{row.notes}</p>{row.review ? <blockquote>{row.review.note}</blockquote> : <form onSubmit={async event => { event.preventDefault(); if (busy) return; const note = String(new FormData(event.currentTarget).get("note")); setBusy(true); setError(undefined); try { await workApi.reviewLearning(row.id, note); await refresh(); } catch (error) { setError(error as Error); } finally { setBusy(false); } }}><Field label="What did you inspect, observe and leave unchecked?"><textarea name="note" required minLength={10} maxLength={4000} /></Field><button disabled={busy}>Record feedback for this submission</button></form>}<ErrorBox error={error} /></article>;
}
