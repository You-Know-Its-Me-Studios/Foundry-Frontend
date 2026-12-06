import {
  buildCardArtInnerMarkup,
  displayWebsite,
  extractInitials,
  isLightHex,
  mixHex,
  normalizeCardTemplate,
  resolveCardDesign,
  type CardFont,
  type CardTemplate,
  type CustomCardDesign,
  type PublicCustomCardDesign
} from "./CardArt";
import type { CardFaceDetails } from "./BusinessCardFace";

function escXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function toDataUrl(url: string, credentials: RequestCredentials): Promise<string | undefined> {
  try {
    const response = await fetch(url, { credentials });
    if (!response.ok) return undefined;
    const blob = await response.blob();
    return await new Promise<string | undefined>(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

function fontsFor(font: CardFont) {
  const mono = "'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";
  if (font === "editorial") {
    return {
      display: "Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Times New Roman', serif",
      body: "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
      mono
    };
  }
  if (font === "mono") {
    return { display: mono, body: mono, mono };
  }
  return {
    display: "'IBM Plex Sans Condensed', 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
    body: "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
    mono
  };
}

/** Builds a self-contained 700x400 SVG document with both tactile artwork and vector text,
 * ready to rasterize at 2100x1200 (300 DPI for a standard 3.5" x 2" print business card). */
export function buildExportSvgDocument(params: {
  template: CardTemplate;
  details: CardFaceDetails;
  custom?: PublicCustomCardDesign | CustomCardDesign;
  logoDataUrl?: string;
}): string {
  const tpl = normalizeCardTemplate(params.template);
  const design = resolveCardDesign(tpl, params.custom);
  const initials = extractInitials(params.details.name);
  const bgMid = mixHex(design.bgStart, design.bgEnd, 0.5);
  const light = isLightHex(bgMid);
  const muted = mixHex(design.textColor, bgMid, light ? 0.34 : 0.32);
  const accentBright = mixHex(design.accentColor, "#FFFFFF", 0.42);
  const fonts = fontsFor(design.font);

  const artMarkup = buildCardArtInnerMarkup({
    template: tpl,
    custom: design,
    initials,
    logoHref: params.logoDataUrl,
    uid: "exp"
  });

  const isCentered = design.layout === "centered";
  const hasTopCenterMark = isCentered && design.markMode !== "none";
  const leftX = design.edgeStripe === "left" ? 64 : 53;
  const x = isCentered ? 350 : leftX;
  const anchor = isCentered ? "middle" : "start";
  const maxWidth = isCentered ? 590 : design.layout === "split" ? 395 : 430;

  const nameText = params.details.name.trim() || "Your Name";
  const baseNameSize = design.font === "mono" ? 42 : isCentered ? 46 : 50;
  const nameSize = Math.max(24, Math.min(baseNameSize, Math.round((maxWidth / Math.max(8, nameText.length * 0.56)) * 1)));
  const nameY = hasTopCenterMark ? 186 : design.edgeStripe === "top" ? 96 : 88;
  const roleY = nameY + 30;
  const companyY = params.details.title ? roleY + 26 : nameY + 28;
  const dividerY = (params.details.company ? companyY : params.details.title ? roleY : nameY) + 18;

  const rows: { kind: "email" | "phone" | "website"; value: string; color: string; font: string }[] = [];
  if (params.details.email) rows.push({ kind: "email", value: params.details.email, color: design.textColor, font: fonts.body });
  if (params.details.phone) rows.push({ kind: "phone", value: params.details.phone, color: muted, font: fonts.body });
  if (params.details.website) {
    rows.push({
      kind: "website",
      value: displayWebsite(params.details.website),
      color: design.finish === "frosted-glass" ? accentBright : design.accentColor,
      font: fonts.mono
    });
  }

  const longestRow = rows.reduce((max, row) => Math.max(max, row.value.length), 0);
  const rowFontSize = Math.max(13, Math.min(20, Math.round((maxWidth + 45) / Math.max(14, longestRow * 0.58))));
  const rowGap = 28;
  const bottomY = isCentered ? 352 : 346;
  const firstRowY = bottomY - (rows.length - 1) * rowGap;

  const iconPath = (kind: "email" | "phone" | "website") => {
    if (kind === "email") return `<rect x="2.5" y="4.5" width="15" height="11" rx="2"/><path d="M3.2 5.6 L10 10.8 L16.8 5.6"/>`;
    if (kind === "phone") return `<path d="M5.4 3.6 H8.2 L9.4 6.8 L7.6 8.1 C8.5 10.0 10.0 11.5 11.9 12.4 L13.2 10.6 L16.4 11.8 V14.6 C16.4 15.6 15.6 16.4 14.6 16.4 C8.5 16.0 4.0 11.5 3.6 5.4 C3.6 4.4 4.4 3.6 5.4 3.6 Z"/>`;
    return `<circle cx="10" cy="10" r="7.2"/><path d="M2.8 10 H17.2 M10 2.8 C12.2 5.0 12.2 15.0 10 17.2 C7.8 15.0 7.8 5.0 10 2.8 Z"/>`;
  };

  const nameFill = design.finish === "metallic-foil" ? "url(#exp-accent)" : design.textColor;
  const roleFill = design.finish === "frosted-glass" ? accentBright : design.accentColor;

  const contactMarkup = rows
    .map((row, index) => {
      const ry = firstRowY + index * rowGap;
      if (isCentered) {
        return `<text x="350" y="${ry}" text-anchor="middle" font-family="${row.font}" font-size="${rowFontSize}" fill="${row.color}">${escXml(row.value)}</text>`;
      }
      return `
        <g transform="translate(${leftX}, ${ry - 15})" fill="none" stroke="${row.color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.8">
          ${iconPath(row.kind)}
        </g>
        <text x="${leftX + 27}" y="${ry}" font-family="${row.font}" font-size="${rowFontSize}" fill="${row.color}">${escXml(row.value)}</text>`;
    })
    .join("");

  const dividerMarkup =
    params.details.title || params.details.company || rows.length > 0
      ? isCentered
        ? `<rect x="275" y="${dividerY}" width="150" height="2" rx="1" fill="${design.accentColor}" opacity="0.72"/>`
        : `<rect x="${leftX}" y="${dividerY}" width="112" height="2" rx="1" fill="${design.accentColor}" opacity="0.85"/>`
      : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="2100" height="1200" viewBox="0 0 700 400">
  <defs>
    <clipPath id="exp-card-clip">
      <rect width="700" height="400" rx="22"/>
    </clipPath>
  </defs>
  <g clip-path="url(#exp-card-clip)">
    ${artMarkup}
    <text x="${x}" y="${nameY}" text-anchor="${anchor}" font-family="${fonts.display}" font-size="${nameSize}" font-weight="700" letter-spacing="-0.6" fill="${nameFill}">${escXml(nameText)}</text>
    ${params.details.title ? `<text x="${x}" y="${roleY}" text-anchor="${anchor}" font-family="${fonts.body}" font-size="19" font-weight="600" letter-spacing="2.8" fill="${roleFill}">${escXml(params.details.title.toUpperCase())}</text>` : ""}
    ${params.details.company ? `<text x="${x}" y="${companyY}" text-anchor="${anchor}" font-family="${fonts.body}" font-size="21" font-weight="400" fill="${muted}">${escXml(params.details.company)}</text>` : ""}
    ${dividerMarkup}
    ${contactMarkup}
  </g>
</svg>`;
}

export function cardPngFileName(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "business-card"}-300dpi.png`;
}

/** Renders the card face at 2100x1200 (300 DPI for 3.5" x 2" print) and triggers a PNG download. */
export async function exportBusinessCardPng(params: {
  template: CardTemplate;
  details: CardFaceDetails;
  custom?: PublicCustomCardDesign | CustomCardDesign;
  logoUrl?: string;
  logoCredentials?: RequestCredentials;
}): Promise<void> {
  const logoDataUrl = params.logoUrl ? await toDataUrl(params.logoUrl, params.logoCredentials ?? "include") : undefined;
  const svg = buildExportSvgDocument({
    template: params.template,
    details: params.details,
    custom: params.custom,
    logoDataUrl
  });

  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not render card image."));
      img.src = svgUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 2100;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas export is unavailable in this browser.");
    ctx.drawImage(image, 0, 0, 2100, 1200);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("Could not encode PNG."))), "image/png");
    });
    const downloadUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = cardPngFileName(params.details.name);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1500);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
