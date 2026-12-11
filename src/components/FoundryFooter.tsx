import { useState } from "react";
import { Link } from "./ApplicationNavigation";
import { legalContactEmail } from "../content/legal-contact";
import { ALLOY_ORIGIN, glintUrl } from "../domain/origins";
import { useFleetingBoil } from "../app/fleetingBoil";
import { AnalyticsConsent, openAnalyticsSettings } from "./AnalyticsConsent";
import { FoundryWordmark } from "./FoundryBrand";

export function FoundryFooter({
  marketing = false,
  compact = false
}: {
  marketing?: boolean;
  compact?: boolean;
}) {
  // A small hover Easter egg: the wordmark's ink boils only while the pointer is on it.
  const [boiling, setBoiling] = useState(false);
  useFleetingBoil(boiling);
  if (compact) {
    return (
      <footer className="foundry-footer foundry-footer-compact">
        <AnalyticsConsent />
        <small>
          © {new Date().getFullYear()} Foundry · You Know Its Me Studios
        </small>
        <nav className="foundry-footer-compact-links" aria-label="Workspace utility links">
          <Link to="/help">Help &amp; Docs</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
          <a href={`mailto:${legalContactEmail}`}>Legal Contact</a>
          <button type="button" className="foundry-footer-link" onClick={openAnalyticsSettings}>
            Cookie Settings
          </button>
        </nav>
      </footer>
    );
  }
  return (
    <footer className={`foundry-footer${marketing ? " foundry-footer-marketing" : ""}`}>
      <AnalyticsConsent />
      <div className="foundry-footer-intro">
        <Link
          to="/"
          className="foundry-footer-wordmark"
          aria-label="Foundry Home"
          data-boiling={boiling || undefined}
          onMouseEnter={() => setBoiling(true)}
          onMouseLeave={() => setBoiling(false)}
        >
          <FoundryWordmark decorative />
        </Link>
        <p>Build, test, ship, and play software and games.</p>
      </div>
      <nav aria-label="Explore Foundry">
        <strong>Explore</strong>
        <Link to="/projects">Projects</Link>
        <Link to="/testing">Testing</Link>
        <Link to="/marketplace">Marketplace</Link>
        <Link to="/learning/courses">Courses</Link>
        <Link to="/people">People</Link>
        <a href={`${ALLOY_ORIGIN}/pulse`}>Alloy</a>
        <a href={glintUrl("/")}>Glint Games</a>
        <a href={glintUrl("/jams")}>Game Jams</a>
      </nav>
      <nav aria-label="About Foundry">
        <strong>Foundry</strong>
        <Link to="/about">About</Link>
        <Link to="/pricing">Pricing</Link>
        <Link to="/blog">Blog</Link>
        <Link to="/business-card">3D Business Card</Link>
        <Link to="/try/package-xray">Package X-Ray</Link>
        <Link to="/mcp">Foundry MCP</Link>
        <Link to="/roadmap">Roadmap</Link>
        <Link to="/help">Help &amp; Docs</Link>
        <a href="/feeds/marketplace.rss">RSS Feeds</a>
      </nav>
      <nav aria-label="Foundry Policies">
        <strong>Legal</strong>
        <Link to="/guidelines">Community Guidelines</Link>
        <Link to="/terms">Terms of Service</Link>
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/biometric-data-policy">Biometric Data Policy</Link>
        <Link to="/commercial-access-agreement">Commercial Access Agreement</Link>
        <Link to="/marketplace/seller-agreement">Marketplace Seller Agreement</Link>
        <a href={`mailto:${legalContactEmail}`}>Legal Contact</a>
        <button type="button" className="foundry-footer-link" onClick={openAnalyticsSettings}>
          Cookie & Analytics Settings
        </button>
      </nav>
      <div className="foundry-footer-bottom">
        <small>
          © {new Date().getFullYear()} Foundry · A product of You Know Its Me Studios
        </small>
        <div className="foundry-footer-controls">
          <div className="foundry-footer-social">
            <a href="https://x.com/_ykims_" target="_blank" rel="noopener noreferrer">
              X (@_ykims_)
            </a>
            {" · "}
            <a
              href="https://www.reddit.com/user/YouKnowItsMeStudios/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Reddit (YouKnowItsMeStudios)
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
