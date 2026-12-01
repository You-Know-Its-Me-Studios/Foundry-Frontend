import { useCallback, useEffect, useRef, useState } from "react";
import { useBeforeUnload, useBlocker } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import {
  portfolioDestination,
  type PortfolioDestinationState
} from "../services/portfolioDestination";
import { Badge, Confirm, ErrorBox, Field } from "./ui";
import { PageNavigation } from "./PageNavigation";
import { SectionLoader } from "./loading/Loaders";

export function PortfolioDestination({
  onSaved
}: {
  onSaved?: (state: PortfolioDestinationState) => void;
}) {
  const person = usePerson()!,
    task = useTask();
  const [page, setPage] = useState(1),
    [mode, setMode] = useState<"" | "foundry" | "external">(""),
    [portfolioId, setPortfolioId] = useState(""),
    [externalUrl, setExternalUrl] = useState(""),
    [dirty, setDirty] = useState(false),
    [saved, setSaved] = useState(false),
    [reload, setReload] = useState(false);
  const revision = useRef<number | undefined>(undefined);
  const state = useExpansion(`portfolio:destination:owner:${person.id}:${page}`, () =>
    portfolioDestination.owner(page)
  );
  const install = useCallback(
    (value: PortfolioDestinationState) => {
      setMode(value.selection?.mode || "");
      setPortfolioId(value.selection?.portfolioId || "");
      setExternalUrl(value.externalUrl);
      revision.current = value.revision;
      setDirty(false);
      onSaved?.(value);
    },
    [onSaved]
  );
  useEffect(() => {
    if (state.data && revision.current !== state.data.revision && !dirty) install(state.data);
  }, [state.data, dirty, install]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname
  );
  useBeforeUnload(event => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  const change = () => {
    setDirty(true);
    setSaved(false);
  };
  const value = state.data;
  return (
    <section className="panel form-stack">
      <div className="section-heading">
        <h2>Your Portfolio Destination</h2>
        {value && (
          <Badge>
            {value.resolved.mode === "foundry"
              ? "Foundry Portfolio"
              : value.resolved.mode === "external"
                ? "External Portfolio"
                : "Profile Fallback"}
          </Badge>
        )}
      </div>
      <p>
        Choose where your portfolio link goes: a Foundry portfolio page or your own website. Your
        drafts and older pages stay saved.
      </p>
      {value?.selectionRequired && (
        <p className="info-box">
          You have more than one saved portfolio. Pick which one to make active. Nothing else will
          be deleted.
        </p>
      )}
      {state.loading && !value && <SectionLoader label="Loading Portfolio Destination…" />}
      <ErrorBox error={state.error} retry={() => void state.refresh()} />
      {value && (
        <form
          className="form-stack"
          onSubmit={event => {
            event.preventDefault();
            void task.run(async () => {
              if (revision.current === undefined || !mode) return;
              const current = await portfolioDestination.choose(
                mode === "foundry"
                  ? { expectedRevision: revision.current, mode, portfolioId }
                  : { expectedRevision: revision.current, mode, externalUrl }
              );
              state.update(current);
              install(current);
              setSaved(true);
            });
          }}
        >
          <Field label="Active Portfolio Destination" required>
            <select
              value={mode}
              required
              disabled={task.pending}
              onChange={event => {
                change();
                setMode(event.target.value as typeof mode);
              }}
            >
              <option value="">Choose a Destination</option>
              <option value="foundry">Foundry-Created Portfolio</option>
              <option value="external">External Portfolio Link</option>
            </select>
          </Field>
          {mode === "external" && (
            <Field
              label="External Portfolio URL"
              required
              hint="Visitors will be sent directly to this URL."
            >
              <input
                type="url"
                value={externalUrl}
                required
                disabled={task.pending}
                onChange={event => {
                  change();
                  setExternalUrl(event.target.value);
                }}
                placeholder="https://"
              />
            </Field>
          )}
          {mode === "foundry" && (
            <>
              <Field label="Foundry Presentation" required>
                <select
                  value={portfolioId}
                  required
                  disabled={task.pending}
                  onChange={event => {
                    change();
                    setPortfolioId(event.target.value);
                  }}
                >
                  <option value="">Choose a Saved Presentation</option>
                  {portfolioId && !value.candidates.some(item => item.id === portfolioId) && (
                    <option value={portfolioId}>Selected Foundry Presentation</option>
                  )}
                  {value.candidates.map(item => (
                    <option value={item.id} key={item.id}>
                      {item.title} · {item.state === "published" ? "Published" : "Draft"}
                      {item.demo ? " · Demo" : ""}
                    </option>
                  ))}
                </select>
              </Field>
              <p className="small muted">
                Until you publish this draft, visitors will see your Foundry profile instead.
                Selecting a draft won't publish it or add paid benefits.
              </p>
            </>
          )}
          {value.total === 0 && (
            <Link className="text-link" to="/workspace/portfolio/new">
              Create a Foundry Portfolio Draft
            </Link>
          )}
          <PageNavigation
            {...value}
            pending={state.loading}
            onPage={setPage}
            label="Saved Portfolio Presentation Pages"
          />
          <ErrorBox error={task.error} />
          {task.error?.code === "CONFLICT" && (
            <div className="info-box">
              <p>
                Your unsaved changes are still here. Check the latest saved setting before replacing
                it.
              </p>
              <button type="button" className="button subtle" onClick={() => setReload(true)}>
                Review Saved Destination
              </button>
            </div>
          )}
          <div className="actions">
            <button
              className="button"
              disabled={task.pending || !dirty || !mode || (mode === "foundry" && !portfolioId)}
            >
              {"Save Portfolio Destination"}
            </button>
            {dirty && <span role="status">Unsaved Changes</span>}
            {saved && <span role="status">Portfolio Destination Saved</span>}
          </div>
        </form>
      )}
      {reload && (
        <Confirm
          title="Reload the Saved Portfolio Destination?"
          body="This replaces your unsaved changes with your currently saved setting. Your saved portfolio pages and history won't be affected."
          intent="neutral"
          confirmLabel="Reload Saved Destination"
          onClose={() => setReload(false)}
          onConfirm={async () => {
            const current = await portfolioDestination.owner(page);
            state.update(current);
            install(current);
            setReload(false);
          }}
        />
      )}
      {blocker.state === "blocked" && (
        <Confirm
          title="Leave Unsaved Portfolio Changes?"
          body="Your changes haven't been saved, so your current portfolio link will stay active."
          confirmLabel="Leave Without Saving"
          onClose={() => blocker.reset()}
          onConfirm={async () => {
            setDirty(false);
            blocker.proceed();
          }}
        />
      )}
    </section>
  );
}
