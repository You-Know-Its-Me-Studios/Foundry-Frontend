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
          <Link to="/pricing">Pricing</Link>
          <Link to="/blog">Blog</Link>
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
      </div>
      <nav aria-label="Foundry">
        <strong>Foundry</strong>
        <Link to="/projects">Projects</Link>
        <Link to="/testing">Testing Suite</Link>
        <Link to="/marketplace">Marketplace</Link>
        <Link to="/creator">Live &amp; Play</Link>
        <Link to="/blog">Blog</Link>
        <Link to="/pricing">Pricing</Link>
        <Link to="/mcp">Foundry MCP</Link>
      </nav>
      <nav aria-label="Alloy">
        <strong>Alloy</strong>
        <Link to={alloyPath("/")}>Hubs</Link>
        <Link to={alloyPath("/pulse")}>Pulse</Link>
        <Link to={alloyPath("/communities")}>Explore Hubs</Link>
        <Link to={alloyPath("/messages")}>Messages</Link>
      </nav>
      <nav aria-label="Glint">
        <strong>Glint</strong>
        <Link to={glintUrl("/")}>Arcade</Link>
        <Link to={glintUrl("/jams")}>Game Jams</Link>
        <Link to={glintUrl("/rooms")}>Rooms</Link>
        <Link to={glintUrl("/studio")}>Studio &amp; SDK</Link>
        <Link to={glintUrl("/glint-pass")}>Player Pass</Link>
      </nav>
      <nav aria-label="Legal">
        <strong>Legal</strong>
        <Link to="/about">About</Link>
        <Link to="/help">Help &amp; Docs</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/guidelines">Guidelines</Link>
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
