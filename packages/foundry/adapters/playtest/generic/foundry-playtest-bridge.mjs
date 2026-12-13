/**
 * Minimal zero-dependency Node.js / JS reference bridge for Foundry Playtester (Player 0).
 * Connects to FOUNDRY_PLAYTEST_URL when FOUNDRY_PLAYTEST=1 is set.
 *
 * Usage in your game entry point:
 *   import { attachFoundryPlaytestBridge } from "./foundry-playtest/foundry-playtest-bridge.mjs";
 *   attachFoundryPlaytestBridge({
 *     gameTitle: "My Game",
 *     runtimeMode: "step_realtime",
 *     onReset: ({ seed, startAt }) => myGame.reset(seed, startAt),
 *     onObserve: ({ detail }) => myGame.getObservation(detail),
 *     onAct: ({ action, params, stepMs }) => myGame.applyAction(action, params, stepMs),
 *   });
 */
export function attachFoundryPlaytestBridge({
  gameTitle = "Game",
  runtimeMode = "step_realtime",
  supportsSeed = true,
  onReset,
  onObserve,
  onAct,
} = {}) {
  if (typeof process === "undefined" || process.env?.FOUNDRY_PLAYTEST !== "1") return null;
  const url =
    process.env.FOUNDRY_PLAYTEST_URL ||
    (process.env.FOUNDRY_PLAYTEST_PORT ? `ws://127.0.0.1:${process.env.FOUNDRY_PLAYTEST_PORT}` : "");
  if (!url || typeof globalThis.WebSocket !== "function") return null;

  const ws = new WebSocket(url);
  ws.onmessage = async ev => {
    let req;
    try {
      req = JSON.parse(String(ev.data));
    } catch {
      return;
    }
    const { id, method, params = {} } = req;
    try {
      let result;
      if (method === "handshake") {
        result = { protocol_version: "1.0", game_title: gameTitle, runtime_mode: runtimeMode, supports_seed: supportsSeed };
      } else if (method === "reset") {
        const obs = onReset ? await onReset({ seed: params.seed ?? null, startAt: params.start_at || "gameplay" }) : {};
        result = { ok: true, observation: obs, events: [] };
      } else if (method === "observe") {
        const obs = onObserve ? await onObserve({ detail: params.detail || "summary" }) : {};
        result = { ok: true, observation: obs, events: [] };
      } else if (method === "act") {
        const res = onAct
          ? await onAct({ action: params.action, params: params.params || {}, stepMs: params.step_ms ?? 250 })
          : { ok: true, observation: {}, events: [] };
        result = res?.observation ? res : { ok: true, observation: res || {}, events: [] };
      } else {
        ws.send(JSON.stringify({ id, error: { message: `Unknown method: ${method}` } }));
        return;
      }
      ws.send(JSON.stringify({ id, result }));
    } catch (err) {
      ws.send(JSON.stringify({ id, error: { message: err instanceof Error ? err.message : String(err) } }));
    }
  };
  return ws;
}
