import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { projectContent, renderAgentDocument } from "../../worker/agent-document";
import { PublicPageDocument } from "../../worker/PublicDocument";
import { emptyPublicView } from "../../src/app/publicSnapshot";
import { loadAllPublicPages } from "../../src/app/publicPages";
import { pages } from "../../src/content/information-copy";

describe("agent content projection", () => {
  it("keeps a real public page's content and drops the application shell", async () => {
    // The edge loads every public page before rendering (worker/discovery.ts).
    await loadAllPublicPages();
    const html = renderToString(
      createElement(PublicPageDocument, { snapshot: { version: 1, location: "/how-it-works", data: emptyPublicView(), resources: [] }, apiBase: "https://api.example.test" })
    );
    const content = projectContent(html);
    // The page's own heading, its steps and its links, as people see them.
    expect(content).toMatch(/<h1[^>]*>How It Works<\/h1>/);
    // Each section of the page, as written in content/information-copy.tsx.
    for (const section of pages["how-it-works"].sections)
      expect(content).toContain(`<h2>${String(section.title).replace(/&/g, "&amp;")}</h2>`);
    expect(content).toContain('<a href="/people">Find Collaborators</a>\n<a href="/projects">Explore Projects</a>');
    // Only the main content: no site header/footer, scripts, styling hooks or controls.
    expect(content).not.toMatch(/<(script|style|svg|button|nav|form|input|div|span)\b/);
    expect(content).not.toMatch(/\sclass=|\sstyle=|\sdata-/);
    expect(content).not.toContain("Skip to content");
    expect(html.length).toBeGreaterThan(content.length);
  });

  it("emits only semantic elements with safe attributes", () => {
    const html =
      '<a class="skip-link" href="#main">Skip</a><header class="site-header"><nav><a href="/">Home</a></nav></header>' +
      '<main id="main"><header class="page-head"><h1 class="title" id="top">Plans &amp; Pricing</h1></header>' +
      '<div class="grid"><section><h2>Plus</h2><p>Text <b>bold</b> <i>it</i> &lt;script&gt;x()&lt;/script&gt;<!-- --> more</p>' +
      '<button type="button">Save</button><svg><title>icon</title></svg><input value="x"/>' +
      '<form><label>Email</label><input/></form><span aria-hidden="true">decoration</span><div hidden>secret layout</div>' +
      '<a href="javascript:alert(1)">bad link</a><a href="/pricing" class="button">Plans</a><a href="https://example.test/a?b=1&amp;c=2">External</a>' +
      '<a href="/x"><svg></svg></a><img src="/cover.png" alt="Cover art" class="hero"/><img src="/deco.png" alt=""/><img src="data:image/png;base64,AA" alt="inline"/>' +
      '<details><summary>Question?</summary><p>Answer.</p></details><p></p><ul><li></li><li>Item</li></ul>' +
      '<table><tbody><tr><th scope="row" class="x">Price</th><td colspan="2">$19</td></tr></tbody></table></section></div>' +
      '<script>bad()</script></main><footer>Footer links</footer>';
    const content = projectContent(html);
    expect(content).toContain('<h1 id="top">Plans &amp; Pricing</h1>');
    expect(content).toContain("<strong>bold</strong> <em>it</em> &lt;script&gt;x()&lt;/script&gt; more");
    expect(content).toContain('<a href="/pricing">Plans</a>');
    expect(content).toContain('<a href="https://example.test/a?b=1&amp;c=2">External</a>');
    expect(content).toContain('<img src="/cover.png" alt="Cover art">');
    expect(content).toContain("bad link\n<a");
    expect(content).toContain("<p><strong>Question?</strong></p>\n<p>Answer.</p>");
    expect(content).toContain('<th scope="row">Price</th><td colspan="2">$19</td>');
    expect(content).toContain("<ul>\n<li>Item</li>\n</ul>");
    expect(content).toContain("<section>\n<h2>Plus</h2>");
    for (const absent of ["Skip", "Home", "Footer links", "Save", "icon", "Email", "decoration", "secret layout", "javascript:", "bad()", "/deco.png", "data:image", 'href="/x"', "<p></p>", "<li></li>"])
      expect(content).not.toContain(absent);
  });

  it("uses the whole document when there is no main element", () => {
    expect(projectContent('<section class="container"><h1>Page Not Found</h1><p>Check the address.</p><a class="button" href="/">Return Home</a></section>')).toBe(
      '<section>\n<h1>Page Not Found</h1>\n<p>Check the address.</p>\n<a href="/">Return Home</a>\n</section>'
    );
  });
});

describe("agent document", () => {
  const base = { title: "About Foundry", description: 'People & "projects"', canonical: "https://joinfoundry.xyz/about", content: "<h1>About Foundry</h1>\n<p>Body</p>" };

  it("carries the same metadata as the standard page in a minimal document", () => {
    const html = renderAgentDocument({ ...base, robots: "index, follow", markdown: "/about.md", structuredData: '{"@context":"https://schema.org"}' });
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("<title>About Foundry</title>");
    expect(html).toContain('<meta name="description" content="People &amp; &quot;projects&quot;">');
    expect(html).toContain('<meta name="robots" content="index, follow">');
    expect(html).toContain('<link rel="canonical" href="https://joinfoundry.xyz/about">');
    expect(html).toContain('<link rel="alternate" type="text/markdown" href="/about.md">');
    expect(html).toContain('<script type="application/ld+json">{"@context":"https://schema.org"}</script>');
    expect(html).toContain("<main>\n<h1>About Foundry</h1>\n<p>Body</p>\n</main>");
    expect(html).not.toMatch(/<script(?! type="application\/ld\+json")|<link rel="stylesheet"|<style/);
  });

  it("adds the page title as the heading when the content has none, and marks non-indexable pages", () => {
    const html = renderAgentDocument({ ...base, title: "Page Not Found", robots: "noindex, nofollow", content: "<p>Gone</p>" });
    expect(html).toContain("<main>\n<h1>Page Not Found</h1>\n<p>Gone</p>");
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).not.toContain("text/markdown");
    expect(html).not.toContain("application/ld+json");
  });
});
