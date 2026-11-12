import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CourseInstruction } from "./CourseInstruction";
it("preserves incomplete markup and empty heading markers without stalling", () => {
  const html = renderToStaticMarkup(
    createElement(CourseInstruction, { text: "# \n`unfinished\n\n**unfinished\n\n1. " })
  );
  expect(html).toContain("# ");
  expect(html).toContain("`unfinished");
  expect(html).toContain("**unfinished");
  expect(html).toContain("1. ");
});
it("renders supported teaching structure without executing supplied HTML or unsafe links", () => {
  const html = renderToStaticMarkup(
    createElement(CourseInstruction, {
      text: "# Example\n\n```ts\nconst n = 42;\n```\n<script>alert(1)</script>\n[Unsafe](javascript:alert(1))\n[Docs](https://example.test/docs)"
    })
  );
  expect(html).toContain("<h2>Example</h2>");
  expect(html).toContain("<code>const n = 42;</code>");
  expect(html).not.toContain("<script>");
  expect(html).not.toContain('href="javascript:');
  expect(html).toContain('rel="noopener noreferrer"');
});
it("groups sequential numbered instructions into accessible lists and preserves authored numbering", () => {
  const html = renderToStaticMarkup(
    createElement(CourseInstruction, {
      text: "## Follow these steps\n3. Inspect the **boundary**.\n4. Keep `<input>` as text.\n\nContinue reading.\n\n1. Start a separate sequence."
    })
  );
  expect(html).toContain(
    '<ol start="3"><li>Inspect the <strong>boundary</strong>.</li><li>Keep <code>&lt;input&gt;</code> as text.</li></ol>'
  );
  expect(html).toContain("<p>Continue reading.</p>");
  expect(html).toContain('<ol start="1"><li>Start a separate sequence.</li></ol>');
});
it("does not silently renumber a nonsequential authored instruction", () => {
  const html = renderToStaticMarkup(
    createElement(CourseInstruction, { text: "1. First\n3. Third" })
  );
  expect(html).toContain('<ol start="1"><li>First</li></ol>');
  expect(html).toContain('<ol start="3"><li>Third</li></ol>');
});

it("preserves the default quote presentation for shared consumers", () => {
  const html = renderToStaticMarkup(
    createElement(CourseInstruction, { text: "> Existing shared text" })
  );
  expect(html).toContain("<p>&gt; Existing shared text</p>");
  expect(html).not.toContain("<blockquote>");
});
