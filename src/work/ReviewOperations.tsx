import { useState } from "react";
import { Link } from "react-router-dom";
import { usePerson } from "../app/state";
import { usePageResource } from "../app/usePageResource";
import { ErrorBox, Field } from "../components/ui";
import { workApi } from "./api";
import type { FeedbackRequest } from "./models";

export function ReviewerAvailability() {
  const person = usePerson(), [page, setPage] = useState(1), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<Error>(), [notice, setNotice] = useState("");
  const result = usePageResource(`work:review-availability:${page}`, signal => workApi.reviewAvailability(page, signal));
  const mine = result.data?.mine;
  return <section className="work-section"><h2>A small review can help.</h2><p>Availability is offered by members for the next seven days. It is a self-described limit, with no guaranteed response or claim of expertise. You can keep working while you wait.</p>
    {result.loading ? <p role="status">Loading reviewer availability…</p> : result.error ? <><ErrorBox error={result.error} /><button onClick={() => void result.refresh()}>Retry availability</button></> : <>
      {!result.data?.items.length ? <p>No members have posted current availability here. Share a link to your specific request or <Link to="/learn?goal=test-improve">use practical self-checks</Link>.</p> : <ul className="work-mine-list">{result.data.items.map(item => <li key={item.id}><div><Link to={`/people/${item.id}`}>{item.name}</Link><p>{item.focus || "Open to a specific, bounded question."}</p><p>Up to {item.remaining} more reviews offered, until {new Date(item.until).toLocaleDateString()}.</p></div></li>)}</ul>}
      <nav className="work-actions" aria-label="Reviewer availability pages">{page > 1 && <button onClick={() => setPage(page - 1)}>Previous reviewers</button>}{result.data?.next && <button onClick={() => setPage(result.data!.next!)}>More reviewers</button>}</nav>
      {person ? <><button onClick={() => setOpen(!open)} aria-expanded={open}>Your review availability</button>{open && <form key={mine?.revision || 0} className="work-form" onSubmit={event => { event.preventDefault(); if (busy) return; const data = new FormData(event.currentTarget); setBusy(true); setError(undefined); void workApi.saveReviewAvailability({ revision: mine?.revision || 0, remaining: Number(data.get("remaining")), focus: data.get("focus") }).then(async () => { setNotice("Availability saved. You can change or stop it at any time."); await result.refresh(); }).catch(setError).finally(() => setBusy(false)); }}><p>Your public profile and focus will appear above while available. Leaving public feedback reduces the remaining amount by one. You can give feedback without posting availability.</p><Field label="Reviews you can offer in the next seven days"><select name="remaining" defaultValue={mine && Date.parse(mine.until) > Date.now() ? mine.remaining : 0}><option value={0}>Not available</option>{[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>Up to {value}</option>)}</select></Field><Field label="What can you help inspect?"><textarea name="focus" maxLength={300} defaultValue={mine?.focus || ""} placeholder="For example: first impressions of a small game, using a keyboard." /></Field><button disabled={busy}>Save availability</button><ErrorBox error={error} /></form>}</> : <Link to="/sign-in?next=%2Ffeedback">Sign in to offer a review</Link>}
      {notice && <p role="status">{notice}</p>}
    </>}
  </section>;
}

export function RequestCuration({ workId, request, canCurate, refresh }: { workId: string; request: FeedbackRequest; canCurate?: boolean; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<Error>();
  const selected = request.curation && Date.parse(request.curation.until) > Date.now() && request.state === "open";
  return <>{selected && <p><strong>Staff review selection:</strong> {request.curation!.reason} This is a question selected for attention, not an assessment of quality.</p>}{canCurate && request.state === "open" && request.audience === "public" && <><button onClick={() => setOpen(!open)} aria-expanded={open}>Curate this request</button>{open && <form className="work-form" onSubmit={event => { event.preventDefault(); if (busy) return; const data = new FormData(event.currentTarget); setBusy(true); setError(undefined); void workApi.triageRequest(workId, request.id, { revision: request.curation?.revision || 0, selected: data.get("selected") === "yes", reason: data.get("reason") }).then(async () => { await refresh(); setOpen(false); }).catch(setError).finally(() => setBusy(false)); }}><Field label="Staff selection"><select name="selected" defaultValue={selected ? "no" : "yes"}><option value="yes">Select for seven days</option><option value="no">Remove selection</option></select></Field><Field label="Public reason" required><textarea name="reason" required minLength={20} maxLength={500} defaultValue={request.curation?.reason || ""} /></Field><ErrorBox error={error} /><button disabled={busy}>Save selection</button></form>}</>}</>;
}
