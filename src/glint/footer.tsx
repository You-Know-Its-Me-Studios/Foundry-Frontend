import { Link } from "react-router-dom";
import { alloyPath, foundryUrl, glintPath } from "../domain/origins";
import { GlintWordmark } from "./brand";

/** Glint's own pages in its footer; the agent presentation lists them as Glint's navigation too. */
export const GLINT_SITE_LINKS = [
  ["/search", "All Games"],
  ["/rooms", "Rooms"],
  ["/jams", "Game Jams"],
  ["/glint-pass", "Glint Pass"],
  ["/studio", "Publish your browser game free on Glint Studio"],
  ["/help", "Help"],
] as const;

export function GlintFooter() {
  return (
    <footer className="glint-footer">
      <div className="glint-footer-inner">
        <div className="glint-footer-brand">
          <GlintWordmark decorative />
          <span className="glint-footer-parent">
            Browser games that start in seconds. Nothing to install. · Part of{" "}
            <Link to={foundryUrl("/")}>Foundry</Link> by You Know Its Me Studios.
          </span>
        </div>
        <nav aria-label="About Glint">
          {GLINT_SITE_LINKS.map(([path, label]) => (
            <Link key={path} to={glintPath(path)}>
              {label}
            </Link>
          ))}
          <Link to={foundryUrl("/")}>Foundry</Link>
          <Link to={alloyPath("/alloy/pulse")}>Alloy</Link>
          <Link to={foundryUrl("/marketplace")}>Marketplace</Link>
          <Link to={foundryUrl("/blog")}>Blog</Link>
          <Link to={foundryUrl("/help/developers/glint-sdk")}>Glint SDK Docs</Link>
          <Link to={foundryUrl("/pricing")}>Pricing</Link>
          <Link to={foundryUrl("/terms")}>Terms</Link>
          <Link to={foundryUrl("/privacy")}>Privacy</Link>
        </nav>
      </div>
    </footer>
  );
}
