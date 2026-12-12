import { RelatedData, useRouteData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { useApp, usePerson } from "../app/state";
import { PersonCard } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { isRecruitingRole, weeklySummary } from "../domain/collaboration";
import { homeProjects } from "../domain/home";
import { enumLabel } from "../domain/labels";
import { MARKET_CATEGORIES, type MarketProduct } from "../domain/marketplace";
import type { MediaAttachment, Project, Role } from "../domain/models";
import {
  HomeView,
  type HomeGlintState,
  type HomeLiveState,
  type HomeLiveStreamItem,
  type HomeMarketplaceState,
  type HomePeopleState,
  type HomeProjectRowItem,
  type HomePulseState,
  type HomeTestingState
} from "../home/HomeView";
import { HomeHero } from "../home/HomeHero";
import { marketplaceServices } from "../services/marketplace";
import { formatCents, formatTargetBadge, testingApi } from "../services/testing";
import { listCreatorStreams, listShowdowns } from "../creator-platform/api";
import { request } from "../services/api";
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

function marketplaceCategoryLabel(value: MarketProduct["category"]): string {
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

function marketplaceCategoryCode(value: MarketProduct["category"]): string {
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

type GlintListResponse = {
  items?: {
    id: string;
    slug: string;
    title: string;
    price: number;
    genres?: string[];
    cover?: MediaAttachment;
    creator?: { name?: string };
  }[];
};

type AlloyPulseFeedResponse = {
  items?: {
    id: string;
    author?: { name?: string; handle?: string };
    tag?: string;
    blocks?: { kind?: string; text?: string; code?: string }[];
  }[];
};

const PULSE_TAG_LABELS: Record<string, string> = {
  shipped: "Shipped",
  "build-log": "Build Log",
  feedback: "Feedback",
  code: "Code",
  recruiting: "Recruiting"
};

function pulseExcerpt(blocks?: { kind?: string; text?: string; code?: string }[]): string {
  if (!blocks?.length) return "Shared a hub update on Alloy Pulse.";
  const text = blocks
    .map(block => block.text || block.code || "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "Shared a hub update on Alloy Pulse.";
  return text.length > 130 ? `${text.slice(0, 127).trimEnd()}...` : text;
}

/** Unified Discover hub rendered inside Foundry's collapsible left siderail for BOTH signed-out
 * visitors and signed-in members. */
export function Home() {
  return <HomeLanding />;
}

function HomeLanding() {
  const { data, services, mfaChallenge, publicPresentation } = useApp();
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

  // Bounded public-directory reads for Discover sections (strictly backed by live APIs).
  const people = useExpansion("catalog:true:home", () =>
    services.catalog.people({ page: 1, pageSize: 3, publicOnly: true })
  );
  const market = useExpansion("marketplace:home:preview", () =>
    marketplaceServices.search({ page: 1, pageSize: 8, sort: "recent" })
  );
  const streams = useExpansion("home:creator:streams", () => listCreatorStreams(), {
    enabled: !publicPresentation
  });
  const showdowns = useExpansion("home:creator:showdowns", () => listShowdowns(), {
    enabled: !publicPresentation
  });
  const openTests = useExpansion(
    "home:testing:open",
    () => testingApi.list({ filter: "all", sort: "bounty", limit: 5 }),
    { enabled: !publicPresentation }
  );
  const glintGames = useExpansion(
    "home:glint:games",
    () => request<GlintListResponse>("/glint/games?sort=trending&page=1"),
    { enabled: !publicPresentation }
  );
  const pulseFeed = useExpansion(
    "home:alloy:pulse",
    () => request<AlloyPulseFeedResponse>("/alloy/home/feed"),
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
      : { status: "empty" };

  const combinedLiveItems: HomeLiveStreamItem[] = [
    ...(streams.data?.items || []).map(stream => ({
      id: stream.id,
      slug: stream.slug,
      title: stream.title,
      projectTitle: stream.projectTitle,
      status: stream.status,
      hostName: stream.host?.name || stream.host?.handle || "Creator",
      engine: stream.engine,
      shippedCount: stream.shippedCount,
      queuedPitchCount: stream.queuedPitchCount,
      kind: "stream" as const,
      to: `/live/${encodeURIComponent(stream.slug)}`
    })),
    ...(showdowns.data?.items || []).map(sd => ({
      id: sd.id,
      slug: sd.slug,
      title: sd.theme,
      projectTitle: `Showdown #${sd.number}`,
      status: (sd.status === "live" || sd.status === "voting"
        ? "live"
        : sd.status === "scheduled"
          ? "scheduled"
          : "ended") as "scheduled" | "live" | "ended",
      hostName: `${sd.builders?.length || 0} builders`,
      engine: sd.builders?.[0]?.engine || "Showdown",
      shippedCount: 0,
      queuedPitchCount: sd.twists?.length || 0,
      kind: "showdown" as const,
      to: `/showdowns/${encodeURIComponent(sd.slug)}`
    }))
  ].sort((a, b) => (a.status === "live" ? -1 : b.status === "live" ? 1 : 0));

  const liveState: HomeLiveState = publicPresentation
    ? { status: "empty" }
    : combinedLiveItems.length
      ? { status: "populated", items: combinedLiveItems.slice(0, 4) }
      : streams.error && showdowns.error
        ? { status: "empty" }
        : !streams.data && !showdowns.data
          ? { status: "loading" }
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
              items: testingItems.slice(0, 5).map(card => ({
                id: card.id,
                title: card.title,
                versionLabel: card.versionLabel,
                targetLabel: formatTargetBadge(card),
                bountyLabel:
                  card.bountyPerTesterCents > 0
                    ? `${formatCents(card.bountyPerTesterCents, true)} / Report`
                    : "Free",
                isPaid: card.bountyPerTesterCents > 0,
                openSlots: card.openSlots,
                totalSlots: card.totalSlots,
                minTierLabel: minTierLabel(card.minTesterTier),
                creatorName: card.creator.name
              }))
            }
          : { status: "empty" };

  const rawGlintGames = glintGames.data?.items || [];
  const glintState: HomeGlintState = publicPresentation
    ? { status: "empty" }
    : glintGames.error || !glintGames.data
      ? { status: "empty" }
      : rawGlintGames.length
        ? {
            status: "populated",
            items: rawGlintGames.slice(0, 4).map(game => ({
              id: game.id,
              slug: game.slug,
              title: game.title,
              genreLabel: game.genres?.[0] ? enumLabel(game.genres[0]) : "Browser Game",
              priceLabel: game.price ? currencyFormat.format(game.price / 100) : "Free",
              creatorName: game.creator?.name,
              coverMediaId: game.cover?.id,
              coverMedia: game.cover
            }))
          }
        : { status: "empty" };

  const rawPulsePosts = pulseFeed.data?.items || [];
  const pulseState: HomePulseState = publicPresentation
    ? { status: "empty" }
    : pulseFeed.error || !pulseFeed.data
      ? { status: "empty" }
      : rawPulsePosts.length
        ? {
            status: "populated",
            items: rawPulsePosts.slice(0, 3).map(post => ({
              id: post.id,
              authorName: post.author?.name || "Foundry member",
              authorHandle: post.author?.handle || "",
              tagLabel: post.tag ? PULSE_TAG_LABELS[post.tag] || enumLabel(post.tag) : undefined,
              excerpt: pulseExcerpt(post.blocks)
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

  const featured = homeProjects(data.projects, data.roles, excludedProjectOwners, route.counts, 6);
  const projectRows: HomeProjectRowItem[] = featured.map(({ project }) => {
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
      projectRows={projectRows}
      projectsLoading={route.loading}
      projectsError={route.error}
      onRetryProjects={() => void route.refresh()}
      peopleState={peopleState}
      marketplaceState={marketplaceState}
      liveState={liveState}
      testingState={testingState}
      glintState={glintState}
      pulseState={pulseState}
    />
  );
}
