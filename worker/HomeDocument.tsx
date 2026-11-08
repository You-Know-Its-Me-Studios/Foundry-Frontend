import { FoundryHeader } from "../src/app/FoundryHeader";
import { HomeHeroView } from "../src/home/HomeHeroView";
import { HomeView } from "../src/home/HomeView";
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
      <div
        className="app-content foundry-home-content"
        data-application="foundry"
      >
        <main id="main">
          <HomeView
            start={start}
            alloy="/alloy"
            hero={<HomeHeroView start={start} />}
            peopleState={{ status: "loading" }}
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
  return (
    <>
      <FoundryHeader pathname={pathname} />
      <script dangerouslySetInnerHTML={{ __html: initialHeaderFitScript() }} />
    </>
  );
}
