// Zero-dependency Foundry Play starter (passes 100/100 validation & Loads Fast out of the box).
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

let paused = false;
let muted = false;
let rafId = 0;
let bestScore = 0;
let score = 0;
let px = 0.5;
let py = 0.5;
let tx = 0.72;
let ty = 0.42;
const keys = new Set();

function resize(maxDpr) {
  const dpr = Math.min(2, maxDpr);
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
}

async function boot() {
  const sdk = await window.FoundryPlay.init();
  sdk.lifecycle.loadingProgress(0.4);

  muted = sdk.system.isMuted();
  const hints = sdk.system.getHints();
  resize(hints.maxDpr);
  new ResizeObserver(() => resize(hints.maxDpr)).observe(canvas);

  const saved = await sdk.saves.load("main");
  if (saved?.data && typeof saved.data.bestScore === "number") {
    bestScore = saved.data.bestScore;
  }

  let lastTime = performance.now();
  const tick = now => {
    if (paused) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    const speed = 0.48;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) px -= speed * dt;
    if (keys.has("ArrowRight") || keys.has("KeyD")) px += speed * dt;
    if (keys.has("ArrowUp") || keys.has("KeyW")) py -= speed * dt;
    if (keys.has("ArrowDown") || keys.has("KeyS")) py += speed * dt;
    px = Math.max(0.05, Math.min(0.95, px));
    py = Math.max(0.08, Math.min(0.92, py));

    if (Math.hypot(px - tx, py - ty) < 0.065) {
      score += 10;
      tx = 0.12 + Math.random() * 0.76;
      ty = 0.16 + Math.random() * 0.68;
      if (score > bestScore) {
        bestScore = score;
        void sdk.saves.save("main", { bestScore });
      }
    }

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#0b0a1a";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#c6ff2e";
    ctx.beginPath();
    ctx.arc(tx * w, ty * h, Math.min(w, h) * 0.025, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#b9a5f2";
    ctx.beginPath();
    ctx.arc(px * w, py * h, Math.min(w, h) * 0.035, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f3f2ff";
    ctx.font = `700 ${Math.max(14, Math.round(h * 0.032))}px system-ui, sans-serif`;
    ctx.fillText(
      `${sdk.player.get().displayName} · Score: ${score} · Best: ${bestScore} · ${muted ? "Muted" : "Audio On"}`,
      20,
      Math.max(28, h * 0.06),
    );

    rafId = requestAnimationFrame(tick);
  };

  sdk.lifecycle.onPause(() => {
    paused = true;
    cancelAnimationFrame(rafId);
    void sdk.saves.flush();
  });
  sdk.lifecycle.onResume(() => {
    if (!paused) return;
    paused = false;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  });
  sdk.system.onMuteChange(nextMuted => {
    muted = nextMuted;
  });

  window.addEventListener("keydown", e => keys.add(e.code));
  window.addEventListener("keyup", e => keys.delete(e.code));
  canvas.addEventListener("pointerdown", e => {
    const r = canvas.getBoundingClientRect();
    px = (e.clientX - r.left) / r.width;
    py = (e.clientY - r.top) / r.height;
  });

  sdk.lifecycle.loadingProgress(1);
  sdk.lifecycle.ready();
  sdk.lifecycle.gameplayStart();
  rafId = requestAnimationFrame(tick);
}

void boot();
