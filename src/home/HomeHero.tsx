import { HomeHeroView, type DiscoverTopic } from "./HomeHeroView";

export type { DiscoverTopic };

export function HomeHero({
  start,
  resumeDraft,
  activeTopic,
  onSelectTopic
}: {
  start: string;
  resumeDraft?: { id: string; name: string } | null;
  activeTopic?: DiscoverTopic;
  onSelectTopic?: (topic: DiscoverTopic) => void;
}) {
  return (
    <HomeHeroView
      start={start}
      resumeDraft={resumeDraft}
      activeTopic={activeTopic}
      onSelectTopic={onSelectTopic}
    />
  );
}
