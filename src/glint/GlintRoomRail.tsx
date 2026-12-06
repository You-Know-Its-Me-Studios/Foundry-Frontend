import { useEffect, useRef, useState } from "react";
import { CaretRight, ChatCircle, Check, Copy, Flag, Microphone, Phone, Star, Users } from "@/components/icons";
import { glintPath } from "../domain/origins";
import {
  glintSdkApi,
  type GlintPublicRoom,
  type GlintRoomChatMessage,
  type GlintRoomVoicePeer,
} from "./api";
import type { HostPlayerIdentity, HostRoomSnapshot } from "./sdk-host";
import { GlintVoiceClient } from "./voice";

const QUICK_CHATS = ["GG!", "Ready!", "Nice!", "Rematch?"] as const;

function MicIcon({ muted, size = 16 }: { muted: boolean; size?: number }) {
  return muted ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="2" y1="2" x2="22" y2="22" />
      <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
      <path d="M5 10v2a7 7 0 0 0 12 5" />
      <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  ) : (
    <Microphone size={size} aria-hidden="true" />
  );
}

function AudioIcon({ muted, size = 15 }: { muted: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5z" />
      {muted ? (
        <>
          <line x1="22" y1="9" x2="16" y2="15" />
          <line x1="16" y1="9" x2="22" y2="15" />
        </>
      ) : (
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      )}
    </svg>
  );
}

function timeStamp(ms: number) {
  try {
    return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

export type GlintRoomRailProps = {
  slug: string;
  voiceAvailable: boolean;
  playerIdentity: HostPlayerIdentity | null;
  room: HostRoomSnapshot | null;
  messages: GlintRoomChatMessage[];
  chatError: string | null;
  voicePeers: GlintRoomVoicePeer[];
  onSendChat: (text: string, quick?: boolean) => boolean;
  onVoiceStatus: (muted: boolean, speaking: boolean) => void;
  onCollapse: () => void;
  onReturnFocus: () => void;
};

/**
 * Docked right-hand Room, Voice & Text Chat sidebar for Glint multiplayer games.
 * Starts open on multiplayer-enabled games so creators never need to build chat or voice UI;
 * players playing solo can minimize it with one click.
 */
export function GlintRoomRail({
  slug,
  voiceAvailable,
  playerIdentity,
  room,
  messages,
  chatError,
  voicePeers,
  onSendChat,
  onVoiceStatus,
  onCollapse,
  onReturnFocus,
}: GlintRoomRailProps) {
  const [draft, setDraft] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [mutedChatIds, setMutedChatIds] = useState<string[]>([]);
  const [mutedAudioIds, setMutedAudioIds] = useState<string[]>([]);
  const [reportedIds, setReportedIds] = useState<string[]>([]);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [openRooms, setOpenRooms] = useState<GlintPublicRoom[]>([]);
  const [waitingPlayers, setWaitingPlayers] = useState(0);

  // Cloudflare Realtime SFU Voice state
  const voiceRef = useRef<GlintVoiceClient | null>(null);
  const [voiceState, setVoiceState] = useState<"idle" | "connecting" | "connected">("idle");
  const [micMuted, setMicMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const feedRef = useRef<HTMLDivElement>(null);
  const activeRoomCode = room?.code || null;

  // Poll open public lobbies while the player is on the title screen before joining a room.
  useEffect(() => {
    if (activeRoomCode) return;
    let alive = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const res = await glintSdkApi.listRooms(slug);
        if (!alive) return;
        setOpenRooms(res.rooms || []);
        setWaitingPlayers(res.waitingPlayers || 0);
      } catch {
        // Ignore transient lobby poll errors.
      }
    };
    const onVisibility = () => {
      if (!document.hidden) void load();
    };
    void load();
    const timer = window.setInterval(() => void load(), 12_000);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [slug, activeRoomCode]);

  // Auto-scroll chat feed when new messages arrive.
  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  // Sync remote voice peers whenever the room's voice peer roster changes.
  useEffect(() => {
    if (voiceState !== "connected" || !voiceRef.current) return;
    void voiceRef.current.syncPeers(voicePeers);
  }, [voiceState, voicePeers]);

  // Tear down voice session cleanly if the player leaves the room or unmounts.
  useEffect(() => {
    return () => {
      if (voiceRef.current) {
        void voiceRef.current.leave();
        voiceRef.current = null;
      }
      setVoiceState("idle");
      setMicMuted(false);
      setDeafened(false);
      setVoiceError(null);
    };
  }, [activeRoomCode]);

  const joinVoice = async () => {
    if (!room || voiceState !== "idle") return;
    setVoiceError(null);
    setVoiceState("connecting");
    try {
      const client = new GlintVoiceClient();
      voiceRef.current = client;
      await client.join({
        slug,
        roomCode: room.code,
        selfId: room.selfId,
        initialMuted: false,
        onVoiceStatus,
      });
      for (const pid of mutedAudioIds) client.setPeerMuted(pid, true);
      client.setDeafened(deafened);
      setMicMuted(false);
      setVoiceState("connected");
    } catch (err) {
      if (voiceRef.current) {
        await voiceRef.current.leave().catch(() => {});
        voiceRef.current = null;
      }
      setVoiceState("idle");
      setVoiceError(err instanceof Error ? err.message : "Could not connect to voice chat.");
    }
  };

  const leaveVoice = async () => {
    setVoiceError(null);
    if (voiceRef.current) {
      await voiceRef.current.leave().catch(() => {});
      voiceRef.current = null;
    }
    onVoiceStatus(true, false);
    setVoiceState("idle");
    setMicMuted(false);
  };

  const toggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    voiceRef.current?.setMicMuted(next);
  };

  const toggleDeafen = () => {
    const next = !deafened;
    setDeafened(next);
    voiceRef.current?.setDeafened(next);
  };

  const toggleMutePlayerChat = (playerId: string) => {
    setMutedChatIds(prev => (prev.includes(playerId) ? prev.filter(id => id !== playerId) : [...prev, playerId]));
  };

  const toggleMutePlayerAudio = (playerId: string) => {
    setMutedAudioIds(prev => {
      const exists = prev.includes(playerId);
      const next = exists ? prev.filter(id => id !== playerId) : [...prev, playerId];
      voiceRef.current?.setPeerMuted(playerId, !exists);
      return next;
    });
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    const url = `${window.location.origin}${glintPath(`/games/${slug}`)}?room=${encodeURIComponent(room.code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard blocked in restricted context.
    }
  };

  const handleSend = (event: React.FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    if (onSendChat(text, false)) {
      setDraft("");
    }
  };

  const handleReport = async (messageId: string) => {
    if (!room || reportedIds.includes(messageId)) return;
    try {
      await glintSdkApi.reportChat(slug, room.code, messageId);
      setReportedIds(prev => [...prev, messageId]);
    } catch {
      // Keep quiet on duplicate/expired report.
    }
  };

  const openRoomByCode = (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(clean)) return;
    const nextUrl = `${glintPath(`/games/${slug}/play`)}?room=${encodeURIComponent(clean)}`;
    window.location.assign(nextUrl);
  };

  const visibleMessages = messages.filter(m => !mutedChatIds.includes(m.playerId));
  const peerByPlayer = new Map(voicePeers.map(p => [p.playerId, p]));

  return (
    <aside className="glint-room-rail" aria-label="Room voice and chat">
      <div className="glint-room-rail-head">
        <div className="glint-room-rail-title">
          <ChatCircle size={17} aria-hidden="true" />
          <span>{room ? `Room ${room.code}` : "Room & Chat"}</span>
        </div>
        <div className="glint-room-rail-head-actions">
          {room && (
            <button
              type="button"
              className="glint-room-rail-icon-btn"
              title={copiedCode ? "Invite link copied" : "Copy room invite link"}
              aria-label={copiedCode ? "Invite link copied" : "Copy room invite link"}
              onClick={() => void handleCopyInvite()}
            >
              {copiedCode ? <Check size={15} /> : <Copy size={15} />}
            </button>
          )}
          <button
            type="button"
            className="glint-room-rail-icon-btn"
            title="Minimize chat panel"
            aria-label="Minimize chat panel"
            onClick={onCollapse}
          >
            <CaretRight size={16} />
          </button>
        </div>
      </div>

      {playerIdentity && (
        <div className="glint-room-rail-identity">
          <span className="glint-room-rail-dot" aria-hidden="true" />
          <span>
            Playing as <strong>{playerIdentity.displayName}</strong>
            {!playerIdentity.isSignedIn ? " (guest)" : ""}
          </span>
        </div>
      )}

      {!room ? (
        <div className="glint-room-rail-lobby">
          <p className="glint-room-rail-hint">
            Start an online match in the game or join an open room below to use room voice and text chat. If you&apos;re
            playing alone, you can collapse this panel.
          </p>

          <form
            className="glint-room-code-form"
            onSubmit={event => {
              event.preventDefault();
              openRoomByCode(joinCodeInput);
            }}
          >
            <input
              type="text"
              value={joinCodeInput}
              onChange={e => setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
              placeholder="Room code (e.g. K7M2)"
              aria-label="Join room by code"
            />
            <button type="submit" disabled={joinCodeInput.trim().length < 4}>
              Join
            </button>
          </form>

          <div className="glint-room-open-list">
            <div className="glint-room-section-label">
              <Users size={14} aria-hidden="true" />
              <span>Open public rooms {waitingPlayers > 0 ? `(${waitingPlayers} waiting)` : ""}</span>
            </div>
            {openRooms.length === 0 ? (
              <p className="glint-room-empty">No open public rooms right now. Start a match in the game to create one.</p>
            ) : (
              <ul>
                {openRooms.map(r => (
                  <li key={r.code} className="glint-room-open-row">
                    <div>
                      <strong>{r.code}</strong>
                      <span>
                        {r.playerCount}/{r.maxPlayers} players{r.mode && r.mode !== "default" ? ` · ${r.mode}` : ""}
                      </span>
                    </div>
                    <button type="button" onClick={() => openRoomByCode(r.code)}>
                      Join
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Cloudflare Realtime SFU Voice Strip */}
          <div className="glint-room-voice">
            <div className="glint-room-voice-row">
              {voiceState === "idle" ? (
                <button
                  type="button"
                  className="glint-room-voice-join"
                  disabled={!voiceAvailable}
                  onClick={() => void joinVoice()}
                >
                  <Phone size={15} aria-hidden="true" />
                  <span>{voiceAvailable ? `Join Voice${voicePeers.length ? ` (${voicePeers.length})` : ""}` : "Voice Offline"}</span>
                </button>
              ) : (
                <div className="glint-room-voice-active">
                  <button
                    type="button"
                    className={`glint-room-voice-ctrl${micMuted ? " is-off" : ""}`}
                    aria-pressed={micMuted}
                    title={micMuted ? "Unmute microphone" : "Mute microphone"}
                    onClick={toggleMic}
                  >
                    <MicIcon muted={micMuted} size={15} />
                    <span>{micMuted ? "Muted" : "Mic On"}</span>
                  </button>
                  <button
                    type="button"
                    className={`glint-room-voice-ctrl${deafened ? " is-off" : ""}`}
                    aria-pressed={deafened}
                    title={deafened ? "Undeafen" : "Deafen room audio"}
                    onClick={toggleDeafen}
                  >
                    <AudioIcon muted={deafened} size={15} />
                  </button>
                  <button
                    type="button"
                    className="glint-room-voice-leave"
                    title="Leave voice chat"
                    onClick={() => void leaveVoice()}
                  >
                    Leave
                  </button>
                </div>
              )}
            </div>
            {voiceState === "connecting" && <p className="glint-room-voice-note">Connecting to voice...</p>}
            {!voiceAvailable && <p className="glint-room-voice-note">Voice chat isn't available right now.</p>}
            {voiceError && <p className="glint-room-voice-error">{voiceError}</p>}
          </div>

          {/* Room Player Roster */}
          <div className="glint-room-roster">
            <div className="glint-room-section-label">
              <Users size={14} aria-hidden="true" />
              <span>
                Players ({room.players.length}){room.spectators.length ? ` · ${room.spectators.length} watching` : ""}
              </span>
            </div>
            <ul>
              {room.players.map(player => {
                const isSelf = player.id === room.selfId;
                const voice = peerByPlayer.get(player.id);
                const chatMuted = mutedChatIds.includes(player.id);
                const audioMuted = mutedAudioIds.includes(player.id);
                return (
                  <li key={player.id} className={`glint-room-player${voice?.speaking ? " is-speaking" : ""}`}>
                    <div className="glint-room-player-name">
                      <span className={`glint-room-status-dot status-${player.status}`} aria-hidden="true" />
                      <span>
                        {player.displayName}
                        {isSelf ? " (you)" : ""}
                      </span>
                      {player.isHost && (
                        <span className="glint-room-host-tag" title="Room host">
                          <Star size={11} aria-hidden="true" /> Host
                        </span>
                      )}
                      {voice && (
                        <span className={`glint-room-voice-tag${voice.speaking ? " is-speaking" : ""}`}>
                          <MicIcon muted={voice.muted} size={12} />
                        </span>
                      )}
                    </div>
                    {!isSelf && (
                      <div className="glint-room-player-actions">
                        {voice && (
                          <button
                            type="button"
                            className={`glint-room-mini-btn${audioMuted ? " is-muted" : ""}`}
                            title={audioMuted ? "Unmute player voice" : "Mute player voice"}
                            aria-label={audioMuted ? `Unmute ${player.displayName} voice` : `Mute ${player.displayName} voice`}
                            onClick={() => toggleMutePlayerAudio(player.id)}
                          >
                            <AudioIcon muted={audioMuted} size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          className={`glint-room-mini-btn${chatMuted ? " is-muted" : ""}`}
                          title={chatMuted ? "Show player chat" : "Mute player chat"}
                          aria-label={chatMuted ? `Show ${player.displayName} chat` : `Mute ${player.displayName} chat`}
                          onClick={() => toggleMutePlayerChat(player.id)}
                        >
                          <ChatCircle size={13} />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Live Room Chat Feed */}
          <div className="glint-room-feed" ref={feedRef} role="log" aria-live="polite" aria-label="Room chat messages">
            {visibleMessages.length === 0 ? (
              <p className="glint-room-empty">Say hi to the room. Typing here won't trigger game controls.</p>
            ) : (
              visibleMessages.map(msg => {
                const isSelf = msg.playerId === room.selfId;
                const reported = reportedIds.includes(msg.id);
                return (
                  <div key={msg.id} className={`glint-room-msg${isSelf ? " is-self" : ""}`}>
                    <div className="glint-room-msg-head">
                      <strong>{msg.displayName}</strong>
                      <span>{timeStamp(msg.sentAt)}</span>
                      {!isSelf && (
                        <button
                          type="button"
                          className="glint-room-report-btn"
                          disabled={reported}
                          title={reported ? "Message reported" : "Report message"}
                          aria-label={reported ? "Message reported" : `Report message from ${msg.displayName}`}
                          onClick={() => void handleReport(msg.id)}
                        >
                          <Flag size={11} />
                        </button>
                      )}
                    </div>
                    <p>{msg.text}</p>
                  </div>
                );
              })
            )}
          </div>

          {chatError && <p className="glint-room-chat-error">{chatError}</p>}

          <div className="glint-room-quick">
            {QUICK_CHATS.map(label => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  onSendChat(label, true);
                  onReturnFocus();
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <form className="glint-room-composer" onSubmit={handleSend}>
            <input
              type="text"
              value={draft}
              maxLength={280}
              placeholder="Message room... (Esc to play)"
              aria-label="Send a room chat message"
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Escape") {
                  e.currentTarget.blur();
                  onReturnFocus();
                }
              }}
            />
            <button type="submit" disabled={!draft.trim()}>
              Send
            </button>
          </form>
        </>
      )}
    </aside>
  );
}
