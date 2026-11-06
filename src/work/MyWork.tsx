import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { usePageResource } from "../app/usePageResource";
import { ErrorBox, RequireSession } from "../components/ui";
import { workApi } from "./api";
import "./work.css";

export function MyWorkPanel({ compact = false }: { compact?: boolean }) {
  const [page, setPage] = useState(1), inAlloy = useLocation().pathname.startsWith("/alloy");
  const result = usePageResource(`work:mine:${page}`, signal => workApi.mine(page, signal));
  return <section className={compact ? "alloy-section" : "work-section"}>
    <div className="work-section-title"><h2>{compact ? "Continue your work" : "Your work and drafts"}</h2><Link to="/share">Start a work page</Link></div>
    {result.loading ? <p role="status">Loading your work…</p> : result.error ? <><ErrorBox error={result.error} /><button onClick={() => void result.refresh()}>Retry your work</button></> : <>
      {!result.data?.items.length && <p>Keep an experiment, notes and revisions here, even before you have anyone to review it. Start privately and share when you choose.</p>}
      <ul className="work-mine-list">{result.data?.items.slice(0, compact ? 4 : undefined).map(item => <li key={item.id}><div><Link to={item.hasDraft ? `/share?draft=${item.id}` : item.version ? `${inAlloy ? "/alloy" : ""}/work/${item.id}` : item.status === "draft" ? `/projects/${item.id}/edit` : `/work/${item.id}`}><strong>{item.name}</strong></Link><p>{item.overview}</p></div><span>{item.hasDraft ? "Private draft" : `${item.visibility === "public" && item.status === "published" ? "Public" : "Private"}${item.version ? ` · Version ${item.version}` : ""}`}</span></li>)}</ul>
      {compact ? <Link to="/my-work">View all your work →</Link> : <nav className="work-actions" aria-label="Your work pages">{page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}{result.data?.next && <button onClick={() => setPage(result.data!.next!)}>More work</button>}</nav>}
    </>}
  </section>;
}
export function MyWork() {
  return <RequireSession><div className="work-page"><header className="work-page-head"><p className="work-eyebrow">Your workshop</p><h1>A place to keep going.</h1><p>Collect work, keep your checks and limitations, and see how each version develops. Publication is always your choice.</p><div className="work-actions"><Link to="/activity">Work activity</Link><Link to="/alloy">Open Alloy workspace</Link><Link to="/explore?view=following">Followed work</Link><Link to="/learn">Continue learning</Link></div></header><MyWorkPanel /></div></RequireSession>;
}
