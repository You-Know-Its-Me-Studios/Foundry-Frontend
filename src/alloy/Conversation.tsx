import { useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { rememberHubRoom } from "./PageContext";
import { RoomSidebarProvider, RoomSidebarWorkspace } from "./RoomSidebar";
import { useAlloy } from "./state";
import { ConversationContent } from "./conversation/ConversationContent";
import {
  HubRoomRailHost,
  RedirectAmityConversation,
  RoomSidebarHost
} from "./conversation/HubRoomRail";
import "./conversations.css";

export { Conversations, NewConversationScreen } from "./ConversationDirectory";

export function ConversationScreen({
  conversationId: propConversationId,
  embedded = false
}: {
  conversationId?: string;
  embedded?: boolean;
} = {}) {
  const { conversationId: routeConversationId = "" } = useParams(),
    conversationId = propConversationId ?? routeConversationId,
    { home, routeContext } = useAlloy();
  const current =
    home?.conversations.find(conversation => conversation.id === conversationId) ||
    (routeContext?.conversation?.id === conversationId ? routeContext.conversation : undefined);
  const [params] = useSearchParams();
  useEffect(() => {
    if (current?.kind === "room" && current.communityId) {
      rememberHubRoom(current.communityId, current.id);
    }
  }, [current?.kind, current?.communityId, current?.id]);
  if (current?.service === "amity") return <RedirectAmityConversation />;
  const panelParam = params.get("panel");
  const isRoom = current?.kind === "room";
  const canManageCurrentRoom =
    isRoom && (!!current?.permissions?.manageRooms || !!current?.permissions?.owner);
  // These views replace the conversation, so the context rail stays closed and loads nothing.
  const fullCanvasView =
    params.has("artifact") ||
    params.has("uploadWork") ||
    (panelParam === "menu" && (!isRoom || canManageCurrentRoom)) ||
    panelParam === "request" ||
    (!isRoom && (panelParam === "pins" || panelParam === "members"));
  // Rooms offer Anchors, Workbench and Members; other conversations keep those as pages.
  const railViews: ("anchors" | "workbench" | "members")[] = isRoom
    ? ["anchors", "workbench", "members"]
    : current && current.kind !== "support" && current.service !== "amity"
      ? ["workbench"]
      : [];
  return (
    <div className="alloy-conversation-layout" data-embedded={embedded || undefined}>
      {!fullCanvasView && <HubRoomRailHost id={conversationId} />}
      <RoomSidebarProvider
        conversationId={conversationId}
        views={railViews}
        suppressed={fullCanvasView}
      >
        <RoomSidebarWorkspace>
          <ConversationContent key={conversationId} id={conversationId} embedded={embedded} />
        </RoomSidebarWorkspace>
        {!fullCanvasView && (
          <RoomSidebarHost
            id={conversationId}
            renderThread={thread => (
              <ConversationContent
                key={`${conversationId}:thread:${thread}`}
                id={conversationId}
                threadOnly
              />
            )}
          />
        )}
      </RoomSidebarProvider>
    </div>
  );
}
