import { Route, Routes, StaticRouter } from "react-router-dom";
import { AppContext, type AppState } from "../src/app/state";
import { PageResourceCache } from "../src/app/resources";
import type { PublicSnapshot } from "../src/app/publicSnapshot";
import { Discovery } from "../src/pages/Discovery";
import { ProjectDetail, PersonDetail, RoleDetail } from "../src/pages/Details";
import { LiveInformation } from "../src/pages/LiveInformation";
import { LearningStart } from "../src/pages/BeginLearning";
import { CourseCatalog, LearningHome } from "../src/courses/CourseCatalog";
import { CourseOverview } from "../src/courses/CourseOverview";
import { CourseReader } from "../src/courses/CourseReader";
import { Learning } from "../src/pages/Learning";
import { CommunityDetail } from "../src/pages/CommunityDetail";
import { Marketplace, MarketplaceProduct, MarketplaceStore } from "../src/pages/Marketplace";
import { PublicPortfolio } from "../src/pages/Portfolio";
import { News } from "../src/pages/News";
import { Pricing } from "../src/pages/Pricing";
import { Roadmap } from "../src/pages/Roadmap";
import { services } from "../src/services";
import { PublicApiBase, PublicPageFrame } from "../src/app/publicPresentation";
import { RouteDataContext } from "../src/app/data";
import { Home } from "../src/pages/Home";
import { SellerAgreement } from "../src/pages/SellerAgreement";
import { EditorialGuide } from "../src/pages/EditorialGuide";
import { EDITORIAL_PATHS } from "../src/content/editorial-guides";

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
 * anonymously authorized resource snapshots are available to this tree. */
export function PublicDocument({ snapshot, apiBase }: { snapshot: PublicSnapshot; apiBase: string }) {
  const resources = new PageResourceCache();
  for (const entry of snapshot.resources) resources.get(entry.key).set(() => entry.data);
  const value: AppState = { application: "foundry", data: snapshot.data, resources, providers: [], account: null, appLoading: false, publicPresentation: true,
    services, refresh: noAction, refreshAccount: noAction, refreshNotifications: noAction, refreshNotificationSummary: noAction,
    act: noAction, toast: () => {} };
  const route = snapshot.data as typeof snapshot.data & { pages?: Record<string, { page: number; pageSize: number; total: number }>; counts?: Record<string, number> };
  return <PublicApiBase.Provider value={apiBase}><AppContext.Provider value={value}><RouteDataContext.Provider value={{ loading: false, refresh: noAction, pages: route.pages || {}, counts: route.counts }}><Routes>
    <Route index element={<Home />} />
    <Route path="projects" element={<Discovery />} />
    <Route path="people" element={<Discovery people />} />
    <Route path="projects/:projectId" element={<ProjectDetail />} />
    <Route path="projects/:projectId/roles/:roleId" element={<RoleDetail />} />
    <Route path="people/:personId" element={<PersonDetail />} />
    <Route path="learning" element={<LearningHome />} />
    <Route path="learning/courses" element={<CourseCatalog />} />
    <Route path="learning/courses/:courseId" element={<CourseOverview />} />
    <Route path="learning/courses/:courseId/lessons/:lessonId" element={<CourseReader />} />
    <Route path="learning/resources" element={<Learning />} />
    <Route path="learning/sessions" element={<Learning kind="sessions" />} />
    <Route path="learning/challenges" element={<Learning kind="sessions" challenges />} />
    <Route path="learning/sessions/:id" element={<CommunityDetail kind="sessions" />} />
    <Route path="learning/start/:path" element={<LearningStart />} />
    {EDITORIAL_PATHS.map(path => <Route key={path} path={path} element={<EditorialGuide path={path} />} />)}
    <Route path="learning/:id" element={<CommunityDetail kind="resources" />} />
    <Route path="crews" element={<Learning kind="crews" />} />
    <Route path="crews/:id" element={<CommunityDetail kind="crews" />} />
    <Route path="marketplace" element={<Marketplace />} />
    <Route path="marketplace/seller-agreement" element={<SellerAgreement />} />
    <Route path="marketplace/products/:id" element={<MarketplaceProduct />} />
    <Route path="stores/:id" element={<MarketplaceStore />} />
    <Route path="portfolio/:personId" element={<PublicPortfolio />} />
    <Route path="news" element={<News />} />
    <Route path="pricing" element={<Pricing />} />
    <Route path="roadmap" element={<Roadmap />} />
    {["about", "biometric-data-policy", "how-it-works", "guidelines", "help", "terms", "privacy", "commercial-access-agreement"].map(page => <Route key={page} path={page} element={<LiveInformation page={page} />} />)}
  </Routes></RouteDataContext.Provider></AppContext.Provider></PublicApiBase.Provider>;
}
