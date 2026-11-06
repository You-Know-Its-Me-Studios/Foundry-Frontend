import { Link } from "react-router-dom";
import { HomeHero } from "../home/HomeHero";
import { HomeView } from "../home/HomeView";
import { usePageResource } from "../app/usePageResource";
import { workApi } from "../work/api";
import { WorkTile } from "../work/WorkTile";
import { ErrorBox } from "../components/ui";
export function Home() {
  const work = usePageResource("work:home", signal => workApi.list("view=explore", signal));
  return <HomeView start="/share" alloy="/alloy" hero={<HomeHero start="/share" />} showcase={work.error ? <><ErrorBox error={work.error} /><button onClick={() => void work.refresh()}>Retry work</button></> : work.loading ? <p role="status">Loading work…</p> : work.data?.items.length ? <div className="work-grid">{work.data.items.slice(0, 3).map(item => <WorkTile key={item.id} work={item} />)}</div> : <div className="work-empty"><h3>The workshop is just getting started.</h3><p>There is no public member work to show yet. Explore the labeled example above, or be one of the first to share.</p><Link to="/share">Share your work →</Link></div>} />;
}
