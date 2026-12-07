import QRCode from "qrcode";
import { displayWebsite, type StarterCardTemplate } from "./CardArt";
import type { RecipientBusinessCard } from "../services/businessCard";

export type CardOrientation = "horizontal" | "vertical";
export type StudioTemplateId = "blank" | StarterCardTemplate;

/** Standard US 3.5" x 2" business card with 0.125" bleed on all sides (3.75" x 2.25").
 * Exporting with multiplier 1.5 produces an exact 300-DPI 1125 x 675 (or 675 x 1125) print file. */
export const CARD_CANVAS_WIDTH = 750;
export const CARD_CANVAS_HEIGHT = 450;
export const CARD_BLEED_PX = 25; // 0.125"
export const CARD_SAFE_PX = 50; // 0.25" from outer edge (0.125" inside trim)
export const CARD_EXPORT_MULTIPLIER = 1.5;

export function cardDimensions(orientation: CardOrientation): { width: number; height: number } {
  return orientation === "vertical"
    ? { width: CARD_CANVAS_HEIGHT, height: CARD_CANVAS_WIDTH }
    : { width: CARD_CANVAS_WIDTH, height: CARD_CANVAS_HEIGHT };
}

export interface CardTemplatePreset {
  id: StudioTemplateId;
  label: string;
  tag: string;
  bg: string;
  bgEnd?: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  fontDisplay: string;
  fontBody: string;
  layout: "blank" | "classic" | "centered" | "split";
  frame: "none" | "hairline" | "double";
  edgeBar: "none" | "left" | "top";
}

export const STUDIO_TEMPLATE_PRESETS: CardTemplatePreset[] = [
  {
    id: "blank",
    label: "Blank Canvas",
    tag: "Fresh",
    bg: "#FFFFFF",
    surface: "#F3F4F6",
    text: "#111827",
    muted: "#4B5563",
    accent: "#4F46E5",
    fontDisplay: "IBM Plex Sans",
    fontBody: "IBM Plex Sans",
    layout: "blank",
    frame: "none",
    edgeBar: "none"
  },
  {
    id: "obsidian-press",
    label: "Obsidian Studio",
    tag: "Dark",
    bg: "#101726",
    bgEnd: "#080C16",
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
    bgEnd: "#EFECE4",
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
    bgEnd: "#161E31",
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
    bgEnd: "#111827",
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
    bgEnd: "#D6DCE5",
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
    bgEnd: "#1C1E24",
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
  "Inter",
  "Georgia",
  "Palatino Linotype",
  "Trebuchet MS",
  "Courier New"
] as const;

export const GRADIENT_PRESETS: Array<{ label: string; start: string; end: string; angle: number }> = [
  { label: "Obsidian Indigo", start: "#101726", end: "#1D2645", angle: 135 },
  { label: "Midnight Gold", start: "#0B0E17", end: "#251E12", angle: 135 },
  { label: "Emerald Ink", start: "#0B1D1A", end: "#13352D", angle: 135 },
  { label: "Porcelain", start: "#FAF8F4", end: "#EAE4D8", angle: 160 },
  { label: "Titanium", start: "#EEF1F5", end: "#CFD7E3", angle: 135 },
  { label: "Crimson Velvet", start: "#1B0D14", end: "#3B1323", angle: 135 }
];

export const VECTOR_ICON_SHAPES: Array<{ id: string; label: string; path: string }> = [
  {
    id: "mail",
    label: "Email",
    path: "M 3 5 L 21 5 L 21 19 L 3 19 Z M 3 6 L 12 13 L 21 6"
  },
  {
    id: "phone",
    label: "Phone",
    path: "M 6 3 L 10 3 L 11.5 7.5 L 9 9.5 C 10.5 12.2 12.8 14.5 15.5 16 L 17.5 13.5 L 22 15 L 22 19 C 22 20.5 20.8 21.5 19.3 21.5 C 10.8 21 4 14.2 3.5 5.7 C 3.5 4.2 4.5 3 6 3 Z"
  },
  {
    id: "globe",
    label: "Web",
    path: "M 12 2 A 10 10 0 1 0 12 22 A 10 10 0 1 0 12 2 Z M 2 12 L 22 12 M 12 2 C 15.5 5.5 15.5 18.5 12 22 C 8.5 18.5 8.5 5.5 12 2 Z"
  },
  {
    id: "pin",
    label: "Location",
    path: "M 12 2 C 8.1 2 5 5.1 5 9 C 5 14.2 12 22 12 22 C 12 22 19 14.2 19 9 C 19 5.1 15.9 2 12 2 Z M 12 6.5 A 2.5 2.5 0 1 1 12 11.5 A 2.5 2.5 0 1 1 12 6.5 Z"
  },
  {
    id: "star",
    label: "Star",
    path: "M 12 2 L 14.9 8.6 L 22 9.3 L 16.6 14 L 18.2 21 L 12 17.3 L 5.8 21 L 7.4 14 L 2 9.3 L 9.1 8.6 Z"
  },
  {
    id: "diamond",
    label: "Spark",
    path: "M 12 2 L 14.8 9.2 L 22 12 L 14.8 14.8 L 12 22 L 9.2 14.8 L 2 12 L 9.2 9.2 Z"
  }
];

export function getPreset(id: string | undefined): CardTemplatePreset {
  return STUDIO_TEMPLATE_PRESETS.find((item) => item.id === id) ?? STUDIO_TEMPLATE_PRESETS[1];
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

function withTopLeft(list: Record<string, unknown>[]): Record<string, unknown>[] {
  return list.map((obj) => ({ originX: "left", originY: "top", ...obj }));
}

/** Builds a clean Fabric.js v7 serialized front-side JSON object from a starter preset and card details. */
export function buildFrontTemplateJson(
  preset: CardTemplatePreset,
  card: RecipientBusinessCard,
  orientation: CardOrientation = "horizontal"
): Record<string, unknown> {
  const { width, height } = cardDimensions(orientation);

  if (preset.layout === "blank") {
    return {
      version: "7.0.0",
      background: preset.bg,
      objects: []
    };
  }

  const objects: Record<string, unknown>[] = [];
  const nameText = card.name.trim() || "Your Name";
  const roleText = [card.title?.trim(), card.company?.trim()].filter(Boolean).join(" · ");
  const lines = contactLines(card);
  const isVertical = orientation === "vertical";

  if (preset.edgeBar === "left") {
    objects.push({
      type: "Rect",
      left: 0,
      top: 0,
      width: isVertical ? 26 : 36,
      height,
      fill: preset.accent
    });
  } else if (preset.edgeBar === "top") {
    objects.push({
      type: "Rect",
      left: 0,
      top: 0,
      width,
      height: isVertical ? 28 : 32,
      fill: preset.accent
    });
  }

  if (preset.frame === "hairline" || preset.frame === "double") {
    objects.push({
      type: "Rect",
      left: 42,
      top: 42,
      width: width - 84,
      height: height - 84,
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
      width: width - 100,
      height: height - 100,
      fill: "transparent",
      stroke: preset.text,
      strokeWidth: 1,
      opacity: 0.22,
      rx: 4,
      ry: 4
    });
  }

  if (isVertical) {
    const padX = 64;
    const textW = width - padX * 2;
    const align = preset.layout === "centered" ? "center" : "left";
    objects.push({
      type: "Textbox",
      left: padX,
      top: 120,
      width: textW,
      text: nameText,
      fontFamily: preset.fontDisplay,
      fontSize: 38,
      fontWeight: "700",
      fill: preset.text,
      textAlign: align
    });
    if (roleText) {
      objects.push({
        type: "Textbox",
        left: padX,
        top: 220,
        width: textW,
        text: roleText.toUpperCase(),
        fontFamily: preset.fontBody,
        fontSize: 15,
        fontWeight: "600",
        charSpacing: 100,
        fill: preset.accent,
        textAlign: align
      });
    }
    objects.push({
      type: "Rect",
      left: align === "center" ? Math.round((width - 96) / 2) : padX,
      top: 292,
      width: 96,
      height: 3,
      fill: preset.accent
    });
    if (lines.length > 0) {
      objects.push({
        type: "Textbox",
        left: padX,
        top: 500,
        width: textW,
        text: lines.join("\n"),
        fontFamily: preset.fontBody,
        fontSize: 17,
        lineHeight: 1.65,
        fill: preset.muted,
        textAlign: align
      });
    }
  } else if (preset.layout === "centered") {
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
    objects: withTopLeft(objects)
  };
}

/** Builds a clean Fabric.js v7 serialized back-side JSON object (blank for Blank Canvas, QR layout for presets). */
export async function buildBackTemplateJson(
  preset: CardTemplatePreset,
  card: RecipientBusinessCard,
  shareUrl: string | null,
  orientation: CardOrientation = "horizontal"
): Promise<Record<string, unknown>> {
  const { width, height } = cardDimensions(orientation);

  if (preset.layout === "blank") {
    return {
      version: "7.0.0",
      background: preset.bg,
      objects: []
    };
  }

  const objects: Record<string, unknown>[] = [];
  const qrTarget = shareUrl || card.website || "https://joinfoundry.xyz";
  const qrDataUrl = await generateQrDataUrl(qrTarget, "#0D111A", "#FFFFFF");

  if (preset.frame !== "none") {
    objects.push({
      type: "Rect",
      left: 42,
      top: 42,
      width: width - 84,
      height: height - 84,
      fill: "transparent",
      stroke: preset.accent,
      strokeWidth: 1.5,
      opacity: 0.4,
      rx: 6,
      ry: 6
    });
  }

  const qrBoxSize = 176;
  const qrLeft = Math.round((width - qrBoxSize) / 2);
  const qrTop = orientation === "vertical" ? 210 : 86;

  objects.push({
    type: "Rect",
    left: qrLeft,
    top: qrTop,
    width: qrBoxSize,
    height: qrBoxSize,
    fill: "#FFFFFF",
    rx: 10,
    ry: 10
  });

  objects.push({
    type: "Image",
    src: qrDataUrl,
    left: qrLeft + 10,
    top: qrTop + 10,
    width: 360,
    height: 360,
    scaleX: 156 / 360,
    scaleY: 156 / 360
  });

  const textWidth = width - 120;
  objects.push({
    type: "Textbox",
    left: 60,
    top: qrTop + qrBoxSize + 24,
    width: textWidth,
    text: card.name.trim() || "Your Name",
    fontFamily: preset.fontDisplay,
    fontSize: 24,
    fontWeight: "700",
    fill: preset.text,
    textAlign: "center"
  });

  objects.push({
    type: "Textbox",
    left: 60,
    top: qrTop + qrBoxSize + 60,
    width: textWidth,
    text: shareUrl ? "Scan to save contact & view portfolio" : card.website ? displayWebsite(card.website) : "Scan to connect",
    fontFamily: preset.fontBody,
    fontSize: 15,
    fill: preset.muted,
    textAlign: "center"
  });

  return {
    version: "7.0.0",
    background: preset.bg,
    objects: withTopLeft(objects)
  };
}
