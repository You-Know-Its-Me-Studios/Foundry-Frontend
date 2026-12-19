import { HOME_TITLE } from "./information-metadata";
import { homeCopy } from "../home/content";
import { paths as startingGuides } from "./learning-start";
import type { Breadcrumb, PublicFacts } from "../domain/public-facts";

const origin = "https://joinfoundry.xyz";
export const SOCIAL_IMAGE = `${origin}/media/foundry-share-card.png?v=unified`;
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
    "https://www.npmjs.com/package/@foundry-ykims/foundry"
  ]
};

/** Membership and suite prices in cents, as the pricing API sends them (pricing.memberships / pricing.suites). */
export type ModularPlanId = "free" | "complete" | "suite-creator" | "suite-alloy" | "suite-live";
export interface PlanPrice { id: ModularPlanId; name: string; monthly: number; annual: number }
export interface MembershipPlans { currency: string; plans: PlanPrice[] }
/** Player Pass prices in cents, as the pass API sends them (/glint/pass offer). */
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
  /** Optional article keywords for Help and TechArticle structured data. */
  keywords?: string[];
}

const CORE_PLAN_IDS: readonly ("free" | "complete")[] = ["free", "complete"];
const SUITE_IDS: readonly ("suite-creator" | "suite-alloy" | "suite-live")[] = [
  "suite-creator",
  "suite-alloy",
  "suite-live"
];

function extractPlans<T extends ModularPlanId>(
  records: Record<string, unknown>,
  ids: readonly T[]
): PlanPrice[] | undefined {
  const plans: PlanPrice[] = [];
  for (const id of ids) {
    const plan = records[id] as Record<string, unknown> | undefined;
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

/** The membership and suite prices from a pricing API answer; undefined when core plans aren't present and valid. */
export function readMembershipPlans(pricing: unknown): MembershipPlans | undefined {
  if (!pricing || typeof pricing !== "object") return undefined;
  const { currency, memberships, suites } = pricing as {
    currency?: unknown;
    memberships?: Record<string, unknown>;
    suites?: Record<string, unknown>;
  };
  if (typeof currency !== "string" || !/^[a-z]{3}$/.test(currency) || !memberships || typeof memberships !== "object") return undefined;
  const core = extractPlans(memberships, CORE_PLAN_IDS);
  if (!core) return undefined;
  const suitePlans = suites && typeof suites === "object" ? extractPlans(suites, SUITE_IDS) || [] : [];
  return { currency, plans: [...core, ...suitePlans] };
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
/** Player Pass is billed through the same account as the memberships, so in their currency. */
const glintPassOffers = (pass: GlintPassPrices, currency: string) => {
  const priceCurrency = currency.toUpperCase(), url = `${origin}/glint/glint-pass`;
  return [periodOffer("Player Pass", "monthly", pass.monthly, priceCurrency, url), periodOffer("Player Pass", "annual", pass.annual, priceCurrency, url)];
};

/** Foundry, Alloy and Glint share one account and one membership, so each lists the same plans.
 * Glint also lists Glint Pass, its own subscription. */
const APPLICATIONS = [
  {
    name: "Foundry", url: `${origin}/`, applicationCategory: "DeveloperApplication", description: homeCopy.description,
    featureList: [
      "Profiles, earned Proofline, and free Link-in-Bio",
      "Projects with clear terms and $0 collaborator seats",
      "Merit-ranked human UX Testing with free and paid options",
      "Package X-Ray inspected Marketplace and Courses",
      "Unified Stripe Connect seller payouts",
      "Foundry MCP server for AI coding agents"
    ]
  },
  {
    name: "Alloy", url: `${origin}/alloy`, applicationCategory: "CommunicationApplication",
    description: "Alloy is Foundry's chat and team workspace: messages, a creator feed, and project Hubs with Rooms, Kanban boards and Workbench reviews.",
    featureList: ["Direct messages", "Pulse feed of build logs and community updates", "Hubs with Rooms and threads", "Kanban boards", "Workbench reviews of shared builds", "Amity AI assistant"]
  },
  {
    name: "Glint", url: `${origin}/glint`, applicationCategory: "GameApplication",
    description: "Free and paid indie games that play in your browser, plus Player Pass.",
    featureList: ["Free and paid browser games", "Demos of paid games", "Player Pass for unlimited time on free games", "Achievements and leaderboards", "Online multiplayer rooms with text and voice chat", "Glint Studio for publishing games", "Glint SDK and CLI for game developers"]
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
  const start = /^\/learning\/start\/(join|project|work)$/.exec(path);
  const existing = start ? startingGuides[start[1] as keyof typeof startingGuides] : undefined;
  if (existing) {
    const headline = existing.title;
    return {
      "@context": "https://schema.org",
      "@graph": [{
        "@type": "Article", "@id": `${origin}${path}#article`,
        headline, description: existing.intro, image: SOCIAL_IMAGE,
        url: origin + path, mainEntityOfPage: { "@type": "WebPage", "@id": origin + path },
        author: publisher, publisher
      }, breadcrumbList(path, [{ name: "Courses", path: "/learning/courses" }, { name: headline, path }])]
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
  if (/^\/help\/[a-z0-9-]+\/[a-z0-9-]+$/.test(path) && page?.breadcrumbs) {
    const isDeveloper = path.startsWith("/help/developers/");
    const articleNode = isDeveloper
      ? techArticleSchema({ path, headline: page.title, description: page.description, image: page.image, keywords: page.keywords })
      : {
          "@type": "Article",
          "@id": `${origin}${path}#article`,
          headline: page.title,
          description: page.description,
          image: page.image || SOCIAL_IMAGE,
          url: `${origin}${path}`,
          mainEntityOfPage: { "@type": "WebPage", "@id": `${origin}${path}` },
          author: publisher,
          publisher,
          ...(page.keywords?.length ? { keywords: page.keywords.join(", ") } : {})
        };
    return {
      "@context": "https://schema.org",
      "@graph": [breadcrumbList(path, page.breadcrumbs), articleNode]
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
