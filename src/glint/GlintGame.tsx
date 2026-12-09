import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowsIn,
  ArrowsOut,
  ChatCircle,
  Check,
  GameController,
  Heart,
  ShareNetwork,
  X,
} from "@/components/icons";
import { useApp } from "../app/state";
import { RatingBadge } from "../components/RatingBadge";
import { authenticationPath } from "../domain/application";
import { foundryUrl, glintPath } from "../domain/origins";
import { glintApi, glintSdkApi, type GlintGamePage as GamePageData } from "./api";
import { GlintLoader } from "./brand";
import { MuteIcon, SessionEnded, useGameSession } from "./player";
import { GlintRoomRail } from "./GlintRoomRail";
import { PURCHASE_MESSAGES, usePurchaseReturn } from "./purchase";
import { GlintError, useGlintResource } from "./GlintPages";
import {
  GameCreator,
  GameDetailSections,
  GameFactsPanel,
  GameHeadCopy,
  GameScreenshots,
  MoreFromCreator,
  Proofline,
  StageCover,
  XRayCard,
} from "./public-view";
import { useSignIn } from "./sign-in";
import { useGlintMobileScreen, useGlintTouchDevice } from "./surface";
import { AccessActionBox } from "./game/GameAccessBox";
import {
  CloudSavesCard,
  GameAchievements,
  GameLeaderboards,
  Ratings,
  ReportBroken,
  ScreenshotLightbox,
} from "./game/GameCommunitySections";
import {
  GameSessionViewport,
  MeterStatusControl,
  PreviewFrameBanner,
  shareOrCopy,
} from "./game/GameStageOverlays";

/**
 * Clean 16:9 stage on the game detail page.
 * Displays artwork cleanly with zero duplicate lime CTA overlays while idle,
 * and shares the exact same session overlays, save-recovery dialogs, meter refill popover,
 * and collapsible multiplayer Room & Chat rail as the dedicated full-viewport player.
 */
function PlayerStage({
  page,
  session,
  inlineMode,
  onBuy,
  onPlayWithoutRoom,
}: {
  page: GamePageData;
  session: ReturnType<typeof useGameSession>;
  inlineMode: "game" | "demo";
  onBuy?: () => void;
  onPlayWithoutRoom: () => void;
}) {
  const { game } = page;
  const stage = useRef<HTMLDivElement>(null);
  const fullscreenBtnRef = useRef<HTMLButtonElement>(null);
  const wasFullscreenRef = useRef(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const lastSeenCountRef = useRef(0);
  const { account } = useApp(),
    signIn = useSignIn(),
    navigate = useNavigate(),
    location = useLocation();
  const register = useCallback(
    () =>
      navigate(
        authenticationPath(glintPath("/register"), "foundry", location.pathname + location.search),
      ),
    [navigate, location],
  );

  const showMultiplayerRail = Boolean(session.launch && (session.launch.onlineMultiplayer || session.roomState));

  useEffect(() => {
    if (railOpen) {
      lastSeenCountRef.current = session.chatMessages.length;
      setUnreadChat(0);
    } else if (session.chatMessages.length > lastSeenCountRef.current) {
      setUnreadChat(session.chatMessages.length - lastSeenCountRef.current);
    } else if (session.chatMessages.length < lastSeenCountRef.current) {
      lastSeenCountRef.current = session.chatMessages.length;
      setUnreadChat(0);
    }
  }, [session.chatMessages.length, railOpen]);

  useEffect(() => {
    const syncFullscreen = () => {
      const active = document.fullscreenElement === stage.current;
      if (wasFullscreenRef.current && !active) {
        fullscreenBtnRef.current?.focus();
      }
      wasFullscreenRef.current = active;
      setIsFullscreen(active);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement === stage.current) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void Promise.resolve(stage.current?.requestFullscreen?.())
        .catch(() => {})
        .finally(() => session.frame.current?.focus());
    }
  };

  return (
    <div className={`glint-stage${showMultiplayerRail && railOpen ? " has-room-rail" : ""}`} ref={stage}>
      {session.launch ? (
        <>
          <div className="glint-stage-bar" role="toolbar" aria-label="Game controls">
            <div className="glint-stage-bar-left">
              <span className="glint-stage-bar-title">{game.title}</span>
              <MeterStatusControl session={session} onBuy={onBuy} hideFreeMeter />
            </div>
            <div className="glint-stage-bar-actions">
              <button
                type="button"
                className="glint-button glint-button-small"
                onClick={() => session.frame.current?.focus()}
              >
                Enter game
              </button>
              {showMultiplayerRail && (
                <button
                  type="button"
                  className="glint-fullscreen-rail-toggle"
                  aria-label={railOpen ? "Hide room chat and voice panel" : "Open room chat and voice panel"}
                  aria-expanded={railOpen}
                  onClick={() => setRailOpen(open => !open)}
                >
                  <ChatCircle size={16} aria-hidden="true" />
                  <span>{session.roomState ? `Room ${session.roomState.code}` : "Room Chat"}</span>
                  {!railOpen && unreadChat > 0 && (
                    <span className="glint-fullscreen-unread glint-num">{unreadChat > 9 ? "9+" : unreadChat}</span>
                  )}
                </button>
              )}
              {session.showControllerButton && (
                <button
                  type="button"
                  className={`glint-icon-button${session.gamepadCount > 0 ? " is-ctrl-connected" : ""}`}
                  aria-label="Controller settings and button mapping"
                  title="Controller mapping"
                  onClick={session.openController}
                >
                  <GameController size={18} />
                </button>
              )}
              <button
                type="button"
                className="glint-icon-button"
                aria-label={session.muted ? "Unmute game" : "Mute game"}
                aria-pressed={session.muted}
                onClick={session.toggleMute}
              >
                <MuteIcon muted={session.muted} size={18} />
              </button>
              <button
                ref={fullscreenBtnRef}
                type="button"
                className="glint-icon-button"
                aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                aria-pressed={isFullscreen}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
              </button>
              <button
                type="button"
                className="glint-icon-button"
                aria-label="Stop playing"
                onClick={session.stop}
              >
                <X size={18} />
              </button>
            </div>
          </div>
          <div className="glint-stage-body">
            <div className="glint-stage-canvas">
              <GameSessionViewport
                slug={game.slug}
                title={game.title}
                session={session}
                signedIn={Boolean(session.playerIdentity?.isSignedIn || account)}
                onResume={() => void session.start(inlineMode)}
                onLeave={session.stop}
                leaveLabel="Stop playing"
              />
            </div>
            {showMultiplayerRail && (
              <div style={railOpen ? { display: "contents" } : { display: "none" }} aria-hidden={!railOpen}>
                <GlintRoomRail
                  slug={game.slug}
                  voiceAvailable={Boolean(session.launch.voiceAvailable)}
                  playerIdentity={session.playerIdentity}
                  room={session.roomState}
                  messages={session.chatMessages}
                  chatError={session.chatError}
                  voicePeers={session.voicePeers}
                  onSendChat={session.sendRoomChat}
                  onVoiceStatus={session.sendVoiceStatus}
                  onCollapse={() => {
                    setRailOpen(false);
                    session.frame.current?.focus();
                  }}
                  onReturnFocus={() => session.frame.current?.focus()}
                />
              </div>
            )}
          </div>
        </>
      ) : session.ended ? (
        <div className="glint-stage-ended">
          <SessionEnded end={session.ended} onBuy={onBuy} onRegister={register} onSignIn={signIn} onPlayWithoutRoom={onPlayWithoutRoom} />
        </div>
      ) : (
        <StageCover game={game} />
      )}
    </div>
  );
}

export function GlintGamePage() {
  const { slug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { account, toast } = useApp(),
    signIn = useSignIn();
  const mobileScreen = useGlintMobileScreen();
  const page = useGlintResource(() => glintApi.game(slug, mobileScreen), [slug, account?.email, mobileScreen]);
  const genres = useGlintResource(() => glintApi.genres(), []);
  const [buying, setBuying] = useState(false);
  const [inlineMode, setInlineMode] = useState<"game" | "demo">("game");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const lightboxReturnRef = useRef<HTMLButtonElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const inviteCode = params.get("room");
  const roomFullNotice = params.get("roomFull") === "1";
  const isPreviewParam = params.get("preview") === "1";
  const studioParam = params.get("studio");
  const buildParam = params.get("build");

  const purchase = usePurchaseReturn(page.value?.viewer.owned, page.retry);

  const session = useGameSession(slug, {
    gameId: page.value?.game.id,
    inviteCode,
    onBuy: () => {
      if (!isPreviewParam && page.value && page.value.game.price > 0 && !page.value.viewer.owned) {
        setBuying(true);
      }
    },
  });

  useEffect(() => {
    if (page.value) document.title = `${page.value.game.title} · Glint`;
  }, [page.value]);

  useEffect(() => {
    if (params.get("buy") !== "1" || !page.value || isPreviewParam) return;
    const next = new URLSearchParams(params);
    next.delete("buy");
    setParams(next, { replace: true });
    if (page.value.game.price > 0 && !page.value.viewer.owned) {
      if (account) setBuying(true);
      else signIn();
    }
  }, [params, setParams, page.value, account, signIn, isPreviewParam]);

  if (page.loading && !page.value) return <GlintLoader label="Checking access…" />;
  if (page.error || !page.value) return <GlintError message={page.error || "This game couldn't load."} retry={page.retry} />;

  const data = page.value,
    { game, creator, viewer } = data;
  const isPreview = isPreviewParam && viewer.manager;
  const studioBack = glintPath(`/studio/games/${studioParam || game.id}`);
  const buildLabel = `build ${buildParam || game.revision}`;

  const openInPlayerTab = (mode: "game" | "demo", withRoom = false) => {
    if (session.launch) session.stop();
    const qs = new URLSearchParams({ mode, gameId: game.id });
    if (!game.advanced) qs.set("isolated", "0");
    if (withRoom && inviteCode) qs.set("room", inviteCode);
    if (isPreview) {
      qs.set("preview", "1");
      qs.set("studio", studioParam || game.id);
      qs.set("build", String(buildParam || game.revision));
    }
    const target = `${glintPath(`/games/${game.slug}/play`)}?${qs.toString()}`;
    const opened = window.open(target, "_blank");
    if (opened) {
      opened.opener = null;
    } else {
      window.location.assign(target);
    }
  };

  const launchInline = (mode: "game" | "demo") => {
    setInlineMode(mode);
    void session.start(mode);
  };

  const wish = async () => {
    if (!account) return signIn();
    try {
      const result = await glintApi.wishlist(game.slug, !viewer.wishlisted);
      page.set({ ...data, viewer: { ...viewer, wishlisted: result.active } });
    } catch (error) {
      toast(error instanceof Error ? error.message : "Your wishlist didn't save. Try again.");
    }
  };

  const shareGame = async () => {
    const shareUrl = `${window.location.origin}${glintPath(`/games/${game.slug}`)}`;
    const outcome = await shareOrCopy(shareUrl, `${game.title} on Glint`);
    if (outcome === "copied") {
      setCopiedLink(true);
      toast("Game link copied.");
      window.setTimeout(() => setCopiedLink(false), 2500);
    } else if (outcome === "failed") {
      toast("Copy the address from your browser bar to share.");
    }
  };

  const paid = game.price > 0;

  return (
    <div className="glint-page glint-game">
      {game.sample && <meta name="robots" content="noindex" />}
      {isPreview && <PreviewFrameBanner buildLabel={buildLabel} studioHref={studioBack} />}
      <header className="glint-game-head">
        <GameHeadCopy data={data} genres={genres.value?.items} />
        <GameCreator
          creator={creator}
          onFollowChange={on =>
            page.set({
              ...data,
              creator: { ...creator, viewerFollows: on, followers: creator.followers + (on ? 1 : -1) },
            })
          }
        />
      </header>

      <div className="glint-game-layout">
        <div className="glint-game-stage">
          <PlayerStage
            page={data}
            session={session}
            inlineMode={inlineMode}
            onBuy={!isPreview && paid && !viewer.owned ? () => setBuying(true) : undefined}
            onPlayWithoutRoom={() => {
              const next = new URLSearchParams(params);
              next.delete("room");
              next.delete("roomFull");
              setParams(next, { replace: true });
              void session.start("game");
            }}
          />

          <GameScreenshots
            game={game}
            onOpen={(index, button) => {
              lightboxReturnRef.current = button;
              setLightboxIndex(index);
            }}
          />
        </div>

        <aside className="glint-game-side" aria-label="Play this game">
          <div className="glint-game-panel">
            {purchase && (
              <p className="glint-note" role="status">
                {PURCHASE_MESSAGES[purchase]}
              </p>
            )}

            <AccessActionBox
              data={data}
              isPreview={isPreview}
              inviteCode={inviteCode}
              roomFullNotice={roomFullNotice}
              purchasePending={purchase === "finishing" || purchase === "slow"}
              buying={buying}
              setBuying={setBuying}
              onLaunch={openInPlayerTab}
              onInlineLaunch={launchInline}
              busy={session.busy}
            />

            <div className="glint-actions">
              <button type="button" className="glint-button" aria-pressed={viewer.wishlisted} onClick={wish}>
                <Heart size={18} weight={viewer.wishlisted ? "fill" : "regular"} aria-hidden="true" />
                {viewer.wishlisted ? "On your wishlist" : "Add to wishlist"}
              </button>
              <button type="button" className="glint-button" onClick={() => void shareGame()}>
                {copiedLink ? <Check size={18} aria-hidden="true" /> : <ShareNetwork size={18} aria-hidden="true" />}
                {copiedLink ? "Copied" : "Share"}
              </button>
            </div>
          </div>

          <GameFactsPanel data={data} />
        </aside>

        <div className="glint-game-body">
          <GameDetailSections game={game} />

          <GameLeaderboards slug={game.slug} boards={data.leaderboards || []} />
          <GameAchievements slug={game.slug} count={data.achievementCount || 0} />
          <Ratings page={data} onReviewed={page.retry} />

          <div className="glint-game-plates">
            <CloudSavesCard slug={game.slug} />
            <XRayCard xray={data.xray} />
            <Proofline proofline={creator.proofline} />
          </div>
          <ReportBroken slug={game.slug} />
        </div>
      </div>

      <MoreFromCreator data={data} />

      <section className="glint-band" aria-label="Publish on Glint Studio">
        <div className="glint-band-copy">
          <h2>Publish your browser game free on Glint Studio</h2>
          <p>
            Ship HTML5, WebGL, Godot, Unity, or Phaser games with cloud saves, leaderboards, multiplayer rooms, and{" "}
            <a href={foundryUrl("/")}>Foundry</a> creator tools.
          </p>
        </div>
        <Link className="glint-button" to={glintPath("/studio")}>
          Open Glint Studio
        </Link>
      </section>

      {lightboxIndex !== null && (
        <ScreenshotLightbox
          shots={game.screenshots}
          index={lightboxIndex}
          title={game.title}
          onSelect={setLightboxIndex}
          onClose={() => {
            setLightboxIndex(null);
            window.requestAnimationFrame(() => lightboxReturnRef.current?.focus());
          }}
        />
      )}
    </div>
  );
}

/**
 * Immersive full-screen player: host-owned toolbar with auto-fade, persistent touch theater bar,
 * Enter game keyboard focus button, synced fullscreen toggle, and shared session overlays + room rail.
 */
export function GlintFullScreen() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const signIn = useSignIn();
  const navigate = useNavigate();
  const location = useLocation();
  const register = useCallback(
    () =>
      navigate(
        authenticationPath(glintPath("/register"), "foundry", location.pathname + location.search),
      ),
    [navigate, location],
  );
  const mode = params.get("mode") === "demo" ? "demo" : "game";
  const inviteCode = params.get("room");
  const isPreview = params.get("preview") === "1";
  const studioId = params.get("studio");
  const buildNum = params.get("build");
  const back = glintPath(`/games/${slug}${isPreview ? `?preview=1${studioId ? `&studio=${encodeURIComponent(studioId)}` : ""}` : ""}`);
  const studioBack = studioId ? glintPath(`/studio/games/${studioId}`) : glintPath("/studio");

  const shellRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLElement>(null);
  const fullscreenBtnRef = useRef<HTMLButtonElement>(null);
  const wasFullscreenRef = useRef(false);
  const idleTimerRef = useRef<number>(0);

  const [copiedShare, setCopiedShare] = useState(false);
  const [saveExportNotice, setSaveExportNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toolbarFocused, setToolbarFocused] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const isCoarsePointer = useGlintTouchDevice();
  const [railOpen, setRailOpen] = useState<boolean>(() => (typeof window !== "undefined" ? window.innerWidth >= 860 : true));
  const [unreadChat, setUnreadChat] = useState(0);
  const lastSeenCountRef = useRef(0);

  const session = useGameSession(slug, {
    gameId: params.get("gameId") || undefined,
    inviteCode,
    onBuy: isPreview ? undefined : () => window.location.assign(`${back}?buy=1`),
  });
  const [wishlisted, setWishlisted] = useState(false);
  const lastTitleRef = useRef<string>("");
  const lastPriceRef = useRef<number | undefined>(undefined);
  if (session.launch?.gameTitle) lastTitleRef.current = session.launch.gameTitle;
  if (typeof session.launch?.price === "number" && session.launch.price > 0) lastPriceRef.current = session.launch.price;

  const toggleWishlistInPlayer = useCallback(async () => {
    try {
      const next = !wishlisted;
      await glintApi.wishlist(slug, next);
      setWishlisted(next);
    } catch {
      // Guest or offline: ignore gracefully
    }
  }, [slug, wishlisted]);

  const startSession = session.start;
  useEffect(() => {
    void startSession(mode);
  }, [startSession, mode]);

  useEffect(() => {
    const syncFullscreen = () => {
      const active = Boolean(document.fullscreenElement);
      if (wasFullscreenRef.current && !active) {
        fullscreenBtnRef.current?.focus();
      }
      wasFullscreenRef.current = active;
      setIsFullscreen(active);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const canAutoHide = Boolean(
    session.launch &&
      session.gameReady &&
      !isCoarsePointer &&
      !toolbarFocused &&
      !session.controllerOpen &&
      !session.roomInvite &&
      !session.ended,
  );

  const scheduleHide = useCallback(() => {
    window.clearTimeout(idleTimerRef.current);
    setChromeVisible(true);
    if (!canAutoHide) return;
    idleTimerRef.current = window.setTimeout(() => {
      if (toolbarRef.current?.contains(document.activeElement)) return;
      setChromeVisible(false);
    }, 3000);
  }, [canAutoHide]);

  useEffect(() => {
    scheduleHide();
    return () => window.clearTimeout(idleTimerRef.current);
  }, [scheduleHide]);

  const chromeHidden = canAutoHide && !chromeVisible;

  useEffect(() => {
    const bar = toolbarRef.current as (HTMLElement & { inert?: boolean }) | null;
    if (bar && "inert" in bar) {
      bar.inert = chromeHidden;
    }
  }, [chromeHidden]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") scheduleHide();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scheduleHide]);

  const showMultiplayerRail = Boolean(session.launch && (session.launch.onlineMultiplayer || session.roomState));

  useEffect(() => {
    if (railOpen) {
      lastSeenCountRef.current = session.chatMessages.length;
      setUnreadChat(0);
    } else if (session.chatMessages.length > lastSeenCountRef.current) {
      setUnreadChat(session.chatMessages.length - lastSeenCountRef.current);
    } else if (session.chatMessages.length < lastSeenCountRef.current) {
      lastSeenCountRef.current = session.chatMessages.length;
      setUnreadChat(0);
    }
  }, [session.chatMessages.length, railOpen]);

  const copyQuickShare = async () => {
    const activeCode = session.roomState?.code || session.roomInvite?.code || inviteCode;
    const url = activeCode
      ? `${window.location.origin}${glintPath(`/games/${slug}`)}?room=${encodeURIComponent(activeCode)}`
      : `${window.location.origin}${glintPath(`/games/${slug}`)}`;
    const outcome = await shareOrCopy(
      url,
      activeCode ? `Join my game room (${activeCode}) on Glint` : "Play this game on Glint",
    );
    if (outcome === "copied") {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    }
    session.frame.current?.focus();
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void Promise.resolve(shellRef.current?.requestFullscreen?.())
        .catch(() => {})
        .finally(() => session.frame.current?.focus());
    }
  };

  return (
    <div
      ref={shellRef}
      className={`glint-fullscreen${showMultiplayerRail && railOpen ? " has-room-rail" : ""}${isCoarsePointer ? " is-touch-theater" : ""}`}
      data-surface="glint"
      data-theme="dark"
      data-density="comfortable"
      onPointerMove={scheduleHide}
      onPointerDown={scheduleHide}
    >
      {isPreview && <PreviewFrameBanner buildLabel={buildNum ? `build ${buildNum}` : "draft build"} studioHref={studioBack} />}
      <div className="glint-fullscreen-body">
        <div className="glint-fullscreen-stage">
          <header
            ref={toolbarRef}
            className={`glint-player-bar${chromeHidden ? " is-chrome-hidden" : ""}`}
            aria-label="Player toolbar"
            aria-hidden={chromeHidden || undefined}
            onFocusCapture={() => {
              setToolbarFocused(true);
              setChromeVisible(true);
              window.clearTimeout(idleTimerRef.current);
            }}
            onBlurCapture={event => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setToolbarFocused(false);
              }
            }}
          >
            <div className="glint-player-bar-left">
              <a
                className="glint-fullscreen-exit"
                href={back}
                onClick={event => {
                  if (window.history.length <= 1) {
                    window.close();
                    if (window.closed) event.preventDefault();
                  }
                }}
              >
                <ArrowLeft size={17} aria-hidden="true" />
                <span>Return to game page</span>
              </a>
              {session.launch?.gameTitle && <span className="glint-player-title">{session.launch.gameTitle}</span>}
              <MeterStatusControl
                session={session}
                onBuy={isPreview ? undefined : () => window.location.assign(`${back}?buy=1`)}
              />
            </div>

            <div className="glint-player-bar-right">
              {session.launch && (
                <>
                  <button
                    type="button"
                    className="glint-button glint-button-small"
                    onClick={() => session.frame.current?.focus()}
                  >
                    Enter game
                  </button>
                  <button
                    type="button"
                    className="glint-button glint-button-small"
                    onClick={async () => {
                      const flash = (msg: string) => {
                        setSaveExportNotice(msg);
                        window.setTimeout(() => setSaveExportNotice(null), 2500);
                      };
                      try {
                        const bundle = await glintSdkApi.exportSaves(slug);
                        if (!bundle.slots.length) {
                          flash("No saves yet");
                          return;
                        }
                        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `${slug}-glint-saves.json`;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        URL.revokeObjectURL(url);
                        flash("Save exported");
                      } catch {
                        flash("Export failed");
                      }
                    }}
                  >
                    {saveExportNotice || "Export save"}
                  </button>
                  {session.showControllerButton && (
                    <button
                      type="button"
                      className={`glint-fullscreen-mute${session.gamepadCount > 0 ? " is-ctrl-connected" : ""}`}
                      aria-label="Controller settings and button mapping"
                      title="Controller mapping"
                      onClick={session.openController}
                    >
                      <GameController size={18} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="glint-fullscreen-mute"
                    aria-label={session.muted ? "Unmute game" : "Mute game"}
                    aria-pressed={session.muted}
                    onClick={session.toggleMute}
                  >
                    <MuteIcon muted={session.muted} size={18} />
                  </button>
                  <button
                    type="button"
                    className="glint-fullscreen-mute"
                    aria-label={copiedShare ? "Link copied" : "Share game link"}
                    title={copiedShare ? "Link copied" : "Share link"}
                    onClick={() => void copyQuickShare()}
                  >
                    {copiedShare ? <Check size={18} /> : <ShareNetwork size={18} />}
                  </button>
                  <button
                    ref={fullscreenBtnRef}
                    type="button"
                    className="glint-fullscreen-mute"
                    aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                    aria-pressed={isFullscreen}
                    onClick={toggleFullscreen}
                  >
                    {isFullscreen ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
                  </button>
                </>
              )}
              {showMultiplayerRail && !railOpen && (
                <button
                  type="button"
                  className="glint-fullscreen-rail-toggle"
                  aria-label="Open room chat and voice panel"
                  onClick={() => setRailOpen(true)}
                >
                  <ChatCircle size={17} aria-hidden="true" />
                  <span>{session.roomState ? `Room ${session.roomState.code}` : "Room Chat"}</span>
                  {unreadChat > 0 && (
                    <span className="glint-fullscreen-unread glint-num">{unreadChat > 9 ? "9+" : unreadChat}</span>
                  )}
                </button>
              )}
              {session.launch && (
                <span className="glint-fullscreen-rating">
                  <RatingBadge rating={session.launch.contentRating?.rating} tags={session.launch.contentRating?.tags} size="small" />
                </span>
              )}
            </div>
          </header>

          {chromeHidden && (
            <button
              type="button"
              className="glint-theater-menu-trigger"
              aria-label="Open player menu"
              onClick={() => {
                setChromeVisible(true);
                window.clearTimeout(idleTimerRef.current);
              }}
            >
              Menu
            </button>
          )}

          <div className="glint-fullscreen-canvas">
            {session.launch ? (
              <GameSessionViewport
                slug={slug}
                title={session.launch.gameTitle || "Game"}
                session={session}
                signedIn={Boolean(session.playerIdentity?.isSignedIn)}
                onResume={() => void session.start(mode)}
                leaveHref={back}
                leaveLabel="Return to game page"
              />
            ) : session.ended ? (
              <div className="glint-fullscreen-message">
                <SessionEnded
                  end={session.ended}
                  gameTitle={lastTitleRef.current || undefined}
                  price={lastPriceRef.current}
                  wishlisted={wishlisted}
                  onToggleWishlist={session.playerIdentity?.isSignedIn ? () => void toggleWishlistInPlayer() : undefined}
                  onBuy={isPreview ? undefined : () => window.location.assign(`${back}?buy=1`)}
                  onRegister={register}
                  onSignIn={signIn}
                  onPlayWithoutRoom={() => window.location.assign(`${glintPath(`/games/${slug}/play`)}?mode=${mode}`)}
                />
                <a className="glint-button" href={back}>
                  Return to game page
                </a>
              </div>
            ) : (
              <GlintLoader label="Opening the game…" />
            )}
          </div>
        </div>

        {showMultiplayerRail && (
          <div style={railOpen ? { display: "contents" } : { display: "none" }} aria-hidden={!railOpen}>
            <GlintRoomRail
              slug={slug}
              voiceAvailable={Boolean(session.launch?.voiceAvailable)}
              playerIdentity={session.playerIdentity}
              room={session.roomState}
              messages={session.chatMessages}
              chatError={session.chatError}
              voicePeers={session.voicePeers}
              onSendChat={session.sendRoomChat}
              onVoiceStatus={session.sendVoiceStatus}
              onCollapse={() => {
                setRailOpen(false);
                session.frame.current?.focus();
              }}
              onReturnFocus={() => session.frame.current?.focus()}
            />
          </div>
        )}
      </div>
    </div>
  );
}
