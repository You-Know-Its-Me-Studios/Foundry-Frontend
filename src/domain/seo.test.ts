import { expect, it } from "vitest";
import { canonicalPathFor, paginationSuffix, robotsFor } from "./seo";
import { publicPermanentRedirect } from "../../worker/permanent-redirects";
import { pageStructuredData } from "../content/structured-data";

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
