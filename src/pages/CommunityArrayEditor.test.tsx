// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../components/ui", () => ({
  Field: ({
    children,
    label,
    name,
    error
  }: {
    children: React.ReactNode;
    label: string;
    name?: string;
    error?: string;
  }) => (
    <div className={`field${error ? " field-invalid" : ""}`} data-field={name}>
      <label>
        {label}
        {children}
      </label>
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}));
vi.mock("../components/ui/upload-field", () => ({
  UploadField: ({ name, error }: { name?: string; error?: string }) => (
    <div className={`field${error ? " field-invalid" : ""}`} data-field={name}>
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}));
vi.mock("../components/FoundryRichTextEditor", () => ({ FoundryRichTextEditor: () => null }));
vi.mock("../components/ListingImages", () => ({ uploadBatchPosition: () => 0 }));
vi.mock("../components/ExpansionUI", () => ({ label: (value: string) => value }));
vi.mock("../services/api", () => ({  }));

import { ArrayEditor } from "./CommunityArrayEditor";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it("keeps the same editor rows when legacy entries without ids are reordered", async () => {
  function Editor() {
    const [rows, setRows] = useState<Record<string, string | number | boolean | undefined>[]>([
      { name: "First" },
      { name: "Second" }
    ]);
    return <ArrayEditor type="requirements" value={rows} onChange={setRows} />;
  }
  await act(async () => root.render(<Editor />));
  const first = host.querySelectorAll(".editor-record")[0];
  const move = host.querySelector<HTMLButtonElement>('[aria-label="Move Entry 1 Down"]');
  expect(move).not.toBeNull();
  await act(async () => move!.click());
  expect(host.querySelectorAll(".editor-record")[1]).toBe(first);
});

it("marks only the missing file field invalid when version and release notes are valid", async () => {
  await act(async () =>
    root.render(
      <ArrayEditor
        type="files"
        value={[{ id: "f1", version: "1.0.0", notes: "First release." }]}
        onChange={() => {}}
        errors={{ "files.0.mediaId": "Attach a file to this version, or remove the empty entry." }}
      />
    )
  );
  const versionField = host.querySelector('[data-field="files.0.version"]')!;
  const notesField = host.querySelector('[data-field="files.0.notes"]')!;
  const fileField = host.querySelector('[data-field="files.0.mediaId"]')!;
  expect(versionField.classList.contains("field-invalid")).toBe(false);
  expect(notesField.classList.contains("field-invalid")).toBe(false);
  expect(fileField.classList.contains("field-invalid")).toBe(true);
  expect(host.querySelector(".editor-record")!.classList.contains("editor-record-invalid")).toBe(true);
});
