extends Node
## PİNSET Merkezi Müzik & Ses Yöneticisi (Faz 4)
## res://assets/audio/bgm/ altındaki .ogg/.wav/.mp3 parçalarını otomatik tanır,
## 1.0 sn yumuşak crossfade + kesintisiz döngü yapar; dosya yoksa sessizce ve hatasız çalışır.

const BGM_DIR := "res://assets/audio/bgm/"
const SFX_DIR := "res://assets/audio/sfx/"
const VOICE_DIR := "res://assets/audio/voice/"
const EXTENSIONS := [".ogg", ".wav", ".mp3"]
const CROSSFADE_SEC := 1.0
const SFX_POOL_SIZE := 6
const SFX_SAMPLE_RATE := 22050

const KNOWN_TRACKS := [
	"bgm_workshop_cozy",
	"bgm_besiktas_map",
	"bgm_lab_chill",
	"bgm_rifki_rival",
	"bgm_title_theme"
]

var _player_a: AudioStreamPlayer = null
var _player_b: AudioStreamPlayer = null
signal voice_finished(id: String)
var _current_voice := ""
var _voice_player: AudioStreamPlayer = null
const MUSIC_UNDER_VOICE_DB := -17.0
const RIFKI_MUSIC_DB := -13.0
var _music_bus := -1
var _voice_duck_tween: Tween = null
var _last_rifki_quote := -1
var _sfx_pool: Array[AudioStreamPlayer] = []
var _sfx_pool_idx: int = 0
var _sfx_streams: Dictionary = {}
var _active_is_a: bool = true
var _current_track: String = ""
var _pre_crisis_track: String = "bgm_workshop_cozy"
var _is_map_view: bool = false
var _active_room: String = "fruiting_room"
var _fade_tween: Tween = null
var _stream_cache: Dictionary = {}
var _last_vol_key: String = ""
var _bg_muted: bool = false
var _web_audio: JavaScriptObject
var _check_focus_in := 0.0
var _master_was_muted := false
var _last_cash: int = -1
var _last_action_sfx_ms: int = 0
var _sfx_rng := RandomNumberGenerator.new()

func _ready() -> void:
	if OS.has_feature("web"):
		_web_audio = JavaScriptBridge.get_interface("pinsetAudio")
	_sfx_rng.randomize()
	_ensure_sfx_bus()
	# Both sides of a crossfade pass through this bus. Fades never write the speech attenuation.
	_music_bus = AudioServer.get_bus_index(&"Music")
	if _music_bus < 0:
		_music_bus = AudioServer.bus_count
		AudioServer.add_bus(_music_bus)
		AudioServer.set_bus_name(_music_bus,&"Music")
		AudioServer.set_bus_send(_music_bus,&"Master")
	_player_a = AudioStreamPlayer.new()
	_player_b = AudioStreamPlayer.new()
	_player_a.name = "BgmPlayerA"
	_player_b.name = "BgmPlayerB"
	_player_a.bus = _resolve_bus(&"Music")
	_player_b.bus = _resolve_bus(&"Music")
	_player_a.volume_db = -80.0
	_player_b.volume_db = -80.0
	_player_a.finished.connect(func(): _on_player_finished(_player_a))
	_player_b.finished.connect(func(): _on_player_finished(_player_b))
	add_child(_player_a)
	add_child(_player_b)

	var sfx_bus := _resolve_bus(&"SFX")
	_voice_player = AudioStreamPlayer.new()
	_voice_player.name = "VoicePlayer"
	_voice_player.bus = sfx_bus
	_voice_player.process_mode = Node.PROCESS_MODE_ALWAYS
	_voice_player.finished.connect(func():
		var ended := _current_voice
		_current_voice = ""
		_unduck_bgm_after_voice()
		if not ended.is_empty(): voice_finished.emit(ended))
	add_child(_voice_player)

	for i in range(SFX_POOL_SIZE):
		var p := AudioStreamPlayer.new()
		p.name = "SfxPlayer_" + str(i)
		p.bus = sfx_bus
		add_child(p)
		_sfx_pool.append(p)

	_synth_all_sfx()
	for key in _sfx_streams.keys() + ["sow","shock"]:
		var clip := _load_stream(SFX_DIR,key,false)
		if clip: _sfx_streams[key] = clip
	_connect_signals()
	_wire_existing_buttons()
	if get_tree() != null:
		get_tree().node_added.connect(_on_tree_node_added)
	sync_volumes()
	play_bgm("bgm_workshop_cozy", 0.6)

func _notification(what: int) -> void:
	if DisplayServer.get_name() == "headless":
		return
	# Canvas focus notifications may arrive out of order after a mobile tab switch.
	if _web_audio != null:
		if what == NOTIFICATION_APPLICATION_FOCUS_IN or what == NOTIFICATION_APPLICATION_RESUMED:
			_check_focus_in = 0.0
		return
	match what:
		NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_WM_WINDOW_FOCUS_OUT:
			_set_background(true)
		NOTIFICATION_APPLICATION_RESUMED, NOTIFICATION_APPLICATION_FOCUS_IN, NOTIFICATION_WM_WINDOW_FOCUS_IN:
			_set_background(false)

func _set_background(paused: bool) -> void:
	if _bg_muted == paused:
		return
	_bg_muted = paused
	if paused:
		_master_was_muted = AudioServer.is_bus_mute(0)
	AudioServer.set_bus_mute(0, paused or _master_was_muted)
	for player in [_player_a, _player_b, _voice_player]:
		if player != null:
			player.stream_paused = paused
	if not paused:
		sync_volumes()

func _process(delta: float) -> void:
	if _web_audio != null:
		_check_focus_in -= delta
		if _check_focus_in <= 0.0:
			_check_focus_in = 0.1
			_set_background(bool(_web_audio.background))
	# SettingsModal slider'ları GameState.settings değiştirdiğinde anında senkronize et
	var m_vol: float = float(GameState.settings.get("master_vol", 0.85))
	var mus_vol: float = float(GameState.settings.get("music_vol", 0.70))
	var sfx_vol: float = float(GameState.settings.get("sfx_vol", 0.85))
	var key := str(snappedf(m_vol, 0.01)) + "|" + str(snappedf(mus_vol, 0.01)) + "|" + str(snappedf(sfx_vol, 0.01))
	if key != _last_vol_key:
		_last_vol_key = key
		sync_volumes()

func _ensure_sfx_bus() -> void:
	if AudioServer.get_bus_index(&"SFX") < 0:
		var idx: int = AudioServer.bus_count
		AudioServer.add_bus(idx)
		AudioServer.set_bus_name(idx, &"SFX")
		AudioServer.set_bus_send(idx, &"Master")

func _connect_signals() -> void:
	_last_cash = int(GameState.cash)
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
	if EventBus.has_signal("settings_requested"):
		EventBus.settings_requested.connect(func(): play_sfx("open"))
	if EventBus.has_signal("climate_controls_requested"):
		EventBus.climate_controls_requested.connect(func(): play_sfx("open"))
	if EventBus.has_signal("district_selected"):
		EventBus.district_selected.connect(func(_id): play_sfx("open"))
	if EventBus.has_signal("rack_clicked"):
		EventBus.rack_clicked.connect(func(_idx, _pos = Vector2.ZERO): play_sfx("open"))
	if EventBus.has_signal("sude_tour_progress"):
		EventBus.sude_tour_progress.connect(func(_d, _t, _p, _s): play_sfx("note" if GameState.sude_research else "coin"))
	EventBus.machine_placed.connect(func(_room,_eq): play_sfx("install"))
	EventBus.auto_settings_changed.connect(func(_settings): play_sfx("switch"))
	EventBus.quest_completed.connect(func(_id): play_sfx("reward"))
	EventBus.worker_hired.connect(func(id):
		play_sfx("reward")
		play_voice(id))
	EventBus.rack_conditioned.connect(func(id):
		if Time.get_ticks_msec() - _last_action_sfx_ms > 120:
			_last_action_sfx_ms = Time.get_ticks_msec()
			if id >= 1 and id <= GameState.racks.size():
				play_sfx("shock" if GameState.racks[id-1].fruiting_opened else "sow"))
	if EventBus.has_signal("rack_harvested"):
		EventBus.rack_harvested.connect(func(_idx, _m, _kg): play_sfx("harvest"))
	if EventBus.has_signal("climate_adjusted"):
		EventBus.climate_adjusted.connect(func(_t, _h, _a): play_sfx("action"))
	if EventBus.has_signal("facility_upgraded"):
		EventBus.facility_upgraded.connect(func(_lv): play_sfx("upgrade"))
	if EventBus.has_signal("district_unlocked"):
		EventBus.district_unlocked.connect(func(_d): play_sfx("upgrade"))
	if EventBus.has_signal("company_founded_changed"):
		EventBus.company_founded_changed.connect(func(founded: bool):
			if founded:
				play_sfx("upgrade")
		)
	if EventBus.has_signal("sude_tour_finished"):
		EventBus.sude_tour_finished.connect(func(_tl): play_sfx("upgrade"))
	if EventBus.has_signal("guide_step_changed"):
		EventBus.guide_step_changed.connect(func(_st): play_sfx("upgrade"))

func _wire_existing_buttons() -> void:
	if get_tree() == null or get_tree().root == null:
		return
	var stack: Array[Node] = [get_tree().root]
	while not stack.is_empty():
		var cur: Node = stack.pop_back()
		_wire_button_node(cur)
		for ch in cur.get_children():
			stack.append(ch)

func _on_tree_node_added(node: Node) -> void:
	_wire_button_node(node)

func _wire_button_node(node: Node) -> void:
	if node is BaseButton and not node.has_meta("_pinset_sfx_wired"):
		node.set_meta("_pinset_sfx_wired", true)
		var sfx_id := "close" if node.name == "CloseBtn" else "click"
		(node as BaseButton).pressed.connect(func(): play_sfx(sfx_id))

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
	if _voice_player != null and _voice_player.playing:
		_voice_player.volume_db = _get_target_sfx_db() + 2.0
		_duck_bgm_for_voice()
	var active_p: AudioStreamPlayer = _player_a if _active_is_a else _player_b
	if active_p != null and active_p.playing and (_fade_tween == null or not _fade_tween.is_valid()):
		active_p.volume_db = target_db
	for p in _sfx_pool:
		if is_instance_valid(p):
			p.volume_db = _get_target_sfx_db()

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
	_fade_tween.finished.connect(sync_volumes)
	_fade_tween.set_parallel(true)
	_fade_tween.tween_property(in_p, "volume_db", target_db, fade_sec).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
	if out_p.playing:
		_fade_tween.tween_property(out_p, "volume_db", -80.0, fade_sec).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN)
		_fade_tween.chain().tween_callback(func():
			if is_instance_valid(out_p):
				out_p.stop()
		)

func _synth_all_sfx() -> void:
	var cues := {"install":[250,165,330],"pack":[520,740],"batch":[196,247,294],"switch":[385,484],"note":[784,660,784],"reward":[523,659,784,1047],"arrival":[392,523,659]}
	for key in cues:
		var notes := []
		for hz in cues[key]:
			notes.append({"f0":hz,"f1":hz*0.99,"start_ms":notes.size()*62,"dur_ms":98,"tri":0.06})
		_sfx_streams[key] = _make_tone_wav(notes,notes.size()*62+50,0.19)
	# Yumuşak, düşük frekanslı, cozy ahşap/marimba sinüs tonları (sert bip yok)
	_sfx_streams["click"] = _make_tone_wav([{"f0": 320.0, "f1": 210.0, "start_ms": 0.0, "dur_ms": 24.0, "tri": 0.04}], 26, 0.22)
	_sfx_streams["open"] = _make_tone_wav([{"f0": 290.0, "f1": 420.0, "start_ms": 0.0, "dur_ms": 62.0, "tri": 0.05}], 66, 0.20)
	_sfx_streams["close"] = _make_tone_wav([{"f0": 380.0, "f1": 240.0, "start_ms": 0.0, "dur_ms": 56.0, "tri": 0.05}], 60, 0.20)
	_sfx_streams["coin"] = _make_tone_wav([
		{"f0": 659.25, "f1": 659.25, "start_ms": 0.0, "dur_ms": 70.0, "tri": 0.04},
		{"f0": 880.00, "f1": 880.00, "start_ms": 50.0, "dur_ms": 95.0, "tri": 0.03},
	], 150, 0.22)
	_sfx_streams["harvest"] = _make_tone_wav([
		{"f0": 440.00, "f1": 440.00, "start_ms": 0.0, "dur_ms": 85.0, "tri": 0.06},
		{"f0": 554.37, "f1": 554.37, "start_ms": 50.0, "dur_ms": 95.0, "tri": 0.06},
		{"f0": 659.25, "f1": 659.25, "start_ms": 100.0, "dur_ms": 110.0, "tri": 0.05},
	], 215, 0.22)
	_sfx_streams["action"] = _make_tone_wav([{"f0": 340.0, "f1": 460.0, "start_ms": 0.0, "dur_ms": 68.0, "tri": 0.05}], 72, 0.20)
	_sfx_streams["upgrade"] = _make_tone_wav([
		{"f0": 440.00, "f1": 440.00, "start_ms": 0.0, "dur_ms": 120.0, "tri": 0.05},
		{"f0": 554.37, "f1": 554.37, "start_ms": 60.0, "dur_ms": 130.0, "tri": 0.05},
		{"f0": 659.25, "f1": 659.25, "start_ms": 120.0, "dur_ms": 140.0, "tri": 0.05},
		{"f0": 880.00, "f1": 880.00, "start_ms": 180.0, "dur_ms": 150.0, "tri": 0.04},
	], 335, 0.22)
	_sfx_streams["alert"] = _make_tone_wav([
		{"f0": 310.0, "f1": 250.0, "start_ms": 0.0, "dur_ms": 58.0, "tri": 0.06},
		{"f0": 290.0, "f1": 230.0, "start_ms": 72.0, "dur_ms": 65.0, "tri": 0.06},
	], 142, 0.20)

func _make_tone_wav(notes: Array, total_ms: int, gain: float = 0.26) -> AudioStreamWAV:
	var n_samples: int = maxi(1, int(roundf(float(SFX_SAMPLE_RATE) * float(total_ms) / 1000.0)))
	var data := PackedByteArray()
	data.resize(n_samples * 2)
	var phases: Array[float] = []
	phases.resize(notes.size())
	phases.fill(0.0)
	var dt: float = 1.0 / float(SFX_SAMPLE_RATE)
	for i in range(n_samples):
		var t_ms: float = float(i) * 1000.0 / float(SFX_SAMPLE_RATE)
		var sample_val: float = 0.0
		for ni in range(notes.size()):
			var n: Dictionary = notes[ni]
			var s_ms: float = float(n.get("start_ms", 0.0))
			var d_ms: float = maxf(1.0, float(n.get("dur_ms", 40.0)))
			if t_ms < s_ms or t_ms > s_ms + d_ms:
				continue
			var local_ms: float = t_ms - s_ms
			var u: float = clampf(local_ms / d_ms, 0.0, 1.0)
			var freq: float = lerpf(float(n.get("f0", 440.0)), float(n.get("f1", 440.0)), u)
			phases[ni] = fmod(phases[ni] + freq * dt, 1.0)
			var ph: float = phases[ni]
			var sine_w: float = sin(ph * TAU)
			var tri_w: float = 1.0 - 4.0 * absf(ph - 0.5)
			var mix_tri: float = float(n.get("tri", 0.15))
			var wave: float = lerpf(sine_w, tri_w, mix_tri)
			var attack: float = clampf(local_ms / 4.0, 0.0, 1.0)
			var decay: float = exp(-u * 4.2)
			sample_val += wave * attack * decay
		var clamped: float = clampf(sample_val * gain, -0.95, 0.95)
		data.encode_s16(i * 2, int(roundf(clamped * 32767.0)))
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = SFX_SAMPLE_RATE
	wav.stereo = false
	wav.data = data
	return wav

func get_sfx_stream(sfx_id: String) -> AudioStream:
	if _sfx_streams.has(sfx_id):
		return _sfx_streams[sfx_id]
	return _load_stream(SFX_DIR, sfx_id, false)

func _get_sfx_offset_db(sfx_id: String) -> float:
	match sfx_id:
		"click":
			return -11.0
		"open", "close":
			return -13.0
		_:
			return -9.0

const RACK_EFFECTS := ["sow","shock","harvest"]

func sync_rack_audio(room_id: String, is_map: bool) -> void:
	_active_room = room_id
	_is_map_view = is_map
	if not is_map and room_id=="fruiting_room": return
	for player in _sfx_pool:
		if not player.playing: continue
		for key in RACK_EFFECTS:
			if player.stream==_sfx_streams.get(key):
				player.stop()
				break

func play_sfx(sfx_id: String, pitch_jitter: float = 0.04) -> void:
	if sfx_id in RACK_EFFECTS and (_is_map_view or _active_room!="fruiting_room"): return
	if sfx_id == "" or _bg_muted or _sfx_pool.is_empty():
		return
	var st: AudioStream = get_sfx_stream(sfx_id)
	if st == null:
		return
	if DisplayServer.get_name() == "headless":
		return
	var chosen: AudioStreamPlayer = null
	for p in _sfx_pool:
		if is_instance_valid(p) and not p.playing:
			chosen = p
			break
	if chosen == null:
		chosen = _sfx_pool[_sfx_pool_idx % _sfx_pool.size()]
		_sfx_pool_idx = (_sfx_pool_idx + 1) % _sfx_pool.size()
	if not is_instance_valid(chosen):
		return
	chosen.stream = st
	chosen.volume_db = _get_target_sfx_db() + _get_sfx_offset_db(sfx_id)
	chosen.pitch_scale = _sfx_rng.randf_range(1.0 - pitch_jitter, 1.0 + pitch_jitter) if pitch_jitter > 0.0 else 1.0
	chosen.play()

# Replik ve ses numarasını aynı seçimden üret. Oyun ekonomisinin rastgeleliğini etkileme.
func play_rifki_quote() -> int:
	var character: Dictionary = GameData.character_by_id.get("kral_rifki", {})
	var quotes: Array = character.get("ui", {}).get("cozy_quotes", [])
	if quotes.is_empty():
		return -1
	var index := _sfx_rng.randi_range(0, quotes.size() - 1)
	if index == _last_rifki_quote and quotes.size() > 1:
		index = (index + _sfx_rng.randi_range(1, quotes.size() - 1)) % quotes.size()
	_last_rifki_quote = index
	play_voice("rifki_taunt_" + str(index + 1))
	return index

func worker_line(id: String) -> void:
	play_voice({"harvest_worker":"harvest_shift","sales_helper":"sales_shift"}.get(id,id))

func play_voice(voice_id: String) -> void:
	if voice_id == "" or _bg_muted or _voice_player == null:
		return
	if DisplayServer.get_name() == "headless":
		return
	var st: AudioStream = _load_stream(VOICE_DIR, voice_id, false)
	if st == null:
		return
	if _voice_player.playing:
		_voice_player.stop()
	_current_voice = voice_id
	_voice_player.stream = st
	_voice_player.volume_db = _get_target_sfx_db() + 2.0
	_voice_player.play()
	_duck_bgm_for_voice()

func stop_voice() -> void:
	_current_voice = ""
	if _voice_player != null and _voice_player.playing:
		_voice_player.stop()
		if not _bg_muted:
			_unduck_bgm_after_voice()

func _duck_bgm_for_voice() -> void:
	if _voice_duck_tween and _voice_duck_tween.is_valid(): _voice_duck_tween.kill()
	# Reduce before the first syllable, including a replay in the middle of a fade.
	var rifki := _current_voice.begins_with("rifki_") or _current_voice == "story_4"
	var gain := RIFKI_MUSIC_DB if rifki else MUSIC_UNDER_VOICE_DB
	if _get_target_sfx_db() <= -79.0: gain = 0.0
	AudioServer.set_bus_volume_db(_music_bus,gain)

func _unduck_bgm_after_voice() -> void:
	if _voice_duck_tween and _voice_duck_tween.is_valid(): _voice_duck_tween.kill()
	var gain := AudioServer.get_bus_volume_db(_music_bus)
	_voice_duck_tween = create_tween()
	_voice_duck_tween.tween_interval(0.45)
	_voice_duck_tween.tween_method(_set_music_gain,gain,0.0,1.05).set_trans(Tween.TRANS_SINE)

func _set_music_gain(gain: float) -> void:
	AudioServer.set_bus_volume_db(_music_bus,gain)

func _on_player_finished(player: AudioStreamPlayer) -> void:
	var active_p: AudioStreamPlayer = _player_a if _active_is_a else _player_b
	if player == active_p and player.stream != null:
		player.play()

func _desired_workshop_track() -> String:
	if _active_room == "spawn_lab_room" or _active_room == "incubation_room":
		return "bgm_lab_chill"
	return "bgm_workshop_cozy"

func _on_world_view_toggled(is_map: bool) -> void:
	sync_rack_audio(_active_room,is_map)
	play_sfx("open")
	if is_map:
		play_bgm("bgm_besiktas_map", CROSSFADE_SEC)
	else:
		play_bgm(_desired_workshop_track(), CROSSFADE_SEC)

func _on_room_changed(room_id: String) -> void:
	sync_rack_audio(room_id,_is_map_view)
	play_sfx("switch")
	if not _is_map_view:
		play_bgm(_desired_workshop_track(), CROSSFADE_SEC)

func _on_drawer_requested(drawer_id: String) -> void:
	if drawer_id == "":
		play_sfx("close")
	else:
		play_sfx("open")
	if drawer_id == "codex":
		play_bgm("bgm_lab_chill", CROSSFADE_SEC)
	elif drawer_id == "" and not _is_map_view:
		play_bgm(_desired_workshop_track(), CROSSFADE_SEC)

func _on_crisis_triggered(payload: Dictionary) -> void:
	play_sfx("alert")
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
