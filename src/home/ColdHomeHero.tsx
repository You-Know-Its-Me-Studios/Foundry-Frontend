import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { FoundryWordmark } from "../components/FoundryBrand";
import { coldHomeCopy } from "./content";
import "./cold-home.css";

/** Editorial split left-column hero for signed-out visitors on `/`:
 * approved Foundry wordmark, tight headline, concise subtitle, primary/secondary actions,
 * and a 3-row economics table. */
export function ColdHomeHero({
  start,
  resumeDraft
}: {
  start: string;
  resumeDraft?: { id: string; name: string } | null;
}) {
  const signedOut = start.startsWith("/register");
  const mfaPending = start.startsWith("/sign-in/mfa");

  return (
    <section className="front-lead-copy front-hero" aria-labelledby="foundry-hero-title">
      <div className="front-hero-brand">
        <FoundryWordmark className="front-hero-wordmark" />
      </div>

      <h1 id="foundry-hero-title">{coldHomeCopy.headline}</h1>
      <p className="front-standfirst">{coldHomeCopy.introduction}</p>

      <div className="front-hero-actions">
        {resumeDraft ? (
          <Link
            className="button large front-hero-primary"
            to={`/projects/${encodeURIComponent(resumeDraft.id)}/edit`}
          >
            Resume project draft: {resumeDraft.name || "Untitled"}{" "}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        ) : (
          <Link className="button large front-hero-primary" to={start}>
            {signedOut
              ? "Start free"
              : mfaPending
                ? "Complete Sign-In"
                : "Open Workspace"}{" "}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        )}
        <Link className="front-hero-secondary" to="/glint">
          Play browser games
        </Link>
      </div>

      <ul className="front-hero-facts" aria-label="Foundry core terms">
        <li>
          <span>Teammates</span>
          <b>Free to invite</b>
        </li>
        <li>
          <span>Playtesting</span>
          <b>Free or paid, no Foundry cut</b>
        </li>
        <li>
          <span>Creator payout</span>
          <b>Up to 97%</b>
        </li>
      </ul>
    </section>
  );
}
