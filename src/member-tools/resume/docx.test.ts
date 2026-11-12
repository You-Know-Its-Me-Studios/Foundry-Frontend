// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { buildResumeDocx } from "./docx";
import { buildResume, emptyResumeChoices } from "./model";
import { crc32 } from "./zip";
import { resumeProfile } from "./test-profile";

/** Reads a stored (uncompressed) ZIP through its central directory, verifying each entry's CRC. */
function unzip(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength),
    decoder = new TextDecoder();
  const end = bytes.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const count = view.getUint16(end + 10, true);
  let position = view.getUint32(end + 16, true);
  const files = new Map<string, string>();
  for (let index = 0; index < count; index++) {
    expect(view.getUint32(position, true)).toBe(0x02014b50);
    const method = view.getUint16(position + 10, true),
      crc = view.getUint32(position + 16, true),
      size = view.getUint32(position + 24, true);
    const nameLength = view.getUint16(position + 28, true),
      extra = view.getUint16(position + 30, true),
      comment = view.getUint16(position + 32, true),
      offset = view.getUint32(position + 42, true);
    const name = decoder.decode(bytes.subarray(position + 46, position + 46 + nameLength));
    expect(method).toBe(0);
    expect(view.getUint32(offset, true)).toBe(0x04034b50);
    const start =
      offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
    const data = bytes.subarray(start, start + size);
    expect(crc32(data)).toBe(crc);
    files.set(name, decoder.decode(data));
    position += 46 + nameLength + extra + comment;
  }
  return files;
}
const parse = (xml: string) => {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  expect(document.getElementsByTagName("parsererror")).toHaveLength(0);
  return document;
};
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

describe("resume DOCX", () => {
  it("is a valid Word package with the required parts and well-formed XML", () => {
    const resume = buildResume(resumeProfile(), emptyResumeChoices(), {
      origin: "https://foundry.test"
    });
    const files = unzip(buildResumeDocx(resume, "letter", new Date("2026-11-10T12:00:00Z")));
    for (const part of [
      "[Content_Types].xml",
      "_rels/.rels",
      "word/document.xml",
      "word/styles.xml",
      "word/_rels/document.xml.rels",
      "word/numbering.xml",
      "docProps/core.xml"
    ])
      expect(files.has(part)).toBe(true);
    for (const xml of files.values()) parse(xml);
    expect(files.get("[Content_Types].xml")).toContain(
      'PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"'
    );
    expect(files.get("_rels/.rels")).toContain('Target="word/document.xml"');
    const styles = parse(files.get("word/styles.xml")!);
    const styleIds = Array.from(styles.getElementsByTagNameNS(W, "style")).map(style =>
      style.getAttributeNS(W, "styleId")
    );
    expect(styleIds).toEqual(
      expect.arrayContaining(["Normal", "Title", "Heading1", "Heading2", "ListBullet", "Hyperlink"])
    );
    expect(files.get("docProps/core.xml")).toContain("<dc:title>Ada Quinn – Resume</dc:title>");
  });

  it("contains the resume text as editable paragraphs with Word heading styles, bullets and links", () => {
    const resume = buildResume(resumeProfile(), emptyResumeChoices(), {
      origin: "https://foundry.test"
    });
    const files = unzip(buildResumeDocx(resume, "a4"));
    const document = parse(files.get("word/document.xml")!);
    const paragraphs = Array.from(document.getElementsByTagNameNS(W, "p")).map(paragraph => ({
      style: paragraph.getElementsByTagNameNS(W, "pStyle")[0]?.getAttributeNS(W, "val") || "Normal",
      text: Array.from(paragraph.getElementsByTagNameNS(W, "t"))
        .map(node => node.textContent)
        .join("")
    }));
    expect(paragraphs[0]).toEqual({ style: "Title", text: "Ada Quinn" });
    expect(paragraphs[1]).toEqual({
      style: "Subtitle",
      text: "Gameplay engineer and technical designer"
    });
    expect(
      paragraphs
        .filter(paragraph => paragraph.style === "Heading1")
        .map(paragraph => paragraph.text)
    ).toEqual([
      "Summary",
      "Professional Experience",
      "Shipped Projects",
      "Portfolio",
      "Skills",
      "Education & Training"
    ]);
    expect(paragraphs).toContainEqual({
      style: "Heading2",
      text: "Gameplay EngineerMar 2022 – Present"
    });
    expect(paragraphs).toContainEqual({ style: "ListBullet", text: "Cut load times by 40%" });
    expect(paragraphs).toContainEqual({ style: "Normal", text: "Skills: TypeScript, C#" });
    expect(document.getElementsByTagNameNS(W, "pgSz")[0].getAttributeNS(W, "w")).toBe("11906");
    const relationships = parse(files.get("word/_rels/document.xml.rels")!);
    const targets = Array.from(relationships.getElementsByTagName("Relationship"))
      .filter(item => item.getAttribute("TargetMode") === "External")
      .map(item => item.getAttribute("Target"));
    expect(targets).toEqual(
      expect.arrayContaining([
        "https://foundry.test/people/owner-1",
        "https://lantern.example/credits",
        "https://unity.example/cert/1"
      ])
    );
    const linkIds = Array.from(document.getElementsByTagNameNS(W, "hyperlink")).map(link =>
      link.getAttribute("r:id")
    );
    expect(linkIds).toHaveLength(targets.length);
  });

  it("escapes user text so it cannot break the document", () => {
    const resume = buildResume(
      resumeProfile({ name: 'A <b>&"Q"', bio: "Uses <script> & 'quotes'" }),
      emptyResumeChoices(),
      { origin: "https://foundry.test" }
    );
    const files = unzip(buildResumeDocx(resume, "letter"));
    const document = parse(files.get("word/document.xml")!);
    const text = Array.from(document.getElementsByTagNameNS(W, "t"))
      .map(node => node.textContent)
      .join("\n");
    expect(text).toContain('A <b>&"Q"');
    expect(text).toContain("Uses <script> & 'quotes'");
  });
});
