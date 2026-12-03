import { HOME_TITLE } from "./information-metadata";
import { homeCopy } from "../home/content";
import { paths as startingGuides } from "./learning-start";
import { editorialGuide } from "./editorial-guides";
import type { Breadcrumb, PublicFacts } from "../domain/public-facts";

const origin = "https://joinfoundry.xyz";
export const SOCIAL_IMAGE = `${origin}/media/foundry-share-card.png?v=ecosystem`;
const publisher = {
  "@type": "Organization",
  "@id": `${origin}/#organization`,
  name: "You Know Its Me Studios, Inc.",
  url: origin + "/",
  logo: { "@type": "ImageObject", url: `${origin}/media/foundry-f.png`, width: 139, height: 144 },
  brand: { "@type": "Brand", name: "Foundry", url: origin + "/" }
};

/** What a page shows, as the discovery API or the static content describes it. */
export interface StructuredPage {
  title: string;
  description: string;
  image?: string;
  facts?: PublicFacts;
  breadcrumbs?: Breadcrumb[];
}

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

/** Only facts present in the public page are described. Call it only for an indexable, non-demo page. */
export function pageStructuredData(path: string, page?: StructuredPage): Record<string, unknown> | undefined {
  if (path === "/") return {
    "@context": "https://schema.org",
    "@graph": [publisher, {
      "@type": "WebSite", "@id": `${origin}/#website`, name: "Foundry",
      url: origin + "/", headline: HOME_TITLE, description: homeCopy.description,
      publisher: { "@id": publisher["@id"] }
    }]
  };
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
  if (!page?.breadcrumbs) return;
  return {
    "@context": "https://schema.org",
    "@graph": [breadcrumbList(path, page.breadcrumbs), ...(page.facts ? [entity(path, page.facts)] : [])]
  };
}

/** Safe inside an HTML script element as well as ordinary JSON consumers. */
export const serializeStructuredData = (value: Record<string, unknown>) =>
  JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
