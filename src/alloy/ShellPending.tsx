import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { PageLoader } from "../components/loading/Loaders";
import { FamilyBar } from "../components/FamilyBar";
import { alloyPath } from "../domain/origins";
import { RootFlag } from "../app/rootFlags";
import { treelessMode } from "./spineModes";
import "./shell-frame.css";

/** The same shell geometry before the lazy module or account is ready, with the tree left out where
 * the address has none (Pulse, Settings, Explore Hubs, Create a Hub). The family bar shows the
 * apps only; no private content mounts. */
export function ShellPending({ label, children }: { label: string; children?: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div
      className="alloy-app alloy-layout alloy-layout-pending"
      data-tree={treelessMode(pathname) ? "none" : undefined}
    >
      <RootFlag name="alloySurface" />
      <RootFlag name="alloyLayout" />
      <FamilyBar app="alloy" home={alloyPath("/alloy")} className="alloy-bar" />
      <div className="alloy-spine" aria-hidden="true" />
      <div className="alloy-toolbar alloy-context-toolbar" aria-hidden="true" />
      <div className="alloy-sidebar" aria-hidden="true" />
      <div className="alloy-content">
        <main id="alloy-main" className="alloy-main" tabIndex={-1}>
          {children || <PageLoader label={label} />}
        </main>
      </div>
    </div>
  );
}
