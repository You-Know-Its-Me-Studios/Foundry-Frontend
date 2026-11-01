import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Pause, Play } from "@phosphor-icons/react";
import { stages, type StageIndex } from "./stages";
import type { Vortex } from "./vortex/renderer";
import { homeCopy } from "./content";

export function HomeHero({ start }: { start: string }) {
  const [selected, setSelected] = useState<StageIndex>(0),
    [ready, setReady] = useState(false),
    [paused, setPaused] = useState(false),
    [reduced, setReduced] = useState(false);
  const surface = useRef<HTMLElement>(null),
    mount = useRef<HTMLDivElement>(null),
    engine = useRef<Vortex | undefined>(undefined);
  const controls = useRef<(HTMLButtonElement | null)[]>([]),
    selectedRef = useRef(selected),
    hover = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const id = useId();
  selectedRef.current = selected;
  useEffect(() => {
    const host = mount.current,
      area = surface.current;
    if (!host || !area) return;
    let disposed = false,
      started = false;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => setReduced(media.matches);
    preference();
    media.addEventListener("change", preference);
    const observer = new IntersectionObserver(
      (entries) => {
        if (started || !entries.some((entry) => entry.isIntersecting)) return;
        started = true;
        observer.disconnect();
        void import("./vortex/renderer")
          .then(({ createVortex }) => {
            if (disposed) return;
            engine.current = createVortex(host, {
              surface: area,
              project(points) {
                for (let index = 0; index < stages.length; index++) {
                  const button = controls.current[index];
                  if (button) {
                    button.style.left = `${points[index * 2]}px`;
                    button.style.top = `${points[index * 2 + 1]}px`;
                  }
                }
              },
              ready() {
                if (!disposed) setReady(true);
              },
              unavailable() {
                if (!disposed) {
                  setReady(false);
                  queueMicrotask(() => engine.current?.dispose());
                }
              },
            });
            engine.current.select(selectedRef.current);
          })
          .catch(() => {
            if (!disposed) setReady(false);
          });
      },
      { rootMargin: "200px" },
    );
    observer.observe(area);
    return () => {
      disposed = true;
      observer.disconnect();
      media.removeEventListener("change", preference);
      clearTimeout(hover.current);
      engine.current?.dispose();
      engine.current = undefined;
    };
  }, []);
  useEffect(() => {
    engine.current?.select(selected);
  }, [selected]);
  useEffect(() => {
    engine.current?.pause(paused);
  }, [paused]);
  function choose(index: StageIndex) {
    clearTimeout(hover.current);
    setSelected(index);
  }
  function keys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (["ArrowDown", "ArrowRight"].includes(event.key))
      next = (index + 1) % stages.length;
    else if (["ArrowUp", "ArrowLeft"].includes(event.key))
      next = (index + stages.length - 1) % stages.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = stages.length - 1;
    else return;
    event.preventDefault();
    choose(next as StageIndex);
    controls.current[next]?.focus();
  }
  const stage = stages[selected];
  return (
    <section
      ref={surface}
      className="foundry-home-hero"
      aria-labelledby="foundry-hero-title"
      data-visual={ready ? "live" : "still"}
    >
      <div ref={mount} className="foundry-vortex" aria-hidden="true">
        <img
          src="/media/foundry-vortex-still.svg"
          alt=""
          className="foundry-vortex-still"
          fetchPriority="high"
        />
      </div>
      <div className="foundry-hero-copy">
        <p className="foundry-home-kicker">From Idea to Finished Work</p>
        <h1 id="foundry-hero-title">{homeCopy.headline}</h1>
        <p className="foundry-hero-intro">{homeCopy.introduction}</p>
        <div className="foundry-home-actions">
          <Link className="foundry-home-primary" to={start}>
            Start a Project <ArrowRight size={17} />
          </Link>
          <Link className="foundry-home-link" to="/projects">
            Explore Projects <ArrowRight size={17} />
          </Link>
        </div>
      </div>
      <div
        className="foundry-stage-controls"
        role="tablist"
        aria-label="From Idea to Finished Work"
      >
        {stages.map((item, index) => (
          <button
            key={item.id}
            ref={(element) => {
              controls.current[index] = element;
            }}
            type="button"
            role="tab"
            id={`${id}-${item.id}`}
            aria-selected={selected === index}
            aria-controls={`${id}-example`}
            tabIndex={selected === index ? 0 : -1}
            className={`foundry-stage foundry-stage-${item.id}`}
            onClick={() => choose(index as StageIndex)}
            onFocus={() => choose(index as StageIndex)}
            onKeyDown={(event) => keys(event, index)}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") {
                clearTimeout(hover.current);
                hover.current = setTimeout(
                  () => choose(index as StageIndex),
                  200,
                );
              }
            }}
            onPointerLeave={() => clearTimeout(hover.current)}
          >
            <span className="foundry-stage-number">0{index + 1}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <div
        className="foundry-stage-example"
        id={`${id}-example`}
        role="tabpanel"
        aria-labelledby={`${id}-${stage.id}`}
        tabIndex={0}
        aria-live="polite"
      >
        <p className="foundry-example-label">Example Project · Night Signal</p>
        <h2>{stage.title}</h2>
        <p>{stage.detail}</p>
        <p className="foundry-example-note">{stage.note}</p>
      </div>
      <div className="foundry-hero-foot">
        <span>
          Idea <span aria-hidden="true">→</span> Team{" "}
          <span aria-hidden="true">→</span> Create{" "}
          <span aria-hidden="true">→</span> Share
        </span>
        {ready && !reduced && (
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-pressed={paused}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
            {paused ? "Resume Motion" : "Pause Motion"}
          </button>
        )}
      </div>
    </section>
  );
}
