import { Link, Navigate, useSearchParams } from "react-router-dom";
import { isDemoMode } from "../services/api";
import { ResourceBundles } from "../components/ResourceBundles";
import { ArrowRight, Plus } from "@phosphor-icons/react";
import { usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { CommunityKind } from "../domain/expansion";
import {
  Badge,
  DateLabel,
  Empty,
  ErrorBox,
  PageHead,
  Pending,
} from "../components/ui";
import { DataState, label, recordPath } from "../components/ExpansionUI";
export function WorkHub({ creator = false }: { creator?: boolean }) {
  const [params, setParams] = useSearchParams(),
    person = usePerson()!,
    task = useTask();
  const tabs: CommunityKind[] = creator
    ? [
        "resources",
        "products",
        "rolePlans",
        "portfolios",
        "campaigns",
        "sponsorships",
        "support",
        "alerts",
      ]
    : [
        "reviews",
        "contributions",
        "submissions",
        "references",
        "crews",
        "sessions",
        "engagements",
        "wrapUps",
      ];
  const shownTabs = tabs.filter((t) => isDemoMode || t !== "portfolios");
  const kind = shownTabs.includes(params.get("tab") as CommunityKind)
    ? (params.get("tab") as CommunityKind)
    : shownTabs[0];
  const state = useExpansion(`workhub:${kind}`, () =>
    expansionServices.community.list(kind, { mine: true, pageSize: 50 }),
  );
  const account = useExpansion("creator-account", () =>
    expansionServices.commerce.account(),
  );
  const createLabels: Partial<Record<CommunityKind, string>> = {
    reviews: "Request Feedback",
    contributions: "Submit a Contribution",
    submissions: "Submit Practice Work",
    references: "Write an Owner Reference",
    crews: "Create a Crew",
    sessions: "Host a Session",
    engagements: "Propose Paid Work",
    wrapUps: "Write a Wrap-Up",
    resources: "Create Resource",
    products: "Create a Product",
    rolePlans: "Plan an Opening",
    portfolios: "Create a Portfolio",
    campaigns: "Draft a Campaign",
    sponsorships: "Propose a Sponsorship",
    support: "Add a Support Purpose",
    alerts: "Create a Matching Alert",
  };
  if (!isDemoMode && creator && params.get("tab") === "portfolios")
    return <Navigate to="/workspace/publishing" replace />;
  if(creator&&kind==="products")return <Navigate to="/workspace/storefront?tab=products" replace/>;
  return (
    <>
      <PageHead
        eyebrow="Member Workspace"
        title={creator ? "Creator Studio" : "Learning & Work"}
        actions={
          <Link
            className="button"
            to={`/workspace/editor/${kind}/new${!isDemoMode ? `?returnTo=${encodeURIComponent(`/workspace/${creator ? "creator" : "learning"}?tab=${kind}`)}` : ""}`}
          >
            {createLabels[kind]}
            <Plus size={17} />
          </Link>
        }
      />
      <nav
        className="tab-bar wrapped-tabs"
        aria-label={
          creator ? "Creator Management" : "Learning and Collaboration"
        }
      >
        {shownTabs.map((t) => (
          <button
            className={kind === t ? "active" : ""}
            key={t}
            onClick={() => setParams({ tab: t })}
          >
            {t === "products" ? "Marketplace Products" : label(t)}
          </button>
        ))}
      </nav>
      {creator && kind === "products" && (
        <section className="seller-setup panel">
          <div>
            <h2>Seller Payments</h2>
            <Badge>{label(account.data?.seller.status || "not-started")}</Badge>
          </div>
          <div className="actions">
            <button
              className="button subtle"
              disabled={task.pending || account.data?.mode === "disabled"}
              onClick={() =>
                void task.run(async () => {
                  const result = await expansionServices.commerce.seller(
                    account.data?.seller.status === "ready"
                      ? "dashboard"
                      : "onboard",
                  );
                  if (result.url) window.location.assign(result.url);
                })
              }
            >
              {account.data?.seller.status === "ready"
                ? "Seller Dashboard"
                : "Set Up Seller Payments"}
            </button>
            <button
              className="text-link"
              disabled={task.pending || account.data?.mode === "disabled"}
              onClick={() =>
                void task.run(async () => {
                  await expansionServices.commerce.seller("refresh");
                  await account.refresh();
                })
              }
            >
              Refresh Status
            </button>
          </div>
          {account.data?.mode === "disabled" && (
            <p className="small muted">
              Live seller payments are awaiting provider setup.
            </p>
          )}
          <ErrorBox error={task.error} />
        </section>
      )}
      {creator && kind === "portfolios" && (
        <p>
          <Link className="text-link" to="/workspace/publishing">
            Portfolio Presentation & Custom Domains
            <ArrowRight size={16} />
          </Link>
        </p>
      )}
      {creator && kind === "resources" && <ResourceBundles />}
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data &&
          (!state.data.items.length ? (
            <Empty
              title={
                kind === "reviews"
                  ? "No Feedback Requests Yet"
                  : `No ${label(kind)} Yet`
              }
              body=""
              action={
                <Link
                  className="button subtle"
                  to={`/workspace/editor/${kind}/new${!isDemoMode ? `?returnTo=${encodeURIComponent(`/workspace/${creator ? "creator" : "learning"}?tab=${kind}`)}` : ""}`}
                >
                  {createLabels[kind]}
                  <Plus size={16} />
                </Link>
              }
            />
          ) : (
            <div className="managed-records">
              {state.data.items.map((r: any) => (
                <article className="managed-record" key={r.id}>
                  <div>
                    <div className="tags">
                      <span>{label(r.state)}</span>
                      {r.status && <span>{label(r.status)}</span>}
                      {r.reviewState && <span>{label(r.reviewState)}</span>}
                      {r.demo && <span>Demo</span>}
                    </div>
                    <h2>
                      <Link to={recordPath(kind, r.id)}>{r.title}</Link>
                    </h2>
                    <p>{r.summary}</p>
                    <p className="small muted">
                      <DateLabel value={r.updatedAt} />
                    </p>
                  </div>
                  <div className="actions">
                    <Link className="button subtle" to={recordPath(kind, r.id)}>
                      Open
                      <ArrowRight size={16} />
                    </Link>
                    {r.ownerId === person.id && (
                      <Link
                        className="text-link"
                        to={`/workspace/editor/${kind}/${r.id}`}
                      >
                        Edit
                      </Link>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ))}
      </DataState>
    </>
  );
}
