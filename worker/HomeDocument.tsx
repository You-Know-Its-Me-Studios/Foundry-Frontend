import { FoundryHeader } from "../src/app/FoundryHeader";
import { initialHeaderFitScript } from "../src/app/headerFit";
import type { PublicSnapshot } from "../src/app/publicSnapshot";
import { PublicDocument } from "./PublicDocument";

// Public first paint uses the app's presentation, without reading account data or
// importing browser-only services. Interactive controllers take over at startup.
export function HomeDocument({ snapshot, apiBase }: { snapshot: PublicSnapshot; apiBase: string }) {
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
          <PublicDocument snapshot={snapshot} apiBase={apiBase} />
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
