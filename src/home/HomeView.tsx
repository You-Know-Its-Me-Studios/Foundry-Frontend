import { PageFrame } from "../components/PageFrame";
import "./below-hero.css";
import exampleWaveform from "./example-waveform.json";
import { FoundryFooter } from "../components/FoundryFooter";
import { useEffect, useRef, useState, type ChangeEventHandler, type FormEventHandler, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Folder,
  MagnifyingGlass,
  Play,
  Pause,
  Users,
} from "@phosphor-icons/react";

const destinations = [
  {
    path: "/projects",
    title: "Projects",
    description:
      "Find a project that needs what you bring, or give your own idea a starting point.",
    icon: Folder,
  },
  {
    path: "/people",
    title: "People",
    description:
      "Discover collaborators through their skills, interests and work.",
    icon: Users,
  },
  {
    path: "/learning",
    title: "Learning",
    description: "Build your skills with courses and practical resources.",
    icon: BookOpen,
  },
  {
    path: "/marketplace",
    title: "Marketplace",
    description: "Find creative products and resources for the work ahead.",
    icon: ArrowUpRight,
  },
];

/** An illustrative contribution, never a live Workbench or a record-creation control. */
function CollaborationExample() {
  const audio = useRef<HTMLAudioElement>(null);
  const [ready, setReady] = useState(false), [playing, setPlaying] = useState(false), [pending, setPending] = useState(false), [error, setError] = useState("");
  useEffect(() => { setReady(true); const player = audio.current; return () => { if (player && !player.paused) player.pause(); }; }, []);
  const toggle = async () => {
    const player = audio.current;
    if (!player || pending) return;
    setError("");
    if (!player.paused) { player.pause(); return; }
    setPending(true);
    try { await player.play(); } catch { setError("The example audio could not play. Try again."); } finally { setPending(false); }
  };
  return (
    <figure
      className="foundry-collaboration-example"
      aria-label="Illustrative Workbench for the Example Project Night Signal"
    >
      <div className="foundry-example-toolbar">
        <span>
          <img
            src="/media/flux-ai.png?v=1"
            alt=""
            width="20"
            height="20"
          />{" "}
          Alloy
        </span>
        <span>Night Signal / Workbench</span>
      </div>
      <div className="foundry-contribution">
        <p className="foundry-example-label">Audio Contribution</p>
        <h3>Radio Room Ambience · Iteration 2</h3>
        <audio ref={audio} src="/media/foundry-example-ambience.wav" preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => { setPlaying(false); setError("The example audio could not load. Try again."); }} />
        <div className="foundry-example-player"><button type="button" className="icon-button" disabled={!ready || pending} aria-label={playing ? "Pause Example Audio" : "Play Example Audio"} aria-pressed={playing} onClick={() => void toggle()}>{playing ? <Pause size={22} weight="fill" /> : <Play size={22} weight="fill" />}</button>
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
        </svg></div>
        {error && <p className="foundry-example-audio-error" role="status">{error}</p>}
        <div className="foundry-contribution-meta">
          <span>Iteration 2</span>
          <span>Dial Layer + Room Tone</span>
        </div>
      </div>
      <div className="foundry-contribution-feedback">
        <span className="foundry-feedback-dot" aria-hidden="true" />
        <div>
          <p>“Keep the dial clicks clear.”</p>
          <span>
            The next iteration separates the dial layer from the room tone.
          </span>
        </div>
      </div>
      <figcaption>
        Illustrative Workbench · Authored Example Audio · Example Project: Night Signal
      </figcaption>
    </figure>
  );
}

export function HomeView({
  start,
  alloy,
  hero,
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
  nextSteps?: ReactNode;
  showcase: ReactNode;
  previewLinks?: ReactNode;
  query?: string;
  onQueryChange?: ChangeEventHandler<HTMLInputElement>;
  onSearch?: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <>
      <div className="foundry-home-page">{hero}</div>
      <PageFrame className="foundry-below-hero">
      <section
        className="foundry-home-introduction foundry-home-section"
        aria-labelledby="foundry-introduction-heading"
      >
        <p className="foundry-home-kicker">A Place to Begin. Room to Grow.</p>
        <div>
          <h2 id="foundry-introduction-heading">
            Good Work Starts With an Idea. It Grows With People.
          </h2>
          <p>
            Bring a brief, a skill or a question. Foundry connects projects,
            collaborators, learning and creative resources, so you can take the
            next step.
          </p>
        </div>
      </section>
      <section
        className="foundry-home-collaboration foundry-home-section"
        aria-labelledby="foundry-collaboration-heading"
      >
        <div className="foundry-collaboration-copy">
          <h2 id="foundry-collaboration-heading">
            Find Your Team. Find Your Flow.
          </h2>
          <ol className="foundry-collaboration-steps">
            <li>
              <span>01</span>
              <div>
                <h3>Gather Around the Idea</h3>
                <p>Share your project and the skills you need.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <h3>Make Space for the Work</h3>
                <p>Discuss in Rooms. Bring contributions into the Workbench.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <h3>Move It Forward</h3>
                <p>
                  Give feedback, develop iterations and track tasks on your
                  Hub’s Kanban Board.
                </p>
              </div>
            </li>
          </ol>
          <a
            className="button subtle"
            href={alloy}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Alloy <ArrowUpRight size={18} />
            <span className="sr-only"> in a New Tab</span>
          </a>
        </div>
        <CollaborationExample />
      </section>
      <section
        className="foundry-home-explore foundry-home-section"
        aria-labelledby="foundry-explore-heading"
      >
        <div className="foundry-home-section-heading">
          <div>
            <p className="foundry-home-kicker">Choose Your Starting Point</p>
            <h2 id="foundry-explore-heading">What Will You Bring?</h2>
          </div>
          <form
            action="/projects"
            method="get"
            className="foundry-home-search"
            role="search"
            aria-label="Find a Project"
            onSubmit={onSearch}
          >
            <div className="foundry-home-search-field"><MagnifyingGlass size={18} aria-hidden="true" />
            <label className="sr-only" htmlFor="foundry-project-search">
              Search Projects
            </label>
            <input
              id="foundry-project-search"
              name="search"
              placeholder="Find a project"
              maxLength={200}
              value={query}
              onChange={onQueryChange}
            />
            </div>
            <button type="submit" aria-label="Search Projects">
              Search
            </button>
          </form>
        </div>
        <div className="foundry-explore-grid">
          {destinations.map(
            ({ path, title, description, icon: Icon }) => (
              <Link key={path} className="foundry-explore-card" to={path}>
                <Icon className="foundry-explore-icon" size={30} weight="light" aria-hidden="true" />
                <h3>{title}</h3>
                <p>{description}</p>
                <ArrowUpRight
                  className="foundry-explore-arrow"
                  size={24}
                  aria-hidden="true"
                />
              </Link>
            ),
          )}
        </div>
      </section>
      <section
        className="foundry-home-showcase foundry-home-section"
        aria-labelledby="foundry-showcase-heading"
      >
        <div className="foundry-home-section-heading">
          <div>
            <p className="foundry-home-kicker">Work With a Starting Point</p>
            <h2 id="foundry-showcase-heading">An Idea Taking Shape.</h2>
          </div>
          <Link className="foundry-home-link" to="/projects">
            All Projects <ArrowRight size={18} />
          </Link>
        </div>
        {showcase}
      </section>
      </PageFrame>
      <div className="foundry-home-page">
      <div className="foundry-home-next-steps">{nextSteps}</div>
      <FoundryFooter marketing alloy={alloy} previewLinks={previewLinks} />
      </div>
    </>
  );
}
