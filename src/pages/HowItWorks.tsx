import { Link } from "react-router-dom";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import { pages } from "../content/information-copy";
import { authenticationPath } from "../domain/application";
import { PageFrame } from "../components/PageFrame";
import { WorkTile } from "../work/WorkTile";
import { workApi } from "../work/api";
import "./how-it-works.css";

// Existing shared section links now lead to the relevant step in the work journey.
const sectionAnchors: Record<string, string[]> = {
  "share-work": ["prepare", "creators", "contributors", "profile"],
  "feedback-loop": ["find", "apply"],
  revision: ["progress"],
  workspace: ["agreement", "define", "collaboration"],
};
export function HowItWorks() {
  const { mfaChallenge } = useApp(), person = usePerson();
  const work = useExpansion("work:how-it-works", () => workApi.list("view=explore&page=1"));
  const copy = pages["how-it-works"];
  const start = person && !mfaChallenge ? "/share" : authenticationPath(mfaChallenge ? "/sign-in/mfa" : "/register", "foundry", "/share");
  return <PageFrame className="how-it-works-page"><article className="how-it-works-layout" aria-labelledby="how-it-works-title">
    <header className="how-it-works-introduction" id="choose"><h1 id="how-it-works-title">{copy.title}</h1><p className="how-it-works-intro">{copy.intro}</p>
      <Link className="how-it-works-start" to={start}>{mfaChallenge ? "Complete Sign-In" : "Share your work"}</Link>
      <p className="how-it-works-account-note">One Foundry account, with Alloy for focused workspace activity. Start on your own, for free.</p>
      <div className="how-it-works-options"><Link to="/explore">Explore the work</Link><Link to="/learn">Try a practical activity</Link></div>
      <div className="how-it-works-projects">{work.data?.items.slice(0, 2).map(item => <WorkTile key={item.id} work={item} />)}</div>
    </header>
    <ol className="how-it-works-steps" aria-label="How Foundry works">{copy.sections.map((section, index) => <li id={section.id} key={section.id}>
      <span className="how-it-works-number" aria-hidden="true">{index + 1}</span><div className="how-it-works-step-copy">
        {sectionAnchors[section.id]?.map(id => <span className="how-it-works-anchor" id={id} key={id} aria-hidden="true" />)}
        <h2>{section.title}</h2>{section.body}
      </div></li>)}</ol>
    <aside className="how-it-works-options" aria-label="When you need more"><p>Recruiting and selling are optional. Opportunities retain their scope and terms; paid releases retain their licensing and delivery requirements.</p><Link to="/opportunities">Explore opportunities</Link><Link to="/marketplace">Visit Marketplace</Link><Link to="/people">Meet people through their work</Link></aside>
  </article></PageFrame>;
}
