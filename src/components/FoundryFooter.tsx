import type { ReactNode } from "react";
import { Link } from "./ApplicationNavigation";
import { ArrowUpRight } from "@phosphor-icons/react";
import { canonicalDestination } from "../domain/origins";
import { legalContactEmail, supportContactEmail } from "../content/legal-contact";

export function FoundryFooter({
  marketing = false,
  alloy = "/alloy",
  previewLinks,
  demoContent = false
}: {
  marketing?: boolean;
  alloy?: string;
  previewLinks?: ReactNode;
  demoContent?: boolean;
}) {
  return (
    <footer className={`foundry-footer${marketing ? " foundry-footer-marketing" : ""}`}>
      <div className="foundry-footer-intro">
        <Link to="/" className="foundry-footer-wordmark" aria-label="Foundry Home">
          <img src="/media/foundry-mark.svg?v=copper" alt="" width="30" height="34" />
          <span>foundry</span>
        </Link>
        <p>From Idea to Finished Work.</p>
      </div>
      <nav aria-label="Explore Foundry">
        <strong>Explore</strong>
        <Link to="/projects">Projects</Link>
        <Link to="/people">People</Link>
        <Link to="/learning">Learning</Link>
        <Link to="/marketplace">Marketplace</Link>
        <a href={canonicalDestination(alloy)} target="_blank" rel="noopener noreferrer">
          Alloy <ArrowUpRight size={13} />
          <span className="sr-only"> in a New Tab</span>
        </a>
      </nav>
      <nav aria-label="About Foundry">
        <strong>Foundry</strong>
        <Link to="/about">About</Link>
        <Link to="/how-it-works">How It Works</Link>
        <Link to="/pricing">Pricing</Link>
        <Link to="/news">News</Link>
        <Link to="/help">Help & FAQ</Link>
        <a href={`mailto:${supportContactEmail}`}>Contact Support</a>
        <a href="https://status.joinfoundry.xyz">Service Status</a>
      </nav>
      <nav aria-label="Foundry Policies">
        <strong>The Details</strong>
        <Link to="/guidelines">Community Guidelines</Link>
        <Link to="/terms">Terms of Service</Link>
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/commercial-access-agreement">Commercial Access Agreement</Link>
        <Link to="/marketplace/seller-agreement">Marketplace Seller Agreement</Link>
        <a href={`mailto:${legalContactEmail}`}>Legal Contact</a>
        {previewLinks}
      </nav>
      <div className="foundry-footer-bottom">
        <small>
          © {new Date().getFullYear()} Foundry{demoContent ? " · Demo Content Included" : ""}
        </small>
        <span>Bring Your Idea. Build What Comes Next.</span>
      </div>
    </footer>
  );
}
