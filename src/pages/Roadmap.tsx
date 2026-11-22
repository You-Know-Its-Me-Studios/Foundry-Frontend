import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import { calendarLabel } from "../components/ui";
import {
  ROADMAP_INTRO,
  ROADMAP_STAGES,
  ROADMAP_TITLE,
  roadmapItems,
  roadmapStageLabels,
  type RoadmapItem,
  type RoadmapStage
} from "../content/roadmap";
import "./roadmap.css";

/** How many items the first screen shows per stage, and how many a full list adds at a time. */
const HIGHLIGHTS = 3;
const PAGE = 8;

function Item({ item }: { item: RoadmapItem }) {
  const when = item.date
    ? item.stage === "shipped"
      ? calendarLabel(item.date)
      : `Planned ${calendarLabel(item.date)}`
    : "";
  return (
    <article className="roadmap-item">
      <p className="roadmap-item-area">
        {item.area}
        {when && ` · ${when}`}
      </p>
      <h3>{item.title}</h3>
      <p>{item.summary}</p>
    </article>
  );
}

const emptyText: Record<RoadmapStage, string> = {
  building: "Nothing is in progress right now.",
  shipped: "Nothing has shipped yet.",
  ideas: "No ideas are listed yet."
};

/** The first screen shows the top few items of each stage; each stage opens into its full list. */
export function Roadmap() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("view");
  const view = ROADMAP_STAGES.find(stage => stage === requested);
  const [shown, setShown] = useState(PAGE);
  const open = (stage?: RoadmapStage) => {
    setShown(PAGE);
    setParams(stage ? { view: stage } : {}, { preventScrollReset: true });
  };
  const items = view ? roadmapItems(view) : [];
  return (
    <PageFrame className="roadmap-page">
      <BrowseHeader title={ROADMAP_TITLE} body={ROADMAP_INTRO} />
      <div className="roadmap-tabs" role="group" aria-label="Roadmap sections">
        <button
          type="button"
          className={view ? "button subtle" : "button"}
          aria-pressed={!view}
          onClick={() => open()}
        >
          Overview
        </button>
        {ROADMAP_STAGES.map(stage => (
          <button
            type="button"
            key={stage}
            className={view === stage ? "button" : "button subtle"}
            aria-pressed={view === stage}
            onClick={() => open(stage)}
          >
            {roadmapStageLabels[stage]} ({roadmapItems(stage).length})
          </button>
        ))}
      </div>
      {view ? (
        <section className="roadmap-full" aria-labelledby="roadmap-view-title">
          <h2 id="roadmap-view-title">{roadmapStageLabels[view]}</h2>
          {items.length ? (
            <div className="roadmap-list">
              {items.slice(0, shown).map(item => (
                <Item item={item} key={item.id} />
              ))}
            </div>
          ) : (
            <p className="muted">{emptyText[view]}</p>
          )}
          {items.length > shown && (
            <button
              type="button"
              className="button subtle"
              onClick={() => setShown(shown + PAGE)}
            >
              Show More
            </button>
          )}
        </section>
      ) : (
        <div className="roadmap-overview">
          {ROADMAP_STAGES.map(stage => {
            const all = roadmapItems(stage);
            return (
              <section className="roadmap-panel" key={stage} aria-labelledby={`roadmap-${stage}`}>
                <h2 id={`roadmap-${stage}`}>{roadmapStageLabels[stage]}</h2>
                {all.length ? (
                  <div className="roadmap-list">
                    {all.slice(0, HIGHLIGHTS).map(item => (
                      <Item item={item} key={item.id} />
                    ))}
                  </div>
                ) : (
                  <p className="muted">{emptyText[stage]}</p>
                )}
                {all.length > HIGHLIGHTS && (
                  <button type="button" className="text-link" onClick={() => open(stage)}>
                    See All {all.length} {roadmapStageLabels[stage]}
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}
    </PageFrame>
  );
}
