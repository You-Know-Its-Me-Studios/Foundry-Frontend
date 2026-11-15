import type { ReactNode } from "react";
import { Link } from "./ApplicationNavigation";
import { authenticationPath, type Application } from "../domain/application";

/** Reserves the real controls' geometry without guessing identity or read state. */
export function HeaderAccountPending({ application = "foundry" }: { application?: Application }) {
  return (
    <div className="header-account">
      <Link className="button subtle header-sign-in" to={authenticationPath("/sign-in", application)}>Log In</Link>
      <Link className="text-link" to={authenticationPath("/register", application)}>Sign Up</Link>
    </div>
  );
}

/** Account geometry is public; identity and available actions remain server-resolved. */
export function HeaderAccountSlot({ children }: { children?: ReactNode }) {
  return <div className="header-account-slot">{children ?? <HeaderAccountPending />}</div>;
}
