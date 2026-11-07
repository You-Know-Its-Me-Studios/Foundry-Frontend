import { PDFDocument, PDFString, rgb, type PDFFont } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import latin from "@fontsource/inter/files/inter-latin-400-normal.woff?url";
import latinExtended from "@fontsource/inter/files/inter-latin-ext-400-normal.woff?url";
import greek from "@fontsource/inter/files/inter-greek-400-normal.woff?url";
import cyrillic from "@fontsource/inter/files/inter-cyrillic-400-normal.woff?url";
import vietnamese from "@fontsource/inter/files/inter-vietnamese-400-normal.woff?url";
export type ProfileSection = { id: string; title: string; text: string; url?: string };
export async function downloadProfile(name: string, sections: ProfileSection[], source: string) {
  if (sections.reduce((sum, section) => sum + section.text.length, 0) > 80000) throw new Error("Select fewer fields: a profile PDF supports up to 80,000 text characters.");
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit); pdf.setTitle(`${name} — Professional Profile`); pdf.setAuthor(name); pdf.setSubject("Selected profile information; stated evidence distinctions are retained.");
  const fonts: { font: PDFFont; characters: Set<number> }[] = [];
  for (const url of [latin, latinExtended, greek, cyrillic, vietnamese]) { const response = await fetch(url); if (!response.ok) throw new Error("The profile font could not load. Retry the download."); const font = await pdf.embedFont(await response.arrayBuffer(), { subset: true }); fonts.push({ font, characters: new Set(font.getCharacterSet()) }); }
  let page = pdf.addPage([595, 842]), y = 792;
  const margin = 48, width = 499;
  const findFont = (character: string) => fonts.find(entry => entry.characters.has(character.codePointAt(0)!))?.font;
  const advance = (character: string, size: number) => findFont(character)?.widthOfTextAtSize(character, size) ?? size;
  const next = () => { if (pdf.getPageCount() >= 60) throw new Error("Select fewer fields: this download exceeds 60 pages."); page = pdf.addPage([595, 842]); y = 792; };
  const safeLink = (raw?: string) => { try { const url = new URL(raw || "", window.location.origin); return ["https:", "http:", "mailto:"].includes(url.protocol) ? url.href : undefined; } catch { return undefined; } };
  const glyphs = new Map<string, Awaited<ReturnType<typeof pdf.embedPng>>>();
  const drawLine = async (text: string, size: number, link?: string) => {
    if (y < 65) next(); let x = margin;
    for (const character of text) {
      const font = findFont(character), step = advance(character, size);
      if (font) page.drawText(character, { x, y, size, font, color: rgb(.09, .14, .17) });
      else if (character.trim()) {
        // System font fallback retains characters outside the bundled font's
        // scripts without replacing names or credentials with invented text.
        let image = glyphs.get(character);
        if (!image) { const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64; const context = canvas.getContext("2d"); if (!context) throw new Error("Character rendering is unavailable."); context.font = "48px sans-serif"; context.textBaseline = "alphabetic"; context.fillStyle = "#17242b"; context.fillText(character, 0, 50); image = await pdf.embedPng(canvas.toDataURL("image/png")); glyphs.set(character, image); }
        page.drawImage(image, { x, y: y - size * .23, width: size, height: size });
      }
      x += step;
    }
    const href = safeLink(link);
    if (href && text) page.node.addAnnot(pdf.context.register(pdf.context.obj({ Type: "Annot", Subtype: "Link", Rect: [margin, y - 3, Math.min(547, x), y + size], Border: [0, 0, 0], A: { Type: "Action", S: "URI", URI: PDFString.of(href) } })));
    y -= size + 6;
  };
  const paragraph = async (text: string, size = 10, link?: string) => {
    for (const raw of text.replace(/\r/g, "").split("\n")) {
      let line = "", length = 0;
      for (const word of raw.split(/(\s+)/)) {
        const wordWidth = [...word].reduce((sum, character) => sum + advance(character, size), 0);
        if (line && length + wordWidth > width && word.trim()) { await drawLine(line.trimEnd(), size, link); line = ""; length = 0; }
        if (!line && !word.trim()) continue;
        for (const character of word) { const step = advance(character, size); if (length + step > width && line) { await drawLine(line, size, link); line = ""; length = 0; } line += character; length += step; }
      }
      await drawLine(line, size, link);
    }
  };
  await paragraph(name, 22); await paragraph("Professional Profile", 12); await paragraph(source, 9, source); y -= 12;
  for (const section of sections) { if (y < 120) next(); y -= 6; page.drawLine({ start: { x: margin, y: y + 2 }, end: { x: 547, y: y + 2 }, color: rgb(.31, .56, .64), thickness: 1 }); y -= 18; await paragraph(section.title, 13); await paragraph(section.text, 10); if (section.url) await paragraph(section.url, 9, section.url); y -= 8; }
  for (const [index, current] of pdf.getPages().entries()) current.drawText(`Foundry profile export | ${index + 1} / ${pdf.getPageCount()}`, { x: margin, y: 32, font: fonts[0].font, size: 8, color: rgb(.35, .4, .43) });
  const bytes = await pdf.save(), url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${name.replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 80) || "Professional"}-Profile.pdf`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
