import { useState } from "react";
import { Link } from "./ApplicationNavigation";
import { legalContactEmail } from "../content/legal-contact";
import { ALLOY_ORIGIN, glintUrl } from "../domain/origins";
import { useFleetingBoil } from "../app/fleetingBoil";
import { AnalyticsConsent, openAnalyticsSettings } from "./AnalyticsConsent";
import { FoundryWordmark } from "./FoundryBrand";

export function FoundryFooter({ marketing = false }: { marketing?: boolean }) {
  // A small hover Easter egg: the wordmark's ink boils only while the pointer is on it.
  const [boiling, setBoiling] = useState(false);
  useFleetingBoil(boiling);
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
        <p>Build and sell digital products with a team.</p>
      </div>
      <nav aria-label="Explore Foundry">
        <strong>Explore</strong>
        <Link to="/projects">Projects</Link>
        <Link to="/people">People</Link>
        <Link to="/learning">Learning</Link>
        <Link to="/marketplace">Marketplace</Link>
        <a href={`${ALLOY_ORIGIN}/pulse`}>Alloy</a>
        <a href={glintUrl("/")}>Glint Games</a>
        <Link to="/jams">Game Jams</Link>
      </nav>
      <nav aria-label="About Foundry">
        <strong>Foundry</strong>
        <Link to="/about">About</Link>
        <Link to="/pricing">Pricing</Link>
        <Link to="/blog">Blog</Link>
        <Link to="/try/business-card">3D Business Card</Link>
        <Link to="/try/package-xray">Package X-Ray</Link>
        <Link to="/mcp">Foundry MCP</Link>
        <Link to="/news">News</Link>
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
