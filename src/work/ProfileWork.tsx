import { useState } from "react";
import { Link } from "react-router-dom";
import { usePageResource } from "../app/usePageResource";
import { ErrorBox } from "../components/ui";
import { workApi } from "./api";
import { WorkTile } from "./WorkTile";

export function ProfileWork({ profileId }: { profileId: string }) {
  const [page, setPage] = useState(1);
  const works = usePageResource(`work:profile-work:${profileId}`, signal => workApi.list(`creator=${encodeURIComponent(profileId)}&view=recent`, signal));
  const reviews = usePageResource(`work:profile-reviews:${profileId}:${page}`, signal => workApi.reviewExamples(profileId, page, signal));
  return <>
    <section className="detail-section"><div className="work-section-title"><h2>Work you can inspect</h2><Link to={`/explore?creator=${profileId}`}>All public work</Link></div>
      {works.loading ? <p role="status">Loading public work…</p> : works.error ? <><ErrorBox error={works.error} /><button onClick={() => void works.refresh()}>Retry public work</button></> : works.data?.items.length ? <div className="work-grid">{works.data.items.slice(0, 3).map(work => <WorkTile work={work} key={work.id} />)}</div> : <p>No public Foundry work is shared yet. Work samples below may include creations made elsewhere.</p>}
    </section>
    <section className="detail-section"><h2>Feedback in context</h2><p>Examples of this person's public feedback, with creator acknowledgments first. A useful observation on one version does not establish expertise in every area.</p>
      {reviews.loading ? <p role="status">Loading feedback examples…</p> : reviews.error ? <><ErrorBox error={reviews.error} /><button onClick={() => void reviews.refresh()}>Retry feedback examples</button></> : reviews.data?.items.length ? <>{reviews.data.items.map(item => <article className="work-review" key={item.id}><p className="work-eyebrow">{item.demo ? "Demonstration · " : ""}{item.relationship === "collaborator" ? "Teammate feedback" : "Community feedback"} · Version {item.number}</p><h3><Link to={`/work/${item.workId}?version=${item.versionId}&request=${item.requestId}&feedback=${item.id}#feedback-${item.id}`}>{item.name}</Link></h3><p>{item.body}</p>{item.examined && <p>Examined: {item.examined}</p>}<p>Not checked: {item.notChecked || "Not specified"}</p>{item.helpful && <p>Marked helpful by the creator</p>}</article>)}<nav className="work-actions" aria-label="Feedback example pages">{page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}{reviews.data.next && <button onClick={() => setPage(reviews.data!.next!)}>More feedback examples</button>}</nav></> : <p>No public feedback examples are recorded yet. New members can participate without an established reputation.</p>}
    </section>
  </>;
}
