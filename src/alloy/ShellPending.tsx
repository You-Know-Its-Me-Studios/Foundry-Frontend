import type { ReactNode } from "react";
import { PageLoader } from "../components/loading/Loaders";
import { FamilyBar } from "../components/FamilyBar";
import { alloyPath } from "../domain/origins";
import { RootFlag } from "../app/rootFlags";
import "./shell-frame.css";

/** Alloy's one loading state on entry, before its code, the account or the member's settings are
 * ready: the family bar (the apps and the theme only) over one loader. Nothing assumes a signed-in
 * member, so a visitor never sees a Hub layout first. */
export function ShellPending({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="alloy-app alloy-pending">
      <RootFlag name="alloySurface" />
      <FamilyBar app="alloy" home={alloyPath("/alloy")} className="alloy-bar" />
      <main id="alloy-main" className="alloy-main" tabIndex={-1}>
        {children || <PageLoader label={label} />}
      </main>
    </div>
  );
}
