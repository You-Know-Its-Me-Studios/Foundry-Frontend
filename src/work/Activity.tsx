import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { usePageResource } from "../app/usePageResource";
import { ErrorBox, RequireSession } from "../components/ui";
import { workApi } from "./api";
import "./work.css";

export function WorkActivity({ compact = false }: { compact?: boolean }) {
  const [page, setPage] = useState(1), inAlloy = useLocation().pathname.startsWith("/alloy");
  const result = usePageResource(`work:activity:${page}`, signal => workApi.activity(page, signal));
  const href = (path: string) => inAlloy ? `/alloy${path}` : path;
  return <section className={compact ? "alloy-section" : "work-section"}>
    <div className="work-section-title"><h2>Continue the conversation</h2>{compact && <Link to="/activity">All work activity</Link>}</div>
    {result.loading ? <p role="status">Loading work activity…</p> : result.error ? <><ErrorBox error={result.error} /><button onClick={() => void result.refresh()}>Retry activity</button></> : <>
      {!result.data?.items.length && <p>No accessible work updates yet. Follow something interesting or leave a useful observation; replies and substantive revisions will appear here.</p>}
      <ul className="work-mine-list">{result.data?.items.slice(0, compact ? 3 : undefined).map(item => <li key={item.id}><div>{item.demo && <span className="work-eyebrow">Demonstration</span>}<Link to={href(item.href)}><strong>{item.name}</strong></Link><p>{item.title} · Version {item.version}</p><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString()}</time></div><span>{item.events > 1 ? `${item.events} related updates` : "Work update"}</span></li>)}</ul>
      {!compact && <nav className="work-actions" aria-label="Activity pages">{page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}{result.data?.next && <button onClick={() => setPage(result.data!.next!)}>More activity</button>}</nav>}
      {!!result.data?.requests.length && <><h3>Your open questions</h3><ul className="work-mine-list">{result.data.requests.map(item => <li key={item.id}><div><Link to={href(`/work/${item.workId}?version=${item.versionId}&request=${item.id}#feedback`)}><strong>{item.name}</strong></Link><p>{item.focus}</p><p>{item.responses ? "Feedback has arrived. Open the question to inspect it." : "No member response yet. Keep working, share the request, or use the learning checks."}</p>{Date.now() - Date.parse(item.createdAt) > 14 * 86400000 && <p>This question has been open for more than two weeks. Check whether it is still useful; you can pause or close it on the work page.</p>}</div></li>)}</ul></>}
    </>}
  </section>;
}
export function ActivityPage() {
  return <RequireSession><div className="work-page"><header className="work-page-head"><p className="work-eyebrow">A reason to return</p><h1>Pick up where the work moved.</h1><p>Feedback, creator responses, reviewer rechecks and substantive revisions, grouped by work.</p><div className="work-actions"><Link to="/my-work">Your work</Link><Link to="/feedback">Give a five-minute review</Link><Link to="/workspace/notifications">All notifications</Link><Link to="/work-reports">Reports and decisions</Link></div></header><WorkActivity /></div></RequireSession>;
}
