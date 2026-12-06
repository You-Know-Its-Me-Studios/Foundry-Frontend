import { Check } from "@/components/icons";
import { alloyPath, foundryUrl, glintUrl } from "../domain/origins";
import { ResponsiveMedia } from "./ResponsiveMedia";

export type FamilySurface = "foundry" | "alloy" | "glint" | "glint-studio";

function initialsFor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.length === 1
    ? parts[0].slice(0, 2).toUpperCase()
    : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Family Cue #01: Identical 24px circular account portrait or initials across all four surfaces. */
export function FamilyAccountPortrait({
  name,
  avatarMediaId,
  avatarUrl
}: {
  name: string;
  avatarMediaId?: string | null;
  avatarUrl?: string | null;
}) {
  const fallback = <span aria-hidden="true">{initialsFor(name)}</span>;
  return (
    <span className="family-account-portrait" aria-hidden="true">
      {avatarMediaId || avatarUrl ? (
        <ResponsiveMedia
          mediaId={avatarMediaId || undefined}
          src={avatarUrl || undefined}
          imageWidth={128}
          sizes="24px"
          alt=""
          width={24}
          height={24}
          fallback={fallback}
          retryable={false}
        />
      ) : (
        fallback
      )}
    </span>
  );
}

/**
 * Family Cue #02: Switch product menu block placed directly below account identity.
 * Always ordered Foundry (A), Alloy (B), Glint (C), with Glint Studio nested under C.
 */
export function FamilySwitchProduct({
  current,
  showPublisher = true,
  compact = false,
  onSelect
}: {
  current: FamilySurface;
  showPublisher?: boolean;
  /** Horizontal 3-pill strip for lean mobile drawers. */
  compact?: boolean;
  onSelect?: () => void;
}) {
  const foundryHref = foundryUrl("/");
  const alloyHref = alloyPath("/alloy");
  // glintUrl, not glintPath: this menu also renders on Foundry and Alloy, where a same-host /glint
  // address doesn't exist.
  const glintHref = glintUrl("/");
  const studioHref = glintUrl("/studio");

  const items: Array<{
    key: FamilySurface;
    label: string;
    purpose: string;
    href: string;
    nested?: boolean;
  }> = [
    { key: "foundry", label: "Foundry", purpose: "Creators, roles, Learning & Marketplace", href: foundryHref },
    { key: "alloy", label: "Alloy", purpose: "Private project rooms, board & reviews", href: alloyHref },
    { key: "glint", label: "Glint", purpose: "Instant browser games", href: glintHref },
    ...(showPublisher && !compact
      ? [
          {
            key: "glint-studio" as const,
            label: "Glint Studio",
            purpose: "Game builds & release register",
            href: studioHref,
            nested: true
          }
        ]
      : [])
  ];

  if (compact) {
    return (
      <div className="family-switch-pills" role="group" aria-label="Switch app">
        {items.map(item => {
          const active = item.key === current || (current === "glint-studio" && item.key === "glint");
          return (
            <a
              key={item.key}
              href={item.href}
              className={`family-switch-pill${active ? " is-current" : ""}`}
              aria-current={active ? "page" : undefined}
              onClick={onSelect}
            >
              {item.label}
            </a>
          );
        })}
      </div>
    );
  }

  return (
    <div className="family-switch-group" role="group" aria-label="Switch product">
      <p className="family-switch-heading">Switch product</p>
      {items.map(item => {
        const active = item.key === current;
        return (
          <a
            key={item.key}
            href={item.href}
            className={`family-switch-item${item.nested ? " is-nested" : ""}${active ? " is-current" : ""}`}
            aria-current={active ? "page" : undefined}
            onClick={onSelect}
          >
            <span className="family-switch-copy">
              <strong>{item.label}</strong>
              <small>{item.purpose}</small>
            </span>
            {active && <Check size={16} aria-hidden="true" />}
          </a>
        );
      })}
    </div>
  );
}

/** Family Cue #04: Account ownership line rendered only inside Account panels and Sign-In pages. */
export function FamilyOwnershipLine({
  manageHref = foundryUrl("/workspace/account"),
  onNavigate
}: {
  manageHref?: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="family-ownership-line">
      <span>One account across Foundry, Alloy, Glint &amp; Amity AI · A product of You Know Its Me Studios</span>
      <a href={manageHref} onClick={onNavigate}>
        Manage account
      </a>
    </div>
  );
}
