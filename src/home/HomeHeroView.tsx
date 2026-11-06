import { Link } from "react-router-dom";
import { homeCopy } from "./content";
import { WorkshopExample } from "../work/Example";
export function HomeHeroView({ start }: { start: string }) {
  return <section className="work-home-hero" aria-labelledby="foundry-hero-title"><div className="work-home-intro"><p className="work-eyebrow">For people who build with AI</p><h1 id="foundry-hero-title">Build with AI.<br /><em>Get better together.</em></h1><p>{homeCopy.introduction}</p><div className="work-actions"><Link className="button primary" to="/explore">Explore the work →</Link><Link className="button" to={start}>Share your work</Link></div><p className="work-home-standard">AI welcome. Care expected.</p><span>Software · Games · Tools · Creative work</span></div><WorkshopExample compact /></section>;
}
