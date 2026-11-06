import type { CSSProperties, KeyboardEvent, ReactNode, Ref } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { stages, type StageIndex } from "./stages";
import { homeCopy } from "./content";
import { vortexStillCenter } from "./vortex/framing";

type Props = {
  start: string;
  id?: string;
  selected?: StageIndex;
  ready?: boolean;
  surfaceRef?: Ref<HTMLElement>;
  mountRef?: Ref<HTMLDivElement>;
  controlRef?: (index: number, element: HTMLButtonElement | null) => void;
  connectorRef?: (index: number, element: HTMLSpanElement | null) => void;
  onChoose?: (index: StageIndex) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>, index: number) => void;
  renderMetric?: (metric: (typeof stages)[number]["metric"]) => ReactNode;
  metricStatus?: ReactNode;
};

function pendingMetric() {
  return (
    <>
      <span className="foundry-stage-total" aria-hidden="true">
        …
      </span>
      <span className="sr-only">Loading Count</span>
    </>
  );
}

// The Worker and interactive hero share the same first-paint layout and static artwork.
export function HomeHeroView({
  start,
  id = "foundry-hero",
  selected = 0,
  ready = false,
  surfaceRef,
  mountRef,
  controlRef,
  connectorRef,
  onChoose,
  onKeyDown,
  renderMetric = pendingMetric,
  metricStatus = "Loading Community Totals…",
}: Props) {
  const stage = stages[selected];
  return (
    <section
      ref={surfaceRef}
      className="foundry-home-hero"
      aria-labelledby="foundry-hero-title"
      data-visual={ready ? "live" : "still"}
    >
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
      <div className="foundry-hero-visual">
        <div
          ref={mountRef}
          className="foundry-vortex"
          aria-hidden="true"
          style={
            { "--vortex-still-center": vortexStillCenter } as CSSProperties
          }
        >
          <picture className="foundry-vortex-still">
            <source
              media="(min-width: 629px) and (max-width: 759px)"
              srcSet="/media/foundry-vortex-mobile-440.webp"
            />
            <source
              media="(max-width: 759px)"
              srcSet="/media/foundry-vortex-mobile.webp"
            />
            <source
              media="(max-height: 910px)"
              srcSet="/media/foundry-vortex-800.webp"
            />
            <source
              media="(min-height: 1080px)"
              srcSet="/media/foundry-vortex-1020.webp"
            />
            <img
              src="/media/foundry-vortex-900.webp"
              alt=""
              width="2160"
              height="900"
              fetchPriority="high"
            />
          </picture>
        </div>
        <div
          className="foundry-stage-controls"
          role="group"
          aria-label="From Idea to Finished Work"
        >
          {stages.map((item, index) => (
            <div
              key={item.id}
              className="foundry-stage-group"
              data-selected={selected === index}
              data-stage={item.id}
            >
              <button
                ref={(element) => {
                  controlRef?.(index, element);
                }}
                type="button"
                id={`${id}-${item.id}`}
                aria-pressed={selected === index}
                aria-describedby={`${id}-${item.id}-metric`}
                aria-controls={`${id}-example`}
                tabIndex={selected === index ? 0 : -1}
                className="foundry-stage"
                onClick={() => onChoose?.(index as StageIndex)}
                onFocus={() => onChoose?.(index as StageIndex)}
                onKeyDown={(event) => onKeyDown?.(event, index)}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse")
                    onChoose?.(index as StageIndex);
                }}
              >
                <span
                  className="foundry-stage-connector"
                  aria-hidden="true"
                  ref={(element) => {
                    connectorRef?.(index, element);
                  }}
                />
                <span>{item.label}</span>
                {renderMetric(item.metric)}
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
        {metricStatus && (
          <span className="foundry-metrics-status" role="status">
            {metricStatus}
          </span>
        )}
      </div>
    </section>
  );
}
