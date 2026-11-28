#!/usr/bin/env node
/**
 * WCAG 2.2 contrast audit across locked Foundry (Light/Dark) and Foundry Play (Dark-only) tokens.
 * Run with: node scripts/audit-color.mjs (zero dependencies).
 */

function toLinear(channel) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const clean = hex.replace(/^#/, "");
  const r = toLinear(parseInt(clean.slice(0, 2), 16));
  const g = toLinear(parseInt(clean.slice(2, 4), 16));
  const b = toLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const pairs = [
  // Foundry Light (Locked Rust #91412C)
  ["Foundry Light: text on bg", "#1f2623", "#f5f2eb", 4.5],
  ["Foundry Light: text on panel", "#1f2623", "#ffffff", 4.5],
  ["Foundry Light: muted on bg", "#60665f", "#f5f2eb", 4.5],
  ["Foundry Light: rust accent on bg", "#91412c", "#f5f2eb", 4.5],
  ["Foundry Light: rust accent on panel", "#91412c", "#ffffff", 4.5],
  ["Foundry Light: white ink on rust accent", "#ffffff", "#91412c", 4.5],
  ["Foundry Light: white ink on rust hover", "#ffffff", "#7c3523", 4.5],
  ["Foundry Light: white ink on rust pressed", "#ffffff", "#672b1c", 4.5],
  ["Foundry Light: control boundary on bg", "#82897e", "#f5f2eb", 3.0],
  // Foundry Dark (Locked Rust #EFA389)
  ["Foundry Dark: text on bg", "#ece8df", "#161a18", 4.5],
  ["Foundry Dark: text on panel", "#ece8df", "#202522", 4.5],
  ["Foundry Dark: muted on bg", "#a9afa6", "#161a18", 4.5],
  ["Foundry Dark: rust accent on bg", "#efa389", "#161a18", 4.5],
  ["Foundry Dark: rust accent on panel", "#efa389", "#202522", 4.5],
  ["Foundry Dark: dark ink on rust accent", "#1a1210", "#efa389", 4.5],
  ["Foundry Dark: control boundary on bg", "#7a827b", "#161a18", 3.0],
  // Foundry Play Dark-Only (Locked #0B0A1A + Lime #C1F348 + Dark Ink #151B08 + Red #FF5368)
  ["Play Dark: title on bg", "#f4ecd8", "#0b0a1a", 4.5],
  ["Play Dark: text on bg", "#ece8f6", "#0b0a1a", 4.5],
  ["Play Dark: text on raised", "#ece8f6", "#15122b", 4.5],
  ["Play Dark: lavender on bg", "#b9a5f2", "#0b0a1a", 4.5],
  ["Play Dark: muted on bg", "#8f86b8", "#0b0a1a", 4.5],
  ["Play Dark: muted on raised", "#8f86b8", "#15122b", 4.5],
  ["Play Dark: lime on bg", "#c1f348", "#0b0a1a", 4.5],
  ["Play Dark: dark ink on lime", "#151b08", "#c1f348", 4.5],
  ["Play Dark: red signal on bg", "#ff5368", "#0b0a1a", 4.5],
  ["Play Dark: red signal on raised", "#ff5368", "#15122b", 4.5],
];

let failed = 0;
for (const [label, fg, bg, min] of pairs) {
  const ratio = contrastRatio(fg, bg);
  const ok = ratio >= min;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${ratio.toFixed(2)}:1 (min ${min}:1) | ${label} (${fg} on ${bg})`);
}

if (failed > 0) {
  console.error(`\nWCAG contrast audit failed: ${failed} pair(s) below threshold.`);
  process.exit(1);
}
console.log(`\nWCAG contrast audit passed: all ${pairs.length} pairs meet or exceed thresholds.`);
