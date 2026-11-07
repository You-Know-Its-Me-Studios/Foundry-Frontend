import type { CSSProperties, KeyboardEvent, ReactNode, Ref } from "react";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight, Stack, Users } from "@phosphor-icons/react";
import { stages, type StageIndex } from "./stages";
import { homeCopy } from "./content";
import { vortexStillCenter, vortexMobileQuery } from "./vortex/framing";

type Props = {
  start: string;
  id?: string;
  selected?: StageIndex;
  ready?: boolean;
  surfaceRef?: Ref<HTMLElement>;
  mountRef?: Ref<HTMLDivElement>;
  controlRef?: (index: number, element: HTMLButtonElement | null) => void;
  onChoose?: (index: StageIndex) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>, index: number) => void;
  renderMetric?: (metric: (typeof stages)[number]["metric"]) => ReactNode;
  metricStatus?: ReactNode;
};

function pendingMetric() {
  return <><span className="foundry-stage-total" aria-hidden="true">…</span><span className="sr-only">Loading Count</span></>;
}

// The public document and interactive homepage share this presentation.
export function HomeHeroView({ start, id = "foundry-hero", selected = 0, ready = false, surfaceRef, mountRef, controlRef, onChoose, onKeyDown, renderMetric = pendingMetric, metricStatus = "Loading Community Totals…" }: Props) {
  const stage = stages[selected];
  return <>
    <section ref={surfaceRef} className="foundry-home-hero" aria-labelledby="foundry-hero-title" data-visual={ready ? "live" : "still"}>
      <div className="foundry-hero-visual" aria-hidden="true">
        <div ref={mountRef} className="foundry-vortex" style={{ "--vortex-still-center": vortexStillCenter } as CSSProperties}>
          <picture className="foundry-vortex-still">
            <source media={`(min-width: 629px) and ${vortexMobileQuery}`} srcSet="/media/foundry-vortex-mobile-440.webp" />
            <source media={vortexMobileQuery} srcSet="/media/foundry-vortex-mobile.webp" />
            <source media="(max-height: 910px)" srcSet="/media/foundry-vortex-800.webp" />
            <source media="(min-height: 1080px)" srcSet="/media/foundry-vortex-1020.webp" />
            <img src="/media/foundry-vortex-900.webp" alt="" width="2160" height="900" fetchPriority="high" />
          </picture>
        </div>
      </div>
      <div className="foundry-hero-copy">
        <p className="foundry-home-kicker">Good people. Shared ambition. Real work.</p>
        <h1 id="foundry-hero-title">{homeCopy.headline}<br />Build <em>what’s next.</em></h1>
        <p className="foundry-hero-intro">{homeCopy.introduction}</p>
        <div className="foundry-home-actions">
          <Link className="foundry-home-primary" to="/people">Find talent <ArrowRight size={18} /></Link>
          <Link className="foundry-home-secondary" to="/projects">Browse projects <ArrowRight size={18} /></Link>
        </div>
        <p className="foundry-hero-caption">A place for builders, creators, and the people who move ideas forward.</p>
      </div>
    </section>

    <nav className="foundry-intent-strip" aria-label="Choose your starting point">
      <Link to={start}><Stack size={32} weight="light" /><span><small>For project owners</small><strong>Find the right people</strong></span><ArrowRight size={22} /></Link>
      <Link to="/projects"><Users size={32} weight="light" /><span><small>For collaborators</small><strong>Find work worth doing</strong></span><ArrowRight size={22} /></Link>
    </nav>

    <section className="foundry-home-process" aria-labelledby="foundry-process-title">
      <div className="foundry-home-section-heading">
        <div><p className="foundry-home-kicker">From the first idea to the finished work</p><h2 id="foundry-process-title">A connection is just the beginning.</h2></div>
        <Link className="foundry-home-link" to="/how-it-works">How It Works <ArrowRight size={18} /></Link>
      </div>
      <div className="foundry-process-layout">
        <div className="foundry-stage-controls" role="group" aria-label="From Idea to Finished Work">
          {stages.map((item, index) => <div key={item.id} className="foundry-stage-group" data-selected={selected === index} data-stage={item.id}>
            <button ref={element => controlRef?.(index, element)} type="button" id={`${id}-${item.id}`} aria-pressed={selected === index} aria-controls={`${id}-example`} tabIndex={selected === index ? 0 : -1} className="foundry-stage" onClick={() => onChoose?.(index as StageIndex)} onFocus={() => onChoose?.(index as StageIndex)} onKeyDown={event => onKeyDown?.(event, index)}>
              <span className="foundry-stage-number">0{index + 1}</span><span>{item.label}</span><ArrowRight size={16} aria-hidden="true" />
            </button>
            <Link className="foundry-stage-destination" to={item.destination}>{renderMetric(item.metric)}<span>{item.description}</span></Link>
          </div>)}
        </div>
        <div className="foundry-stage-example" id={`${id}-example`} role="region" aria-labelledby={`${id}-${stage.id}`} tabIndex={0} aria-live="polite">
          <p className="foundry-example-label">Illustrative project · Night Signal</p>
          <h3>{stage.title}</h3><p>{stage.detail}</p><p className="foundry-example-note">{stage.note}</p>
        </div>
      </div>
      {metricStatus && <p className="foundry-metrics-status" role="status">{metricStatus}</p>}
    </section>
  </>;
}
