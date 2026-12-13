extends Node
## Foundry Playtester (Player 0) AutoLoad bridge for Godot 4.x.
## Connects back to `FOUNDRY_PLAYTEST_URL` when launched with `FOUNDRY_PLAYTEST=1`.
## Bind `on_reset`, `on_observe`, and `on_act` from your game manager or root scene.

const PROTOCOL_VERSION := "1.0"

var game_title := "Godot Game"
var runtime_mode := "step_realtime"
var supports_seed := true

var on_reset: Callable
var on_observe: Callable
var on_act: Callable

var _ws := WebSocketPeer.new()
var _enabled := false
var _connected := false
var _events: Array = []


func _ready() -> void:
	if OS.get_environment("FOUNDRY_PLAYTEST") != "1":
		return
	var url := OS.get_environment("FOUNDRY_PLAYTEST_URL")
	if url.is_empty():
		var port := OS.get_environment("FOUNDRY_PLAYTEST_PORT")
		if port.is_empty():
			return
		url = "ws://127.0.0.1:%s" % port
	var err := _ws.connect_to_url(url)
	if err != OK:
		push_error("FoundryPlaytest: failed to connect to %s (err=%d)" % [url, err])
		return
	_enabled = true
	set_process(true)


func push_event(event_type: String, data: Dictionary = {}) -> void:
	_events.append({
		"type": event_type,
		"turn_or_tick": Engine.get_process_frames(),
		"elapsed_s": Time.get_ticks_msec() / 1000.0,
		"data": data,
	})


func _process(_delta: float) -> void:
	if not _enabled:
		return
	_ws.poll()
	var state := _ws.get_ready_state()
	if state == WebSocketPeer.STATE_OPEN:
		_connected = true
		while _ws.get_available_packet_count() > 0:
			var text := _ws.get_packet().get_string_from_utf8()
			_handle_message(text)
	elif state == WebSocketPeer.STATE_CLOSED and _connected:
		_enabled = false


func _handle_message(raw: String) -> void:
	var parsed = JSON.parse_string(raw)
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	var req_id = parsed.get("id", 0)
	var method := String(parsed.get("method", ""))
	var params: Dictionary = parsed.get("params", {})

	match method:
		"handshake":
			_send_result(req_id, {
				"protocol_version": PROTOCOL_VERSION,
				"game_title": game_title,
				"runtime_mode": runtime_mode,
				"supports_seed": supports_seed,
			})
		"reset":
			_events.clear()
			var obs := _call_reset(params)
			_send_result(req_id, {"ok": true, "observation": obs, "events": _drain_events()})
		"observe":
			var obs := _call_observe(String(params.get("detail", "summary")))
			_send_result(req_id, {"ok": true, "observation": obs, "events": _drain_events()})
		"act":
			var res := _call_act(params)
			if not res.has("events"):
				res["events"] = _drain_events()
			_send_result(req_id, res)
		_:
			_send_error(req_id, "Unknown method: %s" % method)


func _call_reset(params: Dictionary) -> Dictionary:
	if on_reset.is_valid():
		return on_reset.call(params.get("seed", null), String(params.get("start_at", "gameplay")))
	return _default_observation()


func _call_observe(detail: String) -> Dictionary:
	if on_observe.is_valid():
		return on_observe.call(detail)
	return _default_observation()


func _call_act(params: Dictionary) -> Dictionary:
	if on_act.is_valid():
		return on_act.call(
			String(params.get("action", "")),
			params.get("params", {}),
			int(params.get("step_ms", 250))
		)
	return {"ok": true, "observation": _default_observation()}


func _drain_events() -> Array:
	var copy := _events.duplicate()
	_events.clear()
	return copy


func _default_observation() -> Dictionary:
	return {
		"phase": "playing",
		"turn_or_tick": Engine.get_process_frames(),
		"elapsed_s": Time.get_ticks_msec() / 1000.0,
		"ui_text": [],
		"player": {},
		"world": {},
		"available_actions": [],
		"score_or_progress": {},
	}


func _send_result(req_id, result: Dictionary) -> void:
	_ws.send_text(JSON.stringify({"id": req_id, "result": result}))


func _send_error(req_id, message: String) -> void:
	_ws.send_text(JSON.stringify({"id": req_id, "error": {"message": message}}))
