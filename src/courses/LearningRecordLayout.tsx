import { type ReactNode, type ComponentProps } from "react";
import { CalendarBlank } from "@/components/icons";
import { PageFrame } from "../components/PageFrame";
import { useExpansion } from "../app/expansion";
import { DataState, recordPath } from "../components/ExpansionUI";
import { expansionServices } from "../app/expansion";
import { Link } from "../components/ApplicationNavigation";
import { PricingCard } from "../components/ui/bento-pricing";
import "./foundry-learning.css";

export function LearningDetailFrame({
  kind,
  children,
  className
}: {
  kind: string;
  children: ReactNode;
  className?: string;
}) {
  return kind === "resources" || kind === "sessions" ? (
    <PageFrame
      className={`learning-record-page learning-${kind === "resources" ? "resource" : "session"}-page`}
    >
      {children}
    </PageFrame>
  ) : (
    <PageFrame
      className={className
        ?.split(/\s+/)
        .filter(value => !["container", "section"].includes(value))
        .join(" ")}
    >
      {children}
    </PageFrame>
  );
}
export function LearningRecordLayout({
  kind,
  header,
  children
}: {
  kind: string;
  header: ReactNode;
  children: ReactNode;
}) {
  return kind === "sessions" || kind === "resources" ? (
    <div
      className={
        kind === "sessions" ? "learning-session-composition" : "learning-resource-composition"
      }
    >
      {header}
      {children}
    </div>
  ) : (
    <>
      {header}
      <div className="resource-layout">{children}</div>
    </>
  );
}
export function LearningRecordAside({
  kind,
  ...props
}: ComponentProps<typeof PricingCard> & { kind: string }) {
  return kind === "resources" ? (
    <div className="learning-resource-actions">
      <div className="learning-resource-access">
        <strong>{props.priceLabel}</strong>
        <span>{props.titleBadge}</span>
      </div>
      {props.children}
    </div>
  ) : (
    <PricingCard {...props} />
  );
}
export function SessionArtwork() {
  return (
    <div className="learning-session-artwork learning-session-artwork-empty">
      <CalendarBlank size={44} weight="thin" aria-hidden="true" />
      <span>Live Session</span>
    </div>
  );
}
export function SessionRelatedResource({ id }: { id: string }) {
  const state = useExpansion(`session-related-resource:${id}`, () =>
    expansionServices.community.get("resources", id)
  );
  return (
    <section className="learning-session-related">
      <h2>Related Resource</h2>
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <Link className="learning-related-resource" to={recordPath("resources", encodeURIComponent(id))}>
            <strong>{state.data.title}</strong>
            <span>{state.data.summary}</span>
          </Link>
        )}
      </DataState>
    </section>
  );
}
