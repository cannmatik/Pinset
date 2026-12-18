extends Node
## PİNSET Merkezi Müzik & Ses Yöneticisi (Faz 4)
## res://assets/audio/bgm/ altındaki .ogg/.wav/.mp3 parçalarını otomatik tanır,
## 1.0 sn yumuşak crossfade + kesintisiz döngü yapar; dosya yoksa sessizce ve hatasız çalışır.

const BGM_DIR := "res://assets/audio/bgm/"
const SFX_DIR := "res://assets/audio/sfx/"
const EXTENSIONS := [".ogg", ".wav", ".mp3"]
const CROSSFADE_SEC := 1.0

const KNOWN_TRACKS := [
	"bgm_workshop_cozy",
	"bgm_besiktas_map",
	"bgm_lab_chill",
	"bgm_rifki_rival",
	"bgm_title_theme"
]

var _player_a: AudioStreamPlayer = null
var _player_b: AudioStreamPlayer = null
var _sfx_player: AudioStreamPlayer = null
var _active_is_a: bool = true
var _current_track: String = ""
var _pre_crisis_track: String = "bgm_workshop_cozy"
var _is_map_view: bool = false
var _active_room: String = "fruiting_room"
var _fade_tween: Tween = null
var _stream_cache: Dictionary = {}
var _last_vol_key: String = ""
var _bg_muted: bool = false

func _ready() -> void:
	_player_a = AudioStreamPlayer.new()
	_player_b = AudioStreamPlayer.new()
	_sfx_player = AudioStreamPlayer.new()
	_player_a.name = "BgmPlayerA"
	_player_b.name = "BgmPlayerB"
	_sfx_player.name = "SfxPlayer"
	_player_a.bus = _resolve_bus(&"Music")
	_player_b.bus = _resolve_bus(&"Music")
	_sfx_player.bus = _resolve_bus(&"SFX")
	_player_a.volume_db = -80.0
	_player_b.volume_db = -80.0
	_player_a.finished.connect(func(): _on_player_finished(_player_a))
	_player_b.finished.connect(func(): _on_player_finished(_player_b))
	add_child(_player_a)
	add_child(_player_b)
	add_child(_sfx_player)

	_connect_signals()
	sync_volumes()
	play_bgm("bgm_workshop_cozy", 0.6)

func _notification(what: int) -> void:
	if DisplayServer.get_name() == "headless":
		return
	match what:
		NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_WM_WINDOW_FOCUS_OUT:
			if not _bg_muted:
				_bg_muted = true
				AudioServer.set_bus_mute(0, true)
				if _player_a != null:
					_player_a.stream_paused = true
				if _player_b != null:
					_player_b.stream_paused = true
		NOTIFICATION_APPLICATION_RESUMED, NOTIFICATION_APPLICATION_FOCUS_IN, NOTIFICATION_WM_WINDOW_FOCUS_IN:
			if _bg_muted:
				_bg_muted = false
				AudioServer.set_bus_mute(0, false)
				if _player_a != null:
					_player_a.stream_paused = false
				if _player_b != null:
					_player_b.stream_paused = false

func _process(_delta: float) -> void:
	# SettingsModal slider'ları GameState.settings değiştirdiğinde anında senkronize et
	var m_vol: float = float(GameState.settings.get("master_vol", 0.85))
	var mus_vol: float = float(GameState.settings.get("music_vol", 0.70))
	var sfx_vol: float = float(GameState.settings.get("sfx_vol", 0.85))
	var key := str(snappedf(m_vol, 0.01)) + "|" + str(snappedf(mus_vol, 0.01)) + "|" + str(snappedf(sfx_vol, 0.01))
	if key != _last_vol_key:
		_last_vol_key = key
		sync_volumes()

func _connect_signals() -> void:
	if EventBus.has_signal("world_view_toggled"):
		EventBus.world_view_toggled.connect(_on_world_view_toggled)
	if EventBus.has_signal("room_changed"):
		EventBus.connect("room_changed", _on_room_changed)
	if EventBus.has_signal("drawer_requested"):
		EventBus.drawer_requested.connect(_on_drawer_requested)
	if EventBus.has_signal("crisis_card_triggered"):
		EventBus.crisis_card_triggered.connect(_on_crisis_triggered)
	if EventBus.has_signal("crisis_resolved"):
		EventBus.crisis_resolved.connect(_on_crisis_resolved)

func _resolve_bus(preferred: StringName) -> StringName:
	if AudioServer.get_bus_index(preferred) >= 0:
		return preferred
	return &"Master"

func get_current_track_id() -> String:
	return _current_track

func get_available_tracks() -> Array[String]:
	var found: Array[String] = []
	for tid in KNOWN_TRACKS:
		if _find_audio_path(BGM_DIR, tid) != "":
			found.append(tid)
	return found

func _find_audio_path(base_dir: String, track_id: String) -> String:
	for ext in EXTENSIONS:
		var p: String = base_dir + track_id + ext
		if ResourceLoader.exists(p):
			return p
	return ""

func _load_stream(base_dir: String, track_id: String, enable_loop: bool) -> AudioStream:
	var cache_key: String = base_dir + track_id
	if _stream_cache.has(cache_key):
		return _stream_cache[cache_key]
	var path: String = _find_audio_path(base_dir, track_id)
	if path == "":
		return null
	var res: Resource = load(path)
	if res is AudioStream:
		var st: AudioStream = res
		if enable_loop:
			if st is AudioStreamOggVorbis:
				(st as AudioStreamOggVorbis).loop = true
			elif st is AudioStreamMP3:
				(st as AudioStreamMP3).loop = true
			elif st is AudioStreamWAV:
				(st as AudioStreamWAV).loop_mode = AudioStreamWAV.LOOP_FORWARD
		_stream_cache[cache_key] = st
		return st
	return null

func _get_target_music_db() -> float:
	var master_v: float = clampf(float(GameState.settings.get("master_vol", 0.85)), 0.0, 1.0)
	var music_v: float = clampf(float(GameState.settings.get("music_vol", 0.70)), 0.0, 1.0)
	var eff: float = master_v * music_v
	if eff <= 0.001:
		return -80.0
	return linear_to_db(eff)

func _get_target_sfx_db() -> float:
	var master_v: float = clampf(float(GameState.settings.get("master_vol", 0.85)), 0.0, 1.0)
	var sfx_v: float = clampf(float(GameState.settings.get("sfx_vol", 0.85)), 0.0, 1.0)
	var eff: float = master_v * sfx_v
	if eff <= 0.001:
		return -80.0
	return linear_to_db(eff)

func sync_volumes() -> void:
	var target_db: float = _get_target_music_db()
	var active_p: AudioStreamPlayer = _player_a if _active_is_a else _player_b
	if active_p != null and active_p.playing and (_fade_tween == null or not _fade_tween.is_valid()):
		active_p.volume_db = target_db
	if _sfx_player != null:
		_sfx_player.volume_db = _get_target_sfx_db()

func play_bgm(track_id: String, fade_sec: float = CROSSFADE_SEC) -> void:
	if track_id == "":
		return
	if track_id == _current_track:
		return
	_current_track = track_id
	var st: AudioStream = _load_stream(BGM_DIR, track_id, true)
	if st == null:
		# Parça dosyası henüz eklenmemişse sıfır hata ile sessiz kal
		return

	var out_p: AudioStreamPlayer = _player_a if _active_is_a else _player_b
	var in_p: AudioStreamPlayer = _player_b if _active_is_a else _player_a
	_active_is_a = not _active_is_a

	in_p.stream = st
	in_p.volume_db = -80.0
	in_p.play()

	var target_db: float = _get_target_music_db()
	if _fade_tween and _fade_tween.is_valid():
		_fade_tween.kill()
	if fade_sec <= 0.05:
		in_p.volume_db = target_db
		if out_p.playing:
			out_p.stop()
		return

	_fade_tween = create_tween()
	_fade_tween.set_parallel(true)
	_fade_tween.tween_property(in_p, "volume_db", target_db, fade_sec).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	if out_p.playing:
		_fade_tween.tween_property(out_p, "volume_db", -80.0, fade_sec).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN)
		_fade_tween.chain().tween_callback(func():
			if is_instance_valid(out_p):
				out_p.stop()
		)

func play_sfx(sfx_id: String) -> void:
	if sfx_id == "" or _sfx_player == null:
		return
	var st: AudioStream = _load_stream(SFX_DIR, sfx_id, false)
	if st == null:
		return
	_sfx_player.stream = st
	_sfx_player.volume_db = _get_target_sfx_db()
	_sfx_player.play()

func _on_player_finished(player: AudioStreamPlayer) -> void:
	var active_p: AudioStreamPlayer = _player_a if _active_is_a else _player_b
	if player == active_p and player.stream != null:
		player.play()

func _desired_workshop_track() -> String:
	if _active_room == "spawn_lab_room" or _active_room == "incubation_room":
		return "bgm_lab_chill"
	return "bgm_workshop_cozy"

func _on_world_view_toggled(is_map: bool) -> void:
	_is_map_view = is_map
	if is_map:
		play_bgm("bgm_besiktas_map", CROSSFADE_SEC)
	else:
		play_bgm(_desired_workshop_track(), CROSSFADE_SEC)

func _on_room_changed(room_id: String) -> void:
	_active_room = room_id
	if not _is_map_view:
		play_bgm(_desired_workshop_track(), CROSSFADE_SEC)

func _on_drawer_requested(drawer_id: String) -> void:
	if drawer_id == "codex":
		play_bgm("bgm_lab_chill", CROSSFADE_SEC)
	elif drawer_id == "" and not _is_map_view:
		play_bgm(_desired_workshop_track(), CROSSFADE_SEC)

func _on_crisis_triggered(payload: Dictionary) -> void:
	var cr: Dictionary = payload.get("crisis", {})
	var cid: String = String(cr.get("id", ""))
	var title_txt: String = String(cr.get("ui_title", ""))
	if cid == "baron_rifki_dumping" or title_txt.find("Rıfkı") >= 0:
		_pre_crisis_track = _current_track if _current_track != "" else _desired_workshop_track()
		play_bgm("bgm_rifki_rival", CROSSFADE_SEC)

func _on_crisis_resolved(_crisis_id: String, _choice_id: String) -> void:
	if _current_track == "bgm_rifki_rival":
		var restore: String = "bgm_besiktas_map" if _is_map_view else _desired_workshop_track()
		play_bgm(restore if restore != "" else _pre_crisis_track, CROSSFADE_SEC)
