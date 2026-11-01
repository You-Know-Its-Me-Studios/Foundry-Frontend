import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Pause, Play } from "@phosphor-icons/react";
import { stages, type StageIndex } from "./stages";
import type { Vortex } from "./vortex/renderer";
import { homeCopy } from "./content";
import { MetricCounter, usePublicMetrics } from "./metrics";
import { useStagePositions } from "./stage-positions";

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
  const groups = useRef<(HTMLDivElement | null)[]>([]);
  const positionStages = useStagePositions(surface, groups);
  const metrics = usePublicMetrics(surface);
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
              labelElements: groups.current,
              project: positionStages,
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
  }, [positionStages]);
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
        role="group"
        aria-label="From Idea to Finished Work"
      >
        {stages.map((item, index) => (
          <div
            key={item.id}
            ref={(element) => {
              groups.current[index] = element;
            }}
            className={`foundry-stage-group foundry-stage-${item.id}`}
            data-selected={selected === index}
          >
            <button
              ref={(element) => {
                controls.current[index] = element;
              }}
              type="button"
              id={`${id}-${item.id}`}
              aria-pressed={selected === index}
              aria-describedby={`${id}-${item.id}-metric`}
              aria-controls={`${id}-example`}
              tabIndex={selected === index ? 0 : -1}
              className="foundry-stage"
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
              <span>{item.label}</span>
              <MetricCounter
                value={metrics.data?.[item.metric]}
                visible={metrics.visible}
                reduced={reduced}
                failed={metrics.error}
              />
            </button>
            <Link
              id={`${id}-${item.id}-metric`}
              className="foundry-stage-destination"
              to={item.destination}
            >
              {item.description} <ArrowRight size={12} aria-hidden="true" />
            </Link>
          </div>
        ))}
      </div>
      <div
        className="foundry-stage-example"
        id={`${id}-example`}
        role="region"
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
        <span className="foundry-metrics-status" role="status">
          {metrics.error ? (
            metrics.data ? (
              "Update Unavailable · Showing Last Totals"
            ) : (
              "Community Totals Unavailable"
            )
          ) : metrics.data ? (
            <>
              Updated{" "}
              <time dateTime={metrics.data.updatedAt}>
                {new Date(metrics.data.updatedAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </time>
            </>
          ) : (
            "Loading Community Totals…"
          )}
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
