import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { PageLoader } from "../components/loading/Loaders";
import { RootFlag } from "../app/rootFlags";
import { treelessMode } from "./spineModes";
import "./shell-frame.css";

/** The same shell geometry before the lazy module or account is ready, with the tree left out where
 * the address has none (Pulse, Settings, Explore Hubs, Create a Hub). No private content mounts. */
export function ShellPending({ label, children }: { label: string; children?: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div
      className="alloy-app alloy-layout alloy-layout-pending"
      data-tree={treelessMode(pathname) ? "none" : undefined}
    >
      <RootFlag name="alloySurface" />
      <RootFlag name="alloyLayout" />
      <span className="alloy-shell-brand">
        <img src="/media/alloy-mark.svg?v=copper" alt="" width={32} height={32} />
        <span>alloy</span>
      </span>
      <div className="alloy-toolbar alloy-context-toolbar" aria-hidden="true" />
      <div className="alloy-sidebar" aria-hidden="true" />
      <div className="alloy-sidebar-account" aria-hidden="true" />
      <div className="alloy-content">
        <main id="alloy-main" className="alloy-main" tabIndex={-1}>
          {children || <PageLoader label={label} />}
        </main>
      </div>
    </div>
  );
}
