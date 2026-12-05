import { expect, it } from "vitest";
import { canonicalPathFor, paginationSuffix, robotsFor } from "./seo";
import { publicPermanentRedirect } from "../../worker/permanent-redirects";
import { pageStructuredData, readGlintPass, readMembershipPlans } from "../content/structured-data";

it("indexes a plain listing page with a self canonical and never nofollows a public listing", () => {
  expect(robotsFor({ path: "/projects", search: "", eligible: true })).toBe("index, follow");
  expect(robotsFor({ path: "/projects", search: "?page=2", eligible: true })).toBe("index, follow");
  expect(canonicalPathFor("/projects", "?page=2")).toBe("/projects?page=2");
  expect(paginationSuffix("/projects", "?page=2")).toBe(" – Page 2");
  for (const search of ["?q=godot", "?page=2&sort=name", "?stages=prototype", "?page=02"]) {
    expect(robotsFor({ path: "/projects", search, eligible: true }), search).toBe("noindex, follow");
    expect(canonicalPathFor("/projects", search), search).toBe("/projects");
    expect(paginationSuffix("/projects", search), search).toBe("");
  }
});

it("keeps demo pages crawlable for links but out of the index", () => {
  expect(robotsFor({ path: "/projects/review-project", search: "", eligible: true, demo: true })).toBe("noindex, follow");
  expect(robotsFor({ path: "/projects/real-project", search: "", eligible: true })).toBe("index, follow");
  expect(robotsFor({ path: "/projects/real-project", search: "", eligible: false })).toBe("noindex, nofollow");
});

it("moves ?page=1 to the bare listing and /learning to its courses or resources", () => {
  const move = (url: string) => publicPermanentRedirect(new URL(url));
  expect(move("https://joinfoundry.xyz/people?page=1")).toBe("/people");
  expect(move("https://joinfoundry.xyz/people?page=2")).toBeUndefined();
  expect(move("https://joinfoundry.xyz/learning")).toBe("/learning/courses");
  expect(move("https://joinfoundry.xyz/learning?kind=guide")).toBe("/learning/resources?kind=guide");
});

it("moves the old Glint help section, its articles and their markdown to /help/glint", () => {
  const move = (url: string) => publicPermanentRedirect(new URL(url));
  expect(move("https://joinfoundry.xyz/help/play")).toBe("/help/glint");
  expect(move("https://joinfoundry.xyz/help/play/upload-a-build")).toBe("/help/glint/upload-a-build");
  expect(move("https://joinfoundry.xyz/help/play/upload-a-build.md")).toBe("/help/glint/upload-a-build.md");
  expect(move("https://joinfoundry.xyz/help/play.md")).toBe("/help/glint.md");
  expect(move("https://joinfoundry.xyz/help/glint/upload-a-build")).toBeUndefined();
});

it("moves the old SDK help articles and their markdown to /help/developers/glint-sdk*", () => {
  const move = (address: string) => publicPermanentRedirect(new URL(address));
  for (const slug of ["", "-platform-rules", "-manifest", "-api", "-cli", "-web-engines", "-godot", "-unity", "-ai-agents"]) {
    expect(move(`https://joinfoundry.xyz/help/developers/play-sdk${slug}`)).toBe(`/help/developers/glint-sdk${slug}`);
    expect(move(`https://joinfoundry.xyz/help/developers/play-sdk${slug}.md`)).toBe(`/help/developers/glint-sdk${slug}.md`);
    expect(move(`https://joinfoundry.xyz/help/developers/glint-sdk${slug}`)).toBeUndefined();
  }
  expect(move("https://joinfoundry.xyz/help/developers/play-sdk-api?x=1")).toBe("/help/developers/glint-sdk-api?x=1");
  expect(move("https://joinfoundry.xyz/help/developers/mcp-tools")).toBeUndefined();
});

it("describes Foundry, Alloy and Glint with the pricing API's plan prices on the home and pricing pages", () => {
  const plans = readMembershipPlans({ currency: "usd", memberships: {
    free: { id: "free", name: "Free", monthly: 0, annual: 0 },
    plus: { id: "plus", name: "Foundry Plus", monthly: 1900, annual: 19000 },
    pro: { id: "pro", name: "Foundry Pro", monthly: 3900, annual: 39000 }
  } });
  expect(readMembershipPlans({ currency: "usd", memberships: {} })).toBeUndefined();
  for (const path of ["/", "/pricing"]) {
    const graph = (pageStructuredData(path, { title: "", description: "", plans }) as { "@graph": Record<string, any>[] })["@graph"];
    const apps = graph.filter(node => node["@type"] === "SoftwareApplication");
    expect(apps.map(app => app.name)).toEqual(["Foundry", "Alloy", "Glint"]);
    for (const app of apps) {
      expect(app).toMatchObject({ operatingSystem: "Web", publisher: { "@id": "https://joinfoundry.xyz/#organization" } });
      expect(app.offers.map((offer: { name: string; price: string }) => [offer.name, offer.price])).toEqual([
        ["Free", "0.00"], ["Foundry Plus (monthly)", "19.00"], ["Foundry Plus (annual)", "190.00"], ["Foundry Pro (monthly)", "39.00"], ["Foundry Pro (annual)", "390.00"]
      ]);
    }
    expect(graph.some(node => node["@id"] === "https://joinfoundry.xyz/#organization")).toBe(true);
    expect(JSON.stringify(graph)).not.toMatch(/FAQPage/);
  }
  const withoutPrices = (pageStructuredData("/pricing") as { "@graph": Record<string, any>[] })["@graph"];
  expect(withoutPrices.filter(node => node["@type"] === "SoftwareApplication").every(app => !("offers" in app))).toBe(true);
});

it("adds the Glint Pass API's monthly and annual prices to Glint's offers only", () => {
  const plans = readMembershipPlans({ currency: "usd", memberships: {
    free: { id: "free", name: "Free", monthly: 0, annual: 0 },
    plus: { id: "plus", name: "Foundry Plus", monthly: 1900, annual: 19000 },
    pro: { id: "pro", name: "Foundry Pro", monthly: 3900, annual: 39000 }
  } });
  const glintPass = readGlintPass({ available: true, monthly: 399, annual: 2999 });
  expect(glintPass).toEqual({ monthly: 399, annual: 2999 });
  expect(readGlintPass({ available: false, monthly: 399, annual: 2999 })).toBeUndefined();
  expect(readGlintPass({ available: true, monthly: 399 })).toBeUndefined();
  for (const path of ["/", "/pricing"]) {
    const apps = (pageStructuredData(path, { title: "", description: "", plans, glintPass }) as { "@graph": Record<string, any>[] })["@graph"].filter(node => node["@type"] === "SoftwareApplication");
    const passOffers = (app: Record<string, any>) => app.offers.filter((offer: { name: string }) => offer.name.startsWith("Glint Pass"));
    expect(passOffers(apps.find(app => app.name === "Glint")!)).toEqual([
      expect.objectContaining({ name: "Glint Pass (monthly)", price: "3.99", priceCurrency: "USD", url: "https://glint.joinfoundry.xyz/glint-pass", priceSpecification: expect.objectContaining({ referenceQuantity: expect.objectContaining({ unitCode: "MON" }) }) }),
      expect.objectContaining({ name: "Glint Pass (annual)", price: "29.99", priceCurrency: "USD", priceSpecification: expect.objectContaining({ referenceQuantity: expect.objectContaining({ unitCode: "ANN" }) }) })
    ]);
    expect(apps.filter(app => app.name !== "Glint").every(app => passOffers(app).length === 0)).toBe(true);
    // Without the membership prices nothing is listed, Glint Pass included.
    const bare = (pageStructuredData(path, { title: "", description: "", glintPass }) as { "@graph": Record<string, any>[] })["@graph"];
    expect(bare.filter(node => node["@type"] === "SoftwareApplication").every(app => !("offers" in app))).toBe(true);
  }
});

it("describes only page facts: breadcrumbs, a profile, a priced product and an online event", () => {
  const crumbs = [{ name: "Marketplace", path: "/marketplace" }, { name: "Kit", path: "/marketplace/products/kit" }];
  const product = pageStructuredData("/marketplace/products/kit", { title: "Kit", description: "A kit", breadcrumbs: crumbs, facts: { type: "product", name: "Kit", price: 0, currency: "usd", availability: "InStock" } }) as { "@graph": Record<string, any>[] };
  expect(product["@graph"][0].itemListElement.map((item: { name: string }) => item.name)).toEqual(["Home", "Marketplace", "Kit"]);
  expect(product["@graph"][1].offers).toMatchObject({ price: "0.00", priceCurrency: "USD", availability: "https://schema.org/InStock" });
  const event = pageStructuredData("/learning/sessions/s", { title: "S", description: "", breadcrumbs: crumbs, facts: { type: "event", name: "S", startDate: "2026-12-01T18:00:00.000Z" } }) as { "@graph": Record<string, any>[] };
  expect(event["@graph"][1]).toMatchObject({ "@type": "Event", eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode" });
  const person = pageStructuredData("/people/ada", { title: "Ada", description: "", breadcrumbs: crumbs, facts: { type: "person", name: "Ada", skills: ["Godot"] } }) as { "@graph": Record<string, any>[] };
  expect(person["@graph"][1]).toMatchObject({ "@type": "ProfilePage", mainEntity: { "@type": "Person", name: "Ada", knowsAbout: ["Godot"] } });
  expect(pageStructuredData("/projects/p", { title: "P", description: "" })).toBeUndefined();
  const guide = pageStructuredData("/learning/hive-coding") as { "@graph": Record<string, any>[] };
  expect(guide["@graph"][0]).toMatchObject({ "@type": "Article", headline: "What Is Hive-Coding?", datePublished: "2026-11-21T00:00:00.000Z" });
  expect(guide["@graph"][0].image).toBe("https://joinfoundry.xyz/media/foundry-share-card.png?v=ecosystem");
  expect(JSON.stringify(guide)).not.toMatch(/FAQPage|"Course"/);
});

it("matches a profile by id, current slug, or an earlier slug only for the address the server resolved", async () => {
  const { addressesProfile } = await import("./profile-path");
  const profile = { id: "person-a", slug: "joshua-bradford" };
  expect(addressesProfile(profile, "person-a")).toBe(true);
  expect(addressesProfile(profile, "joshua-bradford")).toBe(true);
  expect(addressesProfile(profile, "josh-bradford")).toBe(false);
  expect(addressesProfile(profile, "josh-bradford", { address: "josh-bradford", profileId: "person-a" })).toBe(true);
  // A resolution left over from another address never matches.
  expect(addressesProfile(profile, "someone-else", { address: "josh-bradford", profileId: "person-a" })).toBe(false);
});
