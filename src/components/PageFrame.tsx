import { createContext, useContext, type HTMLAttributes } from "react";
import "./page-frame.css";

const WithinPageFrame = createContext(false);

/** Routed workspace tools share their parent's frame; direct public routes own one. */
export function PageFrame({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  const nested = useContext(WithinPageFrame);
  if (nested) return <div {...props} className={className ? `page-frame-content ${className}` : "page-frame-content"}>{children}</div>;
  return <WithinPageFrame.Provider value={true}><div {...props} className={className ? `page-frame foundry-page ${className}` : "page-frame foundry-page"}>{children}</div></WithinPageFrame.Provider>;
}
