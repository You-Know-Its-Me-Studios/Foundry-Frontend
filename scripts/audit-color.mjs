#!/usr/bin/env node
/**
 * Pillar 02 WCAG 2.2 AA Contrast Audit across all 7 locked surface palettes:
 * Foundry Light/Dark, Alloy Light/Dark, Glint Dark-Only, and Amity Light/Dark.
 * Zero external dependencies. Exits non-zero if any pair drops below threshold.
 */

function toLinear(byte) {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(hex) {
  const clean = hex.replace(/^#/, "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

const PALETTES = [
  {
    name: "Foundry Light (Parchment + Rust)",
    canvas: "#f3efe6",
    panel: "#fffcf4",
    raised: "#ffffff",
    ink: "#23201d",
    muted: "#60594f",
    controlEdge: "#8a8174",
    action: "#91412c",
    actionHover: "#7c3523",
    actionPressed: "#692d1e",
    onAction: "#ffffff",
    link: "#853b28",
    broadcast: "#ad1835",
    onBroadcast: "#ffffff",
  },
  {
    name: "Foundry Dark (Parchment + Rust)",
    canvas: "#181613",
    panel: "#201e1a",
    raised: "#2b2822",
    ink: "#f2ece0",
    muted: "#bdb4a6",
    controlEdge: "#857d70",
    action: "#efa389",
    actionHover: "#f6b299",
    actionPressed: "#e99478",
    onAction: "#231510",
    link: "#efa389",
    broadcast: "#ff5368",
    onBroadcast: "#1d0710",
  },
  {
    name: "Alloy Light (Green-Slate + Coral)",
    canvas: "#f2f4f1",
    panel: "#fafbf8",
    raised: "#ffffff",
    ink: "#202522",
    muted: "#505b54",
    controlEdge: "#748077",
    action: "#9b3c29",
    actionHover: "#843321",
    actionPressed: "#742a1c",
    onAction: "#ffffff",
    link: "#913625",
    broadcast: "#ad1835",
    onBroadcast: "#ffffff",
  },
  {
    name: "Alloy Dark (Green-Slate + Coral)",
    canvas: "#151817",
    panel: "#1e2120",
    raised: "#282c29",
    ink: "#ecebe6",
    muted: "#9a9e98",
    controlEdge: "#7a827a",
    action: "#d86b52",
    actionHover: "#e78169",
    actionPressed: "#d66a51",
    onAction: "#151817",
    link: "#f3967f",
    broadcast: "#ff5368",
    onBroadcast: "#1d0710",
  },
  {
    name: "Glint Dark-Only (Midnight + Lime + Red)",
    canvas: "#0b0a1a",
    panel: "#151429",
    raised: "#201e36",
    ink: "#f5f4ff",
    muted: "#b9b7d4",
    controlEdge: "#827f9e",
    action: "#c1f348",
    actionHover: "#d2fa73",
    actionPressed: "#aee23b",
    onAction: "#151b08",
    link: "#c1f348",
    broadcast: "#ff5368",
    onBroadcast: "#1d0710",
  },
  {
    name: "Amity Light (Cool Steel + Cyan)",
    canvas: "#eff4f5",
    panel: "#f8fcfd",
    raised: "#ffffff",
    ink: "#14262c",
    muted: "#485f66",
    controlEdge: "#677f86",
    action: "#006775",
    actionHover: "#005766",
    actionPressed: "#004b58",
    onAction: "#ffffff",
    link: "#006372",
    broadcast: "#ad1835",
    onBroadcast: "#ffffff",
  },
  {
    name: "Amity Dark (Cool Steel + Cyan)",
    canvas: "#080e12",
    panel: "#101a20",
    raised: "#1b2830",
    ink: "#e6f1f3",
    muted: "#a5bac1",
    controlEdge: "#788e95",
    action: "#23cfd1",
    actionHover: "#62e1df",
    actionPressed: "#20bfc2",
    onAction: "#082325",
    link: "#64dfdf",
    broadcast: "#ff5368",
    onBroadcast: "#1d0710",
  },
];

let total = 0;
let failures = 0;

function check(surface, label, fg, bg, min) {
  total++;
  const ratio = contrastRatio(fg, bg);
  const ok = ratio >= min;
  if (!ok) {
    failures++;
    console.error(`FAIL ${ratio.toFixed(2)}:1 (min ${min}:1) | ${surface}: ${label} (${fg} on ${bg})`);
  }
}

for (const p of PALETTES) {
  const planes = [
    ["canvas", p.canvas],
    ["panel", p.panel],
    ["raised", p.raised],
  ];
  for (const [planeName, bg] of planes) {
    check(p.name, `ink on ${planeName}`, p.ink, bg, 4.5);
    check(p.name, `muted on ${planeName}`, p.muted, bg, 4.5);
    check(p.name, `link on ${planeName}`, p.link, bg, 4.5);
    check(p.name, `control-edge on ${planeName}`, p.controlEdge, bg, 3.0);
  }
  check(p.name, "on-action on action rest", p.onAction, p.action, 4.5);
  check(p.name, "on-action on action hover", p.onAction, p.actionHover, 4.5);
  check(p.name, "on-action on action pressed", p.onAction, p.actionPressed, 4.5);
  check(p.name, "on-broadcast on broadcast", p.onBroadcast, p.broadcast, 4.5);
}

if (failures > 0) {
  console.error(`\nWCAG contrast audit failed: ${failures} of ${total} pair(s) below threshold.`);
  process.exit(1);
}

console.log(`WCAG contrast audit passed: all ${total} pairs across all 7 Pillar 02 surface palettes meet or exceed WCAG 2.2 AA thresholds.`);
