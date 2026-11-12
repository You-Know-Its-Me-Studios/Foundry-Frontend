import { createContext, useContext, type HTMLAttributes } from "react";
import "./page-frame.css";
import { UNSAFE_LocationContext } from "react-router-dom";
import { layoutFamily } from "../domain/layout-family";

const WithinPageFrame = createContext(false);

/** Routed workspace tools share their parent's frame; direct public routes own one. */
export function PageFrame({ children, className, ...props }: HTMLAttributes<HTMLDivElement>) {
  const nested = useContext(WithinPageFrame);
  const location = useContext(UNSAFE_LocationContext);
  const family = layoutFamily(
    location?.location.pathname || "/portfolio",
    location?.location.search
  );
  if (nested)
    return (
      <div
        {...props}
        className={className ? `page-frame-content ${className}` : "page-frame-content"}
      >
        {children}
      </div>
    );
  return (
    <WithinPageFrame.Provider value={true}>
      <div
        {...props}
        data-layout={family}
        className={className ? `page-frame foundry-page ${className}` : "page-frame foundry-page"}
      >
        {children}
      </div>
    </WithinPageFrame.Provider>
  );
}
