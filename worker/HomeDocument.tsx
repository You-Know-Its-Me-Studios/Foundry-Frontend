import { Link } from "react-router-dom";
import { List } from "@phosphor-icons/react";
import { HeaderNavigation } from "../src/app/HeaderNavigation";
import { HomeHeroView } from "../src/home/HomeHeroView";
import { HomeView } from "../src/home/HomeView";
import { HeaderAccountSlot } from "../src/components/HeaderAccountSlot";
import { initialHeaderFitScript } from "../src/app/headerFit";

// Public first paint uses the app's presentation, without reading account data or
// importing browser-only services. Interactive controllers take over at startup.
export function HomeDocument() {
  const start = "/register?app=foundry&next=%2Fprojects%2Fnew";
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <PublicHeader pathname="/" />
      <div className="app-content foundry-home-content">
        <main id="main">
          <HomeView
            start={start}
            alloy="/alloy"
            hero={<HomeHeroView start={start} />}
            showcase={
              <p className="foundry-home-load-state" role="status">
                Loading Projects…
              </p>
            }
          />
        </main>
      </div>
    </>
  );
}

export function PublicHeader({ pathname }: { pathname: string }) {
  return <><header className={`site-header${pathname === "/" ? " foundry-home-header" : ""}`}>
        <div className="site-header-inner">
          <Link className="brand" to="/" aria-label="Foundry Home">
            <img src="/media/foundry-mark.webp?v=amber" alt="" />
            <span>foundry</span>
          </Link>
          <HeaderNavigation pathname={pathname} />
          <div className="header-actions">
            <HeaderAccountSlot />
            <button
              className="icon-button site-navigation-toggle"
              type="button"
              aria-label="Open Navigation"
              aria-expanded={false}
              aria-controls="app-navigation"
              disabled
              aria-busy="true"
            >
              <List size={23} />
            </button>
          </div>
        </div>
      </header><script dangerouslySetInnerHTML={{ __html: initialHeaderFitScript() }} /></>;
}
