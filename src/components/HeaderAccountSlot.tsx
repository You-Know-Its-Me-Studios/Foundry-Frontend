import type { ReactNode } from "react";

/** Account geometry is public; identity and available actions remain server-resolved. */
export function HeaderAccountSlot({ children }: { children?: ReactNode }) {
  return <div className="header-account-slot">{children ?? <span className="header-account-loading muted" aria-busy="true">Account</span>}</div>;
}
