import exampleWaveform from "./example-waveform.json";
import { FoundryFooter } from "../components/FoundryFooter";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEventHandler,
  type FormEventHandler,
  type ReactNode,
} from "react";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChatCircle,
  CheckCircle,
  Folder,
  MagnifyingGlass,
  Newspaper,
  Play,
  Pause,
  Stack,
} from "@phosphor-icons/react";
import { SectionLoader } from "../components/loading/Loaders";

/** Owned example audio and illustrative feedback, never a live member workspace. */
function CollaborationExample() {
  const audio = useRef<HTMLAudioElement>(null);
  const [ready, setReady] = useState(false),
    [playing, setPlaying] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    setReady(true);
    const player = audio.current;
    return () => {
      if (player && !player.paused) player.pause();
    };
  }, []);
  const toggle = async () => {
    const player = audio.current;
    if (!player || pending) return;
    setError("");
    if (!player.paused) {
      player.pause();
      return;
    }
    setPending(true);
    try {
      await player.play();
    } catch {
      setError("The example audio could not play. Try again.");
    } finally {
      setPending(false);
    }
  };
  return (
    <figure
      className="foundry-collaboration-example"
      aria-label="Illustrative Workbench for the Example Project Night Signal"
    >
      <div className="foundry-example-toolbar">
        <span className="foundry-example-brand">
          <img
            src="/media/alloy-mark.svg?v=copper"
            alt=""
            width="24"
            height="24"
          />
          Alloy
        </span>
        <span className="foundry-example-project">
          Night Signal / Workbench
        </span>
        <span className="foundry-example-label">Illustrative workspace</span>
      </div>
      <div className="foundry-example-workspace">
        <div
          className="foundry-example-sidebar"
          aria-label="Illustrated workspace sections"
        >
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
              onEnded={() => setPlaying(false)}
              onError={() => {
                setPlaying(false);
                setError("The example audio could not load. Try again.");
              }}
            />
            <div className="foundry-example-player">
              <button
                type="button"
                disabled={!ready || pending}
                aria-label={
                  playing ? "Pause Example Audio" : "Play Example Audio"
                }
                aria-pressed={playing}
                onClick={() => void toggle()}
              >
                {playing ? (
                  <Pause size={20} weight="fill" />
                ) : (
                  <Play size={20} weight="fill" />
                )}
              </button>
              <svg
                viewBox="0 0 640 150"
                preserveAspectRatio="none"
                role="img"
                aria-label="Illustrative Audio Waveform"
              >
                <line
                  x1="0"
                  x2="640"
                  y1="75"
                  y2="75"
                  stroke="currentColor"
                  opacity=".15"
                />
                {exampleWaveform.map((peak, index) => {
                  const height = 8 + peak * 108;
                  return (
                    <rect
                      key={index}
                      x={index * 8 + 1}
                      y={(150 - height) / 2}
                      width="3"
                      height={height}
                      rx="1.5"
                    />
                  );
                })}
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
              <small>Example feedback</small>
              <p>“Keep the dial clicks clear.”</p>
              <span>
                The next iteration separates the dial layer from the room tone.
              </span>
            </div>
          </div>
        </div>
      </div>
      <figcaption>
        Illustrative Workbench · Authored Example Audio · Example Project: Night
        Signal
      </figcaption>
    </figure>
  );
}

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
        No public profiles to display yet.{" "}
        <Link to="/people">Explore People</Link>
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
  alloy,
  hero,
  peopleState = { status: "loading" },
  nextSteps,
  showcase,
  previewLinks,
  query = "",
  onQueryChange,
  onSearch,
}: {
  start: string;
  alloy: string;
  hero: ReactNode;
  peopleState?: HomePeopleState;
  nextSteps?: ReactNode;
  showcase: ReactNode;
  previewLinks?: ReactNode;
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <div className="foundry-home-page">
      <div className="foundry-home-opening">
        {hero}
        <div className="foundry-home-featured">{showcase}</div>
      </div>
      <div className="foundry-home-shell">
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
        <section
          className="foundry-home-discovery"
          aria-labelledby="foundry-discovery-title"
        >
          <div className="foundry-section-copy">
            <p className="foundry-home-kicker">Built around the work</p>
            <h2 id="foundry-discovery-title">
              The right connection
              <br />
              changes the work.
            </h2>
            <span className="foundry-title-rule" aria-hidden="true" />
            <p>
              Find projects to join or the people to bring yours to life. Start
              with a clear brief, discover what others bring, and build a team
              around something that matters.
            </p>
            <Link className="foundry-home-link" to="/people">
              Discover people <ArrowRight size={18} />
            </Link>
          </div>
          <div className="foundry-discovery-window">
            <div className="foundry-window-heading">
              <h3>
                <Folder size={20} />
                Explore projects
              </h3>
              <Link to="/projects">
                View all <ArrowUpRight size={16} />
              </Link>
            </div>
            <form
              action="/projects"
              method="get"
              className="foundry-home-search"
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
            <nav
              className="foundry-discovery-topics"
              aria-label="Explore project topics"
            >
              <Link to="/projects?search=Development">Development</Link>
              <Link to="/projects?search=Design">Design</Link>
              <Link to="/projects?search=Games">Games</Link>
              <Link to="/projects">
                All projects <ArrowRight size={14} />
              </Link>
            </nav>
          </div>
        </section>

        <section
          className="foundry-home-collaboration"
          aria-labelledby="foundry-collaboration-heading"
        >
          <div className="foundry-section-copy">
            <p className="foundry-home-kicker">Alloy / your shared workspace</p>
            <h2 id="foundry-collaboration-heading">
              When the team clicks,
              <br />
              give the work a place.
            </h2>
            <span className="foundry-title-rule" aria-hidden="true" />
            <p>
              Keep the conversation, contributions, and next steps together.
              Alloy connects your team’s discussions, shared work, feedback, and
              tasks in one focused workspace.
            </p>
            <a
              className="foundry-home-secondary"
              href={alloy}
              target="_blank"
              rel="noopener noreferrer"
            >
              Go to Alloy <ArrowUpRight size={18} />
              <span className="sr-only"> in a New Tab</span>
            </a>
          </div>
          <CollaborationExample />
        </section>

        <section
          className="foundry-home-resources"
          aria-label="Learning, Marketplace and News"
        >
          <article className="foundry-home-resource">
            <h2>Marketplace</h2>
            <Link className="foundry-home-link" to="/marketplace">
              Find Products <ArrowRight size={18} />
            </Link>
          </article>
          <div className="foundry-resource-block">
            <div className="foundry-resource-heading">
              <BookOpen size={30} weight="light" />
              <div>
                <h2>Learning</h2>
                <p>
                  Build the skills, workflows, and creative practice to do your
                  best work with others.
                </p>
              </div>
            </div>
            <Link to="/learning/resources">
              <span>Discover practical resources</span>
              <ArrowRight size={18} />
            </Link>
            <Link to="/learning/courses">
              <span>Find your next course</span>
              <ArrowRight size={18} />
            </Link>
          </div>
          <div className="foundry-resource-block">
            <div className="foundry-resource-heading">
              <Newspaper size={30} weight="light" />
              <div>
                <h2>News</h2>
                <p>Latest news from around the web.</p>
              </div>
            </div>
            <Link to="/news">
              <span>Latest News</span>
              <ArrowRight size={18} />
            </Link>
          </div>
        </section>
        <div className="foundry-home-next-steps">{nextSteps}</div>
        <section
          className="foundry-home-closing"
          aria-labelledby="foundry-closing-heading"
        >
          <p className="foundry-home-kicker">
            Your next chapter starts with a connection
          </p>
          <h2 id="foundry-closing-heading">
            Ready to build with the right people?
          </h2>
          <p>
            Post a project, find collaborators, or discover your next
            opportunity on Foundry.
          </p>
          <div className="foundry-home-actions">
            <Link className="button" to={start}>
              Post a project <ArrowRight size={18} />
            </Link>
            <Link className="foundry-home-secondary" to="/people">
              Find talent <ArrowRight size={18} />
            </Link>
          </div>
        </section>
      </div>
      <FoundryFooter marketing alloy={alloy} previewLinks={previewLinks} />
    </div>
  );
}
