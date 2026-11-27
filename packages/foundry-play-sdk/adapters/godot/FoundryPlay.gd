extends Node
## Official Foundry Play SDK AutoLoad singleton for Godot 4.3+ Web exports.
## Add this script as an AutoLoad named "FoundryPlay" in Project Settings.

signal sdk_ready(player_info: Dictionary)
signal host_paused(reason: String)
signal host_resumed
signal mute_changed(muted: bool)
signal save_loaded(slot: String, data: Variant)
signal room_joined(room_info: Dictionary)
signal room_state_changed(state: Dictionary)
signal room_message(from_id: String, msg_type: String, payload: Variant)
signal host_changed(new_host_id: String, is_self_host: bool)
signal player_joined(player: Dictionary)
signal player_left(player_id: String, reason: String)

var is_web: bool = false
var is_initialized: bool = false
var is_muted: bool = false
var player_info: Dictionary = {"isSignedIn": false, "id": "fp_editor", "displayName": "Player"}
var pending_invite_code: String = ""

var _callbacks: Array = []

func _ready() -> void:
	is_web = OS.has_feature("web")
	if not is_web:
		is_initialized = true
		call_deferred("emit_signal", "sdk_ready", player_info)
		return
	_install_bridge()

func _install_bridge() -> void:
	var on_init := JavaScriptBridge.create_callback(_on_js_init)
	var on_pause := JavaScriptBridge.create_callback(_on_js_pause)
	var on_resume := JavaScriptBridge.create_callback(_on_js_resume)
	var on_mute := JavaScriptBridge.create_callback(_on_js_mute)
	var on_save := JavaScriptBridge.create_callback(_on_js_save_loaded)
	var on_room := JavaScriptBridge.create_callback(_on_js_room_event)
	_callbacks = [on_init, on_pause, on_resume, on_mute, on_save, on_room]

	var win := JavaScriptBridge.get_interface("window")
	win.__fpGodot = {
		"onInit": on_init,
		"onPause": on_pause,
		"onResume": on_resume,
		"onMute": on_mute,
		"onSave": on_save,
		"onRoom": on_room,
	}
	JavaScriptBridge.eval("""
	(async () => {
		if (!window.FoundryPlay) return;
		const sdk = await window.FoundryPlay.init();
		window.__fpSdk = sdk;
		sdk.lifecycle.onPause(r => window.__fpGodot?.onPause(String(r || 'tab_hidden')));
		sdk.lifecycle.onResume(() => window.__fpGodot?.onResume());
		sdk.system.onMuteChange(m => window.__fpGodot?.onMute(!!m));
		window.__fpGodot?.onInit(JSON.stringify({
			player: sdk.player.get(),
			muted: sdk.system.isMuted(),
			pendingInviteCode: sdk.multiplayer.getPendingInviteCode() || ''
		}));
	})();
	""")

func _on_js_init(args: Array) -> void:
	if args.size() > 0:
		var parsed: Variant = JSON.parse_string(str(args[0]))
		if typeof(parsed) == TYPE_DICTIONARY:
			player_info = parsed.get("player", player_info)
			is_muted = bool(parsed.get("muted", false))
			pending_invite_code = str(parsed.get("pendingInviteCode", ""))
			_apply_master_mute(is_muted)
	is_initialized = true
	emit_signal("sdk_ready", player_info)

func _on_js_pause(args: Array) -> void:
	var reason := str(args[0]) if args.size() > 0 else "tab_hidden"
	get_tree().paused = true
	AudioServer.set_bus_mute(0, true)
	emit_signal("host_paused", reason)

func _on_js_resume(_args: Array) -> void:
	get_tree().paused = false
	_apply_master_mute(is_muted)
	emit_signal("host_resumed")

func _on_js_mute(args: Array) -> void:
	is_muted = bool(args[0]) if args.size() > 0 else false
	_apply_master_mute(is_muted)
	emit_signal("mute_changed", is_muted)

func _on_js_save_loaded(args: Array) -> void:
	if args.size() < 2:
		return
	var slot := str(args[0])
	var raw := str(args[1])
	var parsed: Variant = null if raw == "" else JSON.parse_string(raw)
	emit_signal("save_loaded", slot, parsed)

func _on_js_room_event(args: Array) -> void:
	if args.size() < 2:
		return
	var kind := str(args[0])
	var payload: Variant = JSON.parse_string(str(args[1]))
	match kind:
		"joined":
			if typeof(payload) == TYPE_DICTIONARY:
				emit_signal("room_joined", payload)
		"state":
			if typeof(payload) == TYPE_DICTIONARY:
				emit_signal("room_state_changed", payload)
		"message":
			if typeof(payload) == TYPE_DICTIONARY:
				emit_signal("room_message", str(payload.get("from", "")), str(payload.get("type", "")), payload.get("payload", null))
		"host_change":
			if typeof(payload) == TYPE_DICTIONARY:
				emit_signal("host_changed", str(payload.get("hostId", "")), bool(payload.get("isSelfHost", false)))
		"player_join":
			if typeof(payload) == TYPE_DICTIONARY:
				emit_signal("player_joined", payload)
		"player_leave":
			if typeof(payload) == TYPE_DICTIONARY:
				emit_signal("player_left", str(payload.get("playerId", "")), str(payload.get("reason", "left")))

func _apply_master_mute(muted: bool) -> void:
	AudioServer.set_bus_mute(0, muted)

func report_progress(fraction: float) -> void:
	if is_web:
		JavaScriptBridge.eval("window.__fpSdk?.lifecycle.loadingProgress(%f)" % clamp(fraction, 0.0, 1.0))

func ready() -> void:
	if is_web:
		JavaScriptBridge.eval("window.__fpSdk?.lifecycle.ready()")

func gameplay_start() -> void:
	if is_web:
		JavaScriptBridge.eval("window.__fpSdk?.lifecycle.gameplayStart()")

func gameplay_stop() -> void:
	if is_web:
		JavaScriptBridge.eval("window.__fpSdk?.lifecycle.gameplayStop()")

func save_slot(slot: String, data: Variant) -> void:
	if not is_web:
		return
	var encoded := JSON.stringify(data)
	JavaScriptBridge.eval("window.__fpSdk?.saves.save(%s, %s)" % [JSON.stringify(slot), encoded])

func load_slot(slot: String) -> void:
	if not is_web:
		emit_signal("save_loaded", slot, null)
		return
	JavaScriptBridge.eval("""
	(async () => {
		const res = await window.__fpSdk?.saves.load(%s);
		window.__fpGodot?.onSave(%s, res ? JSON.stringify(res.data) : '');
	})();
	""" % [JSON.stringify(slot), JSON.stringify(slot)])

func unlock_achievement(key: String) -> void:
	if is_web:
		JavaScriptBridge.eval("window.__fpSdk?.achievements.unlock(%s)" % JSON.stringify(key))

func submit_score(board_key: String, score: float) -> void:
	if is_web:
		JavaScriptBridge.eval("window.__fpSdk?.leaderboards.submit(%s, %f)" % [JSON.stringify(board_key), score])

func create_room(mode: String = "default", max_players: int = 8) -> void:
	if not is_web:
		return
	JavaScriptBridge.eval("""
	(async () => {
		const room = await window.__fpSdk?.multiplayer.createRoom({ mode: %s, maxPlayers: %d });
		if (!room) return;
		window.__fpRoom = room;
		room.onStateChange(s => window.__fpGodot?.onRoom('state', JSON.stringify(s)));
		room.onMessage((from, type, payload) => window.__fpGodot?.onRoom('message', JSON.stringify({ from, type, payload })));
		room.onHostChange((hostId, isSelfHost) => window.__fpGodot?.onRoom('host_change', JSON.stringify({ hostId, isSelfHost })));
		room.onPlayerJoin(p => window.__fpGodot?.onRoom('player_join', JSON.stringify(p)));
		room.onPlayerLeave((playerId, reason) => window.__fpGodot?.onRoom('player_leave', JSON.stringify({ playerId, reason })));
		window.__fpGodot?.onRoom('joined', JSON.stringify({ id: room.id, code: room.code, selfId: room.selfId, hostId: room.hostId, isHost: room.isHost, players: room.players }));
	})();
	""" % [JSON.stringify(mode), max_players])

func join_room(code: String, as_spectator: bool = false) -> void:
	if not is_web:
		return
	JavaScriptBridge.eval("""
	(async () => {
		const room = await window.__fpSdk?.multiplayer.joinRoom(%s, { asSpectator: %s });
		if (!room) return;
		window.__fpRoom = room;
		room.onStateChange(s => window.__fpGodot?.onRoom('state', JSON.stringify(s)));
		room.onMessage((from, type, payload) => window.__fpGodot?.onRoom('message', JSON.stringify({ from, type, payload })));
		room.onHostChange((hostId, isSelfHost) => window.__fpGodot?.onRoom('host_change', JSON.stringify({ hostId, isSelfHost })));
		room.onPlayerJoin(p => window.__fpGodot?.onRoom('player_join', JSON.stringify(p)));
		room.onPlayerLeave((playerId, reason) => window.__fpGodot?.onRoom('player_leave', JSON.stringify({ playerId, reason })));
		window.__fpGodot?.onRoom('joined', JSON.stringify({ id: room.id, code: room.code, selfId: room.selfId, hostId: room.hostId, isHost: room.isHost, players: room.players }));
	})();
	""" % [JSON.stringify(code), "true" if as_spectator else "false"])

func send_room_message(target: String, msg_type: String, payload: Variant) -> void:
	if is_web:
		JavaScriptBridge.eval("window.__fpRoom?.send(%s, %s, %s)" % [JSON.stringify(target), JSON.stringify(msg_type), JSON.stringify(payload)])

func open_invite_dialog() -> void:
	if is_web:
		JavaScriptBridge.eval("window.__fpSdk?.multiplayer.openInviteDialog()")
