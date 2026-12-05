import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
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
import { Avatar } from "../components/ui/avatar";
import { AiDisclosureSummary } from "../components/AiDisclosure";
import { MediaImage } from "../components/ui/media";
import { ContentRatingSummary, RatingBadge } from "../components/RatingBadge";
import { playPath } from "../domain/origins";
import {
  dollars,
  playApi,
  playDocumentUrl,
  priceLabel,
  sizeLabel,
  type PlayCard,
  type PlayGamePage as GamePageData,
} from "./api";
import { PlayLoader, SectionHead } from "./brand";
import { formatBindingLabel, type PlayGamepadActionDef } from "./controller";
import { MuteIcon, SessionEnded, useGameSession } from "./player";
import { PlayRoomRail } from "./PlayRoomRail";
import { PURCHASE_MESSAGES, usePurchaseReturn } from "./purchase";
import {
  Cover,
  FollowButton,
  GameTile,
  PlayError,
  PresenceBadge,
  Proofline,
  Rating,
  SaleBadge,
  genreLabel,
  usePlayResource,
} from "./PlayPages";
import { useSignIn } from "./PlayApp";
import { usePlayMobileScreen, usePlayTouchDevice } from "./surface";
import { AccessActionBox } from "./game/GameAccessBox";
import {
  CloudSavesCard,
  GameAchievements,
  GameLeaderboards,
  Ratings,
  ReportBroken,
  ScreenshotLightbox,
  XRayCard,
} from "./game/GameCommunitySections";
import {
  GameSessionViewport,
  MeterStatusControl,
  PreviewFrameBanner,
  shareOrCopy,
} from "./game/GameStageOverlays";

const CONTROL_LABELS = { keyboard: "Keyboard", gamepad: "Controller", touch: "Touch" } as const;
const ORIENTATION_LABELS = { landscape: "Landscape", portrait: "Portrait", any: "Any orientation" } as const;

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
    signIn = useSignIn();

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
    <div className={`play-stage${showMultiplayerRail && railOpen ? " has-room-rail" : ""}`} ref={stage}>
      {session.launch ? (
        <>
          <div className="play-stage-bar" role="toolbar" aria-label="Game controls">
            <div className="play-stage-bar-left">
              <span className="play-stage-bar-title">{game.title}</span>
              <MeterStatusControl session={session} onBuy={onBuy} />
            </div>
            <div className="play-stage-bar-actions">
              <button
                type="button"
                className="play-button play-button-small"
                onClick={() => session.frame.current?.focus()}
              >
                Enter game
              </button>
              {showMultiplayerRail && (
                <button
                  type="button"
                  className="play-fullscreen-rail-toggle"
                  aria-label={railOpen ? "Hide room chat and voice panel" : "Open room chat and voice panel"}
                  aria-expanded={railOpen}
                  onClick={() => setRailOpen(open => !open)}
                >
                  <ChatCircle size={16} aria-hidden="true" />
                  <span>{session.roomState ? `Room ${session.roomState.code}` : "Room Chat"}</span>
                  {!railOpen && unreadChat > 0 && (
                    <span className="play-fullscreen-unread play-num">{unreadChat > 9 ? "9+" : unreadChat}</span>
                  )}
                </button>
              )}
              {session.showControllerButton && (
                <button
                  type="button"
                  className={`play-icon-button${session.gamepadCount > 0 ? " is-ctrl-connected" : ""}`}
                  aria-label="Controller settings and button mapping"
                  title="Controller mapping"
                  onClick={session.openController}
                >
                  <GameController size={18} />
                </button>
              )}
              <button
                type="button"
                className="play-icon-button"
                aria-label={session.muted ? "Unmute game" : "Mute game"}
                aria-pressed={session.muted}
                onClick={session.toggleMute}
              >
                <MuteIcon muted={session.muted} size={18} />
              </button>
              <button
                ref={fullscreenBtnRef}
                type="button"
                className="play-icon-button"
                aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                aria-pressed={isFullscreen}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
              </button>
              <button
                type="button"
                className="play-icon-button"
                aria-label="Stop playing"
                onClick={session.stop}
              >
                <X size={18} />
              </button>
            </div>
          </div>
          <div className="play-stage-body">
            <div className="play-stage-canvas">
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
                <PlayRoomRail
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
        <div className="play-stage-ended">
          <SessionEnded end={session.ended} onBuy={onBuy} onSignIn={signIn} onPlayWithoutRoom={onPlayWithoutRoom} />
        </div>
      ) : (
        <div className="play-stage-idle">
          <Cover game={game} priority sizes="(max-width: 960px) 100vw, 68vw" />
        </div>
      )}
    </div>
  );
}

export function PlayGamePage() {
  const { slug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { account, toast } = useApp(),
    signIn = useSignIn();
  const mobileScreen = usePlayMobileScreen();
  const page = usePlayResource(() => playApi.game(slug, mobileScreen), [slug, account?.email, mobileScreen]);
  const genres = usePlayResource(() => playApi.genres(), []);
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

  if (page.loading && !page.value) return <PlayLoader label="Checking access…" />;
  if (page.error || !page.value) return <PlayError message={page.error || "This game couldn't load."} retry={page.retry} />;

  const data = page.value,
    { game, creator, viewer } = data;
  const isPreview = isPreviewParam && viewer.manager;
  const studioBack = playPath(`/studio/games/${studioParam || game.id}`);
  const buildLabel = `build ${buildParam || game.revision}`;

  const openInPlayerTab = (mode: "game" | "demo", withRoom = false) => {
    if (session.launch) session.stop();
    const qs = new URLSearchParams({ mode });
    if (!game.advanced) qs.set("isolated", "0");
    if (withRoom && inviteCode) qs.set("room", inviteCode);
    if (isPreview) {
      qs.set("preview", "1");
      qs.set("studio", studioParam || game.id);
      qs.set("build", String(buildParam || game.revision));
    }
    const target = `${playPath(`/games/${game.slug}/play`)}?${qs.toString()}`;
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
      const result = await playApi.wishlist(game.slug, !viewer.wishlisted);
      page.set({ ...data, viewer: { ...viewer, wishlisted: result.active } });
    } catch (error) {
      toast(error instanceof Error ? error.message : "Your wishlist didn't save. Try again.");
    }
  };

  const shareGame = async () => {
    const shareUrl = `${window.location.origin}${playPath(`/games/${game.slug}`)}`;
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
  const changelog = game.changelog || [];
  const latestNote = game.buildNotes || changelog[0]?.notes || "";
  const playingNow = data.playingNow || 0;
  const waitingPlayers = data.waitingPlayers || 0;
  const openRooms = data.openRooms || 0;

  return (
    <div className="play-page play-game">
      {game.sample && <meta name="robots" content="noindex" />}
      {isPreview && <PreviewFrameBanner buildLabel={buildLabel} studioHref={studioBack} />}
      <header className="play-game-head">
        <div className="play-game-head-copy">
          {game.genres.length > 0 && (
            <p className="play-genres">
              {game.genres.map(value => (
                <Link key={value} className="play-chip" to={playPath(`/genres/${value}`)}>
                  {genreLabel(genres.value?.items, value)}
                </Link>
              ))}
            </p>
          )}
          <h1>{game.title}</h1>
          {(playingNow > 0 || waitingPlayers > 0 || openRooms > 0 || game.sale || game.mobileOptimized) && (
            <div className="play-side-badges">
              {game.mobileOptimized && (
                <span className="play-mobile-badge">{game.mobileOnly ? "Mobile Only" : "Optimized for Mobile"}</span>
              )}
              {waitingPlayers > 0 && <PresenceBadge waitingPlayers={waitingPlayers} />}
              {openRooms > 0 && <PresenceBadge openRooms={openRooms} />}
              {playingNow > 0 && <PresenceBadge playingNow={playingNow} />}
              <SaleBadge sale={game.sale} />
            </div>
          )}
        </div>
        <div className="play-creator">
          <Link to={playPath(`/creators/${creator.handle}`)} className="play-creator-link">
            <Avatar person={creator} size="small" />
            <span>{creator.name}</span>
          </Link>
          <FollowButton
            creatorId={creator.id}
            following={creator.viewerFollows}
            self={creator.self}
            onChange={on =>
              page.set({
                ...data,
                creator: { ...creator, viewerFollows: on, followers: creator.followers + (on ? 1 : -1) },
              })
            }
          />
        </div>
      </header>

      <div className="play-game-layout">
        <div className="play-game-stage">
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

          {game.screenshots.length > 0 && (
            <div className="play-shots" aria-label="Screenshots">
              {game.screenshots.map((shot, idx) => (
                <button
                  key={shot.id}
                  type="button"
                  className="play-shot-button"
                  aria-label={`View screenshot ${idx + 1} of ${game.screenshots.length}`}
                  onClick={event => {
                    lightboxReturnRef.current = event.currentTarget;
                    setLightboxIndex(idx);
                  }}
                >
                  <MediaImage
                    mediaId={shot.id}
                    media={shot}
                    alt={`${game.title} screenshot ${idx + 1}`}
                    className="play-shot"
                    sizes="(max-width: 700px) 80vw, 360px"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="play-game-side" aria-label="Play this game">
          <div className="play-game-panel">
            {purchase && (
              <p className="play-note" role="status">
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

            <div className="play-actions">
              <button type="button" className="play-button" aria-pressed={viewer.wishlisted} onClick={wish}>
                <Heart size={18} weight={viewer.wishlisted ? "fill" : "regular"} aria-hidden="true" />
                {viewer.wishlisted ? "On your wishlist" : "Add to wishlist"}
              </button>
              <button type="button" className="play-button" onClick={() => void shareGame()}>
                {copiedLink ? <Check size={18} aria-hidden="true" /> : <ShareNetwork size={18} aria-hidden="true" />}
                {copiedLink ? "Copied" : "Share"}
              </button>
            </div>
          </div>

          <div className="play-game-panel">
            <ul className="play-facts">
              <li>
                <span>Rating</span>
                <Rating rating={game.rating} />
              </li>
              {playingNow > 0 && (
                <li>
                  <span>Playing now</span>
                  <span className="play-num">{playingNow.toLocaleString("en-US")}</span>
                </li>
              )}
              {waitingPlayers > 0 && (
                <li>
                  <span>Looking for a match</span>
                  <span className="play-num">{waitingPlayers.toLocaleString("en-US")}</span>
                </li>
              )}
              {openRooms > 0 && (
                <li>
                  <span>Open rooms</span>
                  <span className="play-num">{openRooms.toLocaleString("en-US")}</span>
                </li>
              )}
              <li>
                <span>Plays</span>
                <span className="play-num">{data.plays.toLocaleString("en-US")}</span>
              </li>
              <li>
                <span>Updated</span>
                <time dateTime={data.updatedAt}>
                  {new Date(data.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </time>
              </li>
              <li>
                <span>Price</span>
                <span className="play-num">
                  {viewer.owned ? (
                    "Owned"
                  ) : game.sale ? (
                    <>
                      <s className="play-price-was">{dollars(game.sale.originalPrice)}</s>{" "}
                      <strong className="play-price-sale">{dollars(game.sale.price)}</strong>
                    </>
                  ) : (
                    priceLabel(game.price)
                  )}
                </span>
              </li>
              {game.build?.loadsFast && (
                <li>
                  <span>Startup</span>
                  <span className="play-fast-badge">Loads Fast</span>
                </li>
              )}
              {game.mobileOptimized && (
                <li>
                  <span>Mobile</span>
                  <span className="play-mobile-badge">{game.mobileOnly ? "Mobile Only" : "Optimized for Mobile"}</span>
                </li>
              )}
            </ul>

            {game.sale && !viewer.owned && (
              <p className="play-note">
                Sale ends {new Date(game.sale.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.
              </p>
            )}
            <ContentRatingSummary value={game.contentRating} />
          </div>
        </aside>

        <div className="play-game-body">
          <section className="play-section">
            <h2>About</h2>
            <p className="play-about">{game.description || "The creator hasn't written about this game yet."}</p>
          </section>

          <AiDisclosureSummary variant="play" value={game.aiDisclosure} />

          {latestNote && (
            <section className="play-section play-changelog" aria-label="What's new">
              <h2>What's new</h2>
              <p className="play-about">{latestNote}</p>
              {changelog.length > 1 && (
                <details className="play-policy">
                  <summary>Previous updates ({changelog.length - 1})</summary>
                  <ul className="play-changelog-list">
                    {changelog.slice(1).map((entry, idx) => (
                      <li key={`${entry.at}-${idx}`}>
                        <p className="play-muted play-num">
                          {new Date(entry.at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          {entry.version ? ` · v${entry.version}` : ""}
                        </p>
                        <p>{entry.notes}</p>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </section>
          )}

          {!!game.documents?.length && (
            <section className="play-section play-documents" aria-labelledby="play-documents-heading">
              <h2 id="play-documents-heading">Documents</h2>
              <ul className="play-documents-list">
                {game.documents.map(item => (
                  <li key={item.id}>
                    <a href={playDocumentUrl(game.id, item.id)} rel="noopener">
                      {item.title}
                    </a>
                    <span className="play-muted play-num">PDF · {sizeLabel(item.size)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="play-section play-controls" aria-label="Controls">
            <h2>Controls</h2>
            <p>
              <GameController size={18} aria-hidden="true" />{" "}
              {game.controls.map(control => CONTROL_LABELS[control]).join(", ")} · {ORIENTATION_LABELS[game.orientation]}
              {game.mobileOnly ? " · Mobile Only" : game.mobileOptimized ? " · Optimized for Mobile" : " · Desktop Only"}
              {game.multiplayer ? " · Multiplayer" : ""}
              {game.advanced ? " · Opens full screen" : ""}
            </p>
            <p className="play-muted">
              {game.mobileOnly
                ? "Built for phones and tablets. Not playable on desktop."
                : game.mobileOptimized
                  ? "Playable on desktop browsers and optimized for mobile screens."
                  : "Built for desktop computers. Not playable on mobile."}
            </p>
            {(() => {
              const manifestInputs = (game.manifest as { inputs?: { gamepad?: { actions?: PlayGamepadActionDef[] } } } | undefined)
                ?.inputs;
              const actions = Array.isArray(manifestInputs?.gamepad?.actions) ? manifestInputs!.gamepad!.actions : [];
              if (!game.controls.includes("gamepad") && !actions.length) return null;
              return (
                <div className="play-controls-gamepad">
                  {actions.length > 0 && (
                    <ul className="play-controls-actions" aria-label="Default controller bindings">
                      {actions.map(act => (
                        <li key={act.id}>
                          <span>{act.label}</span>
                          <span className="play-ctrl-badge">{formatBindingLabel(act.default, "xbox")}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="play-muted">
                    Use any USB or Bluetooth controller and remap buttons in-game or in{" "}
                    <Link to={playPath("/account#controller")}>Account controller settings</Link>.
                  </p>
                </div>
              );
            })()}
          </section>

          <GameLeaderboards slug={game.slug} boards={data.leaderboards || []} />
          <GameAchievements slug={game.slug} count={data.achievementCount || 0} />
          <Ratings page={data} onReviewed={page.retry} />

          <div className="play-game-plates">
            <CloudSavesCard slug={game.slug} />
            <XRayCard xray={data.xray} />
            <Proofline proofline={creator.proofline} />
          </div>
          <ReportBroken slug={game.slug} />
        </div>
      </div>

      {data.more.length > 0 && (
        <section className="play-row play-game-more" aria-label={`More from ${creator.name}`}>
          <SectionHead title={`More from ${creator.name}`} />
          <div className="play-grid">
            {data.more.map((other: PlayCard) => (
              <GameTile key={other.id} game={other} />
            ))}
          </div>
        </section>
      )}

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
export function PlayFullScreen() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const signIn = useSignIn();
  const mode = params.get("mode") === "demo" ? "demo" : "game";
  const inviteCode = params.get("room");
  const isPreview = params.get("preview") === "1";
  const studioId = params.get("studio");
  const buildNum = params.get("build");
  const back = playPath(`/games/${slug}${isPreview ? `?preview=1${studioId ? `&studio=${encodeURIComponent(studioId)}` : ""}` : ""}`);
  const studioBack = studioId ? playPath(`/studio/games/${studioId}`) : playPath("/studio");

  const shellRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLElement>(null);
  const fullscreenBtnRef = useRef<HTMLButtonElement>(null);
  const wasFullscreenRef = useRef(false);
  const idleTimerRef = useRef<number>(0);

  const [copiedShare, setCopiedShare] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toolbarFocused, setToolbarFocused] = useState(false);
  const [chromeVisible, setChromeVisible] = useState(true);
  const isCoarsePointer = usePlayTouchDevice();
  const [railOpen, setRailOpen] = useState<boolean>(() => (typeof window !== "undefined" ? window.innerWidth >= 860 : true));
  const [unreadChat, setUnreadChat] = useState(0);
  const lastSeenCountRef = useRef(0);

  const session = useGameSession(slug, {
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
      await playApi.wishlist(slug, next);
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
      ? `${window.location.origin}${playPath(`/games/${slug}`)}?room=${encodeURIComponent(activeCode)}`
      : `${window.location.origin}${playPath(`/games/${slug}`)}`;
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
      className={`play-fullscreen${showMultiplayerRail && railOpen ? " has-room-rail" : ""}${isCoarsePointer ? " is-touch-theater" : ""}`}
      data-surface="play"
      data-theme="dark"
      data-density="comfortable"
      onPointerMove={scheduleHide}
      onPointerDown={scheduleHide}
    >
      {isPreview && <PreviewFrameBanner buildLabel={buildNum ? `build ${buildNum}` : "draft build"} studioHref={studioBack} />}
      <div className="play-fullscreen-body">
        <div className="play-fullscreen-stage">
          <header
            ref={toolbarRef}
            className={`play-player-bar${chromeHidden ? " is-chrome-hidden" : ""}`}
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
            <div className="play-player-bar-left">
              <a
                className="play-fullscreen-exit"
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
              {session.launch?.gameTitle && <span className="play-player-title">{session.launch.gameTitle}</span>}
              <MeterStatusControl
                session={session}
                onBuy={isPreview ? undefined : () => window.location.assign(`${back}?buy=1`)}
              />
            </div>

            <div className="play-player-bar-right">
              {session.launch && (
                <>
                  <button
                    type="button"
                    className="play-button play-button-small"
                    onClick={() => session.frame.current?.focus()}
                  >
                    Enter game
                  </button>
                  {session.showControllerButton && (
                    <button
                      type="button"
                      className={`play-fullscreen-mute${session.gamepadCount > 0 ? " is-ctrl-connected" : ""}`}
                      aria-label="Controller settings and button mapping"
                      title="Controller mapping"
                      onClick={session.openController}
                    >
                      <GameController size={18} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="play-fullscreen-mute"
                    aria-label={session.muted ? "Unmute game" : "Mute game"}
                    aria-pressed={session.muted}
                    onClick={session.toggleMute}
                  >
                    <MuteIcon muted={session.muted} size={18} />
                  </button>
                  <button
                    type="button"
                    className="play-fullscreen-mute"
                    aria-label={copiedShare ? "Link copied" : "Share game link"}
                    title={copiedShare ? "Link copied" : "Share link"}
                    onClick={() => void copyQuickShare()}
                  >
                    {copiedShare ? <Check size={18} /> : <ShareNetwork size={18} />}
                  </button>
                  <button
                    ref={fullscreenBtnRef}
                    type="button"
                    className="play-fullscreen-mute"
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
                  className="play-fullscreen-rail-toggle"
                  aria-label="Open room chat and voice panel"
                  onClick={() => setRailOpen(true)}
                >
                  <ChatCircle size={17} aria-hidden="true" />
                  <span>{session.roomState ? `Room ${session.roomState.code}` : "Room Chat"}</span>
                  {unreadChat > 0 && (
                    <span className="play-fullscreen-unread play-num">{unreadChat > 9 ? "9+" : unreadChat}</span>
                  )}
                </button>
              )}
              {session.launch && (
                <span className="play-fullscreen-rating">
                  <RatingBadge rating={session.launch.contentRating?.rating} tags={session.launch.contentRating?.tags} size="small" />
                </span>
              )}
            </div>
          </header>

          {chromeHidden && (
            <button
              type="button"
              className="play-theater-menu-trigger"
              aria-label="Open player menu"
              onClick={() => {
                setChromeVisible(true);
                window.clearTimeout(idleTimerRef.current);
              }}
            >
              Menu
            </button>
          )}

          <div className="play-fullscreen-canvas">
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
              <div className="play-fullscreen-message">
                <SessionEnded
                  end={session.ended}
                  gameTitle={lastTitleRef.current || undefined}
                  price={lastPriceRef.current}
                  wishlisted={wishlisted}
                  onToggleWishlist={session.playerIdentity?.isSignedIn ? () => void toggleWishlistInPlayer() : undefined}
                  onBuy={isPreview ? undefined : () => window.location.assign(`${back}?buy=1`)}
                  onSignIn={signIn}
                  onPlayWithoutRoom={() => window.location.assign(`${playPath(`/games/${slug}/play`)}?mode=${mode}`)}
                />
                <a className="play-button" href={back}>
                  Return to game page
                </a>
              </div>
            ) : (
              <PlayLoader label="Opening the game…" />
            )}
          </div>
        </div>

        {showMultiplayerRail && (
          <div style={railOpen ? { display: "contents" } : { display: "none" }} aria-hidden={!railOpen}>
            <PlayRoomRail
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
