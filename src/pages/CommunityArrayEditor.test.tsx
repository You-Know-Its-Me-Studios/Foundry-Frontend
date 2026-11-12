// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../components/ui", () => ({
  Field: ({ children, label }: { children: React.ReactNode; label: string }) => (
    <label>
      {label}
      {children}
    </label>
  )
}));
vi.mock("../components/ui/upload-field", () => ({ UploadField: () => null }));
vi.mock("../components/FoundryRichTextEditor", () => ({ FoundryRichTextEditor: () => null }));
vi.mock("../components/ListingImages", () => ({ uploadBatchPosition: () => 0 }));
vi.mock("../components/ExpansionUI", () => ({ label: (value: string) => value }));
vi.mock("../services/api", () => ({ isDemoMode: false }));

import { ArrayEditor } from "./CommunityArrayEditor";

const host = document.createElement("div");
const root = createRoot(host);
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it("keeps the same editor rows when legacy entries without ids are reordered", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  document.body.append(host);
  function Editor() {
    const [rows, setRows] = useState<Record<string, string | number | boolean | undefined>[]>([
      { name: "First" },
      { name: "Second" }
    ]);
    return <ArrayEditor type="requirements" value={rows} onChange={setRows} />;
  }
  await act(async () => root.render(<Editor />));
  const first = host.querySelectorAll("details")[0];
  const move = host.querySelector<HTMLButtonElement>('[aria-label="Move Entry 1 Down"]');
  expect(move).not.toBeNull();
  await act(async () => move!.click());
  expect(host.querySelectorAll("details")[1]).toBe(first);
});
