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

const waveformBars = exampleWaveform.map((peak, index) => {
  const height = 8 + peak * 108;
  return (
    <rect key={index} x={index * 8 + 1} y={(150 - height) / 2} width="3" height={height} rx="1.5" />
  );
});

/** Owned sample audio and sample feedback, never a live member workspace. */
function CollaborationExample() {
  const audio = useRef<HTMLAudioElement>(null);
  const [ready, setReady] = useState(false),
    [playing, setPlaying] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  // The played part of the waveform follows the audio each frame. It is drawn through refs, so
  // the bars are not re-rendered sixty times a second.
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
  /** Clicking or tapping the waveform moves playback there. Before the audio has loaded, it
   * starts playing from that point. */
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
    <figure className="foundry-collaboration-example">
      <div
        className="foundry-example-frame"
        data-surface="alloy"
        data-theme="dark"
        data-density="compact"
        data-surface-scope=""
      >
        <div className="foundry-example-toolbar">
          <span className="foundry-example-brand">
            <img src="/media/alloy-mark.svg?v=copper" alt="" width="24" height="24" />
            Alloy
          </span>
          <span className="foundry-example-project">Night Signal / Workbench</span>
        </div>
        <div className="foundry-example-workspace">
          <div className="foundry-example-sidebar">
            <span>
              <ChatCircle size={18} />
              Discussion
            </span>
            <span className="is-current">
              <Stack size={18} />
              Workbench
            </span>
            <span>
              <CheckCircle size={18} />
              Tasks
            </span>
          </div>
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
                  {playing ? <Pause size={20} weight="fill" /> : <Play size={20} weight="fill" />}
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
              <ChatCircle size={20} />
              <div>
                <small>Feedback</small>
                <p>“Keep the dial clicks clear.”</p>
                <span>The next iteration separates the dial layer from the room tone.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption>Sample workspace preview</figcaption>
    </figure>
  );
}

const pillars = [
  {
    title: "Marketplace",
    summary:
      "Sell and download dev tools, agent hooks and MCPs, game kits, and apps. Every download is inspected by Package X-Ray, and paid sales pay out directly through Stripe.",
    links: [{ to: "/marketplace", label: "Browse Marketplace" }]
  },
  {
    title: "Alloy Workspaces",
    summary:
      "Team chat, Kanban with file scope locks, Workbench reviews, and session handoffs for coding agents over MCP.",
    links: [{ to: "/help/foundry/how-it-works", label: "See How Foundry and Alloy Work" }]
  },
  {
    title: "Learning & Projects",
    summary:
      "Practical, hands-on courses, build teams with open roles, and profiles that show a verifiable record of shipped work.",
    links: [
      { to: "/learning/courses", label: "Explore Courses" },
      { to: "/projects", label: "Browse Projects" }
    ]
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
  /** A live recruiting project shown beside the hero on wide screens. */
  spotlight?: ReactNode;
  peopleState?: HomePeopleState;
  nextSteps?: ReactNode;
  /** Recruiting projects beyond the spotlight; the project window is left out when there are none. */
  showcase?: ReactNode;
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <div className="foundry-home-page">
      <div className="foundry-home-opening">
        <div className="foundry-home-opening-row">
          {hero}
          {spotlight}
        </div>
      </div>
      <div className="foundry-home-shell">
        <section
          className="foundry-home-resources"
          aria-label="Marketplace, Alloy, Learning and Projects"
        >
          {pillars.map(pillar => (
            <article className="foundry-home-pillar" key={pillar.title}>
              <h2>{pillar.title}</h2>
              <p>{pillar.summary}</p>
              <div className="foundry-home-pillar-links">
                {pillar.links.map(link => (
                  <Link className="foundry-home-link" to={link.to} key={link.to}>
                    {link.label} <ArrowRight size={18} />
                  </Link>
                ))}
              </div>
            </article>
          ))}
        </section>
        <section className="foundry-home-discovery" aria-labelledby="foundry-discovery-title">
          <div className="foundry-section-copy">
            <p className="foundry-home-kicker">Built Around Shipping</p>
            <h2 id="foundry-discovery-title">
              Clear roles, real work, <br />
              direct collaboration.
            </h2>
            <p>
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
            <Link className="foundry-home-link" to="/people">
              Discover People <ArrowRight size={18} />
            </Link>
          </div>
          {showcase && (
            <div className="foundry-discovery-window">
              <div className="foundry-window-heading">
                <h3>
                  <Folder size={20} />
                  Explore Projects
                </h3>
                <Link to="/projects">
                  View All <ArrowUpRight size={16} />
                </Link>
              </div>
              <div className="foundry-home-featured">{showcase}</div>
            </div>
          )}
        </section>
        {peopleState.status !== "empty" && (
          <section className="foundry-home-people" aria-labelledby="home-people">
            <div className="foundry-window-heading">
              <h2 id="home-people">People Behind the Work</h2>
              <Link to="/people">
                Explore People <ArrowRight size={18} />
              </Link>
            </div>
            <div className="browse-grid">
              <HomePeople state={peopleState} />
            </div>
          </section>
        )}
        <section
          className="foundry-home-collaboration"
          aria-labelledby="foundry-collaboration-heading"
        >
          <div className="foundry-section-copy">
            <p className="foundry-home-kicker">Alloy · Shared Team Workspace</p>
            <h2 id="foundry-collaboration-heading">
              Discussions, files, and <br />
              tasks in one place.
            </h2>
            <p>
              Keep versioned builds, audio/image feedback, room threads, and task boards together in
              Alloy without juggling five disconnected tools.
            </p>
          </div>
          <CollaborationExample />
        </section>
        <div className="foundry-home-next-steps">{nextSteps}</div>
        <section className="foundry-home-closing" aria-labelledby="foundry-closing-heading">
          <div className="foundry-home-closing-copy">
            <p className="foundry-home-kicker">Start for Free</p>
            <h2 id="foundry-closing-heading">Ready to build and ship?</h2>
            <p>
              Start a project, open a free storefront, or browse developer tools and assets on
              Foundry.
            </p>
          </div>
          <div className="foundry-home-actions">
            <Link className="button large" to={start}>
              Start a Project <ArrowRight size={18} />
            </Link>
            <Link className="button large subtle" to="/marketplace">
              Browse Marketplace <ArrowRight size={18} />
            </Link>
          </div>
        </section>
      </div>
      <FoundryFooter marketing />
    </div>
  );
}
