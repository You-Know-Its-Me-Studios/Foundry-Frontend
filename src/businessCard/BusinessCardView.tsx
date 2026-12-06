import { useState } from "react";
import {
  AddressBook,
  ArrowUpRight,
  DownloadSimple,
  EnvelopeSimple,
  Globe,
  Phone,
  UserCircle
} from "@/components/icons";
import type { RecipientBusinessCard } from "../services/businessCard";
import { BusinessCardFace, displayWebsite } from "./BusinessCardFace";
import { exportBusinessCardPng } from "./exportCardPng";
import styles from "./BusinessCardView.module.css";

/** A business card as its recipient sees it: the card, the photo, contact buttons, links and
 * Save Contact. The editor shows the same view as its preview, made inert. */
export function BusinessCardView({
  card,
  photoUrl,
  logoUrl,
  contactUrl,
  preview = false
}: {
  card: RecipientBusinessCard;
  photoUrl?: string;
  logoUrl?: string;
  contactUrl?: string;
  preview?: boolean;
}) {
  const [downloadingPng, setDownloadingPng] = useState(false);
  const external = { target: "_blank", rel: "noopener noreferrer" } as const;
  const actions = [
    card.email && { href: `mailto:${card.email}`, label: "Email", detail: card.email, icon: <EnvelopeSimple size={20} aria-hidden="true" /> },
    card.phone && { href: `tel:${card.phone.replace(/[^\d+]/g, "")}`, label: "Call", detail: card.phone, icon: <Phone size={20} aria-hidden="true" /> },
    card.website && { href: card.website, label: "Website", detail: displayWebsite(card.website), icon: <Globe size={20} aria-hidden="true" />, external: true }
  ].filter(Boolean) as { href: string; label: string; detail: string; icon: React.ReactNode; external?: boolean }[];
  const links = [
    ...card.links.map(link => ({ ...link, foundry: false })),
    ...(card.profileUrl ? [{ label: "Foundry Profile", url: card.profileUrl, foundry: true }] : []),
    ...(card.portfolioUrl ? [{ label: "Portfolio", url: card.portfolioUrl, foundry: true }] : [])
  ];

  const onDownloadPng = async () => {
    setDownloadingPng(true);
    try {
      await exportBusinessCardPng({
        template: card.template,
        details: card,
        custom: card.custom,
        logoUrl,
        logoCredentials: "omit"
      });
    } finally {
      setDownloadingPng(false);
    }
  };

  return (
    <article className={styles.cardView} aria-label={preview ? "Business card preview" : undefined} inert={preview || undefined}>
      <BusinessCardFace
        template={card.template}
        custom={card.custom}
        logoUrl={logoUrl}
        details={card}
        heading={preview ? "p" : "h1"}
        interactive={!preview}
      />
      <div className={styles.panel}>
        {(card.photo && photoUrl) || card.title || card.company ? (
          <div className={styles.person}>
            {card.photo && photoUrl ? (
              <img className={styles.photo} src={photoUrl} alt="" width={64} height={64} referrerPolicy="no-referrer" />
            ) : null}
            <div>
              <p className={styles.name}>{card.name}</p>
              {(card.title || card.company) && <p className={styles.role}>{[card.title, card.company].filter(Boolean).join(" · ")}</p>}
            </div>
          </div>
        ) : null}
        {actions.length > 0 && (
          <ul className={styles.actions}>
            {actions.map(action => (
              <li key={action.label}>
                <a className={styles.action} href={action.href} {...(action.external ? external : {})}>
                  {action.icon}
                  <span>
                    <strong>{action.label}</strong>
                    <span className={styles.detail}>{action.detail}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {links.length > 0 && (
          <ul className={styles.links} aria-label="Links">
            {links.map(link => (
              <li key={`${link.label}-${link.url}`}>
                <a href={link.url} {...external}>
                  {link.foundry ? <UserCircle size={18} aria-hidden="true" /> : <ArrowUpRight size={18} aria-hidden="true" />}
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        )}
        {contactUrl ? (
          <>
            <a className={`button ${styles.save}`} href={contactUrl} download>
              <AddressBook size={20} aria-hidden="true" />
              Save Contact
            </a>
            <button type="button" className={`button subtle ${styles.save}`} disabled={downloadingPng} onClick={() => void onDownloadPng()}>
              <DownloadSimple size={18} aria-hidden="true" />
              {downloadingPng ? "Preparing PNG…" : "Save Card Image (PNG)"}
            </button>
          </>
        ) : (
          <span className={`button ${styles.save}`}>
            <AddressBook size={20} aria-hidden="true" />
            Save Contact
          </span>
        )}
      </div>
    </article>
  );
}
