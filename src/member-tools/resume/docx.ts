import type { ResumeDocument, ResumeEntry, ResumeLink, ResumePaper } from "./model";
import { zipStored } from "./zip";

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const PAGE: Record<ResumePaper, { width: number; height: number }> = {
  letter: { width: 12240, height: 15840 },
  a4: { width: 11906, height: 16838 }
};
const MARGIN = 1080;

export function xmlText(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Builds an editable Word document whose headings use Word's built-in heading styles. */
export function buildResumeDocx(doc: ResumeDocument, paper: ResumePaper, modified = new Date()) {
  const links: string[] = [];
  const run = (text: string, properties = "") =>
    `<w:r>${properties ? `<w:rPr>${properties}</w:rPr>` : ""}<w:t xml:space="preserve">${xmlText(text)}</w:t></w:r>`;
  const hyperlink = (target: ResumeLink) => {
    links.push(target.href);
    return `<w:hyperlink r:id="rIdLink${links.length}" w:history="1">${run(target.text, '<w:rStyle w:val="Hyperlink"/>')}</w:hyperlink>`;
  };
  const paragraph = (content: string, style?: string, extra = "") =>
    `<w:p>${style || extra ? `<w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}${extra}</w:pPr>` : ""}${content}</w:p>`;
  const page = PAGE[paper],
    width = page.width - MARGIN * 2;
  const body: string[] = [paragraph(run(doc.name), "Title")];
  if (doc.headline) body.push(paragraph(run(doc.headline), "Subtitle"));
  if (doc.contact.length)
    body.push(paragraph(doc.contact.map(hyperlink).join(run("  ·  ")), "ResumeContact"));
  const entry = (item: ResumeEntry) => {
    body.push(
      paragraph(
        run(item.title) +
          (item.dates
            ? `<w:r><w:tab/></w:r>${run(item.dates, '<w:rStyle w:val="EntryDates"/>')}`
            : ""),
        "Heading2",
        `<w:tabs><w:tab w:val="right" w:pos="${width}"/></w:tabs>`
      )
    );
    if (item.subtitle) body.push(paragraph(run(item.subtitle), "EntrySubtitle"));
    if (item.meta) body.push(paragraph(run(item.meta), "EntryMeta"));
    for (const text of item.paragraphs) body.push(paragraph(run(text)));
    for (const text of item.bullets)
      body.push(
        paragraph(
          run(text),
          "ListBullet",
          '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>'
        )
      );
    for (const detail of item.details)
      body.push(paragraph(run(`${detail.label}: `, "<w:b/>") + run(detail.text)));
    if (item.link) body.push(paragraph(hyperlink(item.link), "EntryLink"));
  };
  for (const section of doc.sections) {
    body.push(paragraph(run(section.title), "Heading1"));
    for (const text of section.paragraphs) body.push(paragraph(run(text)));
    for (const group of section.groups)
      body.push(paragraph(run(`${group.label}: `, "<w:b/>") + run(group.items.join(", "))));
    section.entries.forEach(entry);
  }
  const document = `${XML}<w:document xmlns:w="${W}" xmlns:r="${R}"><w:body>${body.join("")}<w:sectPr><w:pgSz w:w="${page.width}" w:h="${page.height}"/><w:pgMar w:top="${MARGIN}" w:right="${MARGIN}" w:bottom="${MARGIN}" w:left="${MARGIN}" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const documentRels = `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rIdNumbering" Type="${R}/numbering" Target="numbering.xml"/>${links.map((href, index) => `<Relationship Id="rIdLink${index + 1}" Type="${R}/hyperlink" Target="${xmlText(href)}" TargetMode="External"/>`).join("")}</Relationships>`;
  const encoder = new TextEncoder();
  return zipStored(
    [
      { name: "[Content_Types].xml", data: encoder.encode(CONTENT_TYPES) },
      { name: "_rels/.rels", data: encoder.encode(PACKAGE_RELS) },
      { name: "docProps/core.xml", data: encoder.encode(core(doc.name, modified)) },
      { name: "word/document.xml", data: encoder.encode(document) },
      { name: "word/_rels/document.xml.rels", data: encoder.encode(documentRels) },
      { name: "word/styles.xml", data: encoder.encode(STYLES) },
      { name: "word/numbering.xml", data: encoder.encode(NUMBERING) }
    ],
    modified
  );
}

const CONTENT_TYPES = `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
const PACKAGE_RELS = `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
const core = (name: string, modified: Date) => {
  const stamp = modified.toISOString().replace(/\.\d{3}Z$/, "Z");
  return `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlText(`${name} – Resume`)}</dc:title><dc:creator>${xmlText(name)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${stamp}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${stamp}</dcterms:modified></cp:coreProperties>`;
};
const FONT = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>';
const paragraphStyle = (
  id: string,
  name: string,
  pPr: string,
  rPr: string,
  custom = false,
  extra = ""
) =>
  `<w:style w:type="paragraph"${custom ? ' w:customStyle="1"' : ""} w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>${extra}<w:qFormat/><w:pPr>${pPr}</w:pPr><w:rPr>${rPr}</w:rPr></w:style>`;
const STYLES =
  `${XML}<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr>${FONT}<w:color w:val="1F2623"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
  `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>` +
  paragraphStyle(
    "Title",
    "Title",
    '<w:spacing w:after="40"/>',
    '<w:b/><w:sz w:val="44"/><w:szCs w:val="44"/>'
  ) +
  paragraphStyle(
    "Subtitle",
    "Subtitle",
    '<w:spacing w:after="80"/>',
    '<w:color w:val="8F3A26"/><w:sz w:val="23"/><w:szCs w:val="23"/>'
  ) +
  paragraphStyle(
    "ResumeContact",
    "Resume Contact",
    '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="8" w:color="C9CDC3"/></w:pBdr><w:spacing w:after="200"/>',
    '<w:color w:val="5B625C"/><w:sz w:val="18"/><w:szCs w:val="18"/>',
    true
  ) +
  paragraphStyle(
    "Heading1",
    "heading 1",
    '<w:keepNext/><w:keepLines/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="2" w:color="C9CDC3"/></w:pBdr><w:spacing w:before="280" w:after="100"/><w:outlineLvl w:val="0"/>',
    '<w:b/><w:bCs/><w:caps/><w:spacing w:val="20"/><w:sz w:val="19"/><w:szCs w:val="19"/>',
    false,
    '<w:uiPriority w:val="9"/>'
  ) +
  paragraphStyle(
    "Heading2",
    "heading 2",
    '<w:keepNext/><w:keepLines/><w:spacing w:before="160" w:after="0"/><w:outlineLvl w:val="1"/>',
    '<w:b/><w:bCs/><w:sz w:val="21"/><w:szCs w:val="21"/>',
    false,
    '<w:uiPriority w:val="9"/>'
  ) +
  paragraphStyle(
    "EntrySubtitle",
    "Entry Subtitle",
    '<w:keepNext/><w:spacing w:after="0"/>',
    '<w:color w:val="3F4641"/><w:sz w:val="20"/><w:szCs w:val="20"/>',
    true
  ) +
  paragraphStyle(
    "EntryMeta",
    "Entry Details",
    '<w:keepNext/><w:spacing w:after="40"/>',
    '<w:color w:val="5B625C"/><w:sz w:val="18"/><w:szCs w:val="18"/>',
    true
  ) +
  paragraphStyle(
    "ListBullet",
    "List Bullet",
    '<w:spacing w:after="30"/><w:ind w:left="360" w:hanging="240"/>',
    ""
  ) +
  paragraphStyle(
    "EntryLink",
    "Entry Link",
    '<w:spacing w:after="60"/>',
    '<w:sz w:val="18"/><w:szCs w:val="18"/>',
    true
  ) +
  `<w:style w:type="character" w:customStyle="1" w:styleId="EntryDates"><w:name w:val="Entry Dates"/><w:rPr><w:b w:val="0"/><w:bCs w:val="0"/><w:color w:val="5B625C"/><w:sz w:val="19"/><w:szCs w:val="19"/></w:rPr></w:style>` +
  `<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:rPr><w:color w:val="8F3A26"/><w:u w:val="single"/></w:rPr></w:style>` +
  `</w:styles>`;
const NUMBERING = `${XML}<w:numbering xmlns:w="${W}"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="240"/></w:pPr><w:rPr>${FONT}</w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;
