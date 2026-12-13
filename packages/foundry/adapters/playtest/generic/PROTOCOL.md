# Foundry Playtest Bridge Protocol v1.0 (Engine-Agnostic)

Use this protocol to connect **any game** (Rust/Bevy, C++/SDL/Raylib, Python/Pygame, GameMaker, Love2D, Godot, Unity, Unreal, or web) to `npx @foundry-ykims/foundry playtest`.

## Transport Options
- **`ws_server` (recommended default):** The CLI starts a localhost WebSocket server and launches your game with `FOUNDRY_PLAYTEST=1` and `FOUNDRY_PLAYTEST_URL=ws://127.0.0.1:<port>`. Your game connects as a standard WebSocket client.
- **`ws`:** Your game hosts a WebSocket server at `runtime.endpoint` and the CLI connects.
- **`http`:** Your game accepts JSON-RPC `POST` requests at `runtime.endpoint`.
- **`tcp`:** Newline-delimited JSON over `host:port`.
- **`stdio`:** Newline-delimited JSON over `stdin` / `stdout` (ideal for headless builds and CLI engines).

## The 4 Messages

Every request has `{ "id": 1, "method": "<name>", "params": {...} }`.
Every reply has `{ "id": 1, "result": {...} }` or `{ "id": 1, "error": { "message": "..." } }`.

1. **`handshake`**
   - Request: `{ "id": 1, "method": "handshake", "params": { "protocol_version": "1.0" } }`
   - Reply: `{ "id": 1, "result": { "protocol_version": "1.0", "game_title": "My Game", "runtime_mode": "step_realtime", "supports_seed": true } }`

2. **`reset`**
   - Request: `{ "id": 2, "method": "reset", "params": { "seed": 42, "start_at": "title" } }`
   - Reply: `{ "id": 2, "result": { "ok": true, "observation": { ... }, "events": [] } }`

3. **`observe`**
   - Request: `{ "id": 3, "method": "observe", "params": { "detail": "summary" } }`
   - Reply: `{ "id": 3, "result": { "ok": true, "observation": { ... }, "events": [] } }`

4. **`act`**
   - Request: `{ "id": 4, "method": "act", "params": { "action": "attack", "params": {}, "step_ms": 250 } }`
   - Reply: `{ "id": 4, "result": { "ok": true, "observation": { ... }, "events": [...] } }`

## Standard `observation` Shape
```json
{
  "phase": "playing",
  "turn_or_tick": 12,
  "elapsed_s": 18.4,
  "ui_text": ["HP: 8/10", "Ammo: 3/6"],
  "player": { "hp": 8, "ammo": 3, "x": 4, "y": 2 },
  "world": { "enemies": [{ "id": "e1", "hp": 3, "dist": 2 }] },
  "available_actions": ["move", "attack", "interact"],
  "score_or_progress": { "score": 120, "floor": 1 }
}
```
