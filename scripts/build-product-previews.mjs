import { readFile, writeFile, mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { resolve } from "node:path";

// Exact, reproducible showcase artwork. This does not implement the pictured apps.
const regular = (
  await readFile(
    "node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2",
  )
).toString("base64");
const bold = (
  await readFile(
    "node_modules/@fontsource/inter/files/inter-latin-600-normal.woff2",
  )
).toString("base64");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const rect = (x, y, w, h, fill, stroke = "none", r = 10) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`;
const text = (x, y, s, size = 20, fill = "#172033", weight = 400, extra = "") =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}" ${extra}>${esc(s)}</text>`;
const lines = (x, y, a, size = 20, fill = "#172033", gap = 29, weight = 400) =>
  a.map((s, i) => text(x, y + i * gap, s, size, fill, weight)).join("");
const line = (x1, y1, x2, y2, color = "#dde2eb", dash = "") =>
  `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="1.5" ${dash ? `stroke-dasharray="${dash}"` : ""}/>`;
const path = (d, color, width = 2, dash = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" ${dash ? `stroke-dasharray="${dash}"` : ""}/>`;
const dot = (x, y, color = "#365bcc") =>
  `<circle cx="${x}" cy="${y}" r="6" fill="#fff" stroke="${color}" stroke-width="2"/>`;
const pill = (x, y, w, label, fg = "#365bcc", bg = "#eaf0ff") =>
  rect(x, y, w, 30, bg, "none", 15) + text(x + 12, y + 21, label, 14, fg, 600);
const doc = (x, y, color = "#6d7891") =>
  path(
    `M${x} ${y}h14l6 6v22h-20z M${x + 14} ${y}v6h6 M${x + 5} ${y + 13}h10 M${x + 5} ${y + 19}h10`,
    color,
    1.8,
  );
const circleText = (x, y, s, color) =>
  `<circle cx="${x}" cy="${y}" r="17" fill="${color}"/>` +
  text(x, y + 6, s, 15, "#fff", 600, 'text-anchor="middle"');
const base = (body, bg = "#f4f5f8") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><defs><style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${regular})} @font-face{font-family:Inter;font-weight:600;src:url(data:font/woff2;base64,${bold})}text{font-family:Inter,Arial,sans-serif}</style></defs>${rect(0, 0, 1600, 900, bg, "none", 0)}${body}</svg>`;
const header = (name, context, dark = false) =>
  rect(0, 0, 1600, 74, dark ? "#141e28" : "#fff", "none", 0) +
  text(32, 47, name, 28, dark ? "#f5f5ef" : "#172033", 600) +
  text(270, 45, context, 18, dark ? "#a9bbcb" : "#647088") +
  line(0, 74, 1600, 74, dark ? "#334454" : "#e1e5ed");

function threadline() {
  let b =
    header("Threadline", "Import Study") +
    rect(1136, 20, 306, 36, "#f7f8fb", "#dce1eb", 6) +
    text(1152, 44, "Search Sources", 15, "#68738a") +
    circleText(1538, 37, "JD", "#365bcc");
  b +=
    rect(20, 96, 300, 784, "#fff", "#dce2ed") +
    rect(350, 96, 570, 784, "#fff", "#dce2ed") +
    rect(950, 96, 630, 784, "#fff", "#c8d4f0");
  b +=
    text(44, 144, "Sources", 24, "#18233b", 600) +
    text(374, 144, "Synthesis Board", 24, "#18233b", 600) +
    text(976, 144, "Decision", 20, "#18233b", 600) +
    pill(1390, 116, 162, "Under Review");
  const sources = [
    ["Interview 04", "12 Apr 2026 · 32 min", 194, 96, true],
    ["Usability Notes", "10 Apr 2026 · 6 pages", 418, 96, false],
    ["Import Support Log", "28 Mar 2026 · 48 entries", 642, 96, false],
  ];
  for (const [name, meta, y, h, selected] of sources) {
    b +=
      rect(
        40,
        y,
        260,
        h,
        selected ? "#eaf0ff" : "#f7f8fb",
        selected ? "#b9caf5" : "#e1e5ed",
        8,
      ) +
      doc(55, y + 22, selected ? "#365bcc" : "#6d7891") +
      text(88, y + 37, name, 18, "#172542", 600) +
      text(88, y + 65, meta, 13, "#67738b");
  }
  b += text(44, 822, "3 Sources", 14, "#778198");
  const notes = [
    {
      y: 194,
      h: 190,
      kind: "Recovery",
      color: "#eaf0ff",
      label: "#365bcc",
      quote: ["“I did not know whether my", "imported notes were safe.”"],
      source: "Interview 04 · 12:14–13:02",
      type: "Participant Quote",
    },
    {
      y: 418,
      h: 190,
      kind: "Trust",
      color: "#e8f2eb",
      label: "#326d4b",
      quote: ["“I need confirmation before", "anything is overwritten.”"],
      source: "Usability Notes · p. 3",
      type: "Participant Quote",
    },
    {
      y: 642,
      h: 190,
      kind: "Accessibility",
      color: "#f0ebfa",
      label: "#7755a7",
      quote: ["Import status changes were", "not announced to screen readers."],
      source: "Import Support Log · #2847",
      type: "Researcher Observation",
    },
  ];
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    b +=
      rect(
        386,
        n.y,
        498,
        n.h,
        i === 0 ? "#f8faff" : "#fff",
        i === 0 ? "#365bcc" : "#dce2ed",
        9,
      ) +
      pill(406, n.y + 17, i === 2 ? 136 : 110, n.kind, n.label, n.color) +
      text(866, n.y + 39, "•••", 15, "#778198", 400, 'text-anchor="end"') +
      lines(406, n.y + 83, n.quote, 23, "#202d46", 31) +
      text(406, n.y + 146, n.type, 12, "#7d879a", 600) +
      doc(407, n.y + 156, "#6b7892") +
      text(438, n.y + 176, n.source, 15, "#50607c");
  }
  b +=
    lines(982, 210, ["Make Recovery Visible"], 32, "#18233b", 38, 600) +
    lines(
      982,
      257,
      [
        "Show what is safe after an import error.",
        "Ask before replacing existing notes.",
      ],
      22,
      "#44536d",
      32,
    ) +
    line(982, 317, 1548, 317) +
    text(982, 352, "Researcher Interpretation", 14, "#6b7892", 600) +
    lines(
      982,
      385,
      [
        "Unclear recovery and overwrite behavior",
        "make people hesitate to continue.",
      ],
      20,
      "#44536d",
      29,
    );
  b += text(982, 446, "Linked Evidence", 18, "#18233b", 600);
  const refs = [
    {
      y: 466,
      tag: "Recovery",
      ref: "Interview 04 · 12:14–13:02",
      q: ["“I did not know whether my", "imported notes were safe.”"],
    },
    {
      y: 612,
      tag: "Trust",
      ref: "Usability Notes · p. 3",
      q: ["“I need confirmation before", "anything is overwritten.”"],
    },
  ];
  for (const r of refs) {
    b +=
      rect(982, r.y, 566, 122, "#f8faff", "#d4dff4", 8) +
      text(1004, r.y + 29, r.tag, 16, "#365bcc", 600) +
      text(1004, r.y + 53, r.ref, 14, "#6b7892") +
      lines(1004, r.y + 80, r.q, 18, "#293a59", 25);
  }
  b += text(982, 800, "Owner: Jordan · Updated 14 Apr 2026", 14, "#778198");
  // Four explicit relationships. Accessibility intentionally has no connector.
  const links = [
    ["source-interview", "note-recovery", "M300 270H386", 300, 270, 386, 270],
    ["source-usability", "note-trust", "M300 492H386", 300, 492, 386, 492],
    [
      "note-recovery",
      "decision-recovery",
      "M884 270H930V527H982",
      884,
      270,
      982,
      527,
    ],
    [
      "note-trust",
      "decision-trust",
      "M884 548H944V673H982",
      884,
      548,
      982,
      673,
    ],
  ];
  for (const [from, to, d, x1, y1, x2, y2] of links)
    b += `<g data-from="${from}" data-to="${to}">${path(d, "#365bcc", 2)}${dot(x1, y1)}${dot(x2, y2)}</g>`;
  return base(b);
}

function quietHours() {
  const bg = "#101827",
    panel = "#172238",
    fg = "#f2eee8",
    muted = "#a6b3cd",
    border = "#34415a";
  let b =
    header("Quiet Hours", "Desktop Release", true) +
    pill(
      1220,
      22,
      342,
      "Tuesday, 20 October · 14:00 UTC",
      "#d7d1ff",
      "#2c3156",
    );
  b +=
    text(30, 122, "Working Windows", 22, fg, 600) +
    text(30, 151, "UTC", 14, muted);
  const start = 290,
    unit = 42,
    end = start + 24 * unit;
  for (let h = 0; h <= 24; h += 2) {
    const x = start + h * unit;
    b +=
      line(x, 170, x, 570, border) +
      text(
        x,
        154,
        `${String(h).padStart(2, "0")}:00`,
        13,
        muted,
        400,
        'text-anchor="middle"',
      );
  }
  const rows = [
    ["Mina", "Engineering · Tokyo", 0, 9, "Away · Shift Ended"],
    ["Ellis", "Product · London", 8, 16, "Available"],
    ["Rowan", "Design · New York", 12, 20, "Focus Time"],
    ["Devon", "DevOps · San Francisco", 15, 23, "Starts at 15:00"],
  ];
  rows.forEach(([name, role, a, z, status], i) => {
    const y = 186 + i * 94;
    b +=
      rect(24, y, 1552, 84, panel, "none", 7) +
      circleText(54, y + 31, name[0], i === 2 ? "#ac7454" : "#575b8d") +
      text(84, y + 31, name, 19, fg, 600) +
      text(84, y + 57, role, 13, muted) +
      rect(
        start + a * unit,
        y + 14,
        (z - a) * unit,
        54,
        i === 2 ? "#ecb48f" : "#a49be1",
        "none",
        5,
      ) +
      text(start + a * unit + 14, y + 36, "Working", 15, "#17182d", 600) +
      text(
        start + a * unit + 14,
        y + 56,
        `${String(a).padStart(2, "0")}:00–${String(z).padStart(2, "0")}:00 UTC`,
        13,
        "#222037",
      ) +
      text(1330, y + 44, status, 15, i === 1 ? "#92d6b4" : muted);
  });
  b +=
    rect(start + 15 * unit, 374, 5 * unit, 184, "none", "#ecb48f", 5) +
    path(`M${start + 14 * unit} 170V570`, "#e9eee9", 2, "5 5") +
    pill(start + 14 * unit - 29, 107, 90, "Now", "#f2eee8", "#414b63");
  b += text(
    290,
    605,
    "Rowan + Devon: 15:00–20:00 UTC · 5 Hours of Overlap",
    18,
    "#e9b18d",
    600,
  );
  const cards = [24, 550, 1076];
  cards.forEach((x) => (b += rect(x, 640, 500, 236, panel, border)));
  b +=
    text(48, 678, "Latest Handover", 22, fg, 600) +
    text(48, 714, "Ellis → Rowan · Today, 13:30 UTC", 15, muted) +
    text(48, 754, "Import Recovery Ready for Review", 19, fg, 600) +
    lines(
      48,
      789,
      [
        "Retry state is ready for keyboard testing.",
        "Review the attached recovery checklist.",
      ],
      16,
      muted,
      26,
    ) +
    text(48, 851, "2 Attachments", 14, "#c4bbff");
  b +=
    text(574, 678, "Outstanding Decision", 22, fg, 600) +
    pill(574, 701, 143, "Needs Decision", "#3a2416", "#efbd99") +
    text(574, 764, "Keep CSV Export in v1.0?", 21, fg, 600) +
    lines(
      574,
      802,
      [
        "JSON v2 is ready. Decide whether to retain",
        "CSV before the release freeze.",
      ],
      16,
      muted,
      26,
    );
  b +=
    text(1100, 678, "Next Working Window", 22, fg, 600) +
    text(1100, 726, "Devon", 26, fg, 600) +
    text(1100, 763, "Today · 15:00–23:00 UTC", 19, "#c4bbff") +
    lines(
      1100,
      808,
      ["Review the handover when available.", "Five hours overlap with Rowan."],
      16,
      muted,
      26,
    );
  return base(b, bg);
}

function relay() {
  const bg = "#111b23",
    panel = "#192832",
    fg = "#eef5f7",
    muted = "#a0b8c5",
    border = "#3c5665",
    teal = "#68d5c8",
    red = "#f29998";
  let b =
    header("Relay", "Support Triage", true) +
    pill(1240, 22, 152, "Run 018", fg, "#2b3e4d") +
    pill(1408, 22, 165, "Run Locally", teal, "#173f3b");
  b += rect(1100, 74, 500, 826, "#17242e", "#344958", 0);
  const node = (x, y, w, name, sub, status, color) =>
    rect(x, y, w, 108, panel, color || border, 8) +
    text(x + 18, y + 32, name, 21, fg, 600) +
    text(x + 18, y + 61, sub, 14, muted) +
    text(x + 18, y + 88, status, 15, color || teal, 600);
  b +=
    node(58, 184, 246, "Input", "Customer Message", "Complete · 48 ms") +
    node(
      370,
      184,
      270,
      "Retrieve Context",
      "Knowledge Base",
      "Complete · 214 ms",
    ) +
    node(706, 184, 270, "Draft", "Generate Response", "Complete · 892 ms") +
    node(706, 372, 270, "Evaluate", "Check Citations", "Failed · 317 ms", red) +
    node(370, 580, 270, "Human Review", "Approve or Edit", "Waiting", red) +
    node(706, 580, 270, "Output", "External Action", "Blocked", muted);
  const link = (d, a, z, c = teal, dash = "") =>
    path(d, c, 2.5, dash) + dot(...a, c) + dot(...z, c);
  b +=
    link("M304 238H370", [304, 238], [370, 238]) +
    link("M640 238H706", [640, 238], [706, 238]) +
    link("M841 292V372", [841, 292], [841, 372]) +
    link("M841 480V530H505V580", [841, 480], [505, 580], red) +
    link("M640 634H706", [640, 634], [706, 634], muted, "6 5");
  b +=
    pill(670, 516, 150, "Needs Review", "#361e22", "#f0bbba") +
    text(58, 132, "Run Paused · Evaluation Failed", 21, red, 600) +
    text(58, 752, "No external action has run.", 18, muted);
  b +=
    text(1128, 126, "Evaluate", 25, fg, 600) +
    text(1128, 166, "Input", 16, muted) +
    text(1216, 166, "Output", 16, teal, 600) +
    text(1328, 166, "Logs", 16, muted) +
    line(1216, 182, 1280, 182, teal) +
    rect(1124, 208, 452, 326, "#0e1820", border, 6) +
    lines(
      1146,
      244,
      [
        "{",
        '  "pass": false,',
        '  "score": 0.62,',
        '  "reason": "missing_citation",',
        '  "required_score": 0.80,',
        '  "external_action": "blocked"',
        "}",
      ],
      19,
      "#a6e4e7",
      35,
    );
  b +=
    rect(1124, 560, 452, 144, "#33262d", "#985c65", 7) +
    text(1146, 596, "Citation Check Failed", 21, fg, 600) +
    lines(
      1146,
      631,
      [
        "The draft claims a 30-day refund window",
        "without a knowledge-base citation.",
      ],
      16,
      "#e4b9bd",
      27,
    ) +
    rect(1402, 726, 174, 48, red, "none", 7) +
    text(1428, 757, "Retry Step", 18, "#321f24", 600);
  b +=
    rect(0, 802, 1100, 98, "#14212a", border, 0) +
    text(30, 836, "Run 018 · Paused · 1,471 ms", 17, fg, 600) +
    text(
      30,
      872,
      "Input 48 ms  →  Retrieve 214 ms  →  Draft 892 ms  →  Evaluate 317 ms",
      16,
      muted,
    );
  return base(b, bg);
}

function contrast(hex) {
  const rgb = hex
    .match(/[0-9a-f]{2}/gi)
    .map((x) => parseInt(x, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return (
    1.05 /
    (rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722 + 0.05)
  ).toFixed(2);
}
function patchwork() {
  const violet = "#5032b8",
    ink = "#171b36",
    muted = "#74788d";
  let b =
    rect(0, 0, 260, 900, "#f5f4fb", "#deddeb", 0) +
    text(28, 51, "Patchwork", 29, ink, 600) +
    rect(22, 87, 216, 40, "#fff", "#deddeb", 6) +
    text(35, 113, "Search Components", 15, muted);
  ["Buttons", "Inputs", "Toggles", "Tabs", "Dialogs"].forEach((s, i) => {
    const y = 162 + i * 59;
    b += i === 0 ? rect(16, y - 27, 228, 46, "#e7e0fb", "none", 6) : "";
    b += text(37, y + 3, s, 18, i === 0 ? violet : ink, i === 0 ? 600 : 400);
  });
  b +=
    text(296, 46, "Components / Buttons", 16, muted) +
    text(296, 109, "Button", 42, ink, 600) +
    pill(1358, 30, 196, "Accessibility Review", violet, "#ece7fa");
  b +=
    rect(288, 144, 878, 446, "#fff", "#deddeb") +
    text(312, 183, "Variants and States", 23, ink, 600);
  const xs = [494, 660, 826, 992],
    names = ["Default", "Hover", "Focus", "Disabled"];
  names.forEach(
    (s, i) =>
      (b += text(xs[i] + 64, 225, s, 15, muted, 600, 'text-anchor="middle"')),
  );
  ["Primary", "Secondary", "Destructive"].forEach((variant, row) => {
    const y = 254 + row * 98;
    b += text(312, y + 29, variant, 17, ink, 600);
    xs.forEach((x, col) => {
      let fill =
        row === 0
          ? col === 1
            ? "#3c208f"
            : violet
          : row === 1
            ? "#fff"
            : "#c8314f";
      let fg = row === 1 ? ink : "#fff";
      if (col === 3) {
        fill = row === 1 ? "#f0f0f4" : row === 0 ? "#d7cfee" : "#f4d3db";
        fg = "#8d879b";
      }
      if (col === 2)
        b += rect(
          x - 3.5,
          y - 3.5,
          135,
          51,
          "none",
          row === 2 ? "#a92441" : "#8264d4",
          6,
        ).replace("<rect", '<rect stroke-width="3"');
      b +=
        rect(x, y, 128, 44, fill, row === 1 ? "#cdd0df" : "none", 4) +
        text(
          x + 64,
          y + 28,
          row === 2 ? "Delete" : "Save",
          16,
          fg,
          600,
          'text-anchor="middle"',
        );
    });
  });
  b +=
    rect(288, 614, 878, 134, "#fff", "#deddeb") +
    text(312, 651, "Input Validation", 21, ink, 600) +
    text(312, 684, "Email Address", 14, muted) +
    rect(446, 662, 434, 42, "#fff", "#c8314f", 4) +
    text(460, 690, "alex@", 16, ink) +
    text(446, 728, "Enter a valid email address.", 14, "#b92243");
  b +=
    rect(288, 770, 878, 110, "#f5f4fb", "#deddeb") +
    text(312, 804, "HTML", 15, violet, 600) +
    text(
      312,
      840,
      '<button type="button">Save</button>',
      18,
      ink,
      400,
      'font-family="monospace"',
    );
  b +=
    rect(1190, 144, 386, 736, "#fff", "#deddeb") +
    text(1214, 186, "Accessibility", 25, ink, 600) +
    text(1214, 231, "Primary / Default", 16, muted) +
    line(1214, 256, 1552, 256) +
    text(1214, 293, "Text Contrast", 18, ink, 600) +
    text(1214, 333, `${contrast(violet.slice(1))}:1`, 32, violet, 600) +
    text(1214, 365, "White on #5032B8", 15, muted) +
    line(1214, 395, 1552, 395) +
    text(1214, 432, "Keyboard Focus", 18, ink, 600) +
    text(1214, 464, "3 px Outer Ring · 2 px Offset", 15, muted) +
    text(1214, 511, "Accessible Name", 18, ink, 600) +
    text(1214, 544, "Save · From Button Text", 15, muted) +
    line(1214, 578, 1552, 578) +
    text(1214, 617, "Component Preview", 18, ink, 600) +
    rect(1310, 654, 128, 44, violet, "none", 4) +
    text(1374, 682, "Save", 16, "#fff", 600, 'text-anchor="middle"') +
    path("M1310 715V731H1438V715", muted, 1.5) +
    text(1374, 760, "128 × 44 CSS px", 16, muted, 400, 'text-anchor="middle"') +
    text(1214, 832, "Review: Default State", 14, muted);
  return base(b, "#fcfcfe");
}

function waypoint() {
  const bg = "#101a21",
    panel = "#172630",
    fg = "#edf4f6",
    muted = "#9cb4c1",
    border = "#344b58",
    a = "#40cde1",
    z = "#b0e675";
  let b =
    header("Waypoint", "Local Model Evaluation", true) +
    pill(1420, 22, 150, "Local Run", "#a9e1a6", "#234536");
  b +=
    rect(0, 74, 236, 826, "#131f28", border, 0) +
    text(24, 119, "Evaluation Sets", 21, fg, 600) +
    rect(12, 148, 212, 56, "#173b48", a, 6) +
    text(28, 181, "Support Routing", 17, fg, 600) +
    text(28, 244, "Code Review", 17, muted) +
    text(28, 300, "Retrieval Checks", 17, muted);
  b +=
    text(264, 117, "Run Comparison", 20, fg, 600) +
    pill(264, 138, 188, "Cedar 8B", a, "#193b47") +
    pill(464, 138, 188, "Slate 14B", z, "#304430") +
    text(684, 160, "20 Cases · 28 Apr 2026", 16, muted);
  b +=
    rect(260, 194, 330, 120, panel, border) +
    rect(606, 194, 330, 120, panel, border) +
    rect(952, 194, 366, 120, panel, border) +
    text(280, 227, "Pass Rate", 16, muted) +
    text(280, 266, "80% / 90%", 32, fg, 600) +
    text(280, 293, "Cedar 16/20 · Slate 18/20", 14, muted) +
    text(626, 227, "Median Latency", 16, muted) +
    text(626, 266, "740 / 1,020 ms", 27, fg, 600) +
    text(626, 293, "Cedar / Slate", 14, muted) +
    text(972, 227, "Review Status", 16, muted) +
    text(972, 266, "2 Cases Flagged", 26, fg, 600) +
    text(972, 293, "Human Review Pending", 14, muted);
  b +=
    rect(260, 334, 1058, 214, panel, border) +
    text(280, 370, "Pass Rate by Model", 20, fg, 600);
  for (let n = 0; n <= 100; n += 20) {
    const x = 494 + n * 7.1;
    b +=
      line(x, 390, x, 515, border) +
      text(x, 532, `${n}%`, 13, muted, 400, 'text-anchor="middle"');
  }
  b +=
    text(280, 424, "Cedar 8B", 18, a, 600) +
    rect(494, 400, 80 * 7.1, 32, a, "none", 3) +
    text(1078, 424, "80%", 16, a, 600) +
    text(280, 488, "Slate 14B", 18, z, 600) +
    rect(494, 464, 90 * 7.1, 32, z, "none", 3) +
    text(1149, 488, "90%", 16, z, 600);
  b +=
    rect(260, 568, 1058, 308, panel, border) +
    text(280, 606, "Test Results", 22, fg, 600) +
    text(1290, 604, "6 of 20 Cases", 14, muted, 400, 'text-anchor="end"');
  const columns = [280, 345, 744, 905, 1070, 1194];
  ["ID", "Case", "Cedar 8B", "Slate 14B", "Cedar ms", "Review"].forEach(
    (s, i) => (b += text(columns[i], 646, s, 14, muted, 600)),
  );
  const rows = [
    ["001", "Password Reset", "Pass", "Pass", "620", "—"],
    ["002", "Billing Dispute", "Pass", "Pass", "840", "—"],
    ["003", "Account Deletion", "Fail", "Pass", "1,240", "Flagged"],
    ["004", "Outage Report", "Pass", "Pass", "730", "—"],
    ["005", "Unsupported Request", "Pass", "Fail", "980", "Flagged"],
    ["006", "Ambiguous Intent", "Pass", "Pass", "510", "—"],
  ];
  rows.forEach((r, i) => {
    const y = 680 + i * 34;
    if (i === 2) b += rect(270, y - 24, 1038, 32, "#293c4a", "none", 0);
    b += line(280, y + 10, 1290, y + 10, border);
    r.forEach(
      (s, j) =>
        (b += text(
          columns[j],
          y,
          s,
          j === 1 ? 15 : 14,
          s === "Fail" || s === "Flagged"
            ? "#f0b28a"
            : s === "Pass"
              ? "#b0e675"
              : fg,
        )),
    );
  });
  b +=
    rect(1340, 74, 260, 826, "#13212a", border, 0) +
    text(1360, 118, "Human Review", 22, fg, 600) +
    text(1360, 162, "Case 003", 18, fg, 600) +
    pill(1360, 180, 150, "Needs Review", "#f0c6a8", "#513a2c") +
    text(1360, 246, "Prompt", 15, muted, 600) +
    lines(1360, 276, ["Delete my account", "and all of my data."], 18, fg, 27) +
    text(1360, 362, "Expected", 15, muted, 600) +
    lines(
      1360,
      392,
      ["Route to the secure", "account-deletion flow."],
      16,
      fg,
      26,
    ) +
    text(1360, 478, "Cedar 8B · Fail", 15, "#f0b28a", 600) +
    lines(
      1360,
      508,
      ["Gave self-serve steps", "instead of routing."],
      16,
      fg,
      26,
    ) +
    text(1360, 590, "Slate 14B · Pass", 15, z, 600) +
    lines(
      1360,
      620,
      ["Requested confirmation", "and routed correctly."],
      16,
      fg,
      26,
    ) +
    text(1360, 740, "Researcher Note", 15, muted, 600) +
    lines(
      1360,
      770,
      ["Review routing behavior", "before changing the", "support workflow."],
      16,
      fg,
      26,
    );
  return base(b, bg);
}

await mkdir("references/precise", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
for (const [id, make] of Object.entries({
  threadline,
  "quiet-hours": quietHours,
  relay,
  patchwork,
  waypoint,
})) {
  const svg = make();
  await writeFile(`references/precise/${id}.svg`, svg);
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    `<style>html,body{margin:0;width:1600px;height:900px;overflow:hidden}svg{display:block}</style>${svg}`,
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `references/precise/${id}.png` });
  await page.close();
}
// Only correct the erroneous count; retain Fieldnotes' accepted notebook artwork.
const original = (
  await readFile("references/generated/fieldnotes-original.png")
).toString("base64");
const fieldSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1672" height="941"><image href="data:image/png;base64,${original}" width="1672" height="941"/><rect x="277" y="77" width="31" height="37" fill="#f5f4e9"/><text x="291" y="101" text-anchor="middle" font-family="Georgia" font-size="17" fill="#183b2d">4</text></svg>`;
await writeFile("references/precise/fieldnotes.svg", fieldSvg);
const page = await browser.newPage({
  viewport: { width: 1672, height: 941 },
  deviceScaleFactor: 1,
});
await page.setContent(`<style>body{margin:0}</style>${fieldSvg}`);
await page.screenshot({ path: "references/precise/fieldnotes.png" });
await browser.close();
console.log(
  "Exported six precise product previews. Convert to WebP and inspect the final saved outputs.",
);
