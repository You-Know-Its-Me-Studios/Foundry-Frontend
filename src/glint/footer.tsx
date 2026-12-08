import { Link } from "react-router-dom";
import { ALLOY_ORIGIN, foundryUrl, glintPath } from "../domain/origins";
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
            <a href={foundryUrl("/")}>Foundry</a> by You Know Its Me Studios.
          </span>
        </div>
        <nav aria-label="About Glint">
          {GLINT_SITE_LINKS.map(([path, label]) => (
            <Link key={path} to={glintPath(path)}>
              {label}
            </Link>
          ))}
          <a href={foundryUrl("/")}>Foundry</a>
          <a href={`${ALLOY_ORIGIN}/pulse`}>Alloy</a>
          <a href={foundryUrl("/marketplace")}>Marketplace</a>
          <a href={foundryUrl("/blog")}>Blog</a>
          <a href={foundryUrl("/help/developers/glint-sdk")}>Glint SDK Docs</a>
          <a href={foundryUrl("/pricing")}>Pricing</a>
          <a href={foundryUrl("/terms")}>Terms</a>
          <a href={foundryUrl("/privacy")}>Privacy</a>
        </nav>
      </div>
    </footer>
  );
}
