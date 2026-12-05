import { Link } from "react-router-dom";
import { foundryUrl, playPath } from "../domain/origins";
import { GlintWordmark } from "./brand";

/** Glint's own pages in its footer; the agent presentation lists them as Glint's navigation too. */
export const GLINT_SITE_LINKS = [
  ["/search", "All Games"],
  ["/rooms", "Rooms"],
  ["/glint-pass", "Glint Pass"],
  ["/studio", "Publish a game"],
  ["/help", "Help"],
] as const;

export function GlintFooter() {
  return (
    <footer className="play-footer">
      <div className="play-footer-inner">
        <div className="play-footer-brand">
          <GlintWordmark decorative />
          <span className="play-footer-parent">
            Browser games that start in seconds. Nothing to install. · A product of You Know Its Me Studios.
          </span>
        </div>
        <nav aria-label="About Glint">
          {GLINT_SITE_LINKS.map(([path, label]) => (
            <Link key={path} to={playPath(path)}>
              {label}
            </Link>
          ))}
          <a href={foundryUrl("/terms")}>Terms</a>
          <a href={foundryUrl("/privacy")}>Privacy</a>
        </nav>
      </div>
    </footer>
  );
}
