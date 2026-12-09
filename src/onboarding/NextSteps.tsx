import { useEffect, useState } from "react";
import { Check } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import { ErrorBox } from "../components/ui/errors";
import { request } from "../services/api";
import { currentApplication } from "../services/application";
import type { Application } from "../domain/application";
import { alloyPath, glintUrl } from "../domain/origins";
import { openAmityWidget, useAmityAvailability } from "../amity/amityWidgetStore";
import { SectionLoader } from "../components/loading/Loaders";
import "./onboarding.css";

type Suggestions = {
  application: Application;
  optional: true;
  completed: number;
  total: number;
  items: {
    id: string;
    title: string;
    description: string;
    href: string;
    action: string;
    complete: boolean;
  }[];
};
/** Mounted by the two home pages only. Completion comes from saved records. A dismissible list
 * can be hidden per profile and hides itself once every step is complete. */
export function NextSteps({
  dismissible = false,
  mobileCollapsible = false
}: { dismissible?: boolean; mobileCollapsible?: boolean } = {}) {
  const person = usePerson(),
    application = currentApplication();
  const amity = useAmityAvailability(application === "alloy" ? "alloy" : "foundry");
  const enabled = !!person;
  const hiddenKey = `foundry:${application}:next-steps-hidden:${person?.id || "public"}`;
  const [hidden, setHidden] = useState(() => {
    if (!dismissible) return false;
    try {
      return localStorage.getItem(hiddenKey) === "true";
    } catch {
      return false;
    }
  });
  const [mobileViewport, setMobileViewport] = useState(() =>
    mobileCollapsible && typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(max-width: 719px)").matches
      : false
  );
  const [mobileExpanded, setMobileExpanded] = useState(false);
  useEffect(() => {
    if (!mobileCollapsible || typeof window === "undefined" || typeof window.matchMedia !== "function")
      return;
    const media = window.matchMedia("(max-width: 719px)");
    const update = () => setMobileViewport(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [mobileCollapsible]);
  const state = useExpansion(
    `next-steps:${application}:${person?.id || "public"}`,
    () => request<Suggestions>("/workspace/next-steps"),
    { enabled }
  );
  const visibleItems = (state.data?.items || []).filter(
    item => !(item.href === "#amity" && amity.status === "disabled")
  );
  const total = state.data ? visibleItems.length : 0;
  const completed = state.data ? visibleItems.filter(item => item.complete).length : 0;
  if (!enabled) return null;
  if (
    dismissible &&
    (hidden || (state.data && (total === 0 || completed >= total)))
  )
    return null;
  const collapsed = mobileCollapsible && mobileViewport && !mobileExpanded;
  return (
    <section
      className={`setup-suggestions${collapsed ? " is-mobile-collapsed" : ""}`}
      aria-labelledby="next-steps-heading"
    >
      <header>
        <div>
          <h2 id="next-steps-heading">Next Steps</h2>
        </div>
        {state.data && (
          <span>
            {completed} of {total} complete
          </span>
        )}
        {mobileCollapsible && mobileViewport && !!state.data?.total && (
          <button
            type="button"
            className="text-link setup-suggestions-toggle"
            aria-expanded={!collapsed}
            onClick={() => setMobileExpanded(value => !value)}
          >
            {collapsed ? "Show" : "Collapse"}
          </button>
        )}
        {dismissible && (
          <button
            type="button"
            className="text-link"
            onClick={event => {
              // Focus would be lost with the section, so it moves to the page's main region.
              event.currentTarget.closest<HTMLElement>("main")?.focus({ preventScroll: true });
              setHidden(true);
              try {
                localStorage.setItem(hiddenKey, "true");
              } catch {
                // Hidden for this visit when browser storage is unavailable.
              }
            }}
          >
            Hide
          </button>
        )}
      </header>
      <ErrorBox error={state.error} />
      {state.error && (
        <button className="text-link" onClick={() => void state.refresh()}>
          Retry Next Steps
        </button>
      )}
      {!state.data && !state.error && <SectionLoader label="Loading Your Suggested Next Steps…" />}
      {state.data?.total === 0 && <p>No suggested next steps right now.</p>}
      {!!state.data?.total && (
        <>
          <progress
            aria-label="Suggested next steps completed"
            value={completed}
            max={total}
          />
          {!collapsed && (
            <ul>
              {visibleItems.map(item => (
                <li key={item.id} className={item.complete ? "is-complete" : undefined}>
                  <span
                    className="setup-suggestion-check"
                    role="img"
                    aria-label={item.complete ? "Complete" : "Not completed"}
                  >
                    {item.complete && <Check size={14} weight="bold" aria-hidden="true" />}
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                  {item.href === "#amity" ? (
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => openAmityWidget()}
                    >
                      {item.action}
                      <span aria-hidden="true">→</span>
                    </button>
                  ) : item.href.startsWith("/glint") ? (
                    <a
                      className="text-link"
                      href={glintUrl(item.href.replace(/^\/glint/, "") || "/")}
                    >
                      {item.action}
                      <span aria-hidden="true">→</span>
                    </a>
                  ) : item.href.startsWith("/alloy") && application !== "alloy" ? (
                    <a className="text-link" href={alloyPath(item.href)}>
                      {item.action}
                      <span aria-hidden="true">→</span>
                    </a>
                  ) : (
                    <Link className="text-link" to={item.href}>
                      {item.action}
                      <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
