import {
  PDFDocument,
  PDFString,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setCharacterSpacing,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB
} from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { ResumeDocument, ResumeEntry, ResumePaper } from "./model";

/** One script subset of the bundled typeface, in fallback order. */
export interface ResumeFontFace {
  regular: Uint8Array;
  bold: Uint8Array;
}
/** Draws characters that no bundled face covers (for example CJK names) with the device's system fonts. */
export interface ResumeRasterText {
  measure(text: string, size: number, bold: boolean): number;
  draw(
    text: string,
    size: number,
    bold: boolean,
    color: string
  ): { png: string | Uint8Array; width: number; height: number; descent: number };
}
export interface ResumePdfOptions {
  faces: ResumeFontFace[];
  paper: ResumePaper;
  raster?: ResumeRasterText;
  maxPages?: number;
}
export type ResumeLineKind =
  | "name"
  | "headline"
  | "contact"
  | "rule"
  | "heading"
  | "title"
  | "subtitle"
  | "meta"
  | "body"
  | "bullet"
  | "detail"
  | "link";
export interface ResumePdfPage {
  lines: { kind: ResumeLineKind; text: string }[];
}
export interface ResumePdfResult {
  bytes: Uint8Array;
  pages: ResumePdfPage[];
}

const PAPER: Record<ResumePaper, [number, number]> = { letter: [612, 792], a4: [595.28, 841.89] };
const MARGIN = 54,
  FOOTER_Y = 28;
const INK = rgb(0.122, 0.149, 0.137),
  SOFT = rgb(0.247, 0.275, 0.255),
  MUTED = rgb(0.357, 0.384, 0.361),
  ACCENT = rgb(0.561, 0.227, 0.149),
  RULE = rgb(0.788, 0.804, 0.765);
const HEX = new Map<RGB, string>([
  [INK, "#1F2623"],
  [SOFT, "#3F4641"],
  [MUTED, "#5B625C"],
  [ACCENT, "#8F3A26"]
]);

interface Style {
  size: number;
  bold: boolean;
  color: RGB;
  tracking?: number;
}
const S = {
  name: { size: 22, bold: true, color: INK },
  headline: { size: 11.5, bold: false, color: ACCENT },
  contact: { size: 9, bold: false, color: MUTED },
  contactLink: { size: 9, bold: false, color: ACCENT },
  heading: { size: 9.5, bold: true, color: INK, tracking: 1.1 },
  title: { size: 10.5, bold: true, color: INK },
  dates: { size: 9.5, bold: false, color: MUTED },
  subtitle: { size: 10, bold: false, color: SOFT },
  meta: { size: 9, bold: false, color: MUTED },
  body: { size: 10, bold: false, color: INK },
  label: { size: 9.5, bold: true, color: INK },
  detail: { size: 9.5, bold: false, color: INK },
  link: { size: 9, bold: false, color: ACCENT },
  footer: { size: 8, bold: false, color: MUTED }
} satisfies Record<string, Style>;

interface Piece {
  text: string;
  style: Style;
  href?: string;
}
interface Run extends Piece {
  x: number;
  width: number;
}
interface Line {
  kind: ResumeLineKind;
  height: number;
  before: number;
  keep: boolean;
  runs: Run[];
  rule?: number;
}

type Face = { font: PDFFont; chars: Set<number> };
type Segment = { text: string; font?: PDFFont; width: number };

export async function renderResumePdf(
  doc: ResumeDocument,
  options: ResumePdfOptions
): Promise<ResumePdfResult> {
  if (!options.faces.length)
    throw new Error("The resume font is unavailable. Reload the page and try again.");
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`${doc.name} – Resume`);
  pdf.setAuthor(doc.name);
  pdf.setCreator("Foundry");
  pdf.setProducer("Foundry");
  const [pageWidth, pageHeight] = PAPER[options.paper];
  const left = MARGIN,
    width = pageWidth - MARGIN * 2,
    top = pageHeight - MARGIN,
    bottom = MARGIN;

  // Embed only the script subsets this document needs; Latin is always present.
  const needed = new Set<number>();
  for (const character of JSON.stringify(doc) + "Page 0123456789 of ·")
    needed.add(character.codePointAt(0)!);
  const chains: Record<"regular" | "bold", Face[]> = { regular: [], bold: [] };
  for (const weight of ["regular", "bold"] as const) {
    const covered = new Set<number>();
    for (const [index, face] of options.faces.entries()) {
      const chars = new Set(fontkit.create(face[weight]).characterSet);
      if (index > 0 && ![...needed].some(code => !covered.has(code) && chars.has(code))) continue;
      chains[weight].push({ font: await pdf.embedFont(face[weight], { subset: true }), chars });
      chars.forEach(code => covered.add(code));
    }
  }

  const segmentCache = new Map<string, Segment[]>();
  const segments = (text: string, style: Style): Segment[] => {
    const key = `${style.size}|${style.bold}|${style.tracking || 0}|${text}`;
    const cached = segmentCache.get(key);
    if (cached) return cached;
    const chain = chains[style.bold ? "bold" : "regular"],
      parts: { text: string; font?: PDFFont }[] = [];
    for (const character of text) {
      const font = chain.find(face => face.chars.has(character.codePointAt(0)!))?.font;
      const last = parts.at(-1);
      if (last && last.font === font) last.text += character;
      else parts.push({ text: character, font });
    }
    const measured = parts.map(part => {
      if (!part.font && !options.raster)
        throw new Error(
          "Some characters in your profile cannot be drawn in a PDF on this device. Download the Word document instead."
        );
      const glyphs = part.font
        ? part.font.widthOfTextAtSize(part.text, style.size)
        : options.raster!.measure(part.text, style.size, style.bold);
      return { ...part, width: glyphs + (style.tracking || 0) * [...part.text].length };
    });
    segmentCache.set(key, measured);
    return measured;
  };
  const measure = (text: string, style: Style) =>
    segments(text, style).reduce((sum, part) => sum + part.width, 0);

  /**
   * Greedy word wrap that keeps styled pieces and links, breaking long words
   * (URLs) by character. Only ordinary spaces break; no-break spaces hold.
   */
  const wrap = (pieces: Piece[], available: number): Run[][] => {
    const lines: Run[][] = [];
    let line: Run[] = [],
      x = 0,
      space: Piece | undefined;
    const add = (piece: Piece, pieceWidth: number) => {
      const last = line.at(-1);
      if (last && last.style === piece.style && last.href === piece.href) {
        last.text += piece.text;
        last.width += pieceWidth;
      } else line.push({ ...piece, x, width: pieceWidth });
      x += pieceWidth;
    };
    const flush = () => {
      if (line.length) lines.push(line);
      line = [];
      x = 0;
      space = undefined;
    };
    for (const piece of pieces)
      for (const token of piece.text.split(/( +)/)) {
        if (!token) continue;
        if (/^ +$/.test(token)) {
          if (line.length) space = { ...piece, text: " " };
          continue;
        }
        const tokenWidth = measure(token, piece.style),
          spaceWidth = space ? measure(" ", space.style) : 0;
        if (line.length && x + spaceWidth + tokenWidth > available) flush();
        if (space && line.length) add(space, spaceWidth);
        space = undefined;
        if (x + tokenWidth <= available) {
          add({ ...piece, text: token }, tokenWidth);
          continue;
        }
        for (const character of token) {
          const characterWidth = measure(character, piece.style);
          if (line.length && x + characterWidth > available) flush();
          add({ ...piece, text: character }, characterWidth);
        }
      }
    flush();
    return lines;
  };

  const lines: Line[] = [];
  const push = (kind: ResumeLineKind, runs: Run[], height: number, before: number, keep = false) =>
    lines.push({ kind, runs, height, before, keep });
  /** Adds wrapped text; the last two lines stay together so a paragraph never ends with a lone line on a new page. */
  const text = (
    kind: ResumeLineKind,
    pieces: Piece[],
    height: number,
    before: number,
    options: { indent?: number; keepFirst?: boolean; keepAll?: boolean; marker?: Piece } = {}
  ) => {
    const indent = options.indent || 0,
      wrapped = wrap(pieces, width - indent);
    wrapped.forEach((runs, index) => {
      const shifted = runs.map(run => ({ ...run, x: run.x + indent }));
      if (index === 0 && options.marker)
        shifted.unshift({
          ...options.marker,
          x: 3,
          width: measure(options.marker.text, options.marker.style)
        });
      const keep =
        !!options.keepAll ||
        (index < wrapped.length - 1 &&
          (index === wrapped.length - 2 || (index === 0 && !!options.keepFirst)));
      push(kind, shifted, height, index === 0 ? before : 0, keep);
    });
  };
  const rule = (before: number, keep: boolean, thickness: number) =>
    lines.push({ kind: "rule", runs: [], height: 1, before, keep, rule: thickness });

  text("name", [{ text: doc.name, style: S.name }], 26, 0, { keepAll: true });
  if (doc.headline)
    text("headline", [{ text: doc.headline, style: S.headline }], 15, 3, { keepAll: true });
  if (doc.contact.length) {
    const pieces: Piece[] = [];
    doc.contact.forEach((item, index) => {
      if (index) pieces.push({ text: " · ", style: S.contact });
      // Non-breaking spaces keep each contact item whole when the line wraps.
      pieces.push({ text: item.text.replace(/ /g, " "), style: S.contactLink, href: item.href });
    });
    text("contact", pieces, 12, 6, { keepAll: true });
  }
  rule(10, false, 0.9);

  const entry = (item: ResumeEntry, first: boolean) => {
    const dates = item.dates ? { text: item.dates, style: S.dates } : undefined,
      datesWidth = dates ? measure(dates.text, dates.style) : 0;
    const titleLines = wrap(
      [{ text: item.title, style: S.title }],
      width - (dates ? datesWidth + 14 : 0)
    );
    titleLines.forEach((runs, index) =>
      push(
        "title",
        index === 0 && dates
          ? [...runs, { ...dates, x: width - datesWidth, width: datesWidth }]
          : runs,
        14,
        index === 0 ? (first ? 6 : 10) : 0,
        true
      )
    );
    if (item.subtitle)
      text("subtitle", [{ text: item.subtitle, style: S.subtitle }], 13, 0, { keepAll: true });
    if (item.meta) text("meta", [{ text: item.meta, style: S.meta }], 12, 1, { keepAll: true });
    const headerEnd = lines.length;
    for (const paragraph of item.paragraphs)
      text("body", [{ text: paragraph, style: S.body }], 13.5, 3);
    for (const bullet of item.bullets)
      text("bullet", [{ text: bullet, style: S.body }], 13.5, 2, {
        indent: 13,
        marker: { text: "•", style: S.body }
      });
    for (const detail of item.details)
      text(
        "detail",
        [
          { text: `${detail.label}: `, style: S.label },
          { text: detail.text, style: S.detail }
        ],
        13,
        2
      );
    if (item.link)
      text("link", [{ text: item.link.text, style: S.link, href: item.link.href }], 12, 2);
    // Keep the entry heading with at least two lines of its content.
    if (lines.length === headerEnd) lines[headerEnd - 1].keep = false;
    else if (lines.length - headerEnd > 1) lines[headerEnd].keep = true;
  };
  for (const section of doc.sections) {
    push(
      "heading",
      wrap([{ text: section.title.toUpperCase(), style: S.heading }], width)[0],
      12,
      16,
      true
    );
    rule(3, true, 0.6);
    const contentStart = lines.length;
    section.paragraphs.forEach((paragraph, index) =>
      text("body", [{ text: paragraph, style: S.body }], 13.5, index === 0 ? 6 : 4, {
        keepFirst: true
      })
    );
    section.groups.forEach((group, index) =>
      text(
        "detail",
        [
          { text: `${group.label}: `, style: S.label },
          { text: group.items.join(", "), style: S.detail }
        ],
        13.5,
        index === 0 && !section.paragraphs.length ? 6 : 3,
        { keepFirst: true }
      )
    );
    section.entries.forEach((item, index) =>
      entry(item, index === 0 && contentStart === lines.length)
    );
  }

  // Paginate: a chain of kept lines moves to the next page together unless it is taller than a page.
  const pages: { line: Line; top: number }[][] = [[]];
  let y = top;
  const nextPage = () => {
    if (pages.length >= (options.maxPages ?? 30))
      throw new Error(
        `This resume is longer than ${options.maxPages ?? 30} pages. Turn off some sections or items and try again.`
      );
    pages.push([]);
    y = top;
  };
  lines.forEach((line, index) => {
    if (pages.at(-1)!.length && (index === 0 || !lines[index - 1].keep)) {
      let height = line.before + line.height,
        next = index;
      while (lines[next].keep && next + 1 < lines.length) {
        next++;
        height += lines[next].before + lines[next].height;
      }
      if (y - height < bottom && height <= top - bottom) nextPage();
    }
    let gap = pages.at(-1)!.length ? line.before : 0;
    if (y - gap - line.height < bottom) {
      nextPage();
      gap = 0;
    }
    y -= gap;
    pages.at(-1)!.push({ line, top: y });
    y -= line.height;
  });

  const images = new Map<
    string,
    Promise<{ image: PDFImage; width: number; height: number; descent: number }>
  >();
  // pdf-lib adds a font resource entry on every font change, so switch only when needed.
  const pageFonts = new Map<PDFPage, PDFFont>();
  const drawRun = async (page: PDFPage, run: Run, baseline: number) => {
    let x = left + run.x;
    const start = x,
      tracking = run.style.tracking || 0;
    for (const part of segments(run.text, run.style)) {
      if (part.font) {
        if (pageFonts.get(page) !== part.font) {
          page.setFont(part.font);
          pageFonts.set(page, part.font);
        }
        if (tracking) page.pushOperators(pushGraphicsState(), setCharacterSpacing(tracking));
        page.drawText(part.text, { x, y: baseline, size: run.style.size, color: run.style.color });
        if (tracking) page.pushOperators(popGraphicsState());
      } else if (part.text.trim()) {
        const color = HEX.get(run.style.color) || "#1F2623",
          key = `${run.style.size}|${run.style.bold}|${color}|${part.text}`;
        if (!images.has(key)) {
          const glyphs = options.raster!.draw(part.text, run.style.size, run.style.bold, color);
          images.set(
            key,
            pdf.embedPng(glyphs.png).then(image => ({ ...glyphs, image }))
          );
        }
        const glyphs = await images.get(key)!;
        page.drawImage(glyphs.image, {
          x,
          y: baseline - glyphs.descent,
          width: glyphs.width,
          height: glyphs.height
        });
      }
      x += part.width;
    }
    if (run.href)
      page.node.addAnnot(
        pdf.context.register(
          pdf.context.obj({
            Type: "Annot",
            Subtype: "Link",
            Rect: [start, baseline - run.style.size * 0.28, x, baseline + run.style.size * 0.85],
            Border: [0, 0, 0],
            A: { Type: "Action", S: "URI", URI: PDFString.of(run.href) }
          })
        )
      );
  };
  for (const [number, placed] of pages.entries()) {
    const page = pdf.addPage([pageWidth, pageHeight]);
    for (const { line, top: lineTop } of placed) {
      if (line.rule) {
        page.drawLine({
          start: { x: left, y: lineTop - 0.5 },
          end: { x: left + width, y: lineTop - 0.5 },
          thickness: line.rule,
          color: RULE
        });
        continue;
      }
      const size = Math.max(...line.runs.map(run => run.style.size));
      const baseline = lineTop - line.height / 2 - size * 0.36;
      for (const run of line.runs) await drawRun(page, run, baseline);
    }
    if (pages.length > 1) {
      const footer = `${doc.name} · Page ${number + 1} of ${pages.length}`;
      await drawRun(
        page,
        {
          text: footer,
          style: S.footer,
          x: width - measure(footer, S.footer),
          width: measure(footer, S.footer)
        },
        FOOTER_Y
      );
    }
  }
  return {
    bytes: await pdf.save(),
    pages: pages.map(placed => ({
      lines: placed.map(({ line }) => ({
        kind: line.kind,
        text: line.runs
          .map(run => run.text)
          .join("")
          .replace(/ /g, " ")
      }))
    }))
  };
}
