import { useId } from "react";

export const STARTER_CARD_TEMPLATES = [
  "obsidian-press",
  "porcelain-emboss",
  "midnight-foil",
  "frosted-glass",
  "brushed-titanium",
  "carbon-gold"
] as const;
export type StarterCardTemplate = (typeof STARTER_CARD_TEMPLATES)[number];

export const CARD_TEMPLATES = [...STARTER_CARD_TEMPLATES, "custom"] as const;
export type CardTemplate = (typeof CARD_TEMPLATES)[number];
export const DEFAULT_CARD_TEMPLATE: CardTemplate = "obsidian-press";

export const CARD_TEMPLATE_LABELS: Record<CardTemplate, string> = {
  "obsidian-press": "Obsidian Press",
  "porcelain-emboss": "Porcelain Emboss",
  "midnight-foil": "Midnight Foil",
  "frosted-glass": "Frosted Glass",
  "brushed-titanium": "Brushed Titanium",
  "carbon-gold": "Carbon & Gold",
  custom: "Custom Studio"
};

export const CARD_TEMPLATE_BADGES: Record<CardTemplate, string> = {
  "obsidian-press": "Blind Debossed",
  "porcelain-emboss": "Raised Embossed",
  "midnight-foil": "Embossed Foil",
  "frosted-glass": "Prismatic Glass",
  "brushed-titanium": "Laser Debossed",
  "carbon-gold": "Raised Spot-UV",
  custom: "Custom Design"
};

export const CARD_FINISHES = [
  "matte-cotton",
  "raised-emboss",
  "blind-deboss",
  "brushed-metal",
  "frosted-glass",
  "carbon-weave",
  "metallic-foil",
  "spot-uv"
] as const;
export type CardFinish = (typeof CARD_FINISHES)[number];

export const CARD_FINISH_LABELS: Record<CardFinish, string> = {
  "matte-cotton": "Matte Cotton",
  "raised-emboss": "Raised Emboss",
  "blind-deboss": "Blind Deboss",
  "brushed-metal": "Brushed Metal",
  "frosted-glass": "Frosted Glass",
  "carbon-weave": "Carbon Weave",
  "metallic-foil": "Metallic Foil",
  "spot-uv": "Raised Spot-UV"
};

export const CARD_LAYOUTS = ["classic", "centered", "split"] as const;
export type CardLayout = (typeof CARD_LAYOUTS)[number];
export const CARD_LAYOUT_LABELS: Record<CardLayout, string> = {
  classic: "Classic Left",
  centered: "Centered",
  split: "Split Band"
};

export const CARD_FONTS = ["modern", "editorial", "mono"] as const;
export type CardFont = (typeof CARD_FONTS)[number];
export const CARD_FONT_LABELS: Record<CardFont, string> = {
  modern: "Modern Sans",
  editorial: "Editorial Serif",
  mono: "Precision Mono"
};

export const CARD_FRAMES = ["none", "hairline", "double", "chamfer", "corners"] as const;
export type CardFrame = (typeof CARD_FRAMES)[number];
export const CARD_FRAME_LABELS: Record<CardFrame, string> = {
  none: "None",
  hairline: "Hairline",
  double: "Double Groove",
  chamfer: "Chamfered",
  corners: "Brackets"
};

export const CARD_MOTIFS = ["none", "medallion", "waves", "facets", "aurora", "dial", "octagon"] as const;
export type CardMotif = (typeof CARD_MOTIFS)[number];
export const CARD_MOTIF_LABELS: Record<CardMotif, string> = {
  none: "Clean",
  medallion: "Medallion",
  waves: "Embossed Arcs",
  facets: "Spot-UV Facets",
  aurora: "Glass Prism",
  dial: "Precision Dial",
  octagon: "Foil Octagon"
};

export const CARD_EDGE_STRIPES = ["none", "left", "top"] as const;
export type CardEdgeStripe = (typeof CARD_EDGE_STRIPES)[number];
export const CARD_EDGE_STRIPE_LABELS: Record<CardEdgeStripe, string> = {
  none: "None",
  left: "Left Spine",
  top: "Top Edge"
};

export const CARD_MARK_MODES = ["auto", "custom", "logo", "none"] as const;
export type CardMarkMode = (typeof CARD_MARK_MODES)[number];
export const CARD_MARK_MODE_LABELS: Record<CardMarkMode, string> = {
  auto: "Auto Initials",
  custom: "Custom Letters",
  logo: "Studio Logo",
  none: "Hidden"
};

export const CARD_LOGO_FINISHES = ["original", "embossed", "debossed", "foil", "monochrome"] as const;
export type CardLogoFinish = (typeof CARD_LOGO_FINISHES)[number];
export const CARD_LOGO_FINISH_LABELS: Record<CardLogoFinish, string> = {
  original: "Original",
  embossed: "Embossed",
  debossed: "Debossed",
  foil: "Metallic Foil",
  monochrome: "Monochrome"
};

export type CustomCardDesign = {
  finish: CardFinish;
  bgStart: string;
  bgEnd: string;
  bgAngle: number;
  textColor: string;
  accentColor: string;
  layout: CardLayout;
  font: CardFont;
  frame: CardFrame;
  motif: CardMotif;
  edgeStripe: CardEdgeStripe;
  markMode: CardMarkMode;
  monogramText: string;
  logoMediaId?: string;
  logoFinish: CardLogoFinish;
};

export type PublicCustomCardDesign = Omit<CustomCardDesign, "logoMediaId">;

export const STARTER_CUSTOM_PRESETS: Record<StarterCardTemplate, CustomCardDesign> = {
  "obsidian-press": {
    finish: "blind-deboss",
    bgStart: "#141B2D",
    bgEnd: "#070A12",
    bgAngle: 135,
    textColor: "#EFF4FF",
    accentColor: "#6B80FF",
    layout: "classic",
    font: "modern",
    frame: "double",
    motif: "medallion",
    edgeStripe: "left",
    markMode: "auto",
    monogramText: "",
    logoFinish: "debossed"
  },
  "porcelain-emboss": {
    finish: "raised-emboss",
    bgStart: "#F7F9FD",
    bgEnd: "#DCE4F2",
    bgAngle: 135,
    textColor: "#0E1528",
    accentColor: "#4648E6",
    layout: "classic",
    font: "modern",
    frame: "hairline",
    motif: "waves",
    edgeStripe: "none",
    markMode: "auto",
    monogramText: "",
    logoFinish: "embossed"
  },
  "midnight-foil": {
    finish: "metallic-foil",
    bgStart: "#0D1220",
    bgEnd: "#04060B",
    bgAngle: 135,
    textColor: "#EAF0FF",
    accentColor: "#7C93FF",
    layout: "classic",
    font: "modern",
    frame: "corners",
    motif: "octagon",
    edgeStripe: "none",
    markMode: "auto",
    monogramText: "",
    logoFinish: "foil"
  },
  "frosted-glass": {
    finish: "frosted-glass",
    bgStart: "#0E1528",
    bgEnd: "#070B15",
    bgAngle: 135,
    textColor: "#F7FAFF",
    accentColor: "#5266F7",
    layout: "classic",
    font: "modern",
    frame: "none",
    motif: "aurora",
    edgeStripe: "none",
    markMode: "auto",
    monogramText: "",
    logoFinish: "original"
  },
  "brushed-titanium": {
    finish: "brushed-metal",
    bgStart: "#D4DDE9",
    bgEnd: "#9FAEC4",
    bgAngle: 135,
    textColor: "#0D1525",
    accentColor: "#0A756B",
    layout: "classic",
    font: "modern",
    frame: "chamfer",
    motif: "dial",
    edgeStripe: "top",
    markMode: "auto",
    monogramText: "",
    logoFinish: "debossed"
  },
  "carbon-gold": {
    finish: "carbon-weave",
    bgStart: "#121722",
    bgEnd: "#07090E",
    bgAngle: 135,
    textColor: "#FAF8F2",
    accentColor: "#E6C474",
    layout: "classic",
    font: "modern",
    frame: "none",
    motif: "facets",
    edgeStripe: "left",
    markMode: "auto",
    monogramText: "",
    logoFinish: "foil"
  }
};

export const DEFAULT_CUSTOM_DESIGN: CustomCardDesign = { ...STARTER_CUSTOM_PRESETS["obsidian-press"] };

const LEGACY_MAP: Record<string, StarterCardTemplate> = {
  chalkboard: "obsidian-press",
  watercolor: "porcelain-emboss",
  sketchbook: "brushed-titanium"
};

export function normalizeCardTemplate(value: string | undefined): CardTemplate {
  if (!value) return DEFAULT_CARD_TEMPLATE;
  if ((CARD_TEMPLATES as readonly string[]).includes(value)) return value as CardTemplate;
  return LEGACY_MAP[value] ?? DEFAULT_CARD_TEMPLATE;
}

export function displayWebsite(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
}

export function extractInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function parseRgb(hex: string): [number, number, number] {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "141B2D";
  return [parseInt(clean.slice(0, 2), 16), parseInt(clean.slice(2, 4), 16), parseInt(clean.slice(4, 6), 16)];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

export function mixHex(a: string, b: string, ratio: number): string {
  const [ar, ag, ab] = parseRgb(a);
  const [br, bg, bb] = parseRgb(b);
  return rgbToHex(ar + (br - ar) * ratio, ag + (bg - ag) * ratio, ab + (bb - ab) * ratio);
}

export function isLightHex(hex: string): boolean {
  const [r, g, b] = parseRgb(hex);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.56;
}

export function resolveCardDesign(
  template: CardTemplate,
  custom?: PublicCustomCardDesign | CustomCardDesign
): PublicCustomCardDesign {
  const normalized = normalizeCardTemplate(template);
  if (normalized === "custom") {
    return { ...DEFAULT_CUSTOM_DESIGN, ...(custom ?? {}) };
  }
  return STARTER_CUSTOM_PRESETS[normalized];
}

function gradientCoords(angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const dx = Math.cos(rad) * 50;
  const dy = Math.sin(rad) * 50;
  return {
    x1: `${(50 - dx).toFixed(1)}%`,
    y1: `${(50 - dy).toFixed(1)}%`,
    x2: `${(50 + dx).toFixed(1)}%`,
    y2: `${(50 + dy).toFixed(1)}%`
  };
}

function escXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fontStack(font: CardFont, kind: "display" | "body" | "mono"): string {
  if (kind === "mono") return "'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";
  if (font === "editorial") {
    return kind === "display"
      ? "Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Times New Roman', serif"
      : "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
  }
  if (font === "mono") {
    return "'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";
  }
  return kind === "display"
    ? "'IBM Plex Sans Condensed', 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
    : "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
}

/** Builds the complete 700x400 SVG inner markup for any starter OR custom card.
 * Shared between live React rendering and 300-DPI PNG export so both stay pixel-identical. */
export function buildCardArtInnerMarkup(params: {
  template: CardTemplate;
  custom?: PublicCustomCardDesign | CustomCardDesign;
  initials: string;
  logoHref?: string;
  uid: string;
}): string {
  const tpl = normalizeCardTemplate(params.template);
  const design = resolveCardDesign(tpl, params.custom);
  const u = params.uid.replace(/[^a-zA-Z0-9_-]/g, "");
  const markText =
    design.markMode === "custom"
      ? (design.monogramText || params.initials).slice(0, 3).toUpperCase()
      : design.markMode === "auto"
        ? params.initials
        : "";
  const showTextMark = (design.markMode === "auto" || design.markMode === "custom") && !!markText;
  const showLogoMark = design.markMode === "logo" && !!params.logoHref;
  const showAnyMark = showTextMark || showLogoMark;

  const light = isLightHex(mixHex(design.bgStart, design.bgEnd, 0.5));
  const bgMid = mixHex(design.bgStart, design.bgEnd, 0.5);
  const bgDeep = mixHex(bgMid, "#000000", light ? 0.35 : 0.85);
  const bgHighlight = mixHex(bgMid, "#FFFFFF", light ? 0.88 : 0.18);
  const accentLight = mixHex(design.accentColor, "#FFFFFF", 0.52);
  const accentBright = mixHex(design.accentColor, "#FFFFFF", 0.78);
  const accentDeep = mixHex(design.accentColor, "#000000", 0.28);
  const coords = gradientCoords(design.bgAngle);
  const displayFont = fontStack(design.font, "display");

  const markCenter =
    design.layout === "centered"
      ? { x: 350, y: 74, scale: 0.58 }
      : design.layout === "split"
        ? { x: 586, y: 200, scale: 0.92 }
        : design.motif === "waves"
          ? { x: 598, y: 92, scale: 0.86 }
          : { x: 568, y: 200, scale: 1 };

  const logoFilterAttr =
    design.logoFinish === "embossed"
      ? `filter="url(#${u}-logo-emboss)"`
      : design.logoFinish === "debossed"
        ? `filter="url(#${u}-logo-deboss)"`
        : design.logoFinish === "foil"
          ? `filter="url(#${u}-logo-foil)"`
          : design.logoFinish === "monochrome"
            ? `filter="url(#${u}-logo-mono)"`
            : "";

  /* --- DEFS: gradients, surface textures, embossing & foil filters --- */
  const defs = `
  <defs>
    <linearGradient id="${u}-bg" x1="${coords.x1}" y1="${coords.y1}" x2="${coords.x2}" y2="${coords.y2}">
      <stop offset="0%" stop-color="${design.bgStart}"/>
      <stop offset="52%" stop-color="${bgMid}"/>
      <stop offset="100%" stop-color="${design.bgEnd}"/>
    </linearGradient>
    <linearGradient id="${u}-metal" x1="${coords.x1}" y1="${coords.y1}" x2="${coords.x2}" y2="${coords.y2}">
      <stop offset="0%" stop-color="${mixHex(design.bgEnd, "#000000", 0.08)}"/>
      <stop offset="24%" stop-color="${bgMid}"/>
      <stop offset="46%" stop-color="${mixHex(design.bgStart, "#FFFFFF", light ? 0.58 : 0.24)}"/>
      <stop offset="60%" stop-color="${bgMid}"/>
      <stop offset="82%" stop-color="${design.bgEnd}"/>
      <stop offset="100%" stop-color="${mixHex(design.bgEnd, "#000000", 0.14)}"/>
    </linearGradient>
    <linearGradient id="${u}-accent" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${accentBright}"/>
      <stop offset="32%" stop-color="${accentLight}"/>
      <stop offset="62%" stop-color="${design.accentColor}"/>
      <stop offset="100%" stop-color="${accentDeep}"/>
    </linearGradient>
    <linearGradient id="${u}-accent-v" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${accentBright}"/>
      <stop offset="50%" stop-color="${design.accentColor}"/>
      <stop offset="100%" stop-color="${accentLight}"/>
    </linearGradient>
    <linearGradient id="${u}-raise1" x1="12%" y1="8%" x2="88%" y2="92%">
      <stop offset="0%" stop-color="${mixHex(design.bgStart, "#FFFFFF", light ? 0.92 : 0.16)}"/>
      <stop offset="48%" stop-color="${bgMid}"/>
      <stop offset="100%" stop-color="${mixHex(design.bgEnd, "#000000", light ? 0.09 : 0.35)}"/>
    </linearGradient>
    <linearGradient id="${u}-raise2" x1="10%" y1="10%" x2="90%" y2="90%">
      <stop offset="0%" stop-color="${mixHex(design.bgStart, "#FFFFFF", light ? 0.85 : 0.12)}"/>
      <stop offset="52%" stop-color="${mixHex(bgMid, design.bgEnd, 0.35)}"/>
      <stop offset="100%" stop-color="${mixHex(design.bgEnd, "#000000", light ? 0.12 : 0.42)}"/>
    </linearGradient>
    <linearGradient id="${u}-pit" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bgDeep}"/>
      <stop offset="100%" stop-color="${mixHex(bgMid, "#000000", light ? 0.06 : 0.14)}"/>
    </linearGradient>
    <radialGradient id="${u}-soft" cx="22%" cy="18%" r="58%">
      <stop offset="0%" stop-color="${bgHighlight}" stop-opacity="${light ? "0.42" : "0.24"}"/>
      <stop offset="60%" stop-color="${bgMid}" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="${design.bgEnd}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${u}-aurora1" cx="84%" cy="18%" r="56%">
      <stop offset="0%" stop-color="${design.accentColor}" stop-opacity="0.54"/>
      <stop offset="48%" stop-color="${design.accentColor}" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="${design.accentColor}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${u}-aurora2" cx="86%" cy="88%" r="48%">
      <stop offset="0%" stop-color="${accentLight}" stop-opacity="0.38"/>
      <stop offset="52%" stop-color="${accentLight}" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="${accentLight}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${u}-glass-pane" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${light ? "0.42" : "0.17"}"/>
      <stop offset="50%" stop-color="${accentLight}" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="${design.accentColor}" stop-opacity="0.11"/>
    </linearGradient>
    <linearGradient id="${u}-glass-rim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${light ? "0.78" : "0.46"}"/>
      <stop offset="50%" stop-color="${accentLight}" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="${design.accentColor}" stop-opacity="0.36"/>
    </linearGradient>
    <linearGradient id="${u}-uv1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${mixHex(design.bgStart, "#FFFFFF", light ? 0.55 : 0.13)}"/>
      <stop offset="48%" stop-color="${bgMid}"/>
      <stop offset="100%" stop-color="${bgDeep}"/>
    </linearGradient>
    <linearGradient id="${u}-uv2" x1="10%" y1="0%" x2="90%" y2="100%">
      <stop offset="0%" stop-color="${mixHex(design.bgStart, "#FFFFFF", light ? 0.35 : 0.08)}"/>
      <stop offset="100%" stop-color="${bgDeep}"/>
    </linearGradient>
    <pattern id="${u}-weave" width="12" height="12" patternUnits="userSpaceOnUse">
      <rect width="12" height="12" fill="${design.bgEnd}"/>
      <polygon points="0,0 6,0 0,6" fill="${mixHex(design.bgStart, "#FFFFFF", light ? 0.16 : 0.07)}" opacity="0.9"/>
      <polygon points="6,6 12,6 6,12" fill="${mixHex(design.bgStart, "#FFFFFF", light ? 0.16 : 0.07)}" opacity="0.9"/>
      <polygon points="6,0 12,0 12,6 6,6" fill="${bgMid}" opacity="0.85"/>
      <line x1="0" y1="6" x2="6" y2="0" stroke="#FFFFFF" stroke-width="0.4" opacity="0.06"/>
      <line x1="6" y1="12" x2="12" y2="6" stroke="#FFFFFF" stroke-width="0.4" opacity="0.06"/>
    </pattern>
    <pattern id="${u}-linen" width="6" height="6" patternUnits="userSpaceOnUse">
      <path d="M0 3 H6 M3 0 V6" stroke="${light ? "#000000" : "#FFFFFF"}" stroke-width="0.45" opacity="0.032"/>
    </pattern>
    <pattern id="${u}-brush-lines" width="240" height="4" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0.8" x2="240" y2="0.8" stroke="#FFFFFF" stroke-width="0.7" opacity="${light ? "0.24" : "0.08"}"/>
      <line x1="0" y1="2.3" x2="240" y2="2.3" stroke="#000000" stroke-width="0.6" opacity="${light ? "0.10" : "0.18"}"/>
      <line x1="0" y1="3.6" x2="240" y2="3.6" stroke="#FFFFFF" stroke-width="0.5" opacity="${light ? "0.14" : "0.05"}"/>
    </pattern>
    <pattern id="${u}-dots" width="20" height="20" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="0.95" fill="${light ? design.textColor : accentBright}" opacity="0.16"/>
    </pattern>
    <linearGradient id="${u}-dotmask-g" x1="35%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#000000"/>
      <stop offset="100%" stop-color="#FFFFFF"/>
    </linearGradient>
    <mask id="${u}-dotmask">
      <rect width="700" height="400" fill="url(#${u}-dotmask-g)"/>
    </mask>
    <filter id="${u}-grain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch" result="n"/>
      <feColorMatrix type="saturate" values="0" in="n" result="g"/>
      <feComponentTransfer in="g"><feFuncA type="linear" slope="${light ? "0.045" : "0.06"}"/></feComponentTransfer>
    </filter>
    <filter id="${u}-brush" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.72" numOctaves="2" stitchTiles="stitch" result="b"/>
      <feColorMatrix type="saturate" values="0" in="b" result="g"/>
      <feComponentTransfer in="g"><feFuncA type="linear" slope="${light ? "0.13" : "0.09"}"/></feComponentTransfer>
    </filter>
    <filter id="${u}-emboss" x="-22%" y="-22%" width="148%" height="148%">
      <feDropShadow dx="7" dy="8" stdDeviation="6" flood-color="${light ? "#192A52" : "#000000"}" flood-opacity="${light ? "0.24" : "0.75"}" result="s1"/>
      <feDropShadow dx="2" dy="2.5" stdDeviation="1.4" flood-color="${light ? "#152448" : "#000000"}" flood-opacity="${light ? "0.20" : "0.65"}" result="s2"/>
      <feDropShadow dx="-2.6" dy="-2.6" stdDeviation="1.8" flood-color="#FFFFFF" flood-opacity="${light ? "0.98" : "0.16"}" result="hi"/>
      <feMerge>
        <feMergeNode in="s1"/><feMergeNode in="s2"/><feMergeNode in="hi"/><feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
    <filter id="${u}-emboss-sm" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="2.6" dy="3.4" stdDeviation="2.1" flood-color="${light ? "#16264B" : "#000000"}" flood-opacity="${light ? "0.32" : "0.8"}" result="s1"/>
      <feDropShadow dx="-2" dy="-2" stdDeviation="1.2" flood-color="#FFFFFF" flood-opacity="${light ? "1" : "0.2"}" result="hi"/>
      <feMerge><feMergeNode in="s1"/><feMergeNode in="hi"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="${u}-foil-glow" x="-22%" y="-22%" width="144%" height="144%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.92" result="s"/>
      <feDropShadow dx="0" dy="0" stdDeviation="6" flood-color="${design.accentColor}" flood-opacity="0.24" result="g"/>
      <feMerge><feMergeNode in="g"/><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="${u}-uv-raise" x="-16%" y="-16%" width="136%" height="136%">
      <feDropShadow dx="4" dy="6" stdDeviation="5" flood-color="#000000" flood-opacity="${light ? "0.24" : "0.88"}"/>
    </filter>
    <filter id="${u}-tile-shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#030611" flood-opacity="${light ? "0.24" : "0.66"}"/>
    </filter>
    <!-- Logo surface treatments -->
    <filter id="${u}-logo-emboss" x="-20%" y="-20%" width="140%" height="140%">
      <feColorMatrix type="saturate" values="0.15" result="desat"/>
      <feDropShadow dx="2.4" dy="3" stdDeviation="1.8" flood-color="#000000" flood-opacity="${light ? "0.32" : "0.8"}" result="s"/>
      <feDropShadow dx="-1.6" dy="-1.6" stdDeviation="1.2" flood-color="#FFFFFF" flood-opacity="${light ? "0.95" : "0.38"}" result="h"/>
      <feMerge><feMergeNode in="s"/><feMergeNode in="h"/><feMergeNode in="desat"/></feMerge>
    </filter>
    <filter id="${u}-logo-deboss" x="-20%" y="-20%" width="140%" height="140%">
      <feColorMatrix type="saturate" values="0" result="g"/>
      <feDropShadow dx="1.4" dy="1.6" stdDeviation="0.8" flood-color="#FFFFFF" flood-opacity="${light ? "0.9" : "0.28"}" result="h"/>
      <feDropShadow dx="-1.2" dy="-1.4" stdDeviation="1.1" flood-color="#000000" flood-opacity="0.72" result="s"/>
      <feMerge><feMergeNode in="h"/><feMergeNode in="s"/><feMergeNode in="g"/></feMerge>
    </filter>
    <filter id="${u}-logo-foil" x="-20%" y="-20%" width="140%" height="140%">
      <feColorMatrix type="saturate" values="0" result="gray"/>
      <feFlood flood-color="${design.accentColor}" flood-opacity="0.92" result="tint"/>
      <feComposite in="tint" in2="gray" operator="in" result="tinted"/>
      <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.7" result="s"/>
      <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="${accentLight}" flood-opacity="0.32" result="glow"/>
      <feMerge><feMergeNode in="glow"/><feMergeNode in="s"/><feMergeNode in="tinted"/></feMerge>
    </filter>
    <filter id="${u}-logo-mono">
      <feColorMatrix type="saturate" values="0"/>
    </filter>
  </defs>`;

  /* --- SURFACE BASE & TACTILE FINISH --- */
  let surface = "";
  if (design.finish === "brushed-metal") {
    surface = `
      <rect width="700" height="400" fill="url(#${u}-metal)"/>
      <rect width="700" height="400" fill="url(#${u}-brush-lines)"/>
      <rect width="700" height="400" filter="url(#${u}-brush)" opacity="0.95"/>`;
  } else if (design.finish === "carbon-weave") {
    surface = `
      <rect width="700" height="400" fill="url(#${u}-weave)"/>
      <rect width="700" height="400" fill="url(#${u}-bg)" opacity="0.34"/>
      <rect width="700" height="400" fill="url(#${u}-soft)"/>`;
  } else if (design.finish === "frosted-glass") {
    surface = `
      <rect width="700" height="400" fill="url(#${u}-bg)"/>
      <rect width="700" height="400" fill="url(#${u}-aurora1)"/>
      <rect width="700" height="400" fill="url(#${u}-aurora2)"/>
      <rect width="700" height="400" fill="url(#${u}-dots)" mask="url(#${u}-dotmask)"/>
      <polygon points="0,0 290,0 140,400 0,400" fill="#FFFFFF" opacity="${light ? "0.18" : "0.028"}"/>`;
  } else if (design.finish === "metallic-foil") {
    surface = `
      <rect width="700" height="400" fill="url(#${u}-bg)"/>
      <rect width="700" height="400" fill="url(#${u}-linen)"/>
      <rect width="700" height="400" fill="url(#${u}-aurora1)" opacity="0.38"/>`;
  } else if (design.finish === "spot-uv") {
    surface = `
      <rect width="700" height="400" fill="url(#${u}-bg)"/>
      <rect width="700" height="400" fill="url(#${u}-linen)"/>
      <rect width="700" height="400" fill="url(#${u}-soft)"/>`;
  } else {
    // matte-cotton, blind-deboss, raised-emboss
    surface = `
      <rect width="700" height="400" fill="url(#${u}-bg)"/>
      <rect width="700" height="400" fill="url(#${u}-soft)"/>`;
  }

  /* --- SPLIT LAYOUT BAND --- */
  let splitBand = "";
  if (design.layout === "split") {
    const bandFill = light ? mixHex(design.bgEnd, "#000000", 0.08) : mixHex(design.bgStart, "#FFFFFF", 0.05);
    splitBand = `
      <rect x="470" y="0" width="230" height="400" fill="${bandFill}" opacity="0.82"/>
      <line x1="470" y1="0" x2="470" y2="400" stroke="${light ? "#000000" : "#FFFFFF"}" stroke-width="1" opacity="0.14"/>`;
  }

  /* --- EDGE PAINT SPINE --- */
  let edgeStripe = "";
  if (design.edgeStripe === "left") {
    edgeStripe = `
      <rect x="0" y="0" width="9" height="400" fill="url(#${u}-accent-v)"/>
      <rect x="9" y="0" width="24" height="400" fill="${design.accentColor}" opacity="0.07"/>`;
  } else if (design.edgeStripe === "top") {
    const barX = design.frame === "chamfer" ? 57 : 0;
    const barW = design.frame === "chamfer" ? 96 : 700;
    const barY = design.frame === "chamfer" ? 20.5 : 0;
    const barH = design.frame === "chamfer" ? 5 : 7;
    const rx = design.frame === "chamfer" ? 2.5 : 0;
    edgeStripe = `<rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="${rx}" fill="url(#${u}-accent)"/>`;
  }

  /* --- BACKDROP MOTIF --- */
  let motifSvg = "";
  const isCentered = design.layout === "centered";
  if (design.motif === "waves") {
    motifSvg = isCentered
      ? `<g>
          <circle cx="350" cy="495" r="245" fill="url(#${u}-raise1)" stroke="#FFFFFF" stroke-width="${light ? "1.6" : "0.8"}" stroke-opacity="${light ? "1" : "0.14"}" filter="url(#${u}-emboss)"/>
          <circle cx="350" cy="520" r="185" fill="url(#${u}-raise2)" stroke="#FFFFFF" stroke-width="${light ? "1.6" : "0.8"}" stroke-opacity="${light ? "1" : "0.12"}" filter="url(#${u}-emboss)"/>
        </g>`
      : `<g>
          <circle cx="655" cy="360" r="250" fill="url(#${u}-raise1)" stroke="#FFFFFF" stroke-width="${light ? "1.8" : "0.9"}" stroke-opacity="${light ? "1" : "0.14"}" filter="url(#${u}-emboss)"/>
          <circle cx="672" cy="378" r="192" fill="url(#${u}-raise2)" stroke="#FFFFFF" stroke-width="${light ? "1.8" : "0.9"}" stroke-opacity="${light ? "1" : "0.12"}" filter="url(#${u}-emboss)"/>
          <circle cx="688" cy="394" r="134" fill="url(#${u}-raise1)" stroke="#FFFFFF" stroke-width="${light ? "1.8" : "0.9"}" stroke-opacity="${light ? "1" : "0.14"}" filter="url(#${u}-emboss)"/>
        </g>`;
  } else if (design.motif === "facets") {
    motifSvg = isCentered
      ? `<g filter="url(#${u}-uv-raise)" opacity="0.8">
          <polygon points="-10,-10 155,-10 75,410 -10,410" fill="url(#${u}-uv2)" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>
          <polygon points="545,-10 710,-10 710,410 625,410" fill="url(#${u}-uv1)" stroke="rgba(255,255,255,0.11)" stroke-width="1"/>
        </g>`
      : `<g filter="url(#${u}-uv-raise)">
          <polygon points="520,-10 710,-10 710,410 432,410" fill="url(#${u}-uv2)" stroke="rgba(255,255,255,0.09)" stroke-width="1.2"/>
          <polygon points="586,-10 710,-10 710,410 496,410" fill="url(#${u}-uv1)" stroke="rgba(255,255,255,0.13)" stroke-width="1.2"/>
          <polygon points="642,-10 710,-10 710,335 568,410" fill="${bgDeep}" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
        </g>`;
  } else if (design.motif === "aurora") {
    motifSvg = `
      ${design.finish !== "frosted-glass" ? `<rect width="700" height="400" fill="url(#${u}-aurora1)"/><rect width="700" height="400" fill="url(#${u}-aurora2)"/>` : ""}
      ${
        isCentered
          ? `<rect x="44" y="28" width="612" height="344" rx="22" fill="url(#${u}-glass-pane)" stroke="url(#${u}-glass-rim)" stroke-width="1.2"/>`
          : `<g>
              <rect x="478" y="-36" width="260" height="472" rx="28" transform="rotate(11 590 200)" fill="url(#${u}-glass-pane)" opacity="0.65" stroke="rgba(255,255,255,0.14)" stroke-width="1.2"/>
              <rect x="526" y="42" width="196" height="320" rx="24" transform="rotate(-6 610 200)" fill="url(#${u}-glass-pane)" stroke="url(#${u}-glass-rim)" stroke-width="1.3"/>
            </g>`
      }`;
  } else if (design.motif === "octagon" && !isCentered) {
    motifSvg = `
      <g opacity="0.62">
        <line x1="646" y1="36" x2="646" y2="364" stroke="url(#${u}-accent-v)" stroke-width="1.5"/>
        <line x1="654" y1="54" x2="654" y2="346" stroke="url(#${u}-accent-v)" stroke-width="1.2"/>
        <line x1="662" y1="74" x2="662" y2="326" stroke="url(#${u}-accent-v)" stroke-width="0.95"/>
        <line x1="669" y1="98" x2="669" y2="302" stroke="url(#${u}-accent-v)" stroke-width="0.75"/>
      </g>`;
  } else if (design.motif === "medallion" && !isCentered && design.layout === "classic") {
    motifSvg = `
      <line x1="466" y1="42" x2="466" y2="358" stroke="${bgDeep}" stroke-width="1.7" opacity="${light ? "0.32" : "0.88"}"/>
      <line x1="467.4" y1="42" x2="467.4" y2="358" stroke="#FFFFFF" stroke-width="0.95" opacity="${light ? "0.82" : "0.14"}"/>`;
  }

  /* --- BORDER FRAME --- */
  let frameSvg = "";
  const grooveDark = light ? mixHex(design.bgEnd, "#000000", 0.42) : "#020409";
  const grooveLight = light ? "#FFFFFF" : mixHex(design.accentColor, "#FFFFFF", 0.65);
  if (design.frame === "hairline") {
    frameSvg = `
      <rect x="20" y="20" width="660" height="360" rx="13" fill="none" stroke="${grooveDark}" stroke-width="1.25" opacity="${light ? "0.36" : "0.85"}"/>
      <rect x="21.3" y="21.3" width="660" height="360" rx="13" fill="none" stroke="${grooveLight}" stroke-width="1.35" opacity="${light ? "0.95" : "0.18"}"/>`;
  } else if (design.frame === "double") {
    frameSvg = `
      <g fill="none">
        <rect x="27" y="21" width="648" height="358" rx="14" stroke="${grooveDark}" stroke-width="2.4" opacity="${light ? "0.42" : "0.95"}"/>
        <rect x="28.4" y="22.4" width="648" height="358" rx="14" stroke="${grooveLight}" stroke-width="1.05" opacity="${light ? "0.9" : "0.16"}"/>
        <rect x="35" y="29" width="632" height="342" rx="10" stroke="${grooveDark}" stroke-width="1.4" opacity="${light ? "0.34" : "0.88"}"/>
        <rect x="36.1" y="30.1" width="632" height="342" rx="10" stroke="${grooveLight}" stroke-width="0.85" opacity="${light ? "0.8" : "0.11"}"/>
      </g>`;
  } else if (design.frame === "chamfer") {
    frameSvg = `
      <g fill="none">
        <path d="M36 22 H664 L678 36 V364 L664 378 H36 L22 364 V36 Z" stroke="${grooveDark}" stroke-width="1.5" opacity="${light ? "0.56" : "0.85"}"/>
        <path d="M37 23.3 H665 L679 37.3 V365.3 L665 379.3 H37 L23 365.3 V37.3 Z" stroke="${grooveLight}" stroke-width="1.35" opacity="${light ? "0.88" : "0.20"}"/>
      </g>`;
  } else if (design.frame === "corners") {
    const strokeCol = design.finish === "metallic-foil" ? `url(#${u}-accent)` : design.accentColor;
    frameSvg = `
      <g fill="none" stroke="${strokeCol}" stroke-width="1.7" opacity="0.84">
        <path d="M24 44 V24 H44"/><path d="M656 24 H676 V44"/>
        <path d="M24 356 V376 H44"/><path d="M656 376 H676 V356"/>
      </g>`;
  }

  /* --- PERSONAL MONOGRAM / STUDIO LOGO SEAL --- */
  let markSvg = "";
  if (showAnyMark) {
    const innerLogo = showLogoMark
      ? `<image href="${escXml(params.logoHref!)}" x="-38" y="-38" width="76" height="76" preserveAspectRatio="xMidYMid meet" ${logoFilterAttr}/>`
      : "";

    const renderMarkText = (style: "deboss" | "emboss" | "foil" | "glass" | "metal" | "plain") => {
      if (!showTextMark) return "";
      const fs = markText.length >= 3 ? 34 : 42;
      const safe = escXml(markText);
      if (style === "deboss") {
        return `
          <text x="1.8" y="2.2" text-anchor="middle" dominant-baseline="central" font-family="${displayFont}" font-size="${fs}" font-weight="700" letter-spacing="3" fill="${grooveLight}" opacity="${light ? "0.92" : "0.32"}">${safe}</text>
          <text x="-1.5" y="-1.7" text-anchor="middle" dominant-baseline="central" font-family="${displayFont}" font-size="${fs}" font-weight="700" letter-spacing="3" fill="${grooveDark}" opacity="${light ? "0.52" : "0.98"}">${safe}</text>
          <text x="0" y="0" text-anchor="middle" dominant-baseline="central" font-family="${displayFont}" font-size="${fs}" font-weight="700" letter-spacing="3" fill="${light ? mixHex(design.textColor, bgMid, 0.45) : bgMid}">${safe}</text>`;
      }
      if (style === "emboss") {
        return `
          <text x="0" y="1" text-anchor="middle" dominant-baseline="central" font-family="${displayFont}" font-size="${fs - 4}" font-weight="700" letter-spacing="2" fill="${mixHex(design.bgStart, "#FFFFFF", light ? 0.65 : 0.12)}" filter="url(#${u}-emboss-sm)">${safe}</text>`;
      }
      if (style === "foil") {
        return `
          <text x="0" y="2" text-anchor="middle" dominant-baseline="central" font-family="${displayFont}" font-size="${fs}" font-weight="700" letter-spacing="3" fill="url(#${u}-accent)">${safe}</text>`;
      }
      if (style === "metal") {
        return `
          <text x="1.4" y="2.6" text-anchor="middle" dominant-baseline="central" font-family="${displayFont}" font-size="${fs - 2}" font-weight="700" letter-spacing="3" fill="#FFFFFF" opacity="${light ? "0.92" : "0.28"}">${safe}</text>
          <text x="0" y="1" text-anchor="middle" dominant-baseline="central" font-family="${displayFont}" font-size="${fs - 2}" font-weight="700" letter-spacing="3" fill="${light ? "#28364F" : design.textColor}" opacity="0.84">${safe}</text>`;
      }
      return `
        <text x="0" y="2" text-anchor="middle" dominant-baseline="central" font-family="${displayFont}" font-size="${fs - 2}" font-weight="700" letter-spacing="2" fill="${design.textColor}">${safe}</text>`;
    };

    let sealBody = "";
    if (design.motif === "medallion" || (design.motif === "none" && design.finish === "blind-deboss")) {
      sealBody = `
        <circle r="86" fill="none" stroke="${grooveDark}" stroke-width="4.6" opacity="${light ? "0.35" : "0.94"}"/>
        <circle cx="1.5" cy="1.7" r="86" fill="none" stroke="${grooveLight}" stroke-width="1.2" opacity="${light ? "0.9" : "0.21"}"/>
        <circle r="74" fill="url(#${u}-pit)" stroke="${grooveDark}" stroke-width="2.6" opacity="${light ? "0.65" : "1"}"/>
        <circle cx="1.3" cy="1.6" r="74" fill="none" stroke="${grooveLight}" stroke-width="1.3" opacity="${light ? "0.9" : "0.24"}"/>
        <g stroke="${grooveDark}" stroke-width="2" opacity="${light ? "0.45" : "0.9"}">
          <line x1="0" y1="-64" x2="0" y2="-54"/><line x1="0" y1="54" x2="0" y2="64"/>
          <line x1="-64" y1="0" x2="-54" y2="0"/><line x1="54" y1="0" x2="64" y2="0"/>
        </g>
        <circle r="52" fill="none" stroke="${grooveDark}" stroke-width="2" opacity="${light ? "0.38" : "0.9"}"/>
        <circle cx="1.1" cy="1.3" r="52" fill="none" stroke="${grooveLight}" stroke-width="1" opacity="${light ? "0.85" : "0.19"}"/>
        ${showLogoMark ? innerLogo : renderMarkText("deboss")}`;
    } else if (design.motif === "waves" || design.finish === "raised-emboss") {
      sealBody = `
        <rect x="-48" y="-48" width="96" height="96" rx="22" fill="url(#${u}-raise1)" filter="url(#${u}-emboss)"/>
        <rect x="-38" y="-38" width="76" height="76" rx="16" fill="none" stroke="${grooveDark}" stroke-width="1" opacity="0.34"/>
        <rect x="-37" y="-37" width="76" height="76" rx="16" fill="none" stroke="${grooveLight}" stroke-width="1.2" opacity="${light ? "0.96" : "0.22"}"/>
        ${showLogoMark ? innerLogo : renderMarkText("emboss")}`;
    } else if (design.motif === "octagon" || design.finish === "metallic-foil") {
      sealBody = `
        <g filter="url(#${u}-foil-glow)">
          <polygon points="0,-84 60,-60 84,0 60,60 0,84 -60,60 -84,0 -60,-60" fill="${bgDeep}" stroke="${grooveDark}" stroke-width="4"/>
          <polygon points="0,-78 55,-55 78,0 55,55 0,78 -55,55 -78,0 -55,-55" fill="none" stroke="url(#${u}-accent)" stroke-width="2.4"/>
          <polygon points="0,-65 46,-46 65,0 46,46 0,65 -46,46 -65,0 -46,-46" fill="none" stroke="url(#${u}-accent)" stroke-width="0.9" opacity="0.62"/>
          <polygon points="0,-71 3.5,-65 0,-59 -3.5,-65" fill="url(#${u}-accent)"/>
          <polygon points="0,59 3.5,65 0,71 -3.5,65" fill="url(#${u}-accent)"/>
          ${showLogoMark ? innerLogo : renderMarkText("foil")}
        </g>`;
    } else if (design.motif === "dial" || design.finish === "brushed-metal") {
      sealBody = `
        <g fill="none">
          <circle r="86" stroke="${grooveDark}" stroke-width="3" opacity="${light ? "0.58" : "0.7"}"/>
          <circle cx="1.5" cy="1.6" r="86" stroke="${grooveLight}" stroke-width="1.8" opacity="${light ? "0.92" : "0.22"}"/>
          <circle r="68" stroke="${grooveDark}" stroke-width="1.6" opacity="${light ? "0.48" : "0.6"}"/>
          <circle cx="1.2" cy="1.3" r="68" stroke="${grooveLight}" stroke-width="1.2" opacity="${light ? "0.88" : "0.18"}"/>
          <g stroke="${grooveDark}" stroke-width="1.7" opacity="0.56">
            <line x1="0" y1="-84" x2="0" y2="-72"/><line x1="0" y1="72" x2="0" y2="84"/>
            <line x1="-84" y1="0" x2="-72" y2="0"/><line x1="72" y1="0" x2="84" y2="0"/>
            <line x1="-58" y1="-58" x2="-51" y2="-51"/><line x1="58" y1="-58" x2="51" y2="-51"/>
            <line x1="-58" y1="58" x2="-51" y2="51"/><line x1="58" y1="58" x2="51" y2="51"/>
          </g>
          <line x1="-102" y1="0" x2="-91" y2="0" stroke="${grooveDark}" stroke-width="1.6" opacity="0.55"/>
          <line x1="91" y1="0" x2="102" y2="0" stroke="${grooveDark}" stroke-width="1.6" opacity="0.55"/>
        </g>
        <circle cx="0" cy="-68" r="3.6" fill="${design.accentColor}"/>
        <circle cx="0" cy="68" r="3.6" fill="${design.accentColor}"/>
        ${showLogoMark ? innerLogo : renderMarkText("metal")}`;
    } else if (design.motif === "facets" || design.finish === "carbon-weave" || design.finish === "spot-uv") {
      sealBody = `
        <rect x="-56" y="-56" width="112" height="112" rx="22" fill="url(#${u}-uv1)" filter="url(#${u}-uv-raise)" stroke="${design.accentColor}" stroke-opacity="0.32" stroke-width="1.2"/>
        <path d="M-38 -24 V-38 H-24 M38 -24 V-38 H24 M-38 24 V38 H-24 M38 24 V38 H24" fill="none" stroke="url(#${u}-accent)" stroke-width="2.1" stroke-linecap="round"/>
        ${showLogoMark ? innerLogo : renderMarkText("foil")}`;
    } else if (design.motif === "aurora" || design.finish === "frosted-glass") {
      sealBody = `
        <g filter="url(#${u}-tile-shadow)">
          <rect x="-56" y="-56" width="112" height="112" rx="26" fill="${light ? "rgba(255,255,255,0.58)" : "rgba(16, 24, 46, 0.62)"}" stroke="url(#${u}-glass-rim)" stroke-width="1.6"/>
          <rect x="-54" y="-54" width="108" height="48" rx="24" fill="rgba(255, 255, 255, 0.08)"/>
          <rect x="-46" y="-46" width="92" height="92" rx="19" fill="none" stroke="rgba(255, 255, 255, 0.18)" stroke-width="0.9"/>
          ${showLogoMark ? innerLogo : renderMarkText("glass")}
        </g>`;
    } else {
      sealBody = `
        <rect x="-52" y="-52" width="104" height="104" rx="22" fill="${bgMid}" stroke="${design.accentColor}" stroke-opacity="0.45" stroke-width="1.4"/>
        ${showLogoMark ? innerLogo : renderMarkText("plain")}`;
    }

    markSvg = `<g transform="translate(${markCenter.x}, ${markCenter.y}) scale(${markCenter.scale})">${sealBody}</g>`;
  }

  /* --- PAPER GRAIN OVERLAY FOR COTTON / EMBOSSED FINISHES --- */
  const grainOverlay =
    design.finish === "matte-cotton" || design.finish === "blind-deboss" || design.finish === "raised-emboss"
      ? `<rect width="700" height="400" filter="url(#${u}-grain)" opacity="0.88"/>`
      : "";

  return `${defs}${surface}${splitBand}${motifSvg}${frameSvg}${edgeStripe}${markSvg}${grainOverlay}`;
}

export function CardArt({
  template,
  custom,
  initials,
  logoUrl
}: {
  template: CardTemplate;
  custom?: PublicCustomCardDesign | CustomCardDesign;
  initials: string;
  logoUrl?: string;
}) {
  const uid = useId();
  const markup = buildCardArtInnerMarkup({
    template,
    custom,
    initials,
    logoHref: logoUrl,
    uid
  });
  return (
    <svg
      viewBox="0 0 700 400"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
