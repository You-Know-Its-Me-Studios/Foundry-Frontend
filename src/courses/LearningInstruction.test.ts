import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { LearningInstruction } from "./LearningInstruction";
it("renders authored headings and quoted teaching text through safe React nodes", () => {
  const html = renderToStaticMarkup(
    createElement(LearningInstruction, {
      text: "# Example\n\n> Keep the **operation identity**.\n> Check the `result`."
    })
  );
  expect(html).toContain("<h2>Example</h2>");
  expect(html).toContain("<blockquote>Keep the <strong>operation identity</strong>.");
  expect(html).toContain("<code>result</code>");
});
it("keeps supplied HTML and unsafe quoted links inert", () => {
  const html = renderToStaticMarkup(
    createElement(LearningInstruction, {
      text: "> <script>alert(1)</script>\n> [Unsafe](javascript:alert(1))"
    })
  );
  expect(html).not.toContain("<script>");
  expect(html).not.toContain('href="javascript:');
  expect(html).toContain("&lt;script&gt;");
});
