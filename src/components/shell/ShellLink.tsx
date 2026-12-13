import type { FocusEventHandler, PointerEventHandler, ReactNode } from "react";
import { Link } from "../ApplicationNavigation";
import type { FamilySurface } from "../FamilyAccountCues";

/** The apps that share the shell. Glint Studio is Glint's maker side and keeps Glint current. */
export type ShellApp = "foundry" | "alloy" | "glint" | "studio";
/** Each app's entry in the app switcher. */
export const SWITCHER_SURFACE: Record<ShellApp, FamilySurface> = {
  foundry: "foundry",
  alloy: "alloy",
  glint: "glint",
  studio: "glint-studio"
};

/** One destination in the rail, the phone tabs or the More drawer. */
export type ShellLinkItem = {
  label: string;
  href: string;
  icon: ReactNode;
  /** "page" on the destination itself, "true" anywhere inside it. */
  current?: boolean | "page" | "true";
  /** Unread or waiting items, shown as a count beside the label. */
  count?: number;
  /** Optional status badge beside the label (e.g. vermilion LIVE or In Dev pill for Live & Play). */
  badge?: {
    label: string;
    tone?: "live" | "accent" | "neutral" | "dev";
  };
  /** Optional product surface identity override for this destination's active highlight and badge. */
  surface?: FamilySurface;
  /** Another app's page (or this app on another host): an ordinary link, in this tab. */
  crossApp?: boolean;
  /** Load the page's code and data once the person clearly means to open it. */
  prefetch?: boolean;
};

export type ShellGroup = {
  id: string;
  label?: string;
  /** Product surface identity applied to this navigation group (Foundry, Alloy, Glint, Glint Studio). */
  surface?: FamilySurface;
  items: ShellLinkItem[];
  /** Collapses the group behind a one-click disclosure header (e.g. Day-1 "Start Creating"). */
  collapsible?: boolean;
  /** Initial expanded state when `collapsible` is true; also opens automatically if a child is current. */
  defaultOpen?: boolean;
};

/** A rail entry that acts in place instead of opening a page, such as Alloy's Jump to…, which
 * opens its command palette. It leads the rail and, on phones, the More drawer's destinations. */
export type ShellAction = {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  /** It opens a dialog. */
  dialog?: boolean;
  /** The keys that do the same, for assistive technology, such as "Control+K". */
  keyshortcuts?: string;
  /** Those keys as shown, such as "Ctrl K"; shown only where a keyboard is likely. */
  keyLabel?: string;
};

export const countLabel = (count: number) => (count > 99 ? "99+" : String(count));

/** An in-app link through the router, or a plain link for another app. Either way it opens here. */
export function ShellLink({
  item,
  className,
  onClick,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  children
}: {
  item: ShellLinkItem;
  className?: string;
  onClick?: () => void;
  onPointerEnter?: PointerEventHandler<HTMLAnchorElement>;
  onPointerLeave?: PointerEventHandler<HTMLAnchorElement>;
  onFocus?: FocusEventHandler<HTMLAnchorElement>;
  onBlur?: FocusEventHandler<HTMLAnchorElement>;
  children: ReactNode;
}) {
  const current = item.current === true ? "page" : item.current || undefined;
  const props = {
    className,
    "aria-current": current,
    "data-surface": item.surface,
    onClick,
    onPointerEnter,
    onPointerLeave,
    onFocus,
    onBlur
  } as const;
  return item.crossApp ? (
    <a {...props} href={item.href} suppressHydrationWarning>
      {children}
    </a>
  ) : (
    <Link {...props} to={item.href} prefetch={item.prefetch ? "intent" : undefined}>
      {children}
    </Link>
  );
}
