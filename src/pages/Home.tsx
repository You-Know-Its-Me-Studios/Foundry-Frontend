import { useState } from "react";
import { RelatedData, useRouteData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import { PersonCard } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { isRecruitingRole, weeklySummary } from "../domain/collaboration";
import { homeProjects } from "../domain/home";
import { enumLabel } from "../domain/labels";
import { MARKET_CATEGORIES, type MarketProduct } from "../domain/marketplace";
import type { Project, Role } from "../domain/models";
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
  type HomePulseState,
  type HomeTestingState
} from "../home/HomeView";
import { HomeHero } from "../home/HomeHero";
import { marketplaceServices } from "../services/marketplace";
import { discoverApi } from "../services/discover";
import "../home.css";
import "../home/home-flow.css";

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
    "coding-assistant-tools": "MCP"
  };
  return map[value] || "ITEM";
}

function minTierLabel(tier: string): string {
  if (tier === "proven") return "Proven+";
  if (tier === "trusted") return "Trusted+";
  if (tier === "top_tier") return "Top-Tier";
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

const PULSE_TAG_LABELS: Record<string, string> = {
  shipped: "Shipped",
  "build-log": "Build Log",
  feedback: "Feedback",
  code: "Code",
  recruiting: "Recruiting"
};

/** Unified Discover hub rendered inside Foundry's collapsible left siderail for BOTH signed-out
 * visitors and signed-in members. */
export function Home() {
  return <HomeLanding />;
}

function HomeLanding() {
  const { data, services, mfaChallenge, publicPresentation } = useApp();
  const person = usePerson();
  const route = useRouteData();
  const [feedMode, setFeedMode] = useState<"auto" | "preview">("auto");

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

  const feed = discover.data;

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
            coverAlt: item.coverAlt,
            reason: item.reason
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
          to: item.to,
          reason: item.reason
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
          creatorName: card.creatorName,
          reason: card.reason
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
          lastPlayedAt: game.lastPlayedAt,
          reason: game.reason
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
          coverMedia: course.coverMedia,
          reason: course.reason
        }))
      }
    : { status: "empty" };

  const pulseState: HomePulseState = feed?.sections.pulse.length
    ? {
        status: "populated",
        items: feed.sections.pulse.map(post => ({
          id: post.id,
          authorName: post.authorName,
          authorHandle: post.authorHandle,
          tagLabel: post.tag ? PULSE_TAG_LABELS[post.tag] || enumLabel(post.tag) : undefined,
          excerpt: post.excerpt,
          reason: post.reason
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
        totalOpenRoles: row.totalOpenRoles,
        reason: row.reason
      }))
    : fallbackProjectRows;

  const resumeDraft =
    person && !mfaChallenge
      ? data.projects.find(project => project.ownerId === person.id && project.status === "draft") ||
        null
      : null;

  return (
    <HomeView
      start={start}
      hero={
        <HomeHero
          start={start}
          resumeDraft={resumeDraft ? { id: resumeDraft.id, name: resumeDraft.name } : null}
        />
      }
      discoverMode={feed?.mode || "preview"}
      canPersonalize={Boolean(feed?.canPersonalize)}
      onSelectMode={setFeedMode}
      signals={feed?.signals}
      sectionOrder={feed?.sectionOrder}
      discoverSpotlight={feed ? feed.spotlight : undefined}
      continuePlaying={continuePlaying}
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
      pulseState={pulseState}
    />
  );
}
