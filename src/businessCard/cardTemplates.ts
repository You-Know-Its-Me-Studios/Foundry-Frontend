import QRCode from "qrcode";
import { displayWebsite, type StarterCardTemplate } from "./CardArt";
import type { RecipientBusinessCard } from "../services/businessCard";

/** Logical canvas size for a standard 3.5" x 2" US business card with 0.125" bleed on all sides (3.75" x 2.25").
 * Exporting with multiplier 1.5 produces an exact 300-DPI 1125 x 675 px print file. */
export const CARD_CANVAS_WIDTH = 750;
export const CARD_CANVAS_HEIGHT = 450;
export const CARD_BLEED_PX = 25; // 0.125"
export const CARD_SAFE_PX = 50; // 0.25" from outer edge (0.125" inside trim)
export const CARD_EXPORT_MULTIPLIER = 1.5;

export interface CardTemplatePreset {
  id: StarterCardTemplate;
  label: string;
  tag: string;
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  fontDisplay: string;
  fontBody: string;
  layout: "classic" | "centered" | "split";
  frame: "none" | "hairline" | "double";
  edgeBar: "none" | "left" | "top";
}

export const STUDIO_TEMPLATE_PRESETS: CardTemplatePreset[] = [
  {
    id: "obsidian-press",
    label: "Obsidian Studio",
    tag: "Dark",
    bg: "#101726",
    surface: "#182238",
    text: "#F4F7FF",
    muted: "#9FB0D1",
    accent: "#6C82FF",
    fontDisplay: "IBM Plex Sans Condensed",
    fontBody: "IBM Plex Sans",
    layout: "classic",
    frame: "hairline",
    edgeBar: "left"
  },
  {
    id: "porcelain-emboss",
    label: "Porcelain Minimal",
    tag: "Light",
    bg: "#F7F5F0",
    surface: "#ECE7DD",
    text: "#171A21",
    muted: "#5A6270",
    accent: "#8F6F3F",
    fontDisplay: "Georgia",
    fontBody: "IBM Plex Sans",
    layout: "centered",
    frame: "double",
    edgeBar: "none"
  },
  {
    id: "midnight-foil",
    label: "Midnight Gold",
    tag: "Gold",
    bg: "#0B0F1A",
    surface: "#151D30",
    text: "#FBF7EC",
    muted: "#B8B09E",
    accent: "#DFB864",
    fontDisplay: "Georgia",
    fontBody: "IBM Plex Sans",
    layout: "centered",
    frame: "hairline",
    edgeBar: "top"
  },
  {
    id: "frosted-glass",
    label: "Studio Slate",
    tag: "Split",
    bg: "#1A2232",
    surface: "#232E44",
    text: "#F2F6FC",
    muted: "#A4B2CC",
    accent: "#38BDF8",
    fontDisplay: "IBM Plex Sans",
    fontBody: "IBM Plex Sans",
    layout: "split",
    frame: "none",
    edgeBar: "left"
  },
  {
    id: "brushed-titanium",
    label: "Brushed Titanium",
    tag: "Mono",
    bg: "#E6EAF0",
    surface: "#D8DFE8",
    text: "#14181F",
    muted: "#4F5A6B",
    accent: "#2563EB",
    fontDisplay: "IBM Plex Mono",
    fontBody: "IBM Plex Mono",
    layout: "classic",
    frame: "hairline",
    edgeBar: "top"
  },
  {
    id: "carbon-gold",
    label: "Carbon Matte",
    tag: "Bold",
    bg: "#111215",
    surface: "#1B1D22",
    text: "#FAFAFA",
    muted: "#A1A6B3",
    accent: "#E5B95C",
    fontDisplay: "IBM Plex Sans Condensed",
    fontBody: "IBM Plex Sans",
    layout: "classic",
    frame: "double",
    edgeBar: "left"
  }
];

export const STUDIO_FONTS = [
  "IBM Plex Sans",
  "IBM Plex Sans Condensed",
  "IBM Plex Mono",
  "Georgia",
  "Inter"
] as const;

export function getPreset(id: string | undefined): CardTemplatePreset {
  return STUDIO_TEMPLATE_PRESETS.find((item) => item.id === id) ?? STUDIO_TEMPLATE_PRESETS[0];
}

export async function generateQrDataUrl(url: string, darkColor: string, lightColor: string): Promise<string> {
  return QRCode.toDataURL(url, {
    width: 360,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: darkColor,
      light: lightColor
    }
  });
}

function contactLines(card: RecipientBusinessCard): string[] {
  const lines: string[] = [];
  if (card.email) lines.push(card.email);
  if (card.phone) lines.push(card.phone);
  if (card.website) lines.push(displayWebsite(card.website));
  return lines;
}

/** Builds a clean Fabric.js v7 serialized front-side JSON object from a starter preset and card details. */
export function buildFrontTemplateJson(preset: CardTemplatePreset, card: RecipientBusinessCard): Record<string, unknown> {
  const objects: Record<string, unknown>[] = [];
  const nameText = card.name.trim() || "Your Name";
  const roleText = [card.title?.trim(), card.company?.trim()].filter(Boolean).join(" · ");
  const lines = contactLines(card);

  if (preset.edgeBar === "left") {
    objects.push({
      type: "Rect",
      left: 0,
      top: 0,
      width: 36,
      height: CARD_CANVAS_HEIGHT,
      fill: preset.accent,
      selectable: true
    });
  } else if (preset.edgeBar === "top") {
    objects.push({
      type: "Rect",
      left: 0,
      top: 0,
      width: CARD_CANVAS_WIDTH,
      height: 32,
      fill: preset.accent,
      selectable: true
    });
  }

  if (preset.frame === "hairline" || preset.frame === "double") {
    objects.push({
      type: "Rect",
      left: 42,
      top: 42,
      width: CARD_CANVAS_WIDTH - 84,
      height: CARD_CANVAS_HEIGHT - 84,
      fill: "transparent",
      stroke: preset.accent,
      strokeWidth: 1.5,
      opacity: 0.45,
      rx: 6,
      ry: 6
    });
  }
  if (preset.frame === "double") {
    objects.push({
      type: "Rect",
      left: 50,
      top: 50,
      width: CARD_CANVAS_WIDTH - 100,
      height: CARD_CANVAS_HEIGHT - 100,
      fill: "transparent",
      stroke: preset.text,
      strokeWidth: 1,
      opacity: 0.22,
      rx: 4,
      ry: 4
    });
  }

  if (preset.layout === "centered") {
    objects.push({
      type: "Textbox",
      left: 95,
      top: 112,
      width: 560,
      text: nameText,
      fontFamily: preset.fontDisplay,
      fontSize: 44,
      fontWeight: "700",
      fill: preset.text,
      textAlign: "center"
    });
    if (roleText) {
      objects.push({
        type: "Textbox",
        left: 105,
        top: 172,
        width: 540,
        text: roleText.toUpperCase(),
        fontFamily: preset.fontBody,
        fontSize: 16,
        fontWeight: "600",
        charSpacing: 110,
        fill: preset.accent,
        textAlign: "center"
      });
    }
    objects.push({
      type: "Rect",
      left: 315,
      top: 218,
      width: 120,
      height: 2,
      fill: preset.accent,
      opacity: 0.85
    });
    if (lines.length > 0) {
      objects.push({
        type: "Textbox",
        left: 115,
        top: 244,
        width: 520,
        text: lines.join("\n"),
        fontFamily: preset.fontBody,
        fontSize: 18,
        lineHeight: 1.5,
        fill: preset.muted,
        textAlign: "center"
      });
    }
  } else if (preset.layout === "split") {
    objects.push({
      type: "Rect",
      left: 374,
      top: 72,
      width: 2,
      height: 306,
      fill: preset.accent,
      opacity: 0.55
    });
    objects.push({
      type: "Textbox",
      left: 72,
      top: 144,
      width: 280,
      text: nameText,
      fontFamily: preset.fontDisplay,
      fontSize: 38,
      fontWeight: "700",
      fill: preset.text,
      textAlign: "left"
    });
    if (roleText) {
      objects.push({
        type: "Textbox",
        left: 72,
        top: 204,
        width: 280,
        text: roleText,
        fontFamily: preset.fontBody,
        fontSize: 16,
        fontWeight: "500",
        fill: preset.accent,
        textAlign: "left"
      });
    }
    if (lines.length > 0) {
      objects.push({
        type: "Textbox",
        left: 404,
        top: 164,
        width: 286,
        text: lines.join("\n"),
        fontFamily: preset.fontBody,
        fontSize: 17,
        lineHeight: 1.65,
        fill: preset.muted,
        textAlign: "left"
      });
    }
  } else {
    const leftX = preset.edgeBar === "left" ? 76 : 64;
    objects.push({
      type: "Textbox",
      left: leftX,
      top: 84,
      width: 580,
      text: nameText,
      fontFamily: preset.fontDisplay,
      fontSize: 44,
      fontWeight: "700",
      fill: preset.text,
      textAlign: "left"
    });
    if (roleText) {
      objects.push({
        type: "Textbox",
        left: leftX,
        top: 144,
        width: 560,
        text: roleText.toUpperCase(),
        fontFamily: preset.fontBody,
        fontSize: 16,
        fontWeight: "600",
        charSpacing: 100,
        fill: preset.accent,
        textAlign: "left"
      });
    }
    objects.push({
      type: "Rect",
      left: leftX,
      top: 192,
      width: 96,
      height: 3,
      fill: preset.accent
    });
    if (lines.length > 0) {
      objects.push({
        type: "Textbox",
        left: leftX,
        top: 244,
        width: 560,
        text: lines.join("\n"),
        fontFamily: preset.fontBody,
        fontSize: 18,
        lineHeight: 1.55,
        fill: preset.muted,
        textAlign: "left"
      });
    }
  }

  return {
    version: "7.0.0",
    background: preset.bg,
    objects: objects.map((obj) => ({ originX: "left", originY: "top", ...obj }))
  };
}

/** Builds a clean Fabric.js v7 serialized back-side JSON object with a scannable QR code and caption. */
export async function buildBackTemplateJson(
  preset: CardTemplatePreset,
  card: RecipientBusinessCard,
  shareUrl: string | null
): Promise<Record<string, unknown>> {
  const objects: Record<string, unknown>[] = [];
  const qrTarget = shareUrl || card.website || "https://joinfoundry.xyz";
  const qrDataUrl = await generateQrDataUrl(qrTarget, "#0D111A", "#FFFFFF");

  if (preset.frame !== "none") {
    objects.push({
      type: "Rect",
      left: 42,
      top: 42,
      width: CARD_CANVAS_WIDTH - 84,
      height: CARD_CANVAS_HEIGHT - 84,
      fill: "transparent",
      stroke: preset.accent,
      strokeWidth: 1.5,
      opacity: 0.4,
      rx: 6,
      ry: 6
    });
  }

  // White quiet-zone backing behind QR code so scanners read reliably on dark stocks.
  objects.push({
    type: "Rect",
    left: 287,
    top: 86,
    width: 176,
    height: 176,
    fill: "#FFFFFF",
    rx: 10,
    ry: 10
  });

  objects.push({
    type: "Image",
    src: qrDataUrl,
    left: 297,
    top: 96,
    width: 360,
    height: 360,
    scaleX: 156 / 360,
    scaleY: 156 / 360
  });

  objects.push({
    type: "Textbox",
    left: 115,
    top: 284,
    width: 520,
    text: card.name.trim() || "Your Name",
    fontFamily: preset.fontDisplay,
    fontSize: 24,
    fontWeight: "700",
    fill: preset.text,
    textAlign: "center"
  });

  objects.push({
    type: "Textbox",
    left: 115,
    top: 320,
    width: 520,
    text: shareUrl ? "Scan to save contact & view portfolio" : card.website ? displayWebsite(card.website) : "Scan to connect",
    fontFamily: preset.fontBody,
    fontSize: 15,
    fill: preset.muted,
    textAlign: "center"
  });

  return {
    version: "7.0.0",
    background: preset.bg,
    objects: objects.map((obj) => ({ originX: "left", originY: "top", ...obj }))
  };
}
