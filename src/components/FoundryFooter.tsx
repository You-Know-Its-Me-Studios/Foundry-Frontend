import { useState } from "react";
import { Link } from "./ApplicationNavigation";
import { legalContactEmail } from "../content/legal-contact";
import { alloyPath, glintUrl } from "../domain/origins";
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
      <nav aria-label="Platform">
        <strong>Platform</strong>
        <Link to={glintUrl("/")}>Browser Games</Link>
        <Link to="/testing">Playtesting</Link>
        <Link to="/marketplace">Marketplace</Link>
        <Link to="/projects">Projects</Link>
        <Link to="/learning/courses">Courses</Link>
        <Link to={alloyPath("/pulse")}>Team Hubs</Link>
      </nav>
      <nav aria-label="Free Tools">
        <strong>Free Tools</strong>
        <Link to="/try/package-xray">ZIP Security Scanner</Link>
        <Link to="/business-card">3D Business Card</Link>
        <Link to="/try/github-import">GitHub Importer</Link>
        <Link to="/try/resume">Resume Builder</Link>
        <Link to="/mcp">Foundry MCP</Link>
      </nav>
      <nav aria-label="Company and Legal">
        <strong>Company &amp; Legal</strong>
        <Link to="/about">About</Link>
        <Link to="/pricing">Pricing</Link>
        <Link to="/help">Help &amp; Docs</Link>
        <Link to="/terms">Terms of Service</Link>
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/guidelines">Community Guidelines</Link>
      </nav>
      <div className="foundry-footer-bottom">
        <small>
          © {new Date().getFullYear()} Foundry · You Know Its Me Studios
        </small>
        <div className="foundry-footer-legal-links">
          <Link to="/biometric-data-policy">Biometric Policy</Link>
          <Link to="/commercial-access-agreement">Commercial Access</Link>
          <Link to="/marketplace/seller-agreement">Seller Agreement</Link>
          <a href={`mailto:${legalContactEmail}`}>Legal Contact</a>
          <button type="button" className="foundry-footer-link" onClick={openAnalyticsSettings}>
            Cookie Settings
          </button>
          <a href="https://x.com/_ykims_" target="_blank" rel="noopener noreferrer">
            X
          </a>
          <a
            href="https://www.reddit.com/user/YouKnowItsMeStudios/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Reddit
          </a>
        </div>
      </div>
    </footer>
  );
}
