import { useEffect, useState } from "react";
import { Link } from "../components/ApplicationNavigation";
import { CreatorShell } from "./CreatorShell";
import { getCreatorPlatformOverview, type CreatorPlatformOverview } from "./api";

const PILLARS: {
  key: keyof CreatorPlatformOverview["counts"];
  badge: string;
  title: string;
  description: string;
  to: string;
  action: string;
}[] = [
  {
    key: "streams",
    badge: "01 · LIVE",
    title: "Creator Live Streams",
    description:
      "Vicariously code with me. Creators stream on any engine with their own AI tools while chat pitches ideas into a live upvote queue and built-today timeline.",
    to: "/live",
    action: "Open Live Streams",
  },
  {
    key: "showdowns",
    badge: "02 · ARENA",
    title: "Iron Chef Build Showdowns",
    description:
      "Multi-view head-to-head build races on one theme. Switch between Focus and All Four grids, switch audio by station, vote on curveball twists, and cast sealed final votes.",
    to: "/showdowns",
    action: "Open Showdowns",
  },
  {
    key: "buildTogether",
    badge: "03 · GLINT SDK + AMITY",
    title: "Build Together",
    description:
      "Crowd-mutated playable game right inside Foundry. Claim a timed turn, spend Amity credits to prompt the next build, play the current state, and scrub snapshots.",
    to: "/build-together",
    action: "Open Build Together",
  },
  {
    key: "series",
    badge: "04 · WEEKLY TV",
    title: "Episodic Games",
    description:
      "Games structured like weekly TV shows with Seasons, ~30-minute episodes, cliffhanger polls, progress-based Spoiler Shield, and a creator-verdict Theory Board.",
    to: "/series",
    action: "Open Episodic Series",
  },
  {
    key: "sprints",
    badge: "05 · MICRO-CROWDFUND",
    title: "Audience-Backed Micro-Sprints",
    description:
      "Fast 7 to 14 day creator sprints with a day-by-day strip, daily build logs, backer-only feature voting, milestones, and an automatic build unlock.",
    to: "/sprints",
    action: "Open Micro-Sprints",
  },
  {
    key: "kits",
    badge: "06 · PIPELINES",
    title: "Creator Pipelines & Style Kits",
    description:
      "Sellable art-direction kits, shader rigs, world bibles, and creator-owned workflows with multi-engine compatibility, plain-English licensing, and transparent payout splits.",
    to: "/kits",
    action: "Open Style Kits",
  },
];

export function CreatorHubPage() {
  const [overview, setOverview] = useState<CreatorPlatformOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCreatorPlatformOverview()
      .then((res) => {
        if (active) setOverview(res);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load overview.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <CreatorShell surface="hub" register="theater">
      <div className="cp-container">
        <section className="cp-hub-hero">
          <div className="cp-row" style={{ marginBottom: 10 }}>
            <span className="cp-pill cp-pill-live">
              <span className="cp-live-dot" aria-hidden="true" />
              {overview?.enabled ? "Public launch active" : "Stealth build ready"}
            </span>
            <span className="cp-pill">6 Pillars Online</span>
          </div>
          <h1 className="cp-display cp-display-xl">Foundry Creator Platform</h1>
          <p className="cp-muted" style={{ maxWidth: 740, marginTop: 10, fontSize: 15 }}>
            All six next-generation creator and interactive entertainment surfaces are wired end-to-end to MongoDB and
            gated behind <code>CREATOR_PLATFORM_ENABLED</code>. Open any pillar below to create real sessions, test live
            flows, and flip the switch whenever you are ready.
          </p>
        </section>

        {error && <div className="cp-error">{error}</div>}

        <div className="cp-grid-cards">
          {PILLARS.map((pillar) => {
            const count = overview?.counts[pillar.key] ?? 0;
            return (
              <Link key={pillar.key} to={pillar.to} className="cp-card cp-pillar-card">
                <div className="cp-stack-sm">
                  <div className="cp-row-between">
                    <span className="cp-kicker">{pillar.badge}</span>
                    <span className="cp-tag">{count} live</span>
                  </div>
                  <h2 className="cp-display cp-display-md">{pillar.title}</h2>
                  <p className="cp-muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5 }}>
                    {pillar.description}
                  </p>
                </div>
                <div className="cp-row-between" style={{ paddingTop: 8, borderTop: "1px solid var(--cp-border)" }}>
                  <span style={{ color: "var(--cp-accent)", fontWeight: 700, fontSize: 13 }}>{pillar.action} &rarr;</span>
                  <span className="cp-mono cp-subtle" style={{ fontSize: 12 }}>
                    {pillar.to}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </CreatorShell>
  );
}
