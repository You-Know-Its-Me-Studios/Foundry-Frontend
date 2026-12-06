import { useLayoutEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import {
  CardArt,
  displayWebsite,
  extractInitials,
  isLightHex,
  mixHex,
  normalizeCardTemplate,
  resolveCardDesign,
  type CardTemplate,
  type CustomCardDesign,
  type PublicCustomCardDesign
} from "./CardArt";
import styles from "./BusinessCard.module.css";

export { displayWebsite };

export type CardFaceDetails = {
  name: string;
  title?: string;
  company?: string;
  email?: string;
  phone?: string;
  website?: string;
};

const MIN_SCALE = 0.45;

/** Shrinks each [data-fit] line until it stays inside its zone; lines in one [data-fit-group]
 * share the smallest scale so contact rows stay visually balanced and never clip long emails. */
function useFitLines(card: React.RefObject<HTMLDivElement | null>, key: string) {
  useLayoutEffect(() => {
    const element = card.current;
    if (!element) return;
    const fit = () => {
      const width = element.clientWidth;
      if (!width) return;
      const lines = [...element.querySelectorAll<HTMLElement>("[data-fit]")];
      const scales = lines.map(line => {
        line.style.setProperty("--fit", "1");
        line.style.maxWidth = "none";
        const room = (Number(line.dataset.fit) / 100) * width * 0.98;
        const natural = line.scrollWidth;
        line.style.maxWidth = "";
        return natural > 0 ? Math.min(1, room / natural) : 1;
      });
      const groups = new Map<string, number>();
      lines.forEach((line, index) => {
        const group = line.dataset.fitGroup;
        if (group) groups.set(group, Math.min(groups.get(group) ?? 1, scales[index]));
      });
      lines.forEach((line, index) => {
        const group = line.dataset.fitGroup;
        const scale = group ? Math.max(0.35, groups.get(group)!) : Math.max(MIN_SCALE, scales[index]);
        line.style.setProperty("--fit", String(scale));
      });
    };
    fit();
    let live = true;
    void document.fonts?.ready.then(() => live && fit());
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    observer?.observe(element);
    return () => {
      live = false;
      observer?.disconnect();
    };
  }, [card, key]);
}

const ICONS = {
  email: (
    <svg className={styles.icon} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
      <path d="M3.2 5.6 L10 10.8 L16.8 5.6" />
    </svg>
  ),
  phone: (
    <svg className={styles.icon} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d="M5.4 3.6 H8.2 L9.4 6.8 L7.6 8.1 C8.5 10.0 10.0 11.5 11.9 12.4 L13.2 10.6 L16.4 11.8 V14.6 C16.4 15.6 15.6 16.4 14.6 16.4 C8.5 16.0 4.0 11.5 3.6 5.4 C3.6 4.4 4.4 3.6 5.4 3.6 Z" />
    </svg>
  ),
  website: (
    <svg className={styles.icon} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <circle cx="10" cy="10" r="7.2" />
      <path d="M2.8 10 H17.2 M10 2.8 C12.2 5.0 12.2 15.0 10 17.2 C7.8 15.0 7.8 5.0 10 2.8 Z" />
    </svg>
  )
};

export function BusinessCardFace({
  template,
  details,
  custom,
  logoUrl,
  heading = "p",
  interactive = false
}: {
  template: CardTemplate;
  details: CardFaceDetails;
  custom?: PublicCustomCardDesign | CustomCardDesign;
  logoUrl?: string;
  heading?: "h1" | "p";
  interactive?: boolean;
}) {
  const normalized = normalizeCardTemplate(template);
  const design = resolveCardDesign(normalized, custom);
  const bgMid = mixHex(design.bgStart, design.bgEnd, 0.5);
  const light = isLightHex(bgMid);
  const mutedInk = mixHex(design.textColor, bgMid, light ? 0.34 : 0.32);
  const accentBright = mixHex(design.accentColor, "#FFFFFF", 0.42);
  const initials = extractInitials(details.name);

  const rows: { key: keyof typeof ICONS; text: string; label: string }[] = [];
  if (details.email) rows.push({ key: "email", text: details.email, label: "Email" });
  if (details.phone) rows.push({ key: "phone", text: details.phone, label: "Phone" });
  if (details.website) rows.push({ key: "website", text: displayWebsite(details.website), label: "Website" });

  const Name = heading;
  const card = useRef<HTMLDivElement>(null);
  const nameZone = design.layout === "centered" ? 84 : design.layout === "split" ? 58 : 62;
  const lineZone = design.layout === "centered" ? 86 : design.layout === "split" ? 60 : 66;
  const hasTopCenterMark = design.layout === "centered" && design.markMode !== "none";

  useFitLines(
    card,
    `${normalized}|${design.layout}|${design.font}|${details.name}|${details.title ?? ""}|${details.company ?? ""}|${rows.map(r => r.text).join("|")}`
  );

  const cardVars = {
    "--card-bg": design.bgEnd,
    "--card-ink": design.textColor,
    "--card-muted": mutedInk,
    "--card-accent": design.accentColor,
    "--card-accent-bright": accentBright
  } as CSSProperties;

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive || !card.current) return;
    const rect = card.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 7;
    const ry = (px - 0.5) * 9;
    card.current.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    card.current.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    card.current.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    card.current.style.setProperty("--sheen-angle", `${(104 + px * 38).toFixed(1)}deg`);
    card.current.style.setProperty("--sheen-op", "1");
  };

  const onPointerLeave = () => {
    if (!interactive || !card.current) return;
    card.current.style.transform = "";
    card.current.style.setProperty("--sheen-op", "0");
  };

  return (
    <div
      ref={card}
      className={styles.card}
      style={cardVars}
      data-template={normalized}
      data-finish={design.finish}
      data-layout={design.layout}
      data-font={design.font}
      data-tone={light ? "light" : "dark"}
      data-edge={design.edgeStripe}
      data-centered-mark={hasTopCenterMark || undefined}
      onPointerMove={interactive ? onPointerMove : undefined}
      onPointerLeave={interactive ? onPointerLeave : undefined}
    >
      <CardArt template={normalized} custom={design} initials={initials} logoUrl={logoUrl} />
      <div className={styles.content}>
        <div className={styles.identity}>
          <Name className={styles.name} data-fit={nameZone}>
            {details.name}
          </Name>
          {details.title && (
            <p className={styles.role} data-fit={lineZone}>
              {details.title}
            </p>
          )}
          {details.company && (
            <p className={styles.company} data-fit={lineZone}>
              {details.company}
            </p>
          )}
          {(details.title || details.company || rows.length > 0) && <div className={styles.divider} aria-hidden="true" />}
        </div>
        {rows.length > 0 && (
          <ul className={styles.rows}>
            {rows.map(row => (
              <li
                key={row.key}
                className={row.key === "website" ? styles.rowUrl : row.key === "phone" ? styles.rowPhone : undefined}
                data-fit={lineZone}
                data-fit-group="rows"
              >
                {ICONS[row.key]}
                <span className="sr-only">{row.label}: </span>
                <span>{row.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {interactive && <div className={styles.sheen} aria-hidden="true" />}
    </div>
  );
}
