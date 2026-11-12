import { useEffect, useRef } from "react";
import { Link } from "./ApplicationNavigation";
import { Badge } from "./ui";
import { useExpansion, expansionServices } from "../app/expansion";
import { isLocalMockMode } from "../services/api";
export function SponsoredSlot({
  placement,
  categories = [],
  disciplines = [],
}: {
  placement: "learning" | "people" | "project-discovery";
  categories?: string[];
  disciplines?: string[];
}) {
  const state = useExpansion(
      `placement:${placement}:${categories.join()}:${disciplines.join()}`,
      async () =>
        isLocalMockMode
          ? []
          : expansionServices.promotion.placements(
              placement,
              categories,
              disciplines,
            ),
    ),
    ref = useRef<HTMLElement>(null),
    recorded = useRef<string>("");
  const p = state.data?.[0];
  const ticket = p?.ticket;
  useEffect(() => {
    if (!ticket || !ref.current) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && recorded.current !== ticket) {
          timer = setTimeout(() => {
            recorded.current = ticket;
            void expansionServices.promotion
              .event(ticket, "impression")
              .catch(() => {});
          }, 1000);
        } else if (timer) clearTimeout(timer);
      },
      { threshold: 0.5 },
    );
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [ticket]);
  if (!p) return null;
  return (
    <aside ref={ref} className="sponsored-slot">
      <span className="eyebrow">Sponsored</span>{p.demo && <Badge>Demo</Badge>}
      <Link
        to={p.url}
        onClick={() => {
          void expansionServices.promotion
            .event(p.ticket, "click")
            .catch(() => {});
        }}
      >
        <strong>{p.title}</strong>
        <p>{p.summary}</p>
      </Link>
    </aside>
  );
}
