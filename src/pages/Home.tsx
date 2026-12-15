import { useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowRight } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { RelatedData, useRouteData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { readMemberHint } from "../app/sessionHint";
import { useApp, usePerson } from "../app/state";
import { ErrorBox, PersonCard, ProjectCard } from "../components/ui";
import { PageLoader, SectionLoader } from "../components/loading/Loaders";
import { authenticationPath } from "../domain/application";
import { isRecruitingRole, weeklySummary } from "../domain/collaboration";
import { homeProjects } from "../domain/home";
import { enumLabel } from "../domain/labels";
import { MARKET_CATEGORIES, type MarketProduct } from "../domain/marketplace";
import type { Project, Role } from "../domain/models";
import { ColdHomeHero } from "../home/ColdHomeHero";
import { ColdHomeView } from "../home/ColdHomeView";
import {
  HomeView,
  type HomeCoursesState,
  type HomeCreatorsState,
  type HomeGlintGameItem,
  type HomeGlintState,
  type HomeLiveState,
  type HomeMarketplaceState,
  type HomePeopleState,
  type HomeProjectRowItem,
  type HomeTestingState
} from "../home/HomeView";
import { HomeHero } from "../home/HomeHero";
import { marketplaceServices } from "../services/marketplace";
import { discoverApi } from "../services/discover";
import "../home.css";
import "../home/home-flow.css";
import "../home/cold-home.css";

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

function marketplaceCategoryLabel(value: string): string {
  const shortLabels: Record<string, string> = {
    "small-games": "Games",
    "tools-utilities": "Tools",
    "game-assets": "Assets",
    "plugins-extensions": "Plugins",
    "templates-starters": "Templates",
    "code-components": "Code",
    "ai-workflows": "Workflows",
    audio: "Audio",
    "style-kits": "Style Kits",
    "coding-assistant-tools": "MCP"
  };
  return shortLabels[value] || MARKET_CATEGORIES.find(entry => entry.value === value)?.label || "Tool";
}

function marketplaceCategoryCode(value: string): string {
  const map: Record<string, string> = {
    "small-games": "GAME",
    "tools-utilities": "TOOL",
    "game-assets": "ASST",
    "plugins-extensions": "PLUG",
    "templates-starters": "TMPL",
    "code-components": "CODE",
    "ai-workflows": "FLOW",
    audio: "AUDI",
    "style-kits": "KIT",
    "coding-assistant-tools": "MCP"
  };
  return map[value] || "ITEM";
}

function minTierLabel(tier: string): string {
  if (tier === "trusted") return "Trusted";
  if (tier === "verified") return "Verified";
  return "Open Rank";
}

function projectEngineLabel(project: Project): string {
  const stack = (project.stack || []).filter(Boolean);
  if (stack.length) return stack.slice(0, 2).join(" / ");
  const cats = project.categories?.length
    ? project.categories
    : project.category
      ? [project.category]
      : [];
  return cats[0] ? enumLabel(cats[0]) : "Indie";
}

function projectTermsLabel(project: Project, roles: Role[]): string {
  const compKinds = new Set<string>();
  for (const role of roles) {
    for (const kind of role.compensation?.kinds || []) compKinds.add(enumLabel(kind));
  }
  if (!compKinds.size) {
    for (const kind of project.compensationKinds || []) compKinds.add(enumLabel(kind));
  }
  const commitment = roles.map(role => (role.terms ? weeklySummary(role.terms) : "")).find(Boolean);
  const parts = [[...compKinds].slice(0, 2).join(" · "), commitment].filter(Boolean);
  if (parts.length) return parts.join(" · ");
  if (project.funding) return enumLabel(project.funding);
  return enumLabel(project.recruitment);
}

function ColdRoleRow({ project, role }: { project: Project; role: Role }) {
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

/** Root route `/`:
 * - Signed-out visitors, View-As Signed Out, SSR snapshots, and `?preview=landing` get the calm
 *   Cold Marketing Homepage (no left siderail, clear product overview).
 * - Signed-in members get the personalized Discover hub inside the collapsible left siderail. */
export function Home() {
  const { account, appLoading, mfaChallenge, publicPresentation } = useApp();
  const person = usePerson();
  const location = useLocation();
  const previewLanding = new URLSearchParams(location.search).get("preview") === "landing";
  const signedIn = (!!account || !!person) && !mfaChallenge && !publicPresentation;
  if (previewLanding) {
    return <ColdHomeLanding />;
  }
  if (appLoading && !publicPresentation && readMemberHint()) {
    return <PageLoader label="Loading Discover…" />;
  }
  if (!signedIn) {
    return <ColdHomeLanding />;
  }
  return <DiscoverLanding />;
}

/** Dedicated `/discover` route: renders the Discover hub for both signed-out and signed-in visitors. */
export function DiscoverPage() {
  return <DiscoverLanding />;
}

function ColdHomeLanding() {
  const { data, services, mfaChallenge } = useApp();
  const person = usePerson();
  const route = useRouteData();

  const start =
    person && !mfaChallenge
      ? "/workspace"
      : authenticationPath(mfaChallenge ? "/sign-in/mfa" : "/register", "foundry");

  const blockedIds = data.blockedPeople.map(profile => profile.id);
  const excludedProjectOwners = [
    ...blockedIds,
    ...(data.session.profileId ? [data.session.profileId] : [])
  ];

  const people = useExpansion("catalog:true:home", () =>
    services.catalog.people({ page: 1, pageSize: 3, publicOnly: true })
  );
  const market = useExpansion("marketplace:home:preview", () =>
    marketplaceServices.search({ page: 1, pageSize: 3, sort: "recent" })
  );

  const liveMarketItems = (market.data?.items || []).filter(
    item => item.state === "published" && !item.demo
  );
  const marketplaceState: HomeMarketplaceState = !market.data
    ? { status: "loading" }
    : liveMarketItems.length
      ? {
          status: "populated",
          items: liveMarketItems.slice(0, 3).map(item => ({
            id: item.id,
            title: item.title,
            priceLabel: formatMarketplacePrice(item),
            categoryLabel: marketplaceCategoryLabel(item.category)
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
      ? { status: "empty" }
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

  const featured = homeProjects(
    data.projects,
    data.roles,
    excludedProjectOwners,
    route.counts,
    4
  );
  const lead = featured[0];
  const openRoles: Array<{ project: Project; role: Role }> = [];
  for (const { project } of featured) {
    const projectRoles = data.roles.filter(
      role =>
        role.projectId === project.id &&
        isRecruitingRole(project, role, route.counts?.[`role:${role.id}`] || 0)
    );
    for (const role of projectRoles) {
      openRoles.push({ project, role });
      if (openRoles.length >= 3) break;
    }
    if (openRoles.length >= 3) break;
  }

  const spotlight = lead ? (
    <ProjectCard project={lead.project} variant="spotlight" />
  ) : undefined;

  const roles = route.error ? (
    <div className="front-load-state" role="alert">
      <ErrorBox error={route.error} />
      <button className="button subtle" type="button" onClick={() => void route.refresh()}>
        Retry
      </button>
    </div>
  ) : route.loading && !featured.length ? (
    <div className="front-loading">
      <SectionLoader label="Loading open roles…" />
    </div>
  ) : openRoles.length ? (
    <ul className="front-role-index" aria-label="Open project roles">
      {openRoles.map(({ project, role }) => (
        <ColdRoleRow key={role.id} project={project} role={role} />
      ))}
    </ul>
  ) : undefined;

  const resumeDraft =
    person && !mfaChallenge
      ? data.projects.find(project => project.ownerId === person.id && project.status === "draft") ||
        null
      : null;

  return (
    <ColdHomeView
      start={start}
      hero={
        <ColdHomeHero
          start={start}
          resumeDraft={resumeDraft ? { id: resumeDraft.id, name: resumeDraft.name } : null}
        />
      }
      spotlight={spotlight}
      peopleState={peopleState}
      marketplaceState={marketplaceState}
      roles={roles}
    />
  );
}

function DiscoverLanding() {
  const { data, services, mfaChallenge, publicPresentation } = useApp();
  const person = usePerson();
  const route = useRouteData();
  const [feedMode, setFeedMode] = useState<"auto" | "preview">("auto");
  const lastFeedRef = useRef<{
    actorKey: string;
    data: Awaited<ReturnType<typeof discoverApi.getFeed>>;
  } | null>(null);

  const start =
    person && !mfaChallenge
      ? "/workspace"
      : authenticationPath(mfaChallenge ? "/sign-in/mfa" : "/register", "foundry");

  const blockedIds = data.blockedPeople.map(profile => profile.id);
  const excludedProjectOwners = [
    ...blockedIds,
    ...(data.session.profileId ? [data.session.profileId] : [])
  ];

  const isMobileViewport =
    typeof window !== "undefined" && window.matchMedia?.("(max-width: 760px)").matches;

  // Single authoritative personalized Discover endpoint for interactive clients.
  const discover = useExpansion(
    `discover:feed:${person?.id || "anon"}:${feedMode}`,
    () => discoverApi.getFeed({ mode: feedMode, mobile: isMobileViewport }),
    { enabled: !publicPresentation }
  );

  // Public presentation / SSR fallback reads (kept isolated to publicPresentation mode).
  const people = useExpansion(
    "catalog:true:home",
    () => services.catalog.people({ page: 1, pageSize: 3, publicOnly: true }),
    { enabled: Boolean(publicPresentation) }
  );
  const market = useExpansion(
    "marketplace:home:preview",
    () => marketplaceServices.search({ page: 1, pageSize: 8, sort: "recent" }),
    { enabled: Boolean(publicPresentation) }
  );

  const actorKey = person?.id || "anon";
  if (discover.data) {
    lastFeedRef.current = { actorKey, data: discover.data };
  }
  const feed =
    discover.data || (lastFeedRef.current?.actorKey === actorKey ? lastFeedRef.current.data : undefined);

  if (!publicPresentation && !feed && discover.loading) {
    return <PageLoader label="Loading Discover…" />;
  }

  // Fallback route projects (used during SSR or when interactive feed has not hydrated yet).
  const featuredRouteProjects = homeProjects(
    data.projects,
    data.roles,
    excludedProjectOwners,
    route.counts,
    6
  );
  const fallbackProjectRows: HomeProjectRowItem[] = featuredRouteProjects.map(({ project }) => {
    const projectRoles = data.roles.filter(
      role =>
        role.projectId === project.id &&
        isRecruitingRole(project, role, route.counts?.[`role:${role.id}`] || 0)
    );
    const roleEntries = projectRoles.length
      ? projectRoles.map(role => ({ id: role.id, title: role.title }))
      : (project.openRoleTitles || []).map(title => ({ title }));
    return {
      id: project.id,
      name: project.name,
      tagline: project.tagline,
      stageLabel: project.stage ? enumLabel(project.stage) : undefined,
      demo: project.demo,
      engineLabel: projectEngineLabel(project),
      termsLabel: projectTermsLabel(project, projectRoles),
      roles: roleEntries,
      totalOpenRoles: Math.max(roleEntries.length, project.openRoleCount || 0)
    };
  });

  // Map personalized / sneak-preview feed sections when available.
  const marketplaceState: HomeMarketplaceState = feed
    ? feed.sections.marketplace.length
      ? {
          status: "populated",
          items: feed.sections.marketplace.map(item => ({
            id: item.id,
            title: item.title,
            summary: item.summary,
            priceLabel: item.priceLabel,
            categoryLabel: marketplaceCategoryLabel(item.category),
            categoryCode: marketplaceCategoryCode(item.category),
            isFree: item.isFree,
            hasXRay: item.hasXRay,
            coverUrl: item.coverUrl,
            coverMediaId: item.coverMediaId,
            coverMedia: item.coverMedia,
            coverAlt: item.coverAlt
          }))
        }
      : { status: "empty" }
    : publicPresentation
      ? !market.data
        ? { status: "loading" }
        : (() => {
            const liveMarketItems = (market.data.items || []).filter(
              item => item.state === "published" && !item.demo
            );
            return liveMarketItems.length
              ? {
                  status: "populated" as const,
                  items: liveMarketItems.slice(0, 4).map(item => {
                    const image = item.previews?.find(preview => preview.kind === "image");
                    return {
                      id: item.id,
                      title: item.title,
                      summary: item.summary,
                      priceLabel: formatMarketplacePrice(item),
                      categoryLabel: marketplaceCategoryLabel(item.category),
                      categoryCode: marketplaceCategoryCode(item.category),
                      isFree: item.pricing === "free",
                      hasXRay: item.releaseState !== "preorder",
                      coverUrl: image?.url,
                      coverMediaId: image?.mediaId,
                      coverMedia: image?.media,
                      coverAlt: image?.alt
                    };
                  })
                }
              : { status: "empty" as const };
          })()
      : discover.error
        ? { status: "empty" }
        : { status: "loading" };

  const liveState: HomeLiveState = feed?.sections.live.length
    ? {
        status: "populated",
        items: feed.sections.live.map(item => ({
          id: item.id,
          slug: item.slug,
          title: item.title,
          projectTitle: item.subtitle,
          status: item.status,
          hostName: item.hostName,
          engine: item.engine,
          shippedCount: 0,
          queuedPitchCount: 0,
          metaLabel: item.metaLabel,
          kind: item.kind,
          to: item.to
        }))
      }
    : { status: "empty" };

  const testingState: HomeTestingState = feed?.sections.testing.length
    ? {
        status: "populated",
        items: feed.sections.testing.map(card => ({
          id: card.id,
          title: card.title,
          versionLabel: card.versionLabel,
          targetLabel: card.targetLabel,
          bountyLabel: card.bountyLabel,
          isPaid: card.isPaid,
          openSlots: card.openSlots,
          totalSlots: card.totalSlots,
          minTierLabel: minTierLabel(card.minTesterTier),
          creatorName: card.creatorName
        }))
      }
    : { status: "empty" };

  const glintState: HomeGlintState = feed?.sections.glint.length
    ? {
        status: "populated",
        items: feed.sections.glint.map(game => ({
          id: game.id,
          slug: game.slug,
          title: game.title,
          genreLabel: game.genreLabel,
          priceLabel: game.priceLabel,
          creatorName: game.creatorName,
          loadsFast: game.loadsFast,
          playingNow: game.playingNow,
          openRooms: game.openRooms,
          coverMediaId: game.coverMediaId,
          coverMedia: game.coverMedia,
          lastPlayedAt: game.lastPlayedAt
        }))
      }
    : { status: "empty" };

  const continuePlaying: HomeGlintGameItem[] = (feed?.continuePlaying || []).map(game => ({
    id: game.id,
    slug: game.slug,
    title: game.title,
    genreLabel: game.genreLabel,
    priceLabel: game.priceLabel,
    creatorName: game.creatorName,
    coverMediaId: game.coverMediaId,
    coverMedia: game.coverMedia,
    lastPlayedAt: game.lastPlayedAt
  }));

  const coursesState: HomeCoursesState = feed?.sections.courses.length
    ? {
        status: "populated",
        items: feed.sections.courses.map(course => ({
          id: course.id,
          title: course.title,
          summary: course.summary,
          difficulty: course.difficulty,
          priceLabel: course.priceLabel,
          instructorName: course.instructorName,
          coverMediaId: course.coverMediaId,
          coverMedia: course.coverMedia
        }))
      }
    : { status: "empty" };

  const creatorsState: HomeCreatorsState | undefined = feed
    ? feed.sections.creators.length
      ? { status: "populated", items: feed.sections.creators }
      : { status: "empty" }
    : undefined;

  const publicPeople =
    people.data?.items.filter(
      profile => profile.visibility === "public" && !blockedIds.includes(profile.id)
    ) || [];
  const peopleState: HomePeopleState = !publicPresentation
    ? { status: "empty" }
    : people.error
      ? { status: "error", retry: () => void people.refresh() }
      : publicPeople.length
        ? {
            status: "populated",
            content: (
              <RelatedData related={people.data!.related}>
                {publicPeople.map(profile => (
                  <PersonCard key={profile.id} person={profile} variant="gallery" />
                ))}
              </RelatedData>
            )
          }
        : { status: "empty" };

  const projectRows: HomeProjectRowItem[] = feed
    ? feed.sections.projects.map(row => ({
        id: row.id,
        name: row.name,
        tagline: row.tagline,
        stageLabel: row.stage ? enumLabel(row.stage) : undefined,
        demo: row.demo,
        engineLabel: row.engineLabel,
        termsLabel: row.termsLabel,
        roles: row.roles,
        totalOpenRoles: row.totalOpenRoles
      }))
    : fallbackProjectRows;

  const resumeDraft =
    person && !mfaChallenge
      ? data.projects.find(project => project.ownerId === person.id && project.status === "draft") ||
        null
      : null;
  const draftInResumeStrip = Boolean(
    resumeDraft &&
      feed?.resumeItems?.some(item => item.kind === "project" && item.id === resumeDraft.id)
  );

  return (
    <HomeView
      start={start}
      hero={
        <HomeHero
          start={start}
          resumeDraft={
            resumeDraft && !draftInResumeStrip
              ? { id: resumeDraft.id, name: resumeDraft.name }
              : null
          }
        />
      }
      discoverMode={feed?.mode || "preview"}
      canPersonalize={Boolean(feed?.canPersonalize)}
      onSelectMode={setFeedMode}
      signals={feed?.signals}
      sectionOrder={feed?.sectionOrder}
      discoverSpotlight={feed ? feed.spotlight : undefined}
      continuePlaying={continuePlaying}
      resumeItems={feed?.resumeItems}
      glintMeta={feed?.glintMeta}
      projectRows={projectRows}
      projectsLoading={!feed && route.loading}
      projectsError={!feed ? route.error : undefined}
      onRetryProjects={() => void (feed ? discover.refresh() : route.refresh())}
      peopleState={peopleState}
      creatorsState={creatorsState}
      marketplaceState={marketplaceState}
      liveState={liveState}
      testingState={testingState}
      glintState={glintState}
      coursesState={coursesState}
    />
  );
}
