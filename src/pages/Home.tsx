import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Link, Navigate, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight } from "@/components/icons";
import { RelatedData, useRouteData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import { ErrorBox, PersonCard, ProjectCard } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { isRecruitingRole, weeklySummary } from "../domain/collaboration";
import { homeProjects, projectSearchPath } from "../domain/home";
import { enumLabel } from "../domain/labels";
import { MARKET_CATEGORIES, type MarketProduct } from "../domain/marketplace";
import type { Project, Role } from "../domain/models";
import {
  HomeView,
  type HomeLiveState,
  type HomeMarketplaceState,
  type HomePeopleState,
  type HomeTestingState
} from "../home/HomeView";
import { HomeHero } from "../home/HomeHero";
import { marketplaceServices } from "../services/marketplace";
import { formatCents, formatTargetBadge, testingApi } from "../services/testing";
import { listCreatorStreams } from "../creator-platform/api";

import { SectionLoader } from "../components/loading/Loaders";

/** One open role as a row of the front page's index: the role, its project, and the terms a
 * reader weighs before opening it. Only facts the role's own record supplies are shown. */
function RoleRow({ project, role }: { project: Project; role: Role }) {
  const commitment = role.terms ? weeklySummary(role.terms) : "";
  const compensation = role.compensation?.kinds?.length
    ? role.compensation.kinds.map(enumLabel).join(" · ")
    : "";
  const to = `/projects/${project.id}/roles/${role.id}`;
  return (
    <li className="front-role">
      <div className="front-role-copy">
        <h3>
          <Link to={to}>{role.title}</Link>
        </h3>
        <p>
          <Link to={`/projects/${project.id}`}>{project.name}</Link>
          {project.tagline ? ` · ${project.tagline}` : ""}
        </p>
      </div>
      <dl className="front-role-facts">
        {role.discipline && (
          <div>
            <dt>Discipline</dt>
            <dd>{enumLabel(role.discipline)}</dd>
          </div>
        )}
        {commitment && (
          <div>
            <dt>Commitment</dt>
            <dd>{commitment}</dd>
          </div>
        )}
        {compensation && (
          <div>
            <dt>Compensation</dt>
            <dd>{compensation}</dd>
          </div>
        )}
      </dl>
      <Link className="text-link front-role-action" to={to}>
        View role <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </li>
  );
}

const currencyFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});

function formatMarketplacePrice(product: MarketProduct): string {
  if (product.pricing === "free") return "Free";
  const cents = (product.licenses || [])
    .map(license => (product.pricing === "pay-what-you-want" ? license.minimum : license.price))
    .filter(value => Number.isFinite(value) && value >= 0);
  if (!cents.length) return product.pricing === "pay-what-you-want" ? "PWYW" : "Paid";
  const lowest = Math.min(...cents);
  if (lowest === 0) return product.pricing === "pay-what-you-want" ? "Free+" : "Free";
  return currencyFormat.format(lowest / 100);
}

function marketplaceCategoryLabel(value: MarketProduct["category"]): string {
  return MARKET_CATEGORIES.find(entry => entry.value === value)?.label || "Tool";
}

function minTierLabel(tier: string): string {
  if (tier === "proven") return "Proven+";
  if (tier === "trusted") return "Trusted+";
  if (tier === "top_tier") return "Top-Tier";
  return "Open Rank";
}

export function Home() {
  const { account, appLoading, mfaChallenge, publicPresentation } = useApp();
  const location = useLocation();
  const previewLanding = new URLSearchParams(location.search).get("preview") === "landing";
  if (!appLoading && !publicPresentation && account && !mfaChallenge && !previewLanding) {
    return <Navigate to="/workspace" replace />;
  }
  return <HomeLanding />;
}

function HomeLanding() {
  const { data, services, mfaChallenge, publicPresentation } = useApp(),
    person = usePerson(),
    route = useRouteData(),
    navigate = useNavigate();
  const [query, setQuery] = useState("");
  const start =
    person && !mfaChallenge
      ? "/workspace"
      : authenticationPath(mfaChallenge ? "/sign-in/mfa" : "/register", "foundry");
  const blockedIds = data.blockedPeople.map(person => person.id);
  const excludedProjectOwners = [
    ...blockedIds,
    ...(data.session.profileId ? [data.session.profileId] : [])
  ];
  // Bounded public-directory reads for Discover sections (strictly backed by live APIs).
  const people = useExpansion("catalog:true:home", () =>
    services.catalog.people({ page: 1, pageSize: 3, publicOnly: true })
  );
  const market = useExpansion("marketplace:home:preview", () =>
    marketplaceServices.search({ page: 1, pageSize: 6, sort: "recent" })
  );
  const streams = useExpansion("home:creator:streams", () => listCreatorStreams(), {
    enabled: !publicPresentation
  });
  const openTests = useExpansion(
    "home:testing:open",
    () => testingApi.list({ filter: "all", sort: "bounty", limit: 4 }),
    { enabled: !publicPresentation }
  );

  const liveMarketItems = (market.data?.items || []).filter(
    item => item.state === "published" && !item.demo
  );
  const marketplaceState: HomeMarketplaceState = !market.data
    ? { status: "loading" }
    : liveMarketItems.length
      ? {
          status: "populated",
          items: liveMarketItems.slice(0, 6).map(item => ({
            id: item.id,
            title: item.title,
            summary: item.summary,
            priceLabel: formatMarketplacePrice(item),
            categoryLabel: marketplaceCategoryLabel(item.category),
            isFree: item.pricing === "free",
            hasXRay: item.releaseState !== "preorder"
          }))
        }
      : { status: "empty" };

  const liveStreamItems = streams.data?.items || [];
  const liveState: HomeLiveState = publicPresentation
    ? { status: "empty" }
    : streams.error
      ? { status: "empty" }
      : !streams.data
        ? { status: "loading" }
        : liveStreamItems.length
          ? {
              status: "populated",
              items: liveStreamItems.slice(0, 3).map(stream => ({
                id: stream.id,
                slug: stream.slug,
                title: stream.title,
                projectTitle: stream.projectTitle,
                status: stream.status,
                hostName: stream.host?.name || stream.host?.handle || "Creator",
                engine: stream.engine,
                shippedCount: stream.shippedCount,
                queuedPitchCount: stream.queuedPitchCount
              }))
            }
          : { status: "empty" };

  const testingItems = openTests.data?.items || [];
  const testingState: HomeTestingState = publicPresentation
    ? { status: "empty" }
    : openTests.error
      ? { status: "empty" }
      : !openTests.data
        ? { status: "loading" }
        : testingItems.length
          ? {
              status: "populated",
              items: testingItems.slice(0, 4).map(card => ({
                id: card.id,
                title: card.title,
                versionLabel: card.versionLabel,
                targetLabel: formatTargetBadge(card),
                bountyLabel:
                  card.bountyPerTesterCents > 0
                    ? `${formatCents(card.bountyPerTesterCents, true)} / Report · 0% Fee`
                    : "Free Community",
                isPaid: card.bountyPerTesterCents > 0,
                openSlots: card.openSlots,
                totalSlots: card.totalSlots,
                minTierLabel: minTierLabel(card.minTesterTier),
                creatorName: card.creator.name
              }))
            }
          : { status: "empty" };

  const publicPeople =
    people.data?.items.filter(
      profile => profile.visibility === "public" && !blockedIds.includes(profile.id)
    ) || [];
  const peopleState: HomePeopleState = people.error
    ? { status: "error", retry: () => void people.refresh() }
    : !people.data
      ? { status: "loading" }
      : publicPeople.length
        ? {
            status: "populated",
            content: (
              <RelatedData related={people.data.related}>
                {publicPeople.map(profile => (
                  <PersonCard key={profile.id} person={profile} variant="gallery" />
                ))}
              </RelatedData>
            )
          }
        : { status: "empty" };

  const featured = homeProjects(data.projects, data.roles, excludedProjectOwners, route.counts);
  const lead = featured[0]?.project;
  const openRoles = featured
    .flatMap(({ project }) =>
      data.roles
        .filter(
          role =>
            role.projectId === project.id &&
            isRecruitingRole(project, role, route.counts?.[`role:${role.id}`] || 0)
        )
        .map(role => ({ project, role }))
    )
    .slice(0, 6);
  const resumeDraft =
    person && !mfaChallenge
      ? data.projects.find(project => project.ownerId === person.id && project.status === "draft") || null
      : null;

  return (
    <HomeView
      start={start}
      hero={<HomeHero start={start} resumeDraft={resumeDraft ? { id: resumeDraft.id, name: resumeDraft.name } : null} />}
      spotlight={lead ? <ProjectCard project={lead} variant="spotlight" /> : undefined}
      peopleState={peopleState}
      marketplaceState={marketplaceState}
      liveState={liveState}
      testingState={testingState}
      query={query}
      onQueryChange={event => setQuery(event.target.value)}
      onSearch={event => {
        event.preventDefault();
        navigate(projectSearchPath(query));
      }}
      roles={
        route.error ? (
          <div className="front-load-state">
            <ErrorBox error={route.error} />
            <button type="button" className="text-link" onClick={() => void route.refresh()}>
              Retry Projects <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        ) : route.loading && !featured.length ? (
          <SectionLoader className="front-loading" label="Loading Open Roles…" />
        ) : openRoles.length ? (
          <ul className="front-role-index" aria-label="Open Roles">
            {openRoles.map(({ project, role }) => (
              <RoleRow key={role.id} project={project} role={role} />
            ))}
          </ul>
        ) : undefined
      }
    />
  );
}
