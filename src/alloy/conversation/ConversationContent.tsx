import { lazy, Suspense } from "react";
import { Link } from "../../components/ApplicationNavigation";
import { alloyPath } from "../../domain/origins";
import { alloyApi } from "../api";
import {
  ConversationMembers,
  ConversationMenu,
  PinsPanel,
  WorkRequestPage
} from "../ConversationPanels";
import { SessionCapsuleDialog, ThreadDraftDialog } from "../Hive";
import { ErrorNotice, Loading, PagePending } from "../ui";
import { workbenchReturn } from "../workbenchNavigation";
import { ConversationComposer } from "./ConversationComposer";
import { ConversationHeader } from "./ConversationHeader";
import { ConversationPopovers } from "./ConversationPopovers";
import { ConversationTimeline } from "./ConversationTimeline";
import { RedirectAmityConversation } from "./HubRoomRail";
import { useConversationController } from "./useConversationController";

// The Worktable opens from a contribution or the share action; its code loads then.
const Worktable = lazy(() =>
  import("../Worktable").then(module => ({ default: module.Worktable }))
);
const ArtifactCreator = lazy(() =>
  import("../Worktable").then(module => ({ default: module.ArtifactCreator }))
);

export function ConversationContent({
  id,
  threadOnly = false,
  embedded = false
}: {
  id: string;
  threadOnly?: boolean;
  embedded?: boolean;
}) {
  const ctrl = useConversationController({ id, threadOnly });
  const {
    person,
    foundry,
    global,
    navigate,
    params,
    setParams,
    state,
    before,
    submittedSearch,
    reply,
    setReply,
    search,
    setSearch,
    searchResource,
    matches,
    setMatches,
    thread,
    sidebar,
    railHas,
    panel,
    setPanel,
    threadBefore,
    targetMessage,
    storageError,
    uploadKind,
    uploadWork,
    extras,
    more,
    moreSection,
    refreshDetail,
    detail,
    conversation,
    selectedArtifact,
    selectedThread,
    history,
    visible,
    amityReplies,
    amityRequests,
    amityAnswered,
    scroll,
    attachHistory,
    composePopover,
    setComposePopover,
    toggleCompose,
    actionMessage,
    headerActions,
    composerAdd,
    searchInput,
    messageInput,
    headerMenu,
    setHeaderMenu,
    recording,
    setRecording,
    composerMenu,
    setComposerMenu,
    emojiAnchor,
    setEmojiAnchor,
    searchOpen,
    setSearchOpen,
    threadDraft,
    setThreadDraft,
    capsuleOpen,
    setCapsuleOpen,
    reportOpen,
    setReportOpen,
    roomPickerAnchor,
    setRoomPickerAnchor,
    existingFiles,
    setExistingFiles,
    draft,
    action,
    upload,
    openPicker,
    attachMedia,
    attachFiles,
    attachRecording,
    mobileViewport,
    compactViewport,
    isHubRoom,
    hubRooms,
    canManageRooms,
    nextRoomPage,
    roomPaging,
    loadMoreRooms,
    mobileToolbarSlot,
    commands,
    insertEmoji,
    commandPending,
    linkCopied,
    amityInvocation,
    amityMode,
    setAmityMode,
    composeError,
    rowActions,
    submit,
    searchConversation,
    copyConversationLink
  } = ctrl;

  if (state.loading && !state.data) return <Loading page label="Opening Conversation…" />;
  if (!detail || !conversation)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to={alloyPath("/alloy/messages")}>Back to Direct Messages</Link>
      </div>
    );
  if (conversation.service === "amity") return <RedirectAmityConversation />;

  const returnTo = workbenchReturn(conversation, params.get("returnTo"));
  const closeContribution = () => navigate(returnTo);
  const contributionQuery = new URLSearchParams(params);
  contributionQuery.delete("version");
  const backTo =
    selectedArtifact && params.has("version")
      ? `?${contributionQuery}`
      : selectedArtifact
        ? returnTo
        : conversation.kind === "room" && conversation.communityId
          ? alloyPath(`/alloy/communities/${encodeURIComponent(conversation.communityId)}`)
          : alloyPath("/alloy/messages");
  const closeContributionLabel = returnTo.includes("panel=request")
    ? "Back to Work Request"
    : returnTo.includes("?view=work")
      ? "Back to Workbench"
      : returnTo.startsWith(alloyPath("/alloy/communities/"))
        ? "Back to Briefing"
        : conversation.kind === "room"
          ? "Back to Room"
          : "Back to Conversation";
  const backLabel =
    selectedArtifact && params.has("version")
      ? "Back to Contribution"
      : selectedArtifact
        ? closeContributionLabel
        : conversation.kind === "room"
          ? "Back to Briefing"
          : "All Direct Messages";
  const canSend = conversation.permissions?.send !== false;
  const support = conversation.kind === "support";

  if (selectedArtifact)
    return (
      <Suspense fallback={<PagePending label="Opening…" />}>
        <Worktable
          id={selectedArtifact}
          conversation={conversation}
          members={detail.members}
          related={detail.artifacts}
          close={closeContribution}
          closeLabel={closeContributionLabel}
        />
      </Suspense>
    );
  if ((composePopover?.kind === "share" || uploadWork) && canSend && !support)
    return (
      <Suspense fallback={<PagePending label="Opening…" />}>
        <ArtifactCreator
          conversationId={id}
          backLabel={
            returnTo.includes("?view=work")
              ? "Back to Workbench"
              : conversation.kind === "room"
                ? "Back to Room"
                : "Back to Conversation"
          }
          open
          roomName={conversation.kind === "room" ? conversation.subject : undefined}
          initialKind={uploadKind}
          anchor={composePopover?.anchor || null}
          close={() => {
            setComposePopover(null);
            if (returnTo.includes("?view=work")) {
              navigate(returnTo);
              return;
            }
            const next = new URLSearchParams(params);
            next.delete("uploadWork");
            setParams(next, { replace: true });
          }}
          done={artifact => {
            setComposePopover(null);
            const next = new URLSearchParams(params);
            next.delete("uploadWork");
            next.set("artifact", artifact.id);
            setParams(next);
            void global.refresh();
          }}
        />
      </Suspense>
    );
  if (panel === "request")
    return (
      <WorkRequestPage
        conversation={conversation}
        members={detail.members}
        id={params.get("request") || ""}
        close={() => setPanel(null)}
      />
    );
  const canManageRoom =
    conversation.kind === "room" &&
    (conversation.permissions.manageRooms || conversation.permissions.owner);
  const activePanel =
    panel === "menu" && conversation.kind === "room" && !canManageRoom ? null : panel;
  if (activePanel === "members" && extras.loading) return <Loading label="Loading Members…" />;
  if (activePanel && ["pins", "members", "menu"].includes(activePanel))
    return (
      <div className="alloy-conversation-panel">
        {activePanel === "pins" && <PinsPanel detail={detail} close={() => setPanel(null)} />}
        {activePanel === "members" && (
          <ConversationMembers detail={detail} close={() => setPanel(null)} done={refreshDetail} />
        )}
        {activePanel === "members" && (
          <>
            <ErrorNotice error={extras.error || more.error} retry={() => void extras.refresh()} />
            {extras.data?.next && (
              <button
                className="alloy-secondary"
                disabled={more.pending}
                onClick={() => void more.run(() => moreSection(activePanel))}
              >
                Load More
              </button>
            )}
          </>
        )}
        {activePanel === "menu" && (
          <ConversationMenu
            key={conversation.id}
            conversation={conversation}
            close={() => setPanel(null)}
            done={refreshDetail}
          />
        )}
      </div>
    );

  const memberCount =
    conversation.kind === "room" ? detail.memberCount : conversation.participantIds.length;
  const anchorCount = detail.pins.length;
  const workbenchCount = detail.artifacts.length + detail.requests.length;
  const amity = conversation.service === "amity";
  const displayTitle =
    (conversation.kind === "dm" && conversation.peer?.name) || conversation.subject;

  return (
    <div
      data-kind={conversation.kind}
      data-surface={conversation.service === "amity" ? "amity" : undefined}
      data-embedded={embedded || undefined}
      data-mobile-header={mobileToolbarSlot ? "merged" : undefined}
      className={`alloy-conversation${threadOnly ? " alloy-thread-panel" : ""}${conversation.service === "amity" ? " alloy-amity-conversation" : ""}`}
    >
      {threadDraft && thread && (
        <ThreadDraftDialog
          kind={threadDraft}
          conversationId={conversation.id}
          threadId={thread}
          close={() => setThreadDraft(undefined)}
        />
      )}
      {capsuleOpen && conversation.communityId && (
        <SessionCapsuleDialog
          hubId={conversation.communityId}
          conversationId={conversation.id}
          close={() => setCapsuleOpen(false)}
          posted={() => {
            setCapsuleOpen(false);
            void refreshDetail();
          }}
        />
      )}
      <ConversationHeader
        conversation={conversation}
        threadOnly={threadOnly}
        thread={thread}
        isHubRoom={isHubRoom}
        compactViewport={compactViewport}
        support={support}
        amity={amity}
        displayTitle={displayTitle}
        backTo={backTo}
        backLabel={backLabel}
        memberCount={memberCount}
        anchorCount={anchorCount}
        workbenchCount={workbenchCount}
        sidebar={sidebar}
        railHas={railHas}
        setPanel={setPanel}
        mobileToolbarSlot={mobileToolbarSlot}
        headerActions={headerActions}
        searchInput={searchInput}
        headerMenu={headerMenu}
        setHeaderMenu={setHeaderMenu}
        setComposePopover={setComposePopover}
        setComposerMenu={setComposerMenu}
        setEmojiAnchor={setEmojiAnchor}
        roomPickerAnchor={roomPickerAnchor}
        setRoomPickerAnchor={setRoomPickerAnchor}
        searchOpen={searchOpen}
        setSearchOpen={setSearchOpen}
        search={search}
        setSearch={setSearch}
        searchPending={action.pending}
        onSearchSubmit={searchConversation}
        linkCopied={linkCopied}
        onCopyConversationLink={copyConversationLink}
        setThreadDraft={setThreadDraft}
        hubRooms={hubRooms}
        canManageRooms={canManageRooms}
        nextRoomPage={nextRoomPage}
        roomPagingPending={roomPaging.pending}
        loadMoreRooms={loadMoreRooms}
      />
      <ErrorNotice
        error={state.error || action.error || storageError}
        retry={() => void state.refresh()}
      />
      {conversation.requestState === "pending" && conversation.requestBy === person.id && (
        <div className="alloy-request-banner" role="status">
          Your message request is awaiting a response.
        </div>
      )}
      {conversation.requestState === "pending" && conversation.requestBy !== person.id && (
        <div className="alloy-request-banner">
          <div>
            <strong>Conversation request</strong>
            <p>Accept this request to reply, or decline to ignore it.</p>
          </div>
          <div className="alloy-actions">
            <button
              className="alloy-primary"
              disabled={action.pending}
              onClick={() => void action.run(() => alloyApi.conversationAction(id, "accept"))}
            >
              Accept
            </button>
            <button
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() => void action.run(() => alloyApi.conversationAction(id, "decline"))}
            >
              Decline
            </button>
          </div>
        </div>
      )}
      <div className="alloy-conversation-body">
        <section
          id="alloy-discussion-pane"
          className="alloy-chat-panel"
          aria-label={selectedArtifact ? "Discussion" : "Conversation"}
        >
          <ConversationTimeline
            detail={detail}
            personId={person.id}
            threadOnly={threadOnly}
            thread={thread}
            targetMessage={targetMessage}
            submittedSearch={submittedSearch}
            matches={matches}
            searchHasData={!!searchResource.data}
            searchError={searchResource.error}
            onExitFilter={() => {
              setMatches(null);
              const next = new URLSearchParams(params);
              next.delete("message");
              setParams(next);
            }}
            attachHistory={attachHistory}
            historyError={history.error}
            historyLoading={history.loading}
            historyHasData={!!history.data}
            onRefreshHistory={() => void history.refresh()}
            threadBefore={threadBefore}
            before={before}
            actionPending={action.pending}
            onLoadEarlierReplies={() => void action.run(() => ctrl.loadEarlierRepliesPage())}
            onLoadEarlierMessages={() => void action.run(() => ctrl.loadEarlierMessagesPage())}
            visible={visible}
            actionMessage={actionMessage}
            selectedThread={selectedThread}
            rowActions={rowActions}
            amityReplies={amityReplies}
            amityRequests={amityRequests}
            amityAnswered={amityAnswered}
            newMessages={scroll.newMessages}
            onScrollBottom={scroll.bottom}
            linkCopied={linkCopied}
          />
          <ConversationComposer
            conversation={conversation}
            detail={detail}
            canSend={canSend}
            support={support}
            amity={amity}
            isHubRoom={isHubRoom}
            threadOnly={threadOnly}
            thread={thread}
            amityInvocation={amityInvocation}
            amityMode={amityMode}
            setAmityMode={setAmityMode}
            reply={reply}
            setReply={setReply}
            draft={draft}
            foundryMedia={foundry.media}
            uploadError={upload.error}
            uploadPending={upload.pending}
            recording={recording}
            setRecording={setRecording}
            attachRecording={attachRecording}
            commands={commands}
            composeError={composeError}
            commandPending={commandPending}
            composerAdd={composerAdd}
            messageInput={messageInput}
            composerMenu={composerMenu}
            setComposerMenu={setComposerMenu}
            emojiAnchor={emojiAnchor}
            setEmojiAnchor={setEmojiAnchor}
            setComposePopover={setComposePopover}
            toggleCompose={toggleCompose}
            openPicker={openPicker}
            attachFiles={attachFiles}
            onSubmit={submit}
          />
        </section>
      </div>
      <ConversationPopovers
        id={id}
        conversation={conversation}
        detail={detail}
        canSend={canSend}
        canManageRoom={canManageRoom}
        support={support}
        amity={amity}
        isHubRoom={isHubRoom}
        threadOnly={threadOnly}
        mobileViewport={mobileViewport}
        sidebar={sidebar}
        railHas={railHas}
        setPanel={setPanel}
        headerActions={headerActions}
        composerAdd={composerAdd}
        headerMenu={headerMenu}
        setHeaderMenu={setHeaderMenu}
        composerMenu={composerMenu}
        setComposerMenu={setComposerMenu}
        composePopover={composePopover}
        setComposePopover={setComposePopover}
        toggleCompose={toggleCompose}
        emojiAnchor={emojiAnchor}
        setEmojiAnchor={setEmojiAnchor}
        insertEmoji={insertEmoji}
        reportOpen={reportOpen}
        setReportOpen={setReportOpen}
        existingFiles={existingFiles}
        setExistingFiles={setExistingFiles}
        setRecording={setRecording}
        setCapsuleOpen={setCapsuleOpen}
        linkCopied={linkCopied}
        onCopyConversationLink={copyConversationLink}
        actionPending={action.pending}
        runAction={action.run}
        uploadPending={upload.pending}
        runUpload={upload.run}
        openPicker={openPicker}
        attachFiles={attachFiles}
        attachMedia={attachMedia}
        onRequestCreated={request => {
          sidebar?.show("workbench");
          state.setData(current =>
            current
              ? {
                  ...current,
                  requests: [...current.requests.filter(item => item.id !== request.id), request]
                }
              : current
          );
          setComposePopover(current => (current?.kind === "request" ? null : current));
          void global.refresh();
        }}
      />
    </div>
  );
}
