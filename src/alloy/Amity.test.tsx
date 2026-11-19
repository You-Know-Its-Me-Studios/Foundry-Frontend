import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AmityAnswer } from "./Amity";

it("formats assistant text without executing HTML or turning untrusted model URLs into links", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <AmityAnswer
        body={
          "# Handover\n\n- **Working:** stable saves\n- Use `bed.id`\n\n[Contribution](/alloy/messages/room?artifact=work)\n\n[Unsafe](javascript:alert(1))\n<script>alert(1)</script>\n[External](https://untrusted.example/work)"
        }
      />
    </MemoryRouter>
  );
  expect(html).toContain("<h2>Handover</h2>");
  expect(html).toContain("<strong>Working:</strong>");
  expect(html).toContain("<code>bed.id</code>");
  expect(html).toContain('href="https://alloy.joinfoundry.xyz/messages/room?artifact=work"');
  expect(html).toContain("&lt;script&gt;");
  expect(html).not.toContain("<script>");
  expect(html).not.toContain('href="javascript:');
  expect(html).not.toContain('href="https://untrusted.example');
});

it.each([
  "//untrusted.example/path",
  "/auth/logout",
  "/alloy/../../auth/logout",
  "/alloy/%2e%2e/auth/logout",
  "/alloy/%2f..%2fauth/logout"
])("keeps unsupported or normalized-outside source %s as text", source => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <AmityAnswer body={`[Unsupported](${source})`} />
    </MemoryRouter>
  );
  expect(html).not.toContain("href=");
  expect(html).toContain("Unsupported");
});
