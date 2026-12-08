import { HOME_TITLE } from "./information-metadata";
import { homeCopy } from "../home/content";
import { paths as startingGuides } from "./learning-start";
import { editorialGuide } from "./editorial-guides";
import type { Breadcrumb, PublicFacts } from "../domain/public-facts";

const origin = "https://joinfoundry.xyz";
export const SOCIAL_IMAGE = `${origin}/media/foundry-share-card.png?v=luminous`;
const publisher = {
  "@type": "Organization",
  "@id": `${origin}/#organization`,
  name: "You Know Its Me Studios, Inc.",
  url: origin + "/",
  logo: { "@type": "ImageObject", url: `${origin}/media/foundry-f.png`, width: 144, height: 144 },
  brand: { "@type": "Brand", name: "Foundry", url: origin + "/" },
  sameAs: [
    "https://x.com/_ykims_",
    "https://www.reddit.com/user/YouKnowItsMeStudios/",
    "https://www.npmjs.com/package/@joinfoundry/glint-sdk"
  ]
};

/** Membership prices in cents, as the pricing API sends them (pricing.memberships). */
export type CurrentPlanId = "free" | "solo" | "creator" | "studio";
export type LegacyPlanId = "free" | "plus" | "pro";
export interface PlanPrice { id: CurrentPlanId | LegacyPlanId; name: string; monthly: number; annual: number }
export interface MembershipPlans { currency: string; plans: PlanPrice[] }
/** Glint Pass prices in cents, as the Glint Pass API sends them (/glint/pass offer). */
export interface GlintPassPrices { monthly: number; annual: number }

export interface StructuredFaqItem {
  question: string;
  answer: string;
}

export interface StructuredWebApp {
  name: string;
  description: string;
  applicationCategory?: string;
  featureList?: string[];
  price?: string;
}

/** What a page shows, as the discovery API or the static content describes it. */
export interface StructuredPage {
  title: string;
  description: string;
  image?: string;
  facts?: PublicFacts;
  breadcrumbs?: Breadcrumb[];
  /** The home and pricing pages describe the three applications with the current plan prices. */
  plans?: MembershipPlans;
  /** And Glint with the current Glint Pass prices. */
  glintPass?: GlintPassPrices;
  /** Optional WebApplication metadata for public instant tools and /mcp. */
  webApp?: StructuredWebApp;
  /** Optional FAQ items for public tool, MCP, and comparison pages. */
  faq?: StructuredFaqItem[];
}

const CURRENT_PLAN_IDS: readonly CurrentPlanId[] = ["free", "solo", "creator", "studio"];
const LEGACY_PLAN_IDS: readonly LegacyPlanId[] = ["free", "plus", "pro"];

function extractPlans<T extends CurrentPlanId | LegacyPlanId>(
  memberships: Record<string, unknown>,
  ids: readonly T[]
): PlanPrice[] | undefined {
  const plans: PlanPrice[] = [];
  for (const id of ids) {
    const plan = memberships[id] as Record<string, unknown> | undefined;
    if (
      !plan ||
      plan.id !== id ||
      typeof plan.name !== "string" ||
      !plan.name.trim() ||
      ![plan.monthly, plan.annual].every(value => Number.isSafeInteger(value) && Number(value) >= 0)
    ) {
      return undefined;
    }
    plans.push({ id, name: plan.name, monthly: Number(plan.monthly), annual: Number(plan.annual) });
  }
  return plans;
}

/** The membership prices from a pricing API answer; undefined when they aren't all present and valid. */
export function readMembershipPlans(pricing: unknown): MembershipPlans | undefined {
  if (!pricing || typeof pricing !== "object") return undefined;
  const { currency, memberships } = pricing as { currency?: unknown; memberships?: Record<string, unknown> };
  if (typeof currency !== "string" || !/^[a-z]{3}$/.test(currency) || !memberships || typeof memberships !== "object") return undefined;
  const current = extractPlans(memberships, CURRENT_PLAN_IDS);
  if (current) return { currency, plans: current };
  const legacy = extractPlans(memberships, LEGACY_PLAN_IDS);
  return legacy ? { currency, plans: legacy } : undefined;
}

/** The Glint Pass prices from a Glint Pass API offer; undefined when it can't be bought now or a
 * price is missing. */
export function readGlintPass(offer: unknown): GlintPassPrices | undefined {
  if (!offer || typeof offer !== "object") return undefined;
  const { available, monthly, annual } = offer as Record<string, unknown>;
  if (available !== true || ![monthly, annual].every(value => Number.isSafeInteger(value) && Number(value) > 0)) return undefined;
  return { monthly: Number(monthly), annual: Number(annual) };
}

const amount = (cents: number) => (cents / 100).toFixed(2);
const periodOffer = (name: string, period: "monthly" | "annual", cents: number, priceCurrency: string, url: string) => ({
  "@type": "Offer", name: `${name} (${period})`, price: amount(cents), priceCurrency, url,
  priceSpecification: {
    "@type": "UnitPriceSpecification", price: amount(cents), priceCurrency,
    referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: period === "monthly" ? "MON" : "ANN" }
  }
});
/** One Offer for the free plan, and a monthly and an annual Offer for each paid plan. */
function planOffers({ currency, plans }: MembershipPlans) {
  const priceCurrency = currency.toUpperCase(), url = `${origin}/pricing`;
  return plans.flatMap(plan => plan.monthly === 0 && plan.annual === 0
    ? [{ "@type": "Offer", name: plan.name, price: "0.00", priceCurrency, url }]
    : [periodOffer(plan.name, "monthly", plan.monthly, priceCurrency, url), periodOffer(plan.name, "annual", plan.annual, priceCurrency, url)]);
}
/** Glint Pass is billed through the same account as the memberships, so in their currency. */
const glintPassOffers = (pass: GlintPassPrices, currency: string) => {
  const priceCurrency = currency.toUpperCase(), url = "https://glint.joinfoundry.xyz/glint-pass";
  return [periodOffer("Glint Pass", "monthly", pass.monthly, priceCurrency, url), periodOffer("Glint Pass", "annual", pass.annual, priceCurrency, url)];
};

/** Foundry, Alloy and Glint share one account and one membership, so each lists the same plans.
 * Glint also lists Glint Pass, its own subscription. */
const APPLICATIONS = [
  {
    name: "Foundry", url: `${origin}/`, applicationCategory: "DeveloperApplication", description: homeCopy.description,
    featureList: ["Profiles and work samples", "Projects with openings, applications and offers", "Courses, sessions and challenges", "Marketplace for software, developer tools and games", "Storefronts and seller payouts", "Foundry MCP server for AI agents"]
  },
  {
    name: "Alloy", url: "https://alloy.joinfoundry.xyz/", applicationCategory: "CommunicationApplication",
    description: "Alloy is Foundry's chat and team workspace: messages, a builder feed, and project Hubs with Rooms, Kanban boards and Workbench reviews.",
    featureList: ["Direct messages", "Pulse feed of build logs and community updates", "Hubs with Rooms and threads", "Kanban boards", "Workbench reviews of shared builds", "Amity AI assistant"]
  },
  {
    name: "Glint", url: "https://glint.joinfoundry.xyz/", applicationCategory: "GameApplication",
    description: "Free and paid indie games that play in your browser, plus Glint Pass.",
    featureList: ["Free and paid browser games", "Demos of paid games", "Glint Pass for unlimited time on free games", "Achievements and leaderboards", "Online multiplayer rooms with text and voice chat", "Glint Studio for publishing games", "Glint SDK and CLI for game developers"]
  }
];
const applications = (plans?: MembershipPlans, pass?: GlintPassPrices) => {
  const offers = plans ? planOffers(plans) : [];
  return APPLICATIONS.map(application => {
    const listed = application.name === "Glint" && plans && pass ? [...offers, ...glintPassOffers(pass, plans.currency)] : offers;
    return {
      "@type": "SoftwareApplication", "@id": `${application.url}#application`, ...application, operatingSystem: "Web",
      publisher: { "@id": publisher["@id"] }, ...(listed.length ? { offers: listed } : {})
    };
  });
};

const breadcrumbList = (path: string, crumbs: Breadcrumb[]) => ({
  "@type": "BreadcrumbList",
  "@id": `${origin}${path}#breadcrumbs`,
  itemListElement: [{ name: "Home", path: "/" }, ...crumbs].map((crumb, index) => ({
    "@type": "ListItem", position: index + 1, name: crumb.name, item: origin + crumb.path
  }))
});

function entity(path: string, facts: Exclude<PublicFacts, { type: "article" }>) {
  const url = origin + path, image = facts.image ? { image: facts.image } : {};
  const description = facts.description ? { description: facts.description } : {};
  if (facts.type === "person") return {
    "@type": "ProfilePage", "@id": `${url}#page`, url,
    mainEntity: { "@type": "Person", name: facts.name, url, ...description, ...image, ...(facts.skills.length ? { knowsAbout: facts.skills } : {}) }
  };
  if (facts.type === "product") return {
    "@type": "Product", "@id": `${url}#product`, name: facts.name, url, ...description, ...image,
    offers: {
      "@type": "Offer", url, price: (facts.price / 100).toFixed(2), priceCurrency: facts.currency.toUpperCase(),
      availability: `https://schema.org/${facts.availability}`
    }
  };
  return {
    "@type": "Event", "@id": `${url}#event`, name: facts.name, url, ...description, ...image,
    startDate: facts.startDate, ...(facts.endDate ? { endDate: facts.endDate } : {}),
    eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
    location: { "@type": "VirtualLocation", url }
  };
}

export function webApplicationSchema(path: string, app: StructuredWebApp): Record<string, unknown> {
  const url = `${origin}${path}`;
  return {
    "@type": "WebApplication",
    "@id": `${url}#webapp`,
    name: app.name,
    url,
    description: app.description,
    applicationCategory: app.applicationCategory || "DeveloperApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript. Modern web browser.",
    image: SOCIAL_IMAGE,
    publisher: { "@id": publisher["@id"] },
    ...(app.featureList?.length ? { featureList: app.featureList } : {}),
    offers: {
      "@type": "Offer",
      price: app.price ?? "0.00",
      priceCurrency: "USD",
      url
    }
  };
}

export function faqPageSchema(path: string, items: StructuredFaqItem[]): Record<string, unknown> {
  return {
    "@type": "FAQPage",
    "@id": `${origin}${path}#faq`,
    mainEntity: items.map(item => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer
      }
    }))
  };
}

export function techArticleSchema(input: {
  path: string;
  headline: string;
  description: string;
  image?: string;
  datePublished?: string;
  dateModified?: string;
  keywords?: string[];
}): Record<string, unknown> {
  const url = `${origin}${input.path}`;
  return {
    "@type": "TechArticle",
    "@id": `${url}#techarticle`,
    headline: input.headline,
    description: input.description,
    image: input.image || SOCIAL_IMAGE,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    author: publisher,
    publisher,
    ...(input.datePublished ? { datePublished: input.datePublished } : {}),
    ...(input.dateModified ? { dateModified: input.dateModified } : {}),
    ...(input.keywords?.length ? { keywords: input.keywords.join(", ") } : {})
  };
}

export function courseSchema(input: {
  path: string;
  name: string;
  description: string;
  image?: string;
}): Record<string, unknown> {
  const url = `${origin}${input.path}`;
  return {
    "@type": "Course",
    "@id": `${url}#course`,
    name: input.name,
    description: input.description,
    url,
    ...(input.image ? { image: input.image } : {}),
    provider: publisher
  };
}

/** Only facts present in the public page are described. Call it only for an indexable, non-demo page. */
export function pageStructuredData(path: string, page?: StructuredPage): Record<string, unknown> | undefined {
  if (path === "/") return {
    "@context": "https://schema.org",
    "@graph": [publisher, {
      "@type": "WebSite", "@id": `${origin}/#website`, name: "Foundry",
      url: origin + "/", headline: HOME_TITLE, description: homeCopy.description,
      publisher: { "@id": publisher["@id"] },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${origin}/projects?q={search_term_string}`
        },
        "query-input": "required name=search_term_string"
      }
    }, ...applications(page?.plans, page?.glintPass)]
  };
  if (path === "/pricing") return { "@context": "https://schema.org", "@graph": [publisher, ...applications(page?.plans, page?.glintPass)] };
  if (page?.webApp || page?.faq?.length) {
    const nodes: Record<string, unknown>[] = [publisher];
    if (page.breadcrumbs?.length) nodes.push(breadcrumbList(path, page.breadcrumbs));
    if (page.webApp) nodes.push(webApplicationSchema(path, page.webApp));
    if (page.faq?.length) nodes.push(faqPageSchema(path, page.faq));
    return { "@context": "https://schema.org", "@graph": nodes };
  }
  const editorial = editorialGuide(path);
  const start = /^\/learning\/start\/(join|project|work)$/.exec(path);
  const existing = start ? startingGuides[start[1] as keyof typeof startingGuides] : undefined;
  if (editorial || existing) {
    const headline = editorial?.title || existing!.title;
    const date = (value?: string) => value && Number.isFinite(Date.parse(value)) ? value : undefined;
    return {
      "@context": "https://schema.org",
      "@graph": [{
        "@type": "Article", "@id": `${origin}${path}#article`,
        headline, description: editorial?.description || existing!.intro, image: SOCIAL_IMAGE,
        url: origin + path, mainEntityOfPage: { "@type": "WebPage", "@id": origin + path },
        author: publisher, publisher,
        ...(date(editorial?.publishedAt) ? { datePublished: editorial!.publishedAt } : {}),
        ...(date(editorial?.updatedAt) ? { dateModified: editorial!.updatedAt } : {})
      }, breadcrumbList(path, [{ name: "Learning", path: "/learning/courses" }, { name: headline, path }])]
    };
  }
  if (page?.facts?.type === "article") {
    const article = page.facts;
    return {
      "@context": "https://schema.org",
      "@graph": [{
        "@type": "Article", "@id": `${origin}${path}#article`,
        headline: article.name, ...(article.description ? { description: article.description } : {}),
        image: article.image || SOCIAL_IMAGE, url: origin + path, mainEntityOfPage: { "@type": "WebPage", "@id": origin + path },
        datePublished: article.datePublished, ...(article.dateModified ? { dateModified: article.dateModified } : {}),
        author: article.author ? { "@type": "Person", name: article.author.name, url: article.author.url } : publisher,
        publisher, ...(article.keywords.length ? { keywords: article.keywords.join(", ") } : {})
      }, breadcrumbList(path, [{ name: "Blog", path: "/blog" }, { name: article.name, path }])]
    };
  }
  if (/^\/help\/developers\/[a-z0-9-]+$/.test(path) && page?.breadcrumbs) {
    return {
      "@context": "https://schema.org",
      "@graph": [
        breadcrumbList(path, page.breadcrumbs),
        techArticleSchema({ path, headline: page.title, description: page.description, image: page.image })
      ]
    };
  }
  if (/^\/learning\/courses\/[a-zA-Z0-9_-]+$/.test(path) && page?.breadcrumbs && !page.facts) {
    return {
      "@context": "https://schema.org",
      "@graph": [
        breadcrumbList(path, page.breadcrumbs),
        courseSchema({ path, name: page.title, description: page.description, image: page.image })
      ]
    };
  }
  if (!page?.breadcrumbs) return;
  return {
    "@context": "https://schema.org",
    "@graph": [breadcrumbList(path, page.breadcrumbs), ...(page.facts ? [entity(path, page.facts)] : [])]
  };
}

/** Safe inside an HTML script element as well as ordinary JSON consumers. */
export const serializeStructuredData = (value: Record<string, unknown>) =>
  JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
