import { AppearanceChoice } from "./AppearanceChoice";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "@phosphor-icons/react";

export function FoundryFooter({ marketing = false, alloy = "/alloy", previewLinks, demoContent = false }: {
  marketing?: boolean;
  alloy?: string;
  previewLinks?: ReactNode;
  demoContent?: boolean;
}) {
  return <footer className={`foundry-footer${marketing ? " foundry-footer-marketing" : ""}`}>
    <div className="foundry-footer-intro"><Link to="/" className="foundry-footer-wordmark" aria-label="Foundry Home"><img src="/media/foundry-mark.webp?v=amber" alt="" width="30" height="34" /><span>foundry</span></Link><p>Build with AI. Get better together.</p></div>
    <nav aria-label="Explore Foundry"><strong>Explore</strong><Link to="/explore">Work</Link><Link to="/feedback">Feedback</Link><Link to="/opportunities">Opportunities</Link><Link to="/people">People</Link><Link to="/learn">Learn</Link><Link to="/marketplace">Marketplace</Link><a href={alloy}>Alloy workspace <ArrowUpRight size={13} /></a></nav>
    <nav aria-label="About Foundry"><strong>Foundry</strong><Link to="/about">About</Link><Link to="/how-it-works">How It Works</Link><Link to="/pricing">Pricing</Link><Link to="/news">News</Link><Link to="/help">Help & FAQ</Link></nav>
    <nav aria-label="Foundry Policies"><strong>The Details</strong><Link to="/guidelines">Community Guidelines</Link><Link to="/terms">Terms of Service</Link><Link to="/privacy">Privacy Policy</Link><Link to="/commercial-access-agreement">Commercial Access Agreement</Link>{previewLinks}</nav>
    <div className="foundry-footer-bottom"><small>© {new Date().getFullYear()} Foundry{demoContent ? " · Demo Content Included" : ""}</small><AppearanceChoice /><span>AI welcome. Care expected.</span></div>
  </footer>;
}
