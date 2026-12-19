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
      createElement(PublicPageDocument, { snapshot: { version: 1, location: "/about", data: emptyPublicView(), resources: [] }, apiBase: "https://api.example.test" })
    );
    const content = projectContent(html);
    // The page's own heading and sections, as people see them.
    expect(content).toMatch(/<h1[^>]*>About Foundry<\/h1>/);
    // Each section of the page, as written in content/information-copy.tsx.
    for (const section of pages.about.sections)
      expect(content).toContain(`<h2>${String(section.title).replace(/&/g, "&amp;")}</h2>`);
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

  it("preserves Help Center code tabs, pre indentation, error-code ids, and callouts while stripping sidebar and heading # noise", () => {
    const html =
      '<main id="main"><div class="help-docs">' +
      '<aside class="help-sidebar"><div class="help-sidebar-head"><a href="/help" class="help-sidebar-home">Help Center</a></div><nav id="help-nav"><a href="/help/foundry">Foundry</a></nav></aside>' +
      '<article class="help-article"><h1>Connect an AI Client</h1>' +
      '<h2 id="setup">Setup<a class="md-anchor" href="#setup" aria-label="Link to Setup">#</a></h2>' +
      '<aside class="md-callout md-callout-note" role="note"><p class="md-callout-title">Note</p><p>Keep tokens private.</p></aside>' +
      '<div class="md-tabs" data-tabs=""><div class="md-tabs-list" role="tablist"><button role="tab">Claude Code</button><button role="tab">Cursor</button></div>' +
      '<div class="md-tab-panel" role="tabpanel"><div class="md-code" data-tab="Claude Code"><div class="md-code-bar"><span>Claude Code</span><button type="button" class="md-copy">Copy</button></div><pre><code class="hljs language-bash">claude mcp add foundry</code></pre></div></div>' +
      '<div class="md-tab-panel" role="tabpanel" hidden=""><div class="md-code" data-tab="Cursor"><div class="md-code-bar"><span>Cursor</span><button type="button" class="md-copy">Copy</button></div><pre><code class="hljs language-gdscript">func _ready():\n\tif Glint.ready:\n\t\tpass</code></pre></div></div></div>' +
      '<table><tbody><tr id="gl001"><td>GL001</td><td>Missing manifest.</td></tr></tbody></table>' +
      '<ul><li>Open <a href="/workspace/agents">AI Settings</a> to manage keys.</li></ul>' +
      '</article></div></main>';
    const content = projectContent(html);
    expect(content).not.toContain('<a href="/help">Help Center</a>');
    expect(content).toContain('<h2 id="setup">Setup</h2>');
    expect(content).not.toContain('href="#setup"');
    expect(content).toContain("<blockquote>\n<p>Note</p>\n<p>Keep tokens private.</p>\n</blockquote>");
    expect(content).toContain("<p><strong>Claude Code</strong></p>\n<pre><code>claude mcp add foundry</code></pre>");
    expect(content).toContain("<p><strong>Cursor</strong></p>\n<pre><code>func _ready():\n\tif Glint.ready:\n\t\tpass</code></pre>");
    expect(content).toContain('<tr id="gl001">\n<td>GL001</td><td>Missing manifest.</td></tr>');
    expect(content).toContain('<li>Open <a href="/workspace/agents">AI Settings</a> to manage keys.</li>');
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
