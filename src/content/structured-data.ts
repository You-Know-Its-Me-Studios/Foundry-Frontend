import { HOME_TITLE } from "./information-metadata";
import { homeCopy } from "../home/content";
import { alloyMarketing } from "./alloy-marketing";
import { paths as startingGuides } from "./learning-start";
import { editorialGuide } from "./editorial-guides";

const origin = "https://joinfoundry.xyz";
const publisher = {
  "@type": "Organization",
  "@id": `${origin}/#organization`,
  name: "You Know Its Me Studios",
  url: origin + "/",
  brand: { "@type": "Brand", name: "Foundry", url: origin + "/" }
};

/** Only facts present in the public page are described. No inferred people,
 * ratings, prices, addresses, publication dates, or private records are added. */
export function pageStructuredData(path: string): Record<string, unknown> | undefined {
  if (path === "/") return {
    "@context": "https://schema.org",
    "@graph": [publisher, {
      "@type": "WebSite", "@id": `${origin}/#website`, name: "Foundry",
      url: origin + "/", headline: HOME_TITLE, description: homeCopy.description,
      publisher: { "@id": publisher["@id"] }
    }]
  };
  if (path === "/alloy") return {
    "@context": "https://schema.org", "@type": "SoftwareApplication",
    "@id": `${origin}/alloy#application`, name: "Alloy", url: origin + "/alloy",
    description: alloyMarketing.description, applicationCategory: "CommunicationApplication",
    applicationSuite: "Foundry", browserRequirements: "Requires a web browser and authorized Foundry account access.",
    publisher,
    featureList: ["Direct messages", "Hubs and Rooms", "Project conversations", "Workbench contributions and iterations", "Anchors", "Kanban boards", "Eligible Flux AI assistance"]
  };
  const editorial = editorialGuide(path);
  const start = /^\/learning\/start\/(join|project|work)$/.exec(path);
  const existing = start ? startingGuides[start[1] as keyof typeof startingGuides] : undefined;
  if (!editorial && !existing) return;
  const date = (value?: string) => value && Number.isFinite(Date.parse(value)) ? value : undefined;
  return {
    "@context": "https://schema.org", "@type": "Article", "@id": `${origin}${path}#article`,
    headline: editorial?.title || existing!.title,
    description: editorial?.description || existing!.intro,
    url: origin + path, mainEntityOfPage: { "@type": "WebPage", "@id": origin + path },
    author: publisher, publisher,
    ...(date(editorial?.publishedAt) ? { datePublished: editorial!.publishedAt } : {}),
    ...(date(editorial?.updatedAt) ? { dateModified: editorial!.updatedAt } : {})
  };
}

/** Safe inside an HTML script element as well as ordinary JSON consumers. */
export const serializeStructuredData = (value: Record<string, unknown>) =>
  JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
