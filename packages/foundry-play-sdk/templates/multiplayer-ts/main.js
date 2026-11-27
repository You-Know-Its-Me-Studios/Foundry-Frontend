// Foundry Play Online Multiplayer starter (binary 20 Hz position relay + host migration + invite links).
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const btnQuick = document.getElementById("btn-quick");
const btnCreate = document.getElementById("btn-create");
const btnInvite = document.getElementById("btn-invite");

let sdk = null;
let room = null;
let paused = false;
let rafId = 0;
let lastSend = 0;
const keys = new Set();
const peers = new Map(); // playerId -> { x, y, name, isHost }
const selfPos = { x: 0.25 + Math.random() * 0.5, y: 0.25 + Math.random() * 0.5 };

function resize(maxDpr) {
  const dpr = Math.min(2, maxDpr);
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(r.width * dpr));
  canvas.height = Math.max(1, Math.floor(r.height * dpr));
}

function attachRoom(nextRoom) {
  room = nextRoom;
  peers.clear();
  for (const p of room.players) {
    peers.set(p.id, { x: 0.5, y: 0.5, name: p.displayName, isHost: p.isHost });
  }
  btnInvite.style.display = "inline-block";
  const updateStatus = () => {
    statusEl.textContent = `Room ${room.code} · ${room.players.length}/${room.maxPlayers} · ${room.isHost ? "HOST" : "GUEST"}`;
  };
  updateStatus();

  room.onPlayerJoin(p => {
    peers.set(p.id, { x: 0.5, y: 0.5, name: p.displayName, isHost: p.isHost });
    updateStatus();
  });
  room.onPlayerLeave(playerId => {
    peers.delete(playerId);
    updateStatus();
  });
  room.onHostChange((newHostId, isSelfHost) => {
    for (const [id, peer] of peers.entries()) peer.isHost = id === newHostId;
    if (isSelfHost) room.setRoomState({ migratedAt: room.serverNow() });
    updateStatus();
  });
  room.onMessage((from, type, payload, binary) => {
    if (type !== "pos" || !binary || !(payload instanceof Uint8Array) || payload.byteLength < 8) return;
    const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
    const peer = peers.get(from) || { x: 0.5, y: 0.5, name: from.slice(0, 6), isHost: from === room.hostId };
    peer.x = view.getFloat32(0, true);
    peer.y = view.getFloat32(4, true);
    peers.set(from, peer);
  });
}

async function boot() {
  sdk = await window.FoundryPlay.init();
  const hints = sdk.system.getHints();
  resize(hints.maxDpr);
  new ResizeObserver(() => resize(hints.maxDpr)).observe(canvas);

  btnQuick.onclick = async () => {
    attachRoom(await sdk.multiplayer.quickJoin({ mode: "arena", maxPlayers: 8, createIfNone: true }));
  };
  btnCreate.onclick = async () => {
    attachRoom(await sdk.multiplayer.createRoom({ mode: "arena", maxPlayers: 8, visibility: "public" }));
  };
  btnInvite.onclick = () => {
    if (room) void sdk.multiplayer.openInviteDialog();
  };

  let last = performance.now();
  const tick = now => {
    if (paused) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    const speed = 0.45;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) selfPos.x -= speed * dt;
    if (keys.has("ArrowRight") || keys.has("KeyD")) selfPos.x += speed * dt;
    if (keys.has("ArrowUp") || keys.has("KeyW")) selfPos.y -= speed * dt;
    if (keys.has("ArrowDown") || keys.has("KeyS")) selfPos.y += speed * dt;
    selfPos.x = Math.max(0.05, Math.min(0.95, selfPos.x));
    selfPos.y = Math.max(0.12, Math.min(0.92, selfPos.y));

    // Broadcast compact 8-byte binary snapshot at <= 15 Hz (well under 20 msg/s platform limit).
    if (room && now - lastSend >= 66) {
      lastSend = now;
      const packet = new Uint8Array(8);
      const dv = new DataView(packet.buffer);
      dv.setFloat32(0, selfPos.x, true);
      dv.setFloat32(4, selfPos.y, true);
      room.send("others", "pos", packet, { reliable: false });
      const selfPeer = peers.get(room.selfId);
      if (selfPeer) {
        selfPeer.x = selfPos.x;
        selfPeer.y = selfPos.y;
      }
    }

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#0b0a1a";
    ctx.fillRect(0, 0, w, h);

    if (room) {
      for (const [id, peer] of peers.entries()) {
        const isMe = id === room.selfId;
        const x = (isMe ? selfPos.x : peer.x) * w;
        const y = (isMe ? selfPos.y : peer.y) * h;
        ctx.fillStyle = isMe ? "#c6ff2e" : "#b9a5f2";
        ctx.beginPath();
        ctx.arc(x, y, Math.min(w, h) * 0.032, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f3f2ff";
        ctx.font = "600 13px system-ui, sans-serif";
        ctx.fillText(peer.isHost ? `${peer.name} ★` : peer.name, x - 24, y - 22);
      }
    } else {
      ctx.fillStyle = "#c6ff2e";
      ctx.beginPath();
      ctx.arc(selfPos.x * w, selfPos.y * h, Math.min(w, h) * 0.032, 0, Math.PI * 2);
      ctx.fill();
    }
    rafId = requestAnimationFrame(tick);
  };

  sdk.lifecycle.onPause(() => {
    paused = true;
    cancelAnimationFrame(rafId);
  });
  sdk.lifecycle.onResume(() => {
    if (!paused) return;
    paused = false;
    last = performance.now();
    rafId = requestAnimationFrame(tick);
  });

  window.addEventListener("keydown", e => keys.add(e.code));
  window.addEventListener("keyup", e => keys.delete(e.code));

  // Auto-join if launched from a ?room=CODE invite link
  const invite = sdk.multiplayer.getPendingInviteCode();
  if (invite) {
    try {
      attachRoom(await sdk.multiplayer.joinRoom(invite));
    } catch {
      statusEl.textContent = "Invite expired";
    }
  }

  sdk.lifecycle.ready();
  sdk.lifecycle.gameplayStart();
  rafId = requestAnimationFrame(tick);
}

void boot();
