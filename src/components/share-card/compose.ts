/** Draws a shareable image that is a condensed version of the page it comes from: a role card
 * mirrors the role page (tags, title, project line, the role's pitch, hours and pay, the project
 * cover); a portfolio card mirrors the profile (framed photo, name, headline, availability and
 * selected work). Colors and fonts come from the site's live design tokens. */

export type RoleCard = {
  kind: "role";
  tags: string[];
  title: string;
  project: string;
  tagline?: string;
  proposition: string;
  facts: string;
  status: string;
  cover?: string;
  owner?: { name: string; avatar?: string };
  url: string;
};
export type PortfolioCard = {
  kind: "portfolio";
  name: string;
  handle?: string;
  headline?: string;
  availability?: string;
  avatar?: string;
  works: { title: string; kind?: string; image?: string }[];
  url: string;
};
/** A devlog post for one completed milestone: what shipped, how far the project is, and the
 * roles it is still recruiting for. */
export type DevlogCard = {
  kind: "devlog";
  project: string;
  milestone: string;
  summary?: string;
  progress: { complete: number; total: number };
  openRoles: number;
  cover?: string;
  url: string;
};
export type ShareCard = RoleCard | PortfolioCard | DevlogCard;

const WIDTH = 1200,
  HEIGHT = 630,
  SCALE = 2,
  PAD = 64;

function tokens() {
  const root = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => root.getPropertyValue(name).trim() || fallback;
  return {
    bg: read("--bg", "#ffffff"),
    panel: read("--panel", "#f6f2e9"),
    text: read("--text", "#1f2623"),
    muted: read("--muted", "#5e6762"),
    line: read("--line", "#d9d3c4"),
    accent: read("--accent", "#d9663f"),
    font: getComputedStyle(document.body).fontFamily || '"IBM Plex Sans", Arial, sans-serif'
  };
}

/** Loads an image for drawing. Media is fetched with the viewer's credentials (as the page shows
 * it) and decoded locally, so the canvas stays exportable; an image that cannot load is skipped. */
async function load(src?: string): Promise<ImageBitmap | undefined> {
  if (!src) return undefined;
  try {
    const response = await fetch(src, { credentials: "include", mode: "cors" });
    if (!response.ok) return undefined;
    return await createImageBitmap(await response.blob());
  } catch {
    return undefined;
  }
}

function rounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function cover(
  ctx: CanvasRenderingContext2D,
  image: ImageBitmap,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const scale = Math.max(w / image.width, h / image.height);
  const sw = w / scale,
    sh = h / scale;
  ctx.save();
  rounded(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h);
  ctx.restore();
}
/** Wraps text into at most `lines` lines within `width`, ending with an ellipsis when cut. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, lines: number) {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const out: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) out.push(line);
    line = words[i];
    if (out.length === lines) {
      line = "";
      break;
    }
  }
  if (line && out.length < lines) out.push(line);
  const cut = out.join(" ").split(" ").length < words.length;
  if (cut && out.length) {
    let last = out[out.length - 1];
    while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
    out[out.length - 1] = `${last.trimEnd()}…`;
  }
  return out;
}
function pill(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  color: string,
  filled = false
) {
  const width = ctx.measureText(label).width + 28;
  rounded(ctx, x, y, width, 36, 18);
  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  return width;
}
function avatar(
  ctx: CanvasRenderingContext2D,
  t: ReturnType<typeof tokens>,
  image: ImageBitmap | undefined,
  name: string,
  x: number,
  y: number,
  size: number,
  radius: number
) {
  if (image) cover(ctx, image, x, y, size, size, radius);
  else {
    rounded(ctx, x, y, size, size, radius);
    ctx.fillStyle = t.accent;
    ctx.fill();
    ctx.fillStyle = t.bg;
    ctx.font = `700 ${Math.round(size * 0.4)}px ${t.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const initials = name
      .split(/\s+/)
      .map(part => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
    ctx.fillText(initials, x + size / 2, y + size / 2 + 2);
    ctx.textAlign = "left";
  }
  rounded(ctx, x, y, size, size, radius);
  ctx.lineWidth = 3;
  ctx.strokeStyle = t.line;
  ctx.stroke();
}
function footer(ctx: CanvasRenderingContext2D, t: ReturnType<typeof tokens>, url: string) {
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD, HEIGHT - 84);
  ctx.lineTo(WIDTH - PAD, HEIGHT - 84);
  ctx.stroke();
  ctx.textBaseline = "middle";
  ctx.fillStyle = t.accent;
  ctx.font = `700 26px ${t.font}`;
  ctx.fillText("foundry", PAD, HEIGHT - 44);
  ctx.fillStyle = t.muted;
  ctx.font = `500 22px ${t.font}`;
  const shown = url.replace(/^https?:\/\//, "");
  ctx.textAlign = "right";
  ctx.fillText(shown, WIDTH - PAD, HEIGHT - 44);
  ctx.textAlign = "left";
}

async function drawRole(
  ctx: CanvasRenderingContext2D,
  t: ReturnType<typeof tokens>,
  card: RoleCard
) {
  const [image, ownerImage] = await Promise.all([load(card.cover), load(card.owner?.avatar)]);
  const left = PAD,
    columnWidth = 640;
  ctx.textBaseline = "top";
  // Tags, as on the role page.
  ctx.font = `600 18px ${t.font}`;
  let x = left;
  for (const tag of card.tags.slice(0, 3)) {
    const width = ctx.measureText(tag).width + 28;
    if (x + width > left + columnWidth) break;
    pill(ctx, tag, x, PAD, t.line);
    ctx.fillStyle = t.muted;
    ctx.fillText(tag, x + 14, PAD + 9);
    x += width + 10;
  }
  let y = PAD + 64;
  ctx.fillStyle = t.text;
  ctx.font = `700 54px ${t.font}`;
  for (const line of wrap(ctx, card.title, columnWidth, 2)) {
    ctx.fillText(line, left, y);
    y += 62;
  }
  y += 4;
  ctx.fillStyle = t.muted;
  ctx.font = `500 24px ${t.font}`;
  for (const line of wrap(
    ctx,
    [card.project, card.tagline].filter(Boolean).join(" · "),
    columnWidth,
    1
  )) {
    ctx.fillText(line, left, y);
    y += 34;
  }
  y += 14;
  ctx.fillStyle = t.text;
  ctx.font = `400 23px ${t.font}`;
  for (const line of wrap(ctx, card.proposition, columnWidth, 3)) {
    ctx.fillText(line, left, y);
    y += 33;
  }
  ctx.fillStyle = t.accent;
  ctx.font = `600 23px ${t.font}`;
  for (const line of wrap(ctx, card.facts, columnWidth, 1))
    ctx.fillText(line, left, Math.max(y + 16, 430));
  // Project cover, framed like the page's media, with the role's recruitment status.
  const coverX = left + columnWidth + 48,
    coverY = PAD,
    coverW = WIDTH - PAD - coverX,
    coverH = 400;
  if (image) cover(ctx, image, coverX, coverY, coverW, coverH, 20);
  else {
    rounded(ctx, coverX, coverY, coverW, coverH, 20);
    ctx.fillStyle = t.panel;
    ctx.fill();
    ctx.fillStyle = t.muted;
    ctx.font = `700 34px ${t.font}`;
    for (const [i, line] of wrap(ctx, card.project, coverW - 60, 3).entries())
      ctx.fillText(line, coverX + 30, coverY + 40 + i * 44);
  }
  rounded(ctx, coverX, coverY, coverW, coverH, 20);
  ctx.lineWidth = 3;
  ctx.strokeStyle = t.line;
  ctx.stroke();
  ctx.font = `700 18px ${t.font}`;
  const statusWidth = ctx.measureText(card.status).width + 28;
  pill(ctx, card.status, coverX + 16, coverY + coverH - 52, t.accent, true);
  ctx.fillStyle = t.bg;
  ctx.fillText(card.status, coverX + 30, coverY + coverH - 43);
  void statusWidth;
  if (card.owner) {
    avatar(ctx, t, ownerImage, card.owner.name, coverX, coverY + coverH + 22, 44, 22);
    ctx.fillStyle = t.muted;
    ctx.font = `500 20px ${t.font}`;
    ctx.textBaseline = "middle";
    ctx.fillText(
      wrap(ctx, `Posted by ${card.owner.name}`, coverW - 60, 1)[0] || "",
      coverX + 56,
      coverY + coverH + 44
    );
  }
  footer(ctx, t, card.url);
}

async function drawDevlog(
  ctx: CanvasRenderingContext2D,
  t: ReturnType<typeof tokens>,
  card: DevlogCard
) {
  const image = await load(card.cover);
  const left = PAD,
    columnWidth = 640;
  ctx.textBaseline = "top";
  ctx.font = `700 18px ${t.font}`;
  pill(ctx, "DEVLOG", left, PAD, t.accent, true);
  ctx.fillStyle = t.bg;
  ctx.fillText("DEVLOG", left + 14, PAD + 9);
  ctx.fillStyle = t.muted;
  ctx.font = `600 24px ${t.font}`;
  ctx.fillText(wrap(ctx, card.project, columnWidth - 140, 1)[0] || "", left + 132, PAD + 6);
  let y = PAD + 64;
  ctx.fillStyle = t.muted;
  ctx.font = `600 22px ${t.font}`;
  ctx.fillText("Milestone Complete", left, y);
  y += 38;
  ctx.fillStyle = t.text;
  ctx.font = `700 52px ${t.font}`;
  for (const line of wrap(ctx, card.milestone, columnWidth, 2)) {
    ctx.fillText(line, left, y);
    y += 60;
  }
  if (card.summary) {
    y += 8;
    ctx.font = `400 23px ${t.font}`;
    for (const line of wrap(ctx, card.summary, columnWidth, 2)) {
      ctx.fillText(line, left, y);
      y += 33;
    }
  }
  // Progress across every recorded milestone, then the roles still open.
  const barY = Math.max(y + 24, 400),
    share = card.progress.total
      ? Math.min(card.progress.complete, card.progress.total) / card.progress.total
      : 0;
  rounded(ctx, left, barY, columnWidth, 14, 7);
  ctx.fillStyle = t.line;
  ctx.fill();
  if (share > 0) {
    rounded(ctx, left, barY, Math.max(14, columnWidth * share), 14, 7);
    ctx.fillStyle = t.accent;
    ctx.fill();
  }
  ctx.fillStyle = t.text;
  ctx.font = `600 22px ${t.font}`;
  ctx.fillText(
    `${card.progress.complete} of ${card.progress.total} ${card.progress.total === 1 ? "milestone" : "milestones"} complete`,
    left,
    barY + 28
  );
  ctx.fillStyle = t.accent;
  ctx.textAlign = "right";
  ctx.fillText(
    `${card.openRoles} open ${card.openRoles === 1 ? "role" : "roles"}`,
    left + columnWidth,
    barY + 28
  );
  ctx.textAlign = "left";
  const coverX = left + columnWidth + 48,
    coverW = WIDTH - PAD - coverX,
    coverH = 400;
  if (image) cover(ctx, image, coverX, PAD, coverW, coverH, 20);
  else {
    rounded(ctx, coverX, PAD, coverW, coverH, 20);
    ctx.fillStyle = t.panel;
    ctx.fill();
    ctx.fillStyle = t.muted;
    ctx.font = `700 34px ${t.font}`;
    for (const [i, line] of wrap(ctx, card.project, coverW - 60, 3).entries())
      ctx.fillText(line, coverX + 30, PAD + 40 + i * 44);
  }
  rounded(ctx, coverX, PAD, coverW, coverH, 20);
  ctx.lineWidth = 3;
  ctx.strokeStyle = t.line;
  ctx.stroke();
  footer(ctx, t, card.url);
}

async function drawPortfolio(
  ctx: CanvasRenderingContext2D,
  t: ReturnType<typeof tokens>,
  card: PortfolioCard
) {
  const works = card.works.slice(0, 3);
  const [photo, ...images] = await Promise.all([
    load(card.avatar),
    ...works.map(work => load(work.image))
  ]);
  // Identity, as at the top of the profile.
  avatar(ctx, t, photo, card.name, PAD, PAD, 168, 14);
  const textX = PAD + 168 + 36,
    textWidth = WIDTH - PAD - textX;
  ctx.textBaseline = "top";
  ctx.fillStyle = t.text;
  ctx.font = `700 58px ${t.font}`;
  ctx.fillText(wrap(ctx, card.name, textWidth, 1)[0] || card.name, textX, PAD + 4);
  let y = PAD + 76;
  if (card.headline) {
    ctx.fillStyle = t.muted;
    ctx.font = `500 25px ${t.font}`;
    for (const line of wrap(ctx, card.headline, textWidth, 2)) {
      ctx.fillText(line, textX, y);
      y += 34;
    }
  }
  if (card.availability) {
    ctx.font = `600 18px ${t.font}`;
    pill(ctx, card.availability, textX, Math.max(y + 8, PAD + 132), t.accent, true);
    ctx.fillStyle = t.bg;
    ctx.fillText(card.availability, textX + 14, Math.max(y + 8, PAD + 132) + 9);
  }
  // Selected work.
  const top = PAD + 168 + 34;
  ctx.fillStyle = t.muted;
  ctx.font = `700 18px ${t.font}`;
  ctx.fillText(works.length ? "SELECTED WORK" : "PORTFOLIO", PAD, top);
  const gap = 24,
    tileW = (WIDTH - PAD * 2 - gap * 2) / 3,
    tileH = 150;
  if (!works.length) {
    ctx.fillStyle = t.text;
    ctx.font = `400 24px ${t.font}`;
    ctx.fillText("See skills, experience and work on Foundry.", PAD, top + 40);
  }
  works.forEach((work, index) => {
    const x = PAD + index * (tileW + gap),
      y = top + 34;
    const image = images[index];
    if (image) cover(ctx, image, x, y, tileW, tileH, 14);
    else {
      rounded(ctx, x, y, tileW, tileH, 14);
      ctx.fillStyle = t.panel;
      ctx.fill();
    }
    rounded(ctx, x, y, tileW, tileH, 14);
    ctx.lineWidth = 2;
    ctx.strokeStyle = t.line;
    ctx.stroke();
    ctx.fillStyle = t.text;
    ctx.font = `600 21px ${t.font}`;
    ctx.fillText(wrap(ctx, work.title, tileW, 1)[0] || "", x, y + tileH + 12);
  });
  footer(ctx, t, card.url);
}

/** Renders the card and returns it as a PNG. */
export async function composeShareCard(card: ShareCard): Promise<Blob> {
  const t = tokens();
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * SCALE;
  canvas.height = HEIGHT * SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot create the image. Copy the link instead.");
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (card.kind === "role") await drawRole(ctx, t, card);
  else if (card.kind === "devlog") await drawDevlog(ctx, t, card);
  else await drawPortfolio(ctx, t, card);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      blob =>
        blob
          ? resolve(blob)
          : reject(new Error("The image could not be created. Copy the link instead.")),
      "image/png"
    )
  );
}
