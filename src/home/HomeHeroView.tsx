import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Flask, GameController, Tag, Users } from "@/components/icons";
import { glintUrl } from "../domain/origins";
import { homeCopy } from "./content";
import "./home-flow.css";

/** Intent-first hero: 1 plain-English headline, 1 short value sentence, and 4 goal doorways. */
export function HomeHeroView({
  start,
  resumeDraft
}: {
  start: string;
  resumeDraft?: { id: string; name: string } | null;
}) {
  const signedOut = start.startsWith("/register");
  const mfaPending = start.startsWith("/sign-in/mfa");
  const playUrl = glintUrl("/");
  const studioUrl = glintUrl("/studio");
  return (
    <section className="front-lead-copy front-intent-hero" aria-labelledby="foundry-hero-title">
      <div className="front-intent-head">
        <div className="front-intent-copy">
          <h1 id="foundry-hero-title">{homeCopy.headline}</h1>
          <p className="front-standfirst">{homeCopy.introduction}</p>
        </div>
        <div className="front-intent-account">
          {resumeDraft ? (
            <Link
              className="button large"
              to={`/projects/${encodeURIComponent(resumeDraft.id)}/edit`}
            >
              Resume project draft: {resumeDraft.name || "Untitled"}{" "}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          ) : (
            <Link className="button large" to={start}>
              {signedOut ? "Create Free Account" : mfaPending ? "Complete Sign-In" : "Open Workspace"}{" "}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      <div className="front-doorways" role="list" aria-label="Choose your starting point">
        <article className="front-doorway-card is-games" role="listitem">
          <div className="front-doorway-top">
            <span className="front-doorway-icon" aria-hidden="true">
              <GameController size={20} />
            </span>
            <h2>Play or Ship Games</h2>
          </div>
          <p className="front-doorway-body">
            Play HTML5 and WebGL games straight in your browser with fast browser loading and cloud
            saves, or publish your own build.
          </p>
          <div className="front-doorway-actions">
            <a className="front-doorway-primary" href={playUrl} suppressHydrationWarning>
              Browser Games (Glint) <ArrowRight size={15} aria-hidden="true" />
            </a>
            <a className="front-doorway-secondary" href={studioUrl} suppressHydrationWarning>
              Creator Studio
            </a>
          </div>
        </article>

        <article className="front-doorway-card" role="listitem">
          <div className="front-doorway-top">
            <span className="front-doorway-icon" aria-hidden="true">
              <Flask size={20} />
            </span>
            <h2>Playtest &amp; Earn / Test a Build</h2>
          </div>
          <p className="front-doorway-body">
            Test unreleased games and apps to earn direct 0%-fee Stripe payouts, or post your build
            for structured human feedback.
          </p>
          <div className="front-doorway-actions">
            <Link className="front-doorway-primary" to="/testing">
              Open Playtesting <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </article>

        <article className="front-doorway-card is-team" role="listitem">
          <div className="front-doorway-top">
            <span className="front-doorway-icon" aria-hidden="true">
              <Users size={20} />
            </span>
            <h2>Build With a Team &amp; Portfolio</h2>
          </div>
          <p className="front-doorway-body">
            Join open project roles with clear written terms, publish your portfolio, and coordinate
            in Team Hubs &amp; Devlogs (Alloy).
          </p>
          <div className="front-doorway-actions">
            <Link className="front-doorway-primary" to="/projects">
              Browse Projects <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </article>

        <article className="front-doorway-card" role="listitem">
          <div className="front-doorway-top">
            <span className="front-doorway-icon" aria-hidden="true">
              <Tag size={20} />
            </span>
            <h2>Sell or Buy Tools &amp; Courses</h2>
          </div>
          <p className="front-doorway-body">
            Download or sell dev tools, assets, and courses checked by ZIP Security Scanner (Package
            X-Ray) with direct Stripe payouts.
          </p>
          <div className="front-doorway-actions">
            <Link className="front-doorway-primary" to="/marketplace">
              Browse Marketplace <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link className="front-doorway-secondary" to="/try/package-xray">
              Scan a ZIP
            </Link>
          </div>
        </article>
      </div>
    </section>
  );
}
