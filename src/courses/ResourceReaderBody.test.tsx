// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { ResourceBody } from "./ResourceReaderBody";
const record = {
  id: "starter",
  contents: ["Source project", "Setup instructions"],
  summary: "A reusable browser application foundation.",
  prerequisites: "Node.js and npm specified by the package.",
  setupInstructions:
    "Extract the project. Run npm ci, then npm run dev. Open the printed local URL.",
  license: "MIT",
  kind: "starter-kit",
  files: [],
  price: { amount: 0 },
  accessGranted: false
};
it("makes purpose and setup readable before license or download, including before purchase", () => {
  const markup = renderToStaticMarkup(
    <MemoryRouter>
      <ResourceBody r={record} task={{ pending: false } as any} fullAccess={false} />
    </MemoryRouter>
  );
  const host = document.createElement("div");
  host.innerHTML = markup;
  expect(host.querySelector(".learning-resource-about details")).toBeNull();
  expect(host.querySelector(".learning-resource-contents h2")?.textContent).toBe("What’s Included");
  expect(Array.from(host.querySelectorAll(".resource-section h2")).map(x => x.textContent)).toEqual(
    ["About This Resource", "Before You Start", "Setup Instructions", "License"]
  );
  expect(host.textContent).toContain(record.prerequisites);
  expect(host.textContent).toContain(record.setupInstructions);
});
