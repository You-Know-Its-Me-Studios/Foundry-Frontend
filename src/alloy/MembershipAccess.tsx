import { alloyPath } from "../domain/origins";
import { supportContactEmail } from "../content/legal-contact";
import { useAlloyPreferences } from "./preferences";
import { useAlloyAccess } from "./access";
import { ShellPending } from "./ShellPending";
import { PagePending } from "./ui";
import { MaintenanceNotice } from "../platform/MaintenanceNotice";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { Route, Routes } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { DataState } from "../components/ExpansionUI";
import { tool, UpgradeLink } from "../components/MembershipTools";
import { ConversationScreen } from "./Conversation";
import { RootFlag } from "../app/rootFlags";
// A scoped member's Board loads when they open their project's Hub.
const HubBoard = lazy(() => import("./Board").then(module => ({ default: module.HubBoard })));
import { AmityUsageScreen } from "./Amity";
import { useLocation, useParams } from "react-router-dom";
import { AlloyPublicHome } from "./AlloyHomeFeed";
import { isHomePath } from "./spineModes";
export function AlloyMembershipBoundary({ children }: { children: ReactNode }) {
  const {
    preferences: { appearance }
  } = useAlloyPreferences();
  const state = useAlloyAccess(),
    location = useLocation();
  if (state.data?.full) return <>{children}</>;
  // Neither the full shell nor the limited layout is shown until the server decides.
  if (state.loading && !state.data) return <ShellPending label="Opening Alloy…" />;
  if (isHomePath(location.pathname)) return <AlloyPublicHome signedIn />;
  return (
    <div
      className="alloy-app"
      data-font-scale={appearance.textSize}
      data-density={appearance.density}
    >
      <RootFlag name="alloySurface" />
      <MaintenanceNotice />
      <main className="alloy-page content-stack">
        <div className="actions">
          <Link to={alloyPath("/alloy")}>Pulse</Link>
          <Link to={alloyPath("/alloy/dashboard")}>Alloy · Project collaborations</Link>
          <Link to="/workspace/recruitment">Foundry recruitment</Link>
          <Link to="/workspace/marketplace-support">Buyer / seller support</Link>
          <a href={`mailto:${supportContactEmail}?subject=Alloy%20Access%20Support`}>
            Alloy Support
          </a>
          <Link to="/workspace/collaboration-history">Collaboration history</Link>
        </div>
        <DataState
          loading={state.loading}
          error={state.error}
          hasData={!!state.data}
          retry={() => void state.refresh()}
        >
          {state.data && (
            <>
              <section className="panel">
                <h1>
                  {state.data.active
                    ? "Your active project collaborations"
                    : "Alloy is included with Plus and Pro"}
                </h1>
                <p>
                  Free members receive access to authorized conversations, rooms, work and files for
                  an accepted offer with its resulting active project membership. Recruitment
                  replies and support remain available through Foundry.
                </p>
                {state.data.amityConversationId && (
                  <Link to={alloyPath(`/alloy/messages/${state.data.amityConversationId}`)}>
                    Your existing Amity AI conversation
                  </Link>
                )}
                <UpgradeLink feature="alloy">Explore Plus and Pro</UpgradeLink>
              </section>
              <Routes>
                <Route path="messages/:conversationId" element={<ConversationScreen />} />
                <Route
                  path="communities/:communityId"
                  element={state.data.active ? <ScopedBoard /> : <ScopedList active={false} />}
                />
                <Route path="amity" element={<AmityUsageScreen />} />
                <Route path="amity/usage" element={<AmityUsageScreen />} />
                <Route path="*" element={<ScopedList active={state.data.active} />} />
              </Routes>
            </>
          )}
        </DataState>
      </main>
    </div>
  );
}
function ScopedBoard() {
  const { communityId } = useParams();
  return (
    <Suspense fallback={<PagePending label="Opening…" />}>
      <HubBoard communityId={communityId!} />
    </Suspense>
  );
}
function ScopedList({ active }: { active: boolean }) {
  const [after, setAfter] = useState<string>(),
    [hubsAfter, setHubsAfter] = useState<string>();
  const state = useExpansion(
    `scoped-alloy-navigation:${after || ""}:${hubsAfter || ""}`,
    () =>
      tool<{
        items: { id: string; subject: string; communityId?: string; kind: string }[];
        next?: string;
        hubs: { id: string; name: string }[];
        hubsNext?: string;
      }>(
        `/scoped-navigation?${new URLSearchParams({ ...(after ? { after } : {}), ...(hubsAfter ? { hubsAfter } : {}) })}`
      ),
    { enabled: active }
  );
  const next = state.data?.next,
    hubsNext = state.data?.hubsNext;
  if (!active)
    return (
      <p>
        You have no active project collaboration access.{" "}
        <Link to="/workspace/recruitment">
          Continue applications and offer conversations in Foundry
        </Link>
        .
      </p>
    );
  return (
    <DataState
      loading={state.loading}
      hasData={!!state.data}
      error={state.error}
      retry={() => void state.refresh()}
    >
      <h2>Authorized conversations and rooms</h2>
      {state.data?.items.length ? (
        state.data.items.map(row => (
          <div className="activity-row" key={row.id}>
            <Link to={alloyPath(`/alloy/messages/${row.id}`)}>
              {row.subject || "Project discussion"}
            </Link>
          </div>
        ))
      ) : (
        <p>
          No conversations or rooms are available in this page of your active collaboration scope.
        </p>
      )}
      {next && (
        <button className="alloy-secondary" onClick={() => setAfter(next)}>
          More conversations
        </button>
      )}
      <h2>Project boards</h2>
      {state.data?.hubs.map(hub => (
        <div className="activity-row" key={hub.id}>
          <Link to={alloyPath(`/alloy/communities/${hub.id}?view=board`)}>{hub.name}</Link>
        </div>
      ))}
      {hubsNext && (
        <button className="alloy-secondary" onClick={() => setHubsAfter(hubsNext)}>
          More project boards
        </button>
      )}
    </DataState>
  );
}
