import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CourseInstruction } from "./CourseInstruction";
it("preserves incomplete markup and empty heading markers without stalling", () => {
  const html = renderToStaticMarkup(createElement(CourseInstruction, { text: "# \n`unfinished\n\n**unfinished" }));
  expect(html).toContain("# "); expect(html).toContain("`unfinished"); expect(html).toContain("**unfinished");
});
it("renders supported teaching structure without executing supplied HTML or unsafe links", () => {
  const html = renderToStaticMarkup(createElement(CourseInstruction, { text: "# Example\n\n```ts\nconst n = 42;\n```\n<script>alert(1)</script>\n[Unsafe](javascript:alert(1))\n[Docs](https://example.test/docs)" }));
  expect(html).toContain("<h2>Example</h2>"); expect(html).toContain("<code>const n = 42;</code>"); expect(html).not.toContain("<script>"); expect(html).not.toContain('href="javascript:'); expect(html).toContain('rel="noopener noreferrer"');
});
