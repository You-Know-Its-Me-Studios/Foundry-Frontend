import { isPublicPortfolioPath } from "../domain/site-hosts";
import { createContext, useContext, type ReactNode } from "react";
import { FoundryHeader } from "./FoundryHeader";
import { FoundryFooter } from "../components/FoundryFooter";
import { initialHeaderFitScript } from "./headerFit";

/** Only server-rendered public media needs an explicit configured API origin. */
export const PublicApiBase = createContext<string | undefined>(undefined);
export const usePublicApiBase = () => useContext(PublicApiBase);

/** The server and the browser's first hydrated render use this exact shell. */
export function PublicPageFrame({ pathname, children }: { pathname: string; children: ReactNode }) {
  const home = pathname === "/";
  const standalonePortfolio = isPublicPortfolioPath(pathname);
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    {!standalonePortfolio && <>
      <FoundryHeader pathname={pathname} />
      <script dangerouslySetInnerHTML={{ __html: initialHeaderFitScript() }} />
    </>}
    <div className={home ? "app-content foundry-home-content" : "app-content"} data-application="foundry">
      <main id="main">{children}</main>
      {!home && !standalonePortfolio && <FoundryFooter />}
    </div>
  </>;
}
