import type { ReactNode } from "react";
import { Link } from "./ApplicationNavigation";
import { authenticationPath, type Application } from "../domain/application";

/** Shown to signed-out visitors and while the session resolves, so the account geometry and the
 * primary Sign Up action stay in place after hydration without guessing identity or read state. */
export function HeaderSignedOut({
  application = "foundry",
  next
}: {
  application?: Application;
  next?: string;
}) {
  return (
    <div className="header-account">
      <Link className="button subtle header-sign-in" to={authenticationPath("/sign-in", application, next)}>
        Sign In
      </Link>
      <Link className="button header-sign-in" to={authenticationPath("/register", application, next)}>
        Sign Up
      </Link>
    </div>
  );
}

/** Account geometry is public; identity and available actions remain server-resolved. */
export function HeaderAccountSlot({ children }: { children?: ReactNode }) {
  return <div className="header-account-slot">{children ?? <HeaderSignedOut />}</div>;
}
