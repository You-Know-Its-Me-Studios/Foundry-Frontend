import type { ReactNode } from "react";
import { Bell, CaretDown } from "@phosphor-icons/react";

/** Reserves the real controls' geometry without guessing identity or read state. */
export function HeaderAccountPending() {
  return (
    <div
      className="header-account header-account-loading"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Checking sign-in…</span>
      <span className="notification-menu" aria-hidden="true">
        <span className="icon-button notification-link">
          <Bell size={18} />
        </span>
      </span>
      <span className="header-profile" aria-hidden="true">
        <span className="avatar small" />
        <span className="icon-button account-toggle">
          <CaretDown size={16} />
        </span>
      </span>
    </div>
  );
}

/** Account geometry is public; identity and available actions remain server-resolved. */
export function HeaderAccountSlot({ children }: { children?: ReactNode }) {
  return (
    <div className="header-account-slot">
      {children ?? <HeaderAccountPending />}
    </div>
  );
}
