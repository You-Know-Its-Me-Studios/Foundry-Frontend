import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFRawStream,
  decodePDFRawStream,
  type PDFPage
} from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
import { buildResume, emptyResumeChoices } from "./model";
import { renderResumePdf, type ResumeFontFace, type ResumeRasterText } from "./pdf";
import { longResumeProfile, resumeProfile } from "./test-profile";

const font = (name: string) =>
  new Uint8Array(readFileSync(resolve("node_modules/@fontsource/inter/files", name)));
const faces: ResumeFontFace[] = ["latin", "latin-ext", "greek", "cyrillic", "vietnamese"].map(
  subset => ({
    regular: font(`inter-${subset}-400-normal.woff`),
    bold: font(`inter-${subset}-700-normal.woff`)
  })
);
const context = { origin: "https://foundry.test" };
const ONE_PIXEL_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

function pageContent(pdf: PDFDocument, page: PDFPage) {
  const contents = pdf.context.lookup(page.node.get(PDFName.of("Contents")));
  const streams =
    contents instanceof PDFArray
      ? contents.asArray().map(ref => pdf.context.lookup(ref))
      : [contents];
  return streams
    .map(stream =>
      stream instanceof PDFRawStream
        ? new TextDecoder().decode(decodePDFRawStream(stream).decode())
        : ""
    )
    .join("\n");
}

describe("resume PDF", () => {
  it("renders a one-page resume with embedded fonts, metadata and working links", async () => {
    const resume = buildResume(
      resumeProfile(),
      { omitted: ["section:portfolio", "section:projects"], included: [] },
      context
    );
    const result = await renderResumePdf(resume, { faces, paper: "letter" });
    const pdf = await PDFDocument.load(result.bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(result.pages).toHaveLength(1);
    expect(pdf.getTitle()).toBe("Ada Quinn – Resume");
    expect(pdf.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
    const lines = result.pages[0].lines;
    expect(lines[0]).toEqual({ kind: "name", text: "Ada Quinn" });
    expect(lines.filter(line => line.kind === "heading").map(line => line.text)).toEqual([
      "SUMMARY",
      "PROFESSIONAL EXPERIENCE",
      "SKILLS",
      "EDUCATION & TRAINING"
    ]);
    expect(lines).toContainEqual({ kind: "title", text: "Gameplay EngineerMar 2022 – Present" });
    expect(lines).toContainEqual({ kind: "bullet", text: "•Cut load times by 40%" });
    const annotations = pdf.getPage(0).node.Annots()?.asArray().length ?? 0;
    // Profile link, experience supporting link and certification link.
    expect(annotations).toBe(3);
    // Only the Latin subsets are needed for this text; unused scripts are not embedded.
    const fonts = pdf.context
      .enumerateIndirectObjects()
      .filter(
        ([, object]) =>
          object.toString().includes("/FontFile2") ||
          object.toString().includes("/Type /FontDescriptor")
      );
    expect(fonts.length).toBe(2);
  });

  it("paginates long resumes without blank pages or headings stranded at the bottom of a page", async () => {
    const resume = buildResume(longResumeProfile(), emptyResumeChoices(), context);
    const result = await renderResumePdf(resume, { faces, paper: "a4" });
    const pdf = await PDFDocument.load(result.bytes);
    expect(result.pages.length).toBeGreaterThan(1);
    expect(pdf.getPageCount()).toBe(result.pages.length);
    for (const [index, page] of result.pages.entries()) {
      expect(
        page.lines.some(line => ["body", "bullet", "detail", "link"].includes(line.kind))
      ).toBe(true);
      const last = page.lines.at(-1)!;
      if (index < result.pages.length - 1)
        expect(["heading", "rule", "title", "subtitle", "meta"]).not.toContain(last.kind);
      const content = pageContent(pdf, pdf.getPage(index));
      expect((content.match(/Tj/g) || []).length).toBeGreaterThan(10);
      expect(content).toMatch(/Tj/);
    }
    // Every experience entry appears exactly once, in profile order.
    const titles = result.pages.flatMap(page =>
      page.lines.filter(line => line.kind === "title").map(line => line.text)
    );
    expect(
      titles
        .filter(title => title.startsWith("Engineer "))
        .map(title => Number(/^Engineer (\d+)/.exec(title)![1]))
    ).toEqual(Array.from({ length: 14 }, (_, index) => index + 1));
  });

  it("enforces a page limit with an actionable message", async () => {
    const resume = buildResume(longResumeProfile(), emptyResumeChoices(), context);
    await expect(renderResumePdf(resume, { faces, paper: "letter", maxPages: 1 })).rejects.toThrow(
      "This resume is longer than 1 pages. Turn off some sections or items and try again."
    );
  });

  it("embeds additional script subsets and falls back to device glyphs only for uncovered characters", async () => {
    const draw = vi.fn((_text: string, _size: number, _bold: boolean, _color: string) => ({
      png: ONE_PIXEL_PNG,
      width: 20,
      height: 12,
      descent: 2
    }));
    const raster: ResumeRasterText = { measure: vi.fn(() => 20), draw };
    const resume = buildResume(
      resumeProfile({ name: "Ada 李", headline: "Разработчик игр" }),
      emptyResumeChoices(),
      context
    );
    const result = await renderResumePdf(resume, { faces, paper: "letter", raster });
    expect(draw).toHaveBeenCalledWith("李", 22, true, "#1F2623");
    expect(draw.mock.calls.every(([text]) => text === "李")).toBe(true);
    const pdf = await PDFDocument.load(result.bytes);
    const descriptors = pdf.context
      .enumerateIndirectObjects()
      .filter(([, object]) => object.toString().includes("/Type /FontDescriptor"));
    expect(descriptors.length).toBeGreaterThan(2);
    await expect(renderResumePdf(resume, { faces, paper: "letter" })).rejects.toThrow(
      "Download the Word document instead."
    );
  });
});
