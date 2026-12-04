import { ArrowUpRight, type Icon } from "@/components/icons";
import { Link } from "./ApplicationNavigation";
import styles from "./SurfaceHubBar.module.css";

export type SurfaceHubLink = {
  label: string;
  to: string;
  active?: boolean;
  external?: boolean;
  Icon?: Icon;
  onClick?: () => void;
};

/** Compact cross-room hub bar uniting related Foundry/Glint destinations under one mental model
 * (Creator Studio, Unified Library, Builder Presence). */
export function SurfaceHubBar({
  label,
  ariaLabel,
  items
}: {
  label: string;
  ariaLabel: string;
  items: SurfaceHubLink[];
}) {
  return (
    <nav className={styles.bar} aria-label={ariaLabel}>
      <span className={styles.title}>{label}</span>
      <div className={styles.links}>
        {items.map(item => {
          const className = `${styles.link}${item.active ? ` ${styles.active}` : ""}`;
          if (item.onClick) {
            return (
              <button
                key={item.to}
                type="button"
                className={className}
                aria-current={item.active ? "page" : undefined}
                onClick={item.onClick}
              >
                {item.Icon && <item.Icon size={15} aria-hidden="true" />}
                <span>{item.label}</span>
              </button>
            );
          }
          if (item.external) {
            return (
              <a
                key={item.to}
                href={item.to}
                target="_blank"
                rel="noopener noreferrer"
                className={className}
              >
                {item.Icon && <item.Icon size={15} aria-hidden="true" />}
                <span>{item.label}</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            );
          }
          return (
            <Link
              key={item.to}
              to={item.to}
              prefetch="intent"
              className={className}
              aria-current={item.active ? "page" : undefined}
            >
              {item.Icon && <item.Icon size={15} aria-hidden="true" />}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
