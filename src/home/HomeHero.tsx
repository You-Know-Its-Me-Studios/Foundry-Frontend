import { HomeHeroView } from "./HomeHeroView";

export function HomeHero({
  start,
  resumeDraft
}: {
  start: string;
  resumeDraft?: { id: string; name: string } | null;
}) {
  return <HomeHeroView start={start} resumeDraft={resumeDraft} />;
}
