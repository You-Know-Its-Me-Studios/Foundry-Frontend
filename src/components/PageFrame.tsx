import type { ReactNode } from "react";
import "./page-frame.css";

export function PageFrame({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className ? `page-frame ${className}` : "page-frame"}>{children}</div>;
}
