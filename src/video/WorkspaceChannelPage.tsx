import { Link } from "../components/ApplicationNavigation";
import { Confirm, PageHead } from "../components/ui";
import { ChannelSettingsTab } from "./studio/ChannelSettingsTab";
import { LiveRoutingPanel } from "./studio/LiveRoutingPanel";
import { LiveStudioTab } from "./studio/LiveStudioTab";
import { MonetizationTab } from "./studio/MonetizationTab";
import { useWorkspaceChannel } from "./studio/useWorkspaceChannel";
import { VideosLibraryTab } from "./studio/VideosLibraryTab";
import "./video.css";

export function WorkspaceChannelPage() {
  const studio = useWorkspaceChannel();
  const { state, ch, quota } = studio;

  return (
    <div className="fv-studio-stack">
      <PageHead
        variant="operational"
        title="My Channel"
        actions={
          ch ? (
            <div className="fv-row">
              <Link to={`/channel/${encodeURIComponent(ch.handle)}`} className="fv-btn fv-btn-sm">
                View Public Channel
              </Link>
              {studio.isRoutedLive && studio.activeDestinationHref && studio.activeDestinationLabel && (
                <Link to={studio.activeDestinationHref} className="fv-btn fv-btn-primary fv-btn-sm">
                  {studio.activeDestinationLabel}
                </Link>
              )}
            </div>
          ) : undefined
        }
      />

      {studio.error && <div className="fv-error" role="alert">{studio.error}</div>}

      {studio.loading || !state || !ch || !quota ? (
        <div className="fv-empty-box">
          <span className="fv-muted">
            {studio.loading ? "Loading channel studio..." : "Channel studio unavailable."}
          </span>
        </div>
      ) : (
        <>
          {!state.providerConfigured && (
            <div className="fv-notice">
              Video uploads and live streaming are temporarily unavailable on this server. You can still update your channel details.
            </div>
          )}

          <div className="fv-studio-grid">
            <div className="fv-stat-box">
              <span className="fv-stat-label">Broadcast Status</span>
              <span className="fv-stat-value">
                {ch.liveStatus === "live"
                  ? studio.activeRouteKind === "showdown"
                    ? "LIVE · Showdown"
                    : studio.activeRouteKind === "code_with_me"
                      ? "LIVE · Code with Me"
                      : "LIVE · Private Preview"
                  : ch.liveStatus === "reconnecting"
                    ? "Reconnecting"
                    : "Offline"}
              </span>
            </div>
            <div className="fv-stat-box">
              <span className="fv-stat-label">Stored Video Minutes</span>
              <span className="fv-stat-value">
                {quota.usedStoredMinutes} / {quota.maxStoredMinutes} min
              </span>
            </div>
            <div className="fv-stat-box">
              <span className="fv-stat-label">Max Single Upload</span>
              <span className="fv-stat-value">{quota.maxUploadMinutes} min</span>
            </div>
            <div className="fv-stat-box">
              <span className="fv-stat-label">Replay Retention</span>
              <span className="fv-stat-value">
                {quota.replayRetentionDays === null ? "Permanent" : `${quota.replayRetentionDays} days`}
              </span>
            </div>
          </div>

          {ch.liveStatus === "live" && (
            <LiveRoutingPanel
              channel={ch}
              activeRouteKind={studio.activeRouteKind}
              isRoutedLive={studio.isRoutedLive}
              activeDestinationHref={studio.activeDestinationHref}
              activeDestinationLabel={studio.activeDestinationLabel}
              routingStreams={studio.routingStreams}
              routingShowdowns={studio.routingShowdowns}
              routeBusy={studio.routeBusy}
              routeStreamForm={studio.routeStreamForm}
              setRouteStreamForm={studio.setRouteStreamForm}
              onUnrouteLive={studio.handleUnrouteLive}
              onRouteToExistingStream={studio.handleRouteToExistingStream}
              onRouteToNewCodeWithMe={studio.handleRouteToNewCodeWithMe}
              onRouteToShowdown={studio.handleRouteToShowdown}
              onRespondShowdownInvite={studio.handleRespondShowdownInvite}
            />
          )}

          <div ref={studio.tabsRef} className="fv-tabs" role="tablist" aria-label="Channel studio sections">
            <button
              type="button"
              role="tab"
              aria-selected={studio.tab === "videos"}
              className={`fv-tab ${studio.tab === "videos" ? "is-active" : ""}`}
              onClick={() => studio.selectTab("videos")}
            >
              Videos &amp; Upload ({state.videos.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studio.tab === "live"}
              className={`fv-tab ${studio.tab === "live" ? "is-active" : ""}`}
              onClick={() => studio.selectTab("live")}
            >
              Go Live (OBS Setup)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studio.tab === "monetization"}
              className={`fv-tab ${studio.tab === "monetization" ? "is-active" : ""}`}
              onClick={() => studio.selectTab("monetization")}
            >
              Earnings &amp; Membership
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studio.tab === "settings"}
              className={`fv-tab ${studio.tab === "settings" ? "is-active" : ""}`}
              onClick={() => studio.selectTab("settings")}
            >
              Channel Settings
            </button>
          </div>

          {studio.tab === "videos" && (
            <VideosLibraryTab
              state={state}
              quota={quota}
              selectedFile={studio.selectedFile}
              setSelectedFile={studio.setSelectedFile}
              uploadForm={studio.uploadForm}
              setUploadForm={studio.setUploadForm}
              uploading={studio.uploading}
              uploadPercent={studio.uploadPercent}
              onCancelUpload={() => studio.abortRef.current?.abort()}
              onUpload={studio.handleUpload}
              editingVideoId={studio.editingVideoId}
              setEditingVideoId={studio.setEditingVideoId}
              editDraft={studio.editDraft}
              setEditDraft={studio.setEditDraft}
              onStartEditVideo={studio.startEditVideo}
              onSaveVideoEdit={studio.handleSaveVideoEdit}
              onSyncVideo={studio.handleSyncVideo}
              onRequestDeleteVideo={studio.setPendingDeleteVideo}
            />
          )}

          {studio.tab === "live" && (
            <LiveStudioTab
              channel={ch}
              quota={quota}
              providerConfigured={state.providerConfigured}
              liveBusy={studio.liveBusy}
              routeBusy={studio.routeBusy}
              revealedKey={studio.revealedKey}
              setRevealedKey={studio.setRevealedKey}
              routingShowdowns={studio.routingShowdowns}
              onProvisionLive={studio.handleProvisionLive}
              onRevealKey={studio.handleRevealKey}
              onRotateKey={studio.handleRotateKey}
              onCopyText={studio.copyText}
              onRespondShowdownInvite={studio.handleRespondShowdownInvite}
            />
          )}

          {studio.tab === "monetization" && (
            <MonetizationTab
              monetization={studio.monetization}
              spotlights={studio.spotlights}
              payoutBusy={studio.payoutBusy}
              onConnectPayouts={studio.handleConnectPayouts}
              planForm={studio.planForm}
              setPlanForm={studio.setPlanForm}
              savingPlan={studio.savingPlan}
              onSaveMembershipPlan={studio.handleSaveMembershipPlan}
              spotlightForm={studio.spotlightForm}
              setSpotlightForm={studio.setSpotlightForm}
              spotlightBusy={studio.spotlightBusy}
              onLaunchSpotlight={studio.handleLaunchSpotlight}
            />
          )}

          {studio.tab === "settings" && (
            <ChannelSettingsTab
              linkable={state.linkable}
              channelForm={studio.channelForm}
              setChannelForm={studio.setChannelForm}
              savingChannel={studio.savingChannel}
              onSaveChannel={studio.handleSaveChannel}
            />
          )}
        </>
      )}

      {studio.pendingDeleteVideo && (
        <Confirm
          title="Delete video?"
          body={`Permanently delete "${studio.pendingDeleteVideo.title}" from your channel? This removes the video and cannot be undone.`}
          confirmLabel="Delete video"
          onClose={() => studio.setPendingDeleteVideo(null)}
          onConfirm={() => studio.handleDeleteVideo(studio.pendingDeleteVideo!.id)}
        />
      )}
    </div>
  );
}
