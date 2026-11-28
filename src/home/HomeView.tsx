import exampleWaveform from "./example-waveform.json";
import { FoundryFooter } from "../components/FoundryFooter";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEventHandler,
  type FormEventHandler,
  type ReactNode
} from "react";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowRight,
  ArrowUpRight,
  ChatCircle,
  CheckCircle,
  Folder,
  MagnifyingGlass,
  Play,
  Pause,
  Stack
} from "@/components/icons";
import { SectionLoader } from "../components/loading/Loaders";
import { PLAY_ORIGIN } from "../domain/origins";

const waveformBars = exampleWaveform.map((peak, index) => {
  const height = 8 + peak * 108;
  return (
    <rect key={index} x={index * 8 + 1} y={(150 - height) / 2} width="3" height={height} rx="1.5" />
  );
});

/** Owned sample audio and sample feedback, never a live member workspace. */
function CollaborationExample({ compact = false }: { compact?: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [ready, setReady] = useState(false),
    [playing, setPlaying] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const played = useRef<SVGRectElement>(null),
    playhead = useRef<SVGLineElement>(null),
    seekTo = useRef<number | undefined>(undefined);
  const clipId = `foundry-waveform-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const show = (progress: number) => {
    const x = Math.min(1, Math.max(0, progress)) * 640;
    played.current?.setAttribute("width", String(x));
    playhead.current?.setAttribute("x1", String(x));
    playhead.current?.setAttribute("x2", String(x));
    playhead.current?.setAttribute("visibility", progress > 0 ? "visible" : "hidden");
  };
  const sync = () => {
    const player = audio.current;
    if (player && player.duration > 0) show(player.currentTime / player.duration);
  };
  useEffect(() => {
    setReady(true);
    const player = audio.current;
    return () => {
      if (player && !player.paused) player.pause();
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function tick() {
      sync();
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const start = async () => {
    const player = audio.current;
    if (!player || pending) return;
    setError("");
    setPending(true);
    try {
      await player.play();
    } catch {
      setError("The sample audio could not play. Try again.");
    } finally {
      setPending(false);
    }
  };
  const toggle = async () => {
    const player = audio.current;
    if (!player || pending) return;
    if (!player.paused) {
      player.pause();
      return;
    }
    await start();
  };
  const seek = (clientX: number, target: SVGSVGElement) => {
    const player = audio.current;
    if (!player || !ready) return;
    const box = target.getBoundingClientRect();
    if (!box.width) return;
    const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    if (player.duration > 0) {
      player.currentTime = ratio * player.duration;
      show(ratio);
      return;
    }
    seekTo.current = ratio;
    void start();
  };
  return (
    <figure className={`foundry-collaboration-example${compact ? " is-lead-plate" : ""}`}>
      <div
        className="foundry-example-frame"
        data-surface="alloy"
        data-theme="dark"
        data-density="compact"
        data-surface-scope=""
      >
        <div className="foundry-example-toolbar">
          <span className="foundry-example-brand">
            <img src="/media/alloy-mark.svg?v=copper" alt="" width="20" height="20" />
            Alloy
          </span>
          <span className="foundry-example-project">Night Signal / Workbench</span>
        </div>
        <div className="foundry-example-workspace">
          {!compact && (
            <div className="foundry-example-sidebar">
              <span>
                <ChatCircle size={16} />
                Discussion
              </span>
              <span className="is-current">
                <Stack size={16} />
                Workbench
              </span>
              <span>
                <CheckCircle size={16} />
                Tasks
              </span>
            </div>
          )}
          <div className="foundry-example-main">
            <div className="foundry-example-heading">
              <span>Audio contribution</span>
              <span>Iteration 2</span>
            </div>
            <div className="foundry-contribution">
              <h3>Radio Room Ambience</h3>
              <p>Dial layer + room tone</p>
              <audio
                ref={audio}
                src="/media/foundry-example-ambience.wav"
                preload="none"
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onTimeUpdate={sync}
                onLoadedMetadata={event => {
                  const ratio = seekTo.current;
                  seekTo.current = undefined;
                  if (ratio !== undefined && event.currentTarget.duration > 0) {
                    event.currentTarget.currentTime = ratio * event.currentTarget.duration;
                    show(ratio);
                  }
                }}
                onEnded={() => {
                  setPlaying(false);
                  show(0);
                }}
                onError={() => {
                  setPlaying(false);
                  seekTo.current = undefined;
                  setError("The sample audio could not load. Try again.");
                }}
              />
              <div className="foundry-example-player">
                <button
                  type="button"
                  disabled={!ready || pending}
                  aria-label={playing ? "Pause Sample Audio" : "Play Sample Audio"}
                  aria-pressed={playing}
                  onClick={() => void toggle()}
                >
                  {playing ? <Pause size={18} weight="fill" /> : <Play size={18} weight="fill" />}
                </button>
                <svg
                  viewBox="0 0 640 150"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Audio waveform"
                  onClick={event => seek(event.clientX, event.currentTarget)}
                >
                  <defs>
                    <clipPath id={clipId}>
                      <rect ref={played} x="0" y="0" width="0" height="150" />
                    </clipPath>
                  </defs>
                  <line x1="0" x2="640" y1="75" y2="75" stroke="currentColor" opacity=".15" />
                  {waveformBars}
                  <g className="foundry-waveform-played" clipPath={`url(#${clipId})`}>
                    {waveformBars}
                  </g>
                  <line
                    ref={playhead}
                    className="foundry-waveform-playhead"
                    x1="0"
                    x2="0"
                    y1="0"
                    y2="150"
                    vectorEffect="non-scaling-stroke"
                    visibility="hidden"
                  />
                </svg>
              </div>
              {error && (
                <p className="foundry-example-audio-error" role="status">
                  {error}
                </p>
              )}
            </div>
            <div className="foundry-contribution-feedback">
              <ChatCircle size={18} />
              <div>
                <small>Anchored feedback</small>
                <p>“Keep the dial clicks clear.”</p>
                <span>The next iteration separates the dial layer from the room tone.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption>
        <strong>Plate I · Alloy Workbench.</strong> Playable audio iteration with pinned revision
        feedback inside a private team bench.
      </figcaption>
    </figure>
  );
}

const dispatches = [
  {
    index: "02",
    kicker: "Learning & Reference",
    title: "Courses built around shipping work",
    summary:
      "Structured lessons, inspectable code and asset files, and practical project checkpoints authored by working engineers and artists.",
    links: [{ to: "/learning/courses", label: "Explore Courses" }]
  },
  {
    index: "03",
    kicker: "Marketplace & Package X-Ray",
    title: "Inspectable dev tools, hooks, and game kits",
    summary:
      "Every download runs through Package X-Ray file inspection before delivery. Paid releases pay out directly to creators through Stripe.",
    links: [{ to: "/marketplace", label: "Browse Marketplace" }]
  },
  {
    index: "04",
    kicker: "Alloy Workspaces",
    title: "One bench for rooms, boards, and reviews",
    summary:
      "Move accepted teammates straight into a dedicated Alloy workspace with Kanban scope locks, revision diffs, and MCP session handoffs.",
    links: [{ to: "/help/foundry/how-it-works", label: "How Foundry & Alloy Work" }]
  }
];

export type HomePeopleState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "error"; retry?: () => void }
  | { status: "populated"; content: ReactNode };

export function HomePeople({ state }: { state: HomePeopleState }) {
  if (state.status === "loading") return <SectionLoader label="Loading People…" />;
  if (state.status === "empty")
    return (
      <p>
        No public profiles to display yet. <Link to="/people">Explore People</Link>
      </p>
    );
  if (state.status === "error")
    return (
      <div role="alert">
        <p>People could not be loaded.</p>
        {state.retry && (
          <button className="button subtle" type="button" onClick={state.retry}>
            Retry People
          </button>
        )}
      </div>
    );
  return <>{state.content}</>;
}

/** Product A · Foundry Front Page ("Composed like a front page", Spec pp. 4-5). */
export function HomeView({
  start,
  hero,
  spotlight,
  peopleState = { status: "loading" },
  nextSteps,
  showcase,
  query = "",
  onQueryChange,
  onSearch
}: {
  start: string;
  hero: ReactNode;
  spotlight?: ReactNode;
  peopleState?: HomePeopleState;
  nextSteps?: ReactNode;
  showcase?: ReactNode;
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <div className="foundry-home-page">
      {/* Editorial Front-Page Folio Bar */}
      <div className="foundry-folio-bar">
        <div className="foundry-folio-inner">
          <span>Edition · Public Evidence &amp; Role Index</span>
          <nav aria-label="Jump to front-page sections">
            <a href="#foundry-discovery-title">Open Roles</a>
            <a href="#home-people">Creators</a>
            <Link to="/marketplace">Shop</Link>
            <a href={PLAY_ORIGIN}>Foundry Play</a>
          </nav>
        </div>
      </div>

      {/* 12-Column Asymmetric 7:5 Front-Page Lead Spread */}
      <div className="foundry-home-opening">
        <div className="foundry-home-opening-row">
          {hero}
          {spotlight ? (
            spotlight
          ) : (
            <aside
              className="foundry-home-spotlight foundry-home-lead-dossier"
              aria-label="Featured Workbench Specimen"
            >
              <div className="foundry-dossier-head">
                <span>Featured Specimen</span>
                <Link to="/help/foundry/how-it-works">
                  Inspect Alloy <ArrowUpRight size={14} />
                </Link>
              </div>
              <CollaborationExample compact />
            </aside>
          )}
        </div>
      </div>

      {/* Main 1440px Broadsheet Below the 3px+1px Double Rule */}
      <div className="foundry-home-shell">
        {nextSteps && <div className="foundry-home-next-steps">{nextSteps}</div>}

        {/* Asymmetric 7:5 Broadsheet Spread: Open-Role Index (7 cols) + Learning & Shop Column (5 cols) */}
        <section
          className="foundry-front-spread"
          aria-labelledby="foundry-discovery-title"
        >
          <div className="foundry-front-roles">
            <div className="foundry-window-heading">
              <div>
                <p className="foundry-home-kicker">01 · Open Roles &amp; Active Builds</p>
                <h2 id="foundry-discovery-title">Clear roles, real work, direct collaboration.</h2>
              </div>
              <Link to="/projects">
                View All <ArrowUpRight size={16} />
              </Link>
            </div>
            <p className="foundry-spread-lede">
              Publish a project brief with explicit scope and terms, inspect real portfolios before
              inviting collaborators, and move straight into a dedicated Alloy workspace.
            </p>
            <form
              action="/projects"
              method="get"
              className="foundry-home-search search-input"
              role="search"
              aria-label="Find a Project"
              onSubmit={onSearch}
            >
              <MagnifyingGlass size={20} aria-hidden="true" />
              <label className="sr-only" htmlFor="foundry-project-search">
                Search Projects
              </label>
              <input
                id="foundry-project-search"
                name="search"
                placeholder="Search projects, skills, or roles…"
                maxLength={200}
                value={onQueryChange ? query : undefined}
                defaultValue={onQueryChange ? undefined : query}
                onChange={onQueryChange}
              />
              <button type="submit" aria-label="Search Projects">
                <ArrowRight size={20} />
              </button>
            </form>
            <nav className="foundry-discovery-topics" aria-label="Explore project topics">
              <Link to="/projects?search=Development">Development</Link>
              <Link to="/projects?search=Design">Design</Link>
              <Link to="/projects?search=Games">Games</Link>
              <Link to="/projects">
                All Projects <ArrowRight size={14} />
              </Link>
            </nav>
            {showcase && (
              <div className="foundry-home-featured">
                <div className="foundry-subindex-head">
                  <h3>
                    <Folder size={18} />
                    Recruiting Now
                  </h3>
                  <Link to="/projects">Browse Index</Link>
                </div>
                {showcase}
              </div>
            )}
          </div>

          <aside
            className="foundry-front-sidebar"
            aria-label="Learning, Marketplace and Alloy"
          >
            {dispatches.map(item => (
              <article className="foundry-dispatch-item" key={item.index}>
                <div className="foundry-dispatch-meta">
                  <span className="foundry-dispatch-num">{item.index}</span>
                  <span>{item.kicker}</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.summary}</p>
                <div className="foundry-dispatch-links">
                  {item.links.map(link => (
                    <Link className="foundry-home-link" to={link.to} key={link.to}>
                      {link.label} <ArrowRight size={16} />
                    </Link>
                  ))}
                </div>
              </article>
            ))}
          </aside>
        </section>

        {/* Full-Width Broadsheet Contributor Directory: People Behind the Work */}
        {peopleState.status !== "empty" && (
          <section className="foundry-home-people" aria-labelledby="home-people">
            <div className="foundry-window-heading">
              <div>
                <p className="foundry-home-kicker">05 · Verified Portfolios &amp; Credits</p>
                <h2 id="home-people">People Behind the Work</h2>
              </div>
              <Link to="/people">
                Explore People <ArrowRight size={18} />
              </Link>
            </div>
            <div className="foundry-home-people-columns">
              <HomePeople state={peopleState} />
            </div>
          </section>
        )}

        {/* Dedicated Alloy Workbench Feature (only when lead plate showed a project spotlight) */}
        {spotlight && (
          <section
            className="foundry-home-collaboration"
            aria-labelledby="foundry-collaboration-heading"
          >
            <div className="foundry-section-copy">
              <p className="foundry-home-kicker">06 · Alloy Precision Bench</p>
              <h2 id="foundry-collaboration-heading">
                Discussions, files, and decisions on one continuous bench.
              </h2>
              <p>
                Keep versioned builds, timestamped audio and image feedback, room threads, and
                file-scoped task boards together inside Alloy without losing context across tools.
              </p>
              <Link className="foundry-home-link" to="/help/foundry/how-it-works">
                See How Foundry and Alloy Work <ArrowRight size={16} />
              </Link>
            </div>
            <CollaborationExample />
          </section>
        )}
      </div>

      {/* Full-Bleed Toned Closing Colophon Band */}
      <section className="foundry-home-closing-band" aria-labelledby="foundry-closing-heading">
        <div className="foundry-home-closing">
          <div className="foundry-home-closing-copy">
            <p className="foundry-home-kicker">Open for Independent Builders</p>
            <h2 id="foundry-closing-heading">Publish your brief, ship your tool, or open a game.</h2>
            <p>
              One account carries your profile across Foundry, your team workspace in Alloy, and
              playable browser releases on Foundry Play.
            </p>
          </div>
          <div className="foundry-home-actions">
            <Link className="button large" to={start}>
              Start a Project <ArrowRight size={18} />
            </Link>
            <Link className="text-link" to="/marketplace">
              Browse Marketplace <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      <FoundryFooter marketing />
    </div>
  );
}
