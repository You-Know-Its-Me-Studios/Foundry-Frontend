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
  MagnifyingGlass,
  Play,
  Pause,
  Stack
} from "@/components/icons";
import { SectionLoader } from "../components/loading/Loaders";
import { playUrl } from "../domain/origins";
import { PlayWordmark } from "../play/brand";
import { usePublicMetrics } from "./metrics";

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
        <strong>Example.</strong> An audio contribution in an Alloy Workbench, with feedback
        anchored to the iteration it is about. Illustrative, with sample audio.
      </figcaption>
    </figure>
  );
}

const dispatches = [
  {
    kicker: "Learning",
    title: "Courses built around shipping work",
    summary:
      "Structured lessons, inspectable code and asset files, and practical project checkpoints authored by working engineers and artists.",
    to: "/learning/courses",
    label: "Explore Courses"
  },
  {
    kicker: "Marketplace",
    title: "Inspectable dev tools, hooks and game kits",
    summary:
      "Every download runs through Package X-Ray file inspection before delivery. Paid releases pay out directly to creators through Stripe.",
    to: "/marketplace",
    label: "Browse Marketplace"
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

const totals = [
  ["projects", "Projects", "/projects"],
  ["people", "People", "/people"],
  ["products", "Products", "/marketplace"],
  ["learning", "Courses & Resources", "/learning"]
] as const;
const formatter = new Intl.NumberFormat("en-US");

/** What the public index holds right now. Sections with nothing in them are left out, and the
 * line appears only once at least two have something to count. */
function IndexTotals() {
  const { data } = usePublicMetrics();
  const rows = data ? totals.filter(([key]) => data[key] > 0) : [];
  if (rows.length < 2 || !data) return null;
  return (
    <nav className="front-totals" aria-label="In the index today">
      <p className="foundry-kicker">In the index today</p>
      <ul>
        {rows.map(([key, label, to]) => (
          <li key={key}>
            <Link to={to}>
              <strong>{formatter.format(data[key])}</strong>
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Foundry's front page: a lead and its plate, the open-role index beside the other sections,
 * the people behind the work, the two sister products, and a closing invitation. */
export function HomeView({
  start,
  hero,
  spotlight,
  peopleState = { status: "loading" },
  nextSteps,
  roles,
  query = "",
  onQueryChange,
  onSearch
}: {
  start: string;
  hero: ReactNode;
  /** The lead project, when one is recruiting. Without one the plate shows the Workbench example. */
  spotlight?: ReactNode;
  peopleState?: HomePeopleState;
  nextSteps?: ReactNode;
  /** Rows of the open-role index, or its loading and error states. */
  roles?: ReactNode;
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <div className="foundry-home-page">
      <div className="front-sheet">
        <div className="front-lead">
          {hero}
          <aside className="front-plate" aria-label={spotlight ? "Recruiting Now" : "Workbench Example"}>
            <p className="foundry-kicker">{spotlight ? "Recruiting now" : "Inside a team workspace"}</p>
            {spotlight || <CollaborationExample compact />}
          </aside>
        </div>
        <IndexTotals />
      </div>

      <div className="front-sheet front-body">
        {nextSteps && <div className="front-next-steps">{nextSteps}</div>}

        <section className="front-spread" aria-labelledby="foundry-discovery-title">
          <div className="front-roles">
            <header className="front-section-head">
              <div>
                <p className="foundry-kicker">Open roles</p>
                <h2 id="foundry-discovery-title">Clear roles, real work, direct collaboration.</h2>
              </div>
              <Link className="text-link" to="/projects">
                View All <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </header>
            {roles || (
              <p className="front-sparse">
                No open roles are listed right now. Publish a project brief with explicit scope and
                terms and yours is the first one here.
              </p>
            )}
            <form
              action="/projects"
              method="get"
              className="front-search search-input"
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
                placeholder="Search projects, skills or roles"
                maxLength={200}
                value={onQueryChange ? query : undefined}
                defaultValue={onQueryChange ? undefined : query}
                onChange={onQueryChange}
              />
              <button type="submit" aria-label="Search Projects">
                <ArrowRight size={20} aria-hidden="true" />
              </button>
            </form>
            <nav className="front-topics" aria-label="Explore project topics">
              <Link to="/projects?search=Development">Development</Link>
              <Link to="/projects?search=Design">Design</Link>
              <Link to="/projects?search=Games">Games</Link>
              <Link to="/projects">All Projects</Link>
            </nav>
          </div>

          <aside className="front-dispatches" aria-label="Learning and Marketplace">
            {dispatches.map(item => (
              <article key={item.to}>
                <p className="foundry-kicker">{item.kicker}</p>
                <h3>
                  <Link to={item.to}>{item.title}</Link>
                </h3>
                <p>{item.summary}</p>
                <Link className="text-link" to={item.to}>
                  {item.label} <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </aside>
        </section>

        {peopleState.status !== "empty" && (
          <section className="front-people" aria-labelledby="home-people">
            <header className="front-section-head">
              <div>
                <p className="foundry-kicker">Portfolios and credits</p>
                <h2 id="home-people">People Behind the Work</h2>
              </div>
              <Link className="text-link" to="/people">
                Explore People <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </header>
            <div className="browse-grid browse-grid-tiles front-people-set">
              <HomePeople state={peopleState} />
            </div>
          </section>
        )}

        {/* With a project in the lead, the Workbench example moves down here with its explanation. */}
        {spotlight && (
          <section className="front-workbench" aria-labelledby="foundry-collaboration-heading">
            <div className="front-workbench-copy">
              <p className="foundry-kicker">After the offer</p>
              <h2 id="foundry-collaboration-heading">
                Discussions, files and decisions stay with the work.
              </h2>
              <p>
                Keep versioned builds, timestamped audio and image feedback, room threads and task
                boards together inside Alloy without losing context across tools.
              </p>
              <Link className="text-link" to="/help/foundry/how-it-works">
                See How Foundry and Alloy Work <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <CollaborationExample />
          </section>
        )}

        <section className="front-family" aria-labelledby="front-family-title">
          <header className="front-section-head">
            <div>
              <p className="foundry-kicker">One account, three places</p>
              <h2 id="front-family-title">The rest of Foundry</h2>
            </div>
          </header>
          <div className="front-family-set">
            <a className="front-family-play" href={playUrl("/")} suppressHydrationWarning>
              <PlayWordmark decorative />
              <h3>Indie games you play right in your browser.</h3>
              <p>Free games, paid games and Play Pass, on the same account you use here.</p>
              <span className="front-family-link">
                Open Foundry Play <ArrowUpRight size={16} aria-hidden="true" />
              </span>
            </a>
            <Link className="front-family-alloy" to="/help/foundry/how-it-works">
              <span className="front-family-alloy-mark">
                <img src="/media/alloy-mark.svg?v=copper" alt="" width="34" height="34" />
                Alloy
              </span>
              <h3>The workspace for the team you form here.</h3>
              <p>
                Hubs with Rooms, a Kanban board and the Workbench, where discussions, reviews and
                decisions stay attached to the work.
              </p>
              <span className="front-family-link">
                How Foundry and Alloy Work <ArrowRight size={16} aria-hidden="true" />
              </span>
            </Link>
          </div>
        </section>
      </div>

      <section className="front-closing" aria-labelledby="foundry-closing-heading">
        <div className="front-sheet">
          <p className="foundry-kicker">Open for independent builders</p>
          <h2 id="foundry-closing-heading">Publish your brief, ship your tool, or open a game.</h2>
          <p>
            One account carries your profile across Foundry, your team workspace in Alloy, and
            playable browser releases on Foundry Play.
          </p>
          <div className="front-actions">
            <Link className="button large" to={start}>
              Start a Project <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link className="text-link" to="/marketplace">
              Browse Marketplace <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <FoundryFooter marketing />
    </div>
  );
}
