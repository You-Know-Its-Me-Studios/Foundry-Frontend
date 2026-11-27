import { playSdkApi, type PlayRoomVoicePeer } from "./api";

/**
 * Browser WebRTC client for host-managed Foundry Play room voice chat via Cloudflare Realtime SFU.
 * Runs exclusively on the outer `play.joinfoundry.xyz` page (never inside the game iframe), so
 * player IPs stay private behind Cloudflare's edge and microphone access is strictly user-initiated.
 */
export class PlayVoiceClient {
  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private localTrack: MediaStreamTrack | null = null;
  private audioCtx: AudioContext | null = null;
  private meterTimer = 0;
  private sessionId: string | null = null;
  private slug = "";
  private roomCode = "";
  private selfId = "";
  private micMuted = false;
  private deafened = false;
  private lastSpeaking = false;
  private closed = false;
  private onStatus?: (muted: boolean, speaking: boolean) => void;

  private readonly mutedPlayers = new Set<string>();
  private readonly subscribedKeys = new Set<string>();
  private readonly midToPlayer = new Map<string, string>();
  private readonly peerAudio = new Map<string, HTMLAudioElement>();
  private queue: Promise<void> = Promise.resolve();

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work, work);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async join(opts: {
    slug: string;
    roomCode: string;
    selfId: string;
    initialMuted?: boolean;
    onVoiceStatus?: (muted: boolean, speaking: boolean) => void;
  }) {
    await this.leave();
    this.closed = false;
    this.slug = opts.slug;
    this.roomCode = opts.roomCode;
    this.selfId = opts.selfId;
    this.micMuted = Boolean(opts.initialMuted);
    this.onStatus = opts.onVoiceStatus;

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Your browser does not support microphone access for voice chat.");
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
      video: false,
    });
    if (this.closed) {
      stream.getTracks().forEach(t => t.stop());
      return;
    }

    const track = stream.getAudioTracks()[0];
    if (!track) {
      stream.getTracks().forEach(t => t.stop());
      throw new Error("No microphone audio track was found.");
    }
    track.enabled = !this.micMuted;
    this.localStream = stream;
    this.localTrack = track;

    const session = await playSdkApi.voiceCreateSession(this.slug, this.roomCode);
    if (this.closed) {
      await playSdkApi.voiceLeave(this.slug, this.roomCode, session.sessionId).catch(() => {});
      this.cleanupMedia();
      return;
    }
    this.sessionId = session.sessionId;

    const pc = new RTCPeerConnection({
      iceServers: session.iceServers?.length ? session.iceServers : [{ urls: "stun:stun.cloudflare.com:3478" }],
      bundlePolicy: "max-bundle",
    });
    this.pc = pc;

    pc.ontrack = event => {
      if (this.closed) return;
      const mid = event.transceiver?.mid || "";
      const playerId = this.midToPlayer.get(mid) || `remote-${mid || event.track.id}`;
      const audio = document.createElement("audio");
      audio.autoplay = true;
      audio.setAttribute("playsinline", "true");
      audio.srcObject = event.streams[0] || new MediaStream([event.track]);
      audio.muted = this.deafened || this.mutedPlayers.has(playerId);
      audio.style.display = "none";
      document.body.appendChild(audio);
      const prev = this.peerAudio.get(playerId);
      if (prev) {
        prev.srcObject = null;
        prev.remove();
      }
      this.peerAudio.set(playerId, audio);
      void audio.play().catch(() => {});
    };

    const transceiver = pc.addTransceiver(track, { direction: "sendonly" });
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const localMid = transceiver.mid || "0";
    const trackName = `voice-${this.selfId}-${Date.now().toString(36)}`;

    const published = await playSdkApi.voiceAddTracks(this.slug, this.roomCode, {
      sessionId: this.sessionId,
      sessionDescription: { type: "offer", sdp: offer.sdp || "" },
      tracks: [{ location: "local", mid: localMid, trackName }],
    });
    if (this.closed || !this.pc) return;

    if (published.sessionDescription?.sdp) {
      await pc.setRemoteDescription(new RTCSessionDescription(published.sessionDescription));
    }

    this.startSpeakingDetector(stream);
    this.onStatus?.(this.micMuted, false);
    await this.syncPeers(published.peers || session.peers || []);
  }

  private startSpeakingDetector(stream: MediaStream) {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      this.audioCtx = ctx;
      this.meterTimer = window.setInterval(() => {
        if (this.closed) return;
        if (this.micMuted) {
          if (this.lastSpeaking) {
            this.lastSpeaking = false;
            this.onStatus?.(true, false);
          }
          return;
        }
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (let i = 0; i < samples.length; i++) {
          const centered = (samples[i] - 128) / 128;
          sum += centered * centered;
        }
        const rms = Math.sqrt(sum / samples.length);
        const speaking = rms > 0.035;
        if (speaking !== this.lastSpeaking) {
          this.lastSpeaking = speaking;
          this.onStatus?.(false, speaking);
        }
      }, 150);
    } catch {
      // AudioContext unavailable in restricted environments; voice still works without level meter.
    }
  }

  syncPeers(peers: PlayRoomVoicePeer[]) {
    return this.enqueue(async () => {
      if (this.closed || !this.pc || !this.sessionId) return;
      const activeIds = new Set(peers.map(p => p.playerId));
      // Clean up remote audio elements for peers who left voice.
      for (const [playerId, audio] of this.peerAudio.entries()) {
        if (!activeIds.has(playerId)) {
          audio.srcObject = null;
          audio.remove();
          this.peerAudio.delete(playerId);
        }
      }
      const wanted = peers.filter(
        p => p.playerId !== this.selfId && p.sessionId && p.trackName && !this.subscribedKeys.has(`${p.sessionId}:${p.trackName}`),
      );
      if (!wanted.length) return;

      for (const peer of wanted) {
        this.subscribedKeys.add(`${peer.sessionId}:${peer.trackName}`);
      }

      try {
        const res = await playSdkApi.voiceAddTracks(this.slug, this.roomCode, {
          sessionId: this.sessionId,
          tracks: wanted.map(p => ({ location: "remote" as const, sessionId: p.sessionId, trackName: p.trackName })),
        });
        if (this.closed || !this.pc || !this.sessionId) return;

        for (const t of res.tracks || []) {
          if (t.mid && t.sessionId && t.trackName) {
            const match = wanted.find(p => p.sessionId === t.sessionId && p.trackName === t.trackName);
            if (match) this.midToPlayer.set(t.mid, match.playerId);
          }
        }

        if (res.requiresImmediateRenegotiation && res.sessionDescription?.sdp) {
          await this.pc.setRemoteDescription(new RTCSessionDescription(res.sessionDescription));
          const answer = await this.pc.createAnswer();
          await this.pc.setLocalDescription(answer);
          await playSdkApi.voiceRenegotiate(this.slug, this.roomCode, {
            sessionId: this.sessionId,
            sessionDescription: { type: "answer", sdp: answer.sdp || "" },
          });
        }
      } catch {
        for (const peer of wanted) {
          this.subscribedKeys.delete(`${peer.sessionId}:${peer.trackName}`);
        }
      }
    });
  }

  setMicMuted(muted: boolean) {
    this.micMuted = muted;
    if (this.localTrack) this.localTrack.enabled = !muted;
    if (muted) this.lastSpeaking = false;
    this.onStatus?.(muted, !muted && this.lastSpeaking);
  }

  setDeafened(deafened: boolean) {
    this.deafened = deafened;
    for (const [playerId, audio] of this.peerAudio.entries()) {
      audio.muted = deafened || this.mutedPlayers.has(playerId);
    }
  }

  setPeerMuted(playerId: string, muted: boolean) {
    if (muted) this.mutedPlayers.add(playerId);
    else this.mutedPlayers.delete(playerId);
    const audio = this.peerAudio.get(playerId);
    if (audio) audio.muted = this.deafened || muted;
  }

  private cleanupMedia() {
    window.clearInterval(this.meterTimer);
    this.meterTimer = 0;
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach(t => t.stop());
      this.localStream = null;
      this.localTrack = null;
    }
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // ignore close errors
      }
      this.pc = null;
    }
    for (const audio of this.peerAudio.values()) {
      audio.srcObject = null;
      audio.remove();
    }
    this.peerAudio.clear();
    this.midToPlayer.clear();
    this.subscribedKeys.clear();
    this.lastSpeaking = false;
  }

  async leave() {
    this.closed = true;
    const sid = this.sessionId;
    const slug = this.slug;
    const code = this.roomCode;
    this.sessionId = null;
    this.cleanupMedia();
    if (sid && slug && code) {
      await playSdkApi.voiceLeave(slug, code, sid).catch(() => {});
    }
  }
}
