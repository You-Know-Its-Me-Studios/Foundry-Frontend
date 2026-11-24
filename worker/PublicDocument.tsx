import { Route, Routes, StaticRouter } from "react-router-dom";
import { AppContext, type AppState } from "../src/app/state";
import { PageResourceCache } from "../src/app/resources";
import type { PublicSnapshot } from "../src/app/publicSnapshot";
import { services } from "../src/services";
import { PublicApiBase, PublicPageFrame } from "../src/app/publicPresentation";
import { RouteDataContext } from "../src/app/data";
import { resolvedPublicPage } from "../src/app/publicPages";

const noAction = async (): Promise<never> => { throw new Error("Public documents do not perform account actions."); };

/** Shared HTML tree for edge SSR and the browser's initial hydration. The
 * application router takes over once its authenticated bootstrap can run. */
export function PublicPageDocument({ snapshot, apiBase }: { snapshot: PublicSnapshot; apiBase: string }) {
  return <StaticRouter location={snapshot.location}>
    <PublicPageFrame pathname={snapshot.location.split("?")[0]}>
      <PublicDocument snapshot={snapshot} apiBase={apiBase} />
    </PublicPageFrame>
  </StaticRouter>;
}

/** The same route components render anonymous initial HTML and the interactive app.
 * No effect or loader runs during static rendering: only explicitly supplied,
 * anonymously authorized resource snapshots are available to this tree. The page's code is
 * loaded beforehand (src/app/publicPages.tsx): every page at the edge, the one matched page in
 * the browser. */
export function PublicDocument({ snapshot, apiBase }: { snapshot: PublicSnapshot; apiBase: string }) {
  const page = resolvedPublicPage(snapshot.location);
  const resources = new PageResourceCache();
  for (const entry of snapshot.resources) resources.get(entry.key).set(() => entry.data);
  const value: AppState = { application: "foundry", data: snapshot.data, resources, providers: [], account: null, appLoading: false, publicPresentation: true,
    services, refresh: noAction, refreshAccount: noAction, refreshNotifications: noAction, refreshNotificationSummary: noAction,
    act: noAction, toast: () => {} };
  const route = snapshot.data as typeof snapshot.data & { pages?: Record<string, { page: number; pageSize: number; total: number }>; counts?: Record<string, number> };
  return <PublicApiBase.Provider value={apiBase}><AppContext.Provider value={value}><RouteDataContext.Provider value={{ loading: false, refresh: noAction, pages: route.pages || {}, counts: route.counts }}><Routes>
    {page && <Route path={page.path} element={<page.Component {...page.props} />} />}
  </Routes></RouteDataContext.Provider></AppContext.Provider></PublicApiBase.Provider>;
}
