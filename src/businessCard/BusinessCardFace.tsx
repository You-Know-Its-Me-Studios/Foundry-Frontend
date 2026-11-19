import { useLayoutEffect, useRef, type ReactNode } from "react";
import { CardArt, type CardTemplate } from "./CardArt";
import styles from "./BusinessCard.module.css";

export type CardFaceDetails = {
  name: string;
  title?: string;
  company?: string;
  email?: string;
  phone?: string;
  website?: string;
};

/** "https://www.studio.example/" reads as "studio.example" on a card. */
export function displayWebsite(url: string) {
  return url.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
}

/** How wide each line may grow, as a percentage of the card's width. Names may run over the top
 * band the artwork leaves clear; titles and contact lines keep to the text column. */
const NAME_ZONE: Record<CardTemplate, number> = { chalkboard: 59, watercolor: 66, sketchbook: 67 };
const LINE_ZONE: Record<CardTemplate, number> = { chalkboard: 50, watercolor: 50, sketchbook: 50.5 };
/** The smallest a name or title may shrink, and the smallest the contact lines may shrink before
 * the longest is cut short with an ellipsis. */
const MIN_SCALE = 0.32,
  MIN_ROW_SCALE = 0.5;

/** Shrinks each [data-fit] line until it fits its zone; lines in one [data-fit-group] share the
 * smallest scale so they read as a set. Sizes are in container units, so the scale holds at every
 * card width; it is measured again once the hand font has loaded. */
function useFitLines(card: React.RefObject<HTMLDivElement | null>, key: string) {
  useLayoutEffect(() => {
    const element = card.current;
    if (!element) return;
    const fit = () => {
      const width = element.clientWidth;
      if (!width) return;
      const lines = [...element.querySelectorAll<HTMLElement>("[data-fit]")];
      const scales = lines.map(line => {
        // Measure the full line: lift its width cap (which otherwise ellipsizes it) meanwhile.
        line.style.setProperty("--fit", "1");
        line.style.maxWidth = "none";
        const room = (Number(line.dataset.fit) / 100) * width * 0.98;
        const natural = line.scrollWidth;
        line.style.maxWidth = "";
        return Math.min(1, room / natural);
      });
      const groups = new Map<string, number>();
      lines.forEach((line, index) => {
        const group = line.dataset.fitGroup;
        if (group) groups.set(group, Math.min(groups.get(group) ?? 1, scales[index]));
      });
      lines.forEach((line, index) => {
        const group = line.dataset.fitGroup;
        const scale = group ? Math.max(MIN_ROW_SCALE, groups.get(group)!) : Math.max(MIN_SCALE, scales[index]);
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

const icon = (d: string) => (
  <svg className={styles.icon} viewBox="0 0 28 24" aria-hidden="true" focusable="false">
    <path d="M3 5 L1 1 M8 3 L8 0 M13 5 L15 2" className={styles.iconTicks} />
    <path d={d} />
  </svg>
);
const ICONS = {
  email: icon("M6 8 H25 V21 H6 Z M6 8 L15.5 15 L25 8"),
  phone: icon("M9 8 C8 9 8 12 10 15 C12 18 15 21 18 21 C20 21 21 20 21 19 L18 16 L16 17 C14 16 12 14 11 12 L12 10 L9 8 Z"),
  website: icon("M8 9 H23 V18 H8 Z M5 21 H26")
};

/** The front of a business card in one of the three designs. Only the details given appear. */
export function BusinessCardFace({ template, details, heading = "p" }: { template: CardTemplate; details: CardFaceDetails; heading?: "h1" | "p" }) {
  const words = details.name.trim().split(/\s+/);
  const last = words.length > 1 ? words.pop()! : "";
  const first = words.join(" ");
  const titleLine = [details.title, details.company].filter(Boolean).join(" · ");
  const rows: { key: keyof typeof ICONS; text: string; label: string }[] = [];
  if (details.email) rows.push({ key: "email", text: details.email, label: "Email" });
  if (details.phone) rows.push({ key: "phone", text: details.phone, label: "Phone" });
  if (details.website) rows.push({ key: "website", text: displayWebsite(details.website), label: "Website" });
  const Name = heading;
  const card = useRef<HTMLDivElement>(null);
  useFitLines(card, `${template}|${details.name}|${titleLine}|${rows.map(row => row.text).join("|")}`);
  const highlighted = (word: string): ReactNode => (
    <span className={styles.highlight}>
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {template === "chalkboard" ? (
          <path d="M2 18 L8 13 L30 15 L52 11 L80 13 L98 9 L96 16 L99 22 L74 23 L60 28 L34 25 L12 28 L4 24 Z M6 20 L92 17 M10 24 L88 21" />
        ) : (
          <path d="M3 6 L30 4 L62 6 L97 3 L95 15 L98 27 L64 25 L34 28 L2 26 L4 15 Z" />
        )}
      </svg>
      <span>{word}</span>
    </span>
  );
  return (
    <div ref={card} className={styles.card} data-template={template}>
      <CardArt template={template} />
      <div className={styles.text}>
        <div className={styles.nameBlock}>
          {template === "watercolor" && (
            <svg className={styles.label} viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              <path className={styles.labelShadow} d="M3 12 L22 9 L24 13 L60 8 L63 11 L98 9 L99 36 L74 37 L71 40 L36 37 L33 40 L4 38 Z" />
              <path d="M1 6 L20 3 L22 7 L58 2 L61 5 L96 3 L97 31 L72 32 L69 35 L34 32 L31 35 L2 33 Z" />
            </svg>
          )}
          {template === "watercolor" && <span className={styles.tape} aria-hidden="true" />}
          <Name className={styles.name} data-fit={NAME_ZONE[template]}>
            {template === "watercolor" ? (
              details.name
            ) : last ? (
              <>
                {first} {highlighted(last)}
              </>
            ) : (
              highlighted(first)
            )}
          </Name>
        </div>
        {titleLine && (
          <p className={styles.title} data-fit={LINE_ZONE[template]}>
            <span>{titleLine}</span>
          </p>
        )}
        {rows.length > 0 && (
          <ul className={styles.rows}>
            {rows.map(row => (
              <li key={row.key} data-fit={LINE_ZONE[template]} data-fit-group="rows">
                {template !== "sketchbook" && ICONS[row.key]}
                <span className="sr-only">{row.label}: </span>
                <span className={styles.rowText}>{row.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
