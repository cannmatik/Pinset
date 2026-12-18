extends Node2D
## Ana Sahne (Faz 1-4): 2.5D Canlı Raflar (4 Mikoloji Evresi), 5 Ayrı Oda Görünümü, Fiziksel Makine Yuvaları,
## OTO İşçi Aktörleri, Sabit İç Mekan Işığı + Dış Mekan Beşiktaş Haritası Gece-Gündüz Atmosferi,
## 1.0x Ekran-Uzayı Net Piksel Etiketler, Seçilebilir Ortaklar ve 20 Kavşak AStar2D Sude Kurye Ağı

const RACK_VISUAL_SCENE := preload("res://scenes/world/RackVisual.tscn")
const PARTNER_ACTOR_SCENE := preload("res://scenes/world/PartnerActor.tscn")
const TEX_WORKSHOP_ICO := preload("res://assets/ui/icons/icon_dock_workshop.png")
const TEX_MARKET_ICO := preload("res://assets/ui/icons/icon_dock_market.png")
const TEX_COMFORT_ICO := preload("res://assets/ui/icons/icon_comfort_cozy.png")
const TEX_WORKER_SPRITE := preload("res://assets/nano_banana_3/doga_chibi_sprite_hd.png")
const TEX_WORKER_ALT := preload("res://assets/nano_banana_3/can_chibi_sprite_hd.png")
const TEX_LOCK_ICO := preload("res://assets/ui/icons/icon_lock_pixel.png")
const ROOM_SPOTLIGHT_SHADER := """
shader_type canvas_item;
uniform vec2 spot_uv = vec2(0.5, 0.5);
uniform vec2 spot_radius_uv = vec2(0.24, 0.28);
uniform float dim_alpha = 0.68;
void fragment() {
	vec2 d = (UV - spot_uv) / max(vec2(0.01), spot_radius_uv);
	float dist = length(d);
	float mask = smoothstep(0.62, 1.18, dist);
	COLOR = vec4(0.04, 0.03, 0.02, mask * dim_alpha);
}
"""
const LOCKED_ROOM_DESCS := {
	"compost_room": {"lv": 2, "unlock": "Sv.2 Külüstür Konteyner", "desc": "Hazır kompost masrafını bırakıp kendi harcını karıştırdığın ve otomatik poşetlediğin oda."},
	"packing_cold_room": {"lv": 2, "unlock": "Sv.2 Külüstür Konteyner", "desc": "Hasat edilen taze mantarları +2°C soğuk dolapta koruyup nefes alan paketlere doldurduğun oda."},
	"spawn_lab_room": {"lv": 3, "unlock": "Sv.3 Mantar Çadırımız", "desc": "HEPA H14 ve ULPA U15 filtrelerle küfsüz steril aşılama ve sıvı misel üretimi yapılan temiz oda."},
	"incubation_room": {"lv": 3, "unlock": "Sv.3 Mantar Çadırımız", "desc": "Aşılanan torbaların şoklama öncesi ılık ve sakin iklimde bembeyaz misel sardığı kuluçka odası."}
}

# Oda kesiti (cutout) 1.0x kamerada ferah oturur; çevresini Beşiktaş avlu manzarası (BackdropScenery) kaplar
const HOME_BG_SCALE := Vector2(0.84, 0.84)       # 1600x1000 -> 1344x840
const HOME_COORD_K := 0.84 / 0.98                # Balkon yerleşimleri 0.98 ölçeğinde ayarlandı; 0.84'e orantılanır
const COMPLEX_BG_SCALE := Vector2(0.66, 0.66)    # 2720x1530 -> 1795x1010
const BACKDROP_SCALE := Vector2(1.6, 1.6)        # 1344x756 -> 2150x1210: tüm kamera sınırlarını kenarsız kaplar
const BESIKTAS_MAP_SCALE := Vector2(0.66, 0.66)  # 2720x1530 -> 1795x1010

const HOME_WALK_BOUNDS := Rect2(Vector2(-300.0, -4.0), Vector2(540.0, 178.0))
const COMPLEX_WALK_BOUNDS := Rect2(Vector2(-560.0, -230.0), Vector2(1140.0, 540.0))

const ROOM_PATROLS := {
	"ev_odasi": [Vector2(-175, 96), Vector2(-55, 126), Vector2(45, 92), Vector2(155, 118)],
	"lab_odasi": [Vector2(125, 76), Vector2(205, 108), Vector2(155, 134), Vector2(85, 112)],
	"pazar_satis": [Vector2(-120, 124), Vector2(-15, 136), Vector2(110, 124), Vector2(-45, 100)],
	"soguk_depo": [Vector2(-215, 106), Vector2(-135, 130), Vector2(-65, 106), Vector2(-165, 80)]
}

const HOME_RACK_SLOTS := [
	Vector2(-150.0, -96.0),
	Vector2(115.0, -108.0)
]

const COMPLEX_RACK_SLOTS := [
	Vector2(-360.0, -210.0),
	Vector2(-190.0, -210.0),
	Vector2(140.0, -245.0),
	Vector2(315.0, -215.0),
	Vector2(-505.0, 135.0),
	Vector2(-350.0, 195.0),
	Vector2(-215.0, 255.0),
	Vector2(-415.0, 40.0),
	Vector2(360.0, -65.0),
	Vector2(505.0, -25.0),
	Vector2(280.0, 185.0),
	Vector2(450.0, 230.0),
	Vector2(-65.0, 65.0),
	Vector2(115.0, 95.0)
]

# Yalnızca dış mekan Beşiktaş Haritası için gün-saat atmosferi
const TINT_COLORS := {
	"day": Color(1.0, 1.0, 1.0, 1.0),
	"peak": Color(1.0, 0.90, 0.76, 1.0),
	"night": Color(0.72, 0.77, 0.94, 1.0)
}

# 6 Aşamalı Tesis Yolculuğu Sabit İç Mekan Işığı & Kamera Odağı
const FACILITY_ATMOSPHERE := {
	1: {"tint": Color(1.00, 1.00, 1.00, 1.0), "focus": Vector2(0.0, 0.0)},       # Kendi Evimiz (Balkon)
	2: {"tint": Color(0.96, 0.98, 1.00, 1.0), "focus": Vector2(80.0, -110.0)},   # Külüstür Kiralık Konteyner
	3: {"tint": Color(0.98, 1.00, 0.96, 1.0), "focus": Vector2(-170.0, 110.0)},  # Kendi Mantar Çadırımız
	4: {"tint": Color(1.00, 0.99, 0.95, 1.0), "focus": Vector2(-110.0, 75.0)},   # Çift Katlı Ranzalı Sera
	5: {"tint": Color(0.96, 0.99, 1.00, 1.0), "focus": Vector2(170.0, -20.0)},   # Akıllı İzole Odalar
	6: {"tint": Color(1.00, 0.98, 0.94, 1.0), "focus": Vector2(130.0, 110.0)}    # Beşiktaş Biyoteknoloji Üssü
}

# 5 Ayrı Oda Görünümü: Sabit ferah iç mekan ışığı + fiziksel makine yuvaları + ana istasyon
const ROOM_VIEW_CONFIG := {
	"fruiting_room": {
		"title": "Üretim Odası",
		"show_racks": true,
		"tint": Color(1.00, 1.00, 1.00, 1.0),
		"focus_complex": Vector2(-140.0, 75.0),
		"machine_slots_home": [Vector2(-410.0, 155.0), Vector2(360.0, 125.0), Vector2(355.0, -85.0)],
		"machine_slots_complex": [Vector2(-460.0, -85.0), Vector2(-150.0, 165.0), Vector2(110.0, 165.0), Vector2(360.0, 95.0)],
		"station_pos": Vector2.ZERO
	},
	"compost_room": {
		"title": "Kompost & Poşetleme",
		"show_racks": false,
		"tint": Color(1.00, 0.98, 0.94, 1.0),
		"focus_complex": Vector2(40.0, -70.0),
		"machine_slots_home": [Vector2(-250.0, -60.0), Vector2(240.0, -60.0), Vector2(-240.0, 130.0), Vector2(240.0, 130.0)],
		"machine_slots_complex": [Vector2(-230.0, -135.0), Vector2(260.0, -135.0), Vector2(-230.0, 65.0), Vector2(260.0, 65.0)],
		"station_pos": Vector2(15.0, -35.0)
	},
	"packing_cold_room": {
		"title": "Soğuk Depo & Paketleme",
		"show_racks": false,
		"tint": Color(0.95, 0.99, 1.00, 1.0),
		"focus_complex": Vector2(120.0, -110.0),
		"machine_slots_home": [Vector2(-250.0, -60.0), Vector2(240.0, -60.0), Vector2(-240.0, 130.0), Vector2(240.0, 130.0)],
		"machine_slots_complex": [Vector2(-150.0, -180.0), Vector2(340.0, -180.0), Vector2(-150.0, 20.0), Vector2(340.0, 20.0)],
		"station_pos": Vector2(105.0, -85.0)
	},
	"spawn_lab_room": {
		"title": "Misel & Steril Lab",
		"show_racks": false,
		"tint": Color(0.97, 1.00, 0.99, 1.0),
		"focus_complex": Vector2(180.0, -15.0),
		"machine_slots_home": [Vector2(-250.0, -60.0), Vector2(240.0, -60.0), Vector2(-240.0, 130.0), Vector2(240.0, 130.0)],
		"machine_slots_complex": [Vector2(-60.0, -115.0), Vector2(410.0, -115.0), Vector2(-60.0, 95.0), Vector2(410.0, 95.0)],
		"station_pos": Vector2(175.0, -10.0)
	},
	"incubation_room": {
		"title": "Kuluçka Odası",
		"show_racks": true,
		"tint": Color(1.00, 0.98, 0.93, 1.0),
		"focus_complex": Vector2(-90.0, -135.0),
		"machine_slots_home": [Vector2(-410.0, 155.0), Vector2(360.0, 125.0), Vector2(355.0, -85.0)],
		"machine_slots_complex": [Vector2(-430.0, -80.0), Vector2(-120.0, -40.0), Vector2(230.0, -70.0), Vector2(420.0, -130.0)],
		"station_pos": Vector2.ZERO
	}
}

@onready var world_tint: CanvasModulate = $WorldRoot/WorldTint
@onready var world_bg: Sprite2D = $WorldRoot/IsometricBg
@onready var backdrop: Sprite2D = $WorldRoot/BackdropScenery
@onready var move_marker: Node2D = $WorldRoot/MoveTargetMarker
@onready var racks_layer: Node2D = $WorldRoot/RacksLayer
@onready var room_stations_layer: Node2D = $WorldRoot/RoomStationsLayer
@onready var workers_layer: Node2D = $WorldRoot/WorkersLayer
@onready var actors_ysort: Node2D = $WorldRoot/ActorsYSort
@onready var besiktas_map: BesiktasMapLayer = $WorldRoot/BesiktasMapLayer
@onready var cam: WorkshopCamera = $WorldRoot/WorkshopCamera
@onready var workshop_overlay: Control = $WorldUI/WorkshopOverlay
@onready var room_stations_overlay: Control = $WorldUI/RoomStationsOverlay
@onready var map_overlay: Control = $WorldUI/MapOverlay
@onready var hud: CanvasLayer = $MainHUD
@onready var cloud_nudge_modal: CanvasLayer = $CloudBackupNudgeModal

var showing_besiktas_map: bool = false
var _active_room: String = "fruiting_room"
var _previewing_locked: bool = false
var _locked_preview_card: PanelContainer = null
var _rack_visuals: Dictionary = {}
var _partner_actors: Dictionary = {}
var _selected_partner: PartnerActor = null
var _room_slot_entries: Array[Dictionary] = [] # {world_pos: Vector2, button: Button, y_off: float}
var _worker_entries: Array[Dictionary] = []    # {root: Node2D, sprite: Sprite2D, badge: Button, phase: float}
var _room_spotlight_rect: ColorRect = null
var _room_spotlight_mat: ShaderMaterial = null
var _worker_anim_t: float = 0.0
var _tint_tween: Tween = null
var _marker_tween: Tween = null
var _last_actor_tap_msec: int = -1000
var _last_floor_tap_msec: int = -1000
var _scene_uptime: float = 0.0
var _nudge_check_accum: float = 0.0
var _is_verify_shots_run: bool = false

var tex_home := preload("res://assets/nano_banana_3/ev_ve_balkon_cutout.png")
var tex_complex := preload("res://assets/nano_banana_3/tesis_izometrik_cutout.png")
var tex_besiktas := preload("res://assets/nano_banana_3/besiktas_harita_izometrik_2k.jpg")

func _ready() -> void:
	GameState.simulation_active = true
	if get_tree().root.has_node("AudioManager"):
		get_tree().root.get_node("AudioManager").play_bgm("bgm_workshop_cozy", 0.8)
	var gs_room: Variant = GameState.get("active_room")
	if typeof(gs_room) == TYPE_STRING and String(gs_room) != "":
		_active_room = String(gs_room)

	hud.set_bubble_avoid_provider(_get_rack_avoid_rects)
	_spawn_partner_actors()
	_rebuild_racks()
	besiktas_map.setup(tex_besiktas.get_size() * BESIKTAS_MAP_SCALE, map_overlay, Callable(cam, "is_dragging_or_recent"))
	backdrop.scale = BACKDROP_SCALE
	backdrop.position = Vector2.ZERO
	_setup_room_spotlight()
	cam.set_cover_sprite(backdrop)
	cam.setup(world_bg, Callable(hud, "has_active_modal"))

	EventBus.rack_state_updated.connect(_on_rack_state_updated)
	EventBus.rack_conditioned.connect(_on_rack_conditioned)
	EventBus.rack_harvested.connect(_on_rack_harvested)
	EventBus.team_updated.connect(_refresh_partner_patrols)
	EventBus.inventory_changed.connect(_rebuild_room_stations_and_workers)
	EventBus.time_period_changed.connect(func(pid: String, _lbl: String): _apply_time_tint(pid, true))
	EventBus.facility_upgraded.connect(func(_lv):
		_previewing_locked = false
		_refresh_partner_patrols()
		_active_room = String(GameState.get("active_room")) if typeof(GameState.get("active_room")) == TYPE_STRING else "fruiting_room"
		_refresh_world_visuals()
		_rebuild_racks()
		_rebuild_room_stations_and_workers()
		_apply_time_tint(GameState.get_time_period_id(), true)
	)
	if EventBus.has_signal("room_changed"):
		EventBus.connect("room_changed", _on_room_changed)
	if EventBus.has_signal("machine_placed"):
		EventBus.connect("machine_placed", func(_r, _e): _rebuild_room_stations_and_workers())
	if EventBus.has_signal("worker_hired"):
		EventBus.connect("worker_hired", func(_w): _rebuild_room_stations_and_workers())
	if EventBus.has_signal("sude_tour_started"):
		EventBus.connect("sude_tour_started", func(_kg, _tl): _sync_sude_workshop_visibility(false))
	if EventBus.has_signal("sude_tour_finished"):
		EventBus.connect("sude_tour_finished", func(_tl):
			_sync_sude_workshop_visibility(true)
			if not showing_besiktas_map and _partner_actors.has("sude"):
				_select_partner(_partner_actors["sude"], "Döndüm! Kasaları Beşiktaş'ta kapış kapış sattım!")
		)
	EventBus.world_view_toggled.connect(func(is_map: bool):
		showing_besiktas_map = is_map
		if not is_map and _previewing_locked:
			# Haritadan Atölyeye dönünce kilitli oda önizlemesinde kalma; ana üretim odasına dön
			_previewing_locked = false
			_active_room = "fruiting_room"
			if GameState.has_method("set_active_room"):
				GameState.call("set_active_room", "fruiting_room")
			if hud.has_method("set_active_room_visual"):
				hud.call("set_active_room_visual", "fruiting_room")
			_rebuild_room_stations_and_workers()
		_deselect_partner()
		hud.hide_partner_bubble()
		_refresh_world_visuals()
	)

	get_viewport().size_changed.connect(_on_viewport_resized)
	_refresh_world_visuals()
	_rebuild_room_stations_and_workers()
	_apply_time_tint(GameState.get_time_period_id(), false)
	_check_verify_screenshots()

func _is_test_capture_mode() -> bool:
	if _is_verify_shots_run or DisplayServer.get_name() == "headless":
		return true
	if OS.has_feature("web"):
		var has_q: Variant = JavaScriptBridge.eval("window.location.search.indexOf('test=1') >= 0")
		if has_q != null and bool(has_q):
			return true
	for arg in OS.get_cmdline_user_args():
		if arg == "--test" or arg == "--test-explorer" or arg.begins_with("--verify-shots"):
			return true
	return false

func _maybe_trigger_cloud_backup_nudge() -> void:
	if GameState.cloud_nudge_shown or _is_test_capture_mode():
		return
	if _scene_uptime < 4.0:
		return
	if showing_besiktas_map or hud.has_active_modal() or not GameState.active_crisis.is_empty():
		return
	if is_instance_valid(cloud_nudge_modal) and cloud_nudge_modal.visible:
		return
	if hud.has_method("has_active_modal") and hud.has_active_modal():
		return
	if is_instance_valid(hud.get("onboarding_guide")) and hud.onboarding_guide.visible:
		pass # OnboardingGuide layer=5, CloudBackupNudgeModal layer=12 üzerinde açılır; ok yine de gizlenir
	if bool(CloudSaveService.get("is_google_signed_in")):
		return
	var progressed: bool = GameState.guide_step >= 5 or GameState.day >= 2 or GameState.cash >= 4200
	if not progressed:
		return
	GameState.cloud_nudge_shown = true
	GameState.save_game()
	if EventBus.has_signal("cloud_backup_nudge_requested"):
		EventBus.cloud_backup_nudge_requested.emit()
	elif is_instance_valid(cloud_nudge_modal) and cloud_nudge_modal.has_method("open_nudge"):
		cloud_nudge_modal.open_nudge()

func _process(delta: float) -> void:
	_scene_uptime += delta
	_nudge_check_accum += delta
	if _nudge_check_accum >= 0.8:
		_nudge_check_accum = 0.0
		_maybe_trigger_cloud_backup_nudge()
	if showing_besiktas_map:
		return
	_worker_anim_t += delta
	for we in _worker_entries:
		var sp: Sprite2D = we.get("sprite", null)
		if is_instance_valid(sp):
			var ph: float = float(we.get("phase", 0.0))
			sp.position.y = -32.0 - absf(sin(_worker_anim_t * 3.8 + ph)) * 2.5
	_sync_room_overlay_positions()

func _on_room_changed(room_id: String) -> void:
	if not ROOM_VIEW_CONFIG.has(room_id):
		return
	var unlocked: bool = true
	if GameState.has_method("is_room_unlocked"):
		unlocked = bool(GameState.call("is_room_unlocked", room_id))
	_previewing_locked = not unlocked
	_active_room = room_id
	_deselect_partner()
	hud.hide_partner_bubble()
	_refresh_world_visuals()
	_rebuild_room_stations_and_workers()

func _unhandled_input(event: InputEvent) -> void:
	if showing_besiktas_map or hud.has_active_modal():
		return

	var tap_pos := Vector2.ZERO
	var is_clean_release := false
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and not event.pressed:
		tap_pos = event.position
		is_clean_release = true
	elif event is InputEventScreenTouch and event.index == 0 and not event.pressed:
		tap_pos = event.position
		is_clean_release = true

	if not is_clean_release:
		return
	if cam.is_dragging_or_recent():
		return
	var now: int = Time.get_ticks_msec()
	if (now - _last_actor_tap_msec) < 120 or (now - _last_floor_tap_msec) < 80:
		return
	_last_floor_tap_msec = now

	# Zemine tıklandığında mevcut konuşma balonunu anında kapat
	hud.hide_partner_bubble()

	if _selected_partner != null and is_instance_valid(_selected_partner):
		var world_pos: Vector2 = get_viewport().get_canvas_transform().affine_inverse() * tap_pos
		var clamped_pos: Vector2 = _clamp_to_walkable_floor(world_pos)
		_selected_partner.command_move_to(clamped_pos)
		_show_move_marker(clamped_pos)

func _clamp_to_walkable_floor(world_pos: Vector2) -> Vector2:
	var bounds: Rect2 = COMPLEX_WALK_BOUNDS
	if GameState.facility_level <= 1:
		bounds = Rect2(HOME_WALK_BOUNDS.position * HOME_COORD_K, HOME_WALK_BOUNDS.size * HOME_COORD_K)
	return Vector2(
		clampf(world_pos.x, bounds.position.x, bounds.end.x),
		clampf(world_pos.y, bounds.position.y, bounds.end.y)
	)

func _show_move_marker(world_pos: Vector2) -> void:
	move_marker.position = Vector2(roundf(world_pos.x), roundf(world_pos.y))
	move_marker.visible = true
	move_marker.scale = Vector2(0.75, 0.75)
	move_marker.modulate = Color(1.0, 1.0, 1.0, 1.0)
	if _marker_tween and _marker_tween.is_valid():
		_marker_tween.kill()
	_marker_tween = create_tween()
	_marker_tween.set_parallel(true)
	_marker_tween.tween_property(move_marker, "scale", Vector2(1.15, 1.15), 0.35).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_marker_tween.tween_property(move_marker, "modulate:a", 0.0, 0.75).set_delay(0.18)
	_marker_tween.chain().tween_callback(func(): move_marker.visible = false)

func _spawn_partner_actors() -> void:
	for child in actors_ysort.get_children():
		child.queue_free()
	_partner_actors.clear()
	_selected_partner = null

	var ids := ["can", "doga", "dogac", "sude"]
	for i in range(ids.size()):
		var cid: String = ids[i]
		var c_def: Dictionary = GameData.character_by_id.get(cid, {})
		var sp_path: String = String(c_def.get("assets", {}).get("chibi_sprite", ""))
		if sp_path == "" or not ResourceLoader.exists(sp_path):
			continue
		var actor := PARTNER_ACTOR_SCENE.instantiate() as PartnerActor
		actors_ysort.add_child(actor)
		var room_id: String = String(GameState.team_state.get(cid, {}).get("room", "ev_odasi"))
		var pts: Array[Vector2] = _get_patrol_for_room(room_id)
		actor.setup(cid, load(sp_path), pts, Callable(cam, "is_dragging_or_recent"), i)
		actor.partner_tapped.connect(_on_partner_tapped)
		if cid == "sude" and bool(GameState.get("sude_tour_active")):
			actor.visible = false
		_partner_actors[cid] = actor

func _sync_sude_workshop_visibility(is_present: bool) -> void:
	if not _partner_actors.has("sude"):
		return
	var sude_actor: PartnerActor = _partner_actors["sude"]
	if not is_instance_valid(sude_actor):
		return
	sude_actor.visible = is_present
	if not is_present and _selected_partner == sude_actor:
		_deselect_partner()
		hud.hide_partner_bubble()

func _on_partner_tapped(actor: PartnerActor) -> void:
	_last_actor_tap_msec = Time.get_ticks_msec()
	if hud.has_active_modal() or showing_besiktas_map:
		return
	if _selected_partner == actor:
		_deselect_partner()
		hud.hide_partner_bubble()
		return
	_select_partner(actor, "")

func _select_partner(actor: PartnerActor, forced_quote: String = "") -> void:
	if _selected_partner != null and is_instance_valid(_selected_partner) and _selected_partner != actor:
		_selected_partner.set_selected(false)
	_selected_partner = actor
	if _selected_partner != null and is_instance_valid(_selected_partner):
		_selected_partner.set_selected(true)
		_selected_partner.show_random_quote(forced_quote)
		if not EventBus.has_signal("partner_quote_requested"):
			var txt: String = forced_quote if forced_quote != "" else "Mantarlar şahane gidiyor!"
			hud.show_partner_bubble(_selected_partner.char_id, txt, _selected_partner.get_bubble_screen_anchor())

func _deselect_partner() -> void:
	if _selected_partner != null and is_instance_valid(_selected_partner):
		_selected_partner.set_selected(false)
	_selected_partner = null

func _get_rack_avoid_rects() -> Array:
	var out: Array = []
	for rv in _rack_visuals.values():
		if is_instance_valid(rv) and rv.has_method("get_screen_avoid_rect"):
			var rc: Rect2 = rv.get_screen_avoid_rect()
			if rc.size.x > 1.0 and rc.size.y > 1.0:
				out.append(rc)
	for entry in _room_slot_entries:
		var b: Button = entry.get("button", null)
		if is_instance_valid(b) and b.visible:
			out.append(Rect2(b.position, b.size).grow(6.0))
	return out

func _refresh_partner_patrols() -> void:
	for cid in _partner_actors.keys():
		var room_id: String = String(GameState.team_state.get(cid, {}).get("room", "ev_odasi"))
		var actor: PartnerActor = _partner_actors[cid]
		actor.set_waypoints(_get_patrol_for_room(room_id))

func _get_patrol_for_room(room_id: String) -> Array[Vector2]:
	var raw: Array = ROOM_PATROLS.get(room_id, ROOM_PATROLS["ev_odasi"])
	var k: float = HOME_COORD_K if GameState.facility_level <= 1 else 1.0
	var out: Array[Vector2] = []
	for p in raw:
		out.append(Vector2(p) * k)
	return out

func _rebuild_racks() -> void:
	for child in racks_layer.get_children():
		child.queue_free()
	_rack_visuals.clear()

	var slots: Array = HOME_RACK_SLOTS if GameState.facility_level <= 1 else COMPLEX_RACK_SLOTS
	var active_count: int = mini(GameState.get_active_rack_count(), slots.size())
	var btns: Array[Button] = []
	for i in range(active_count):
		var rid: int = i + 1
		var rv := RACK_VISUAL_SCENE.instantiate() as RackVisual
		rv.position = Vector2(slots[i]) * (HOME_COORD_K if GameState.facility_level <= 1 else 1.0)
		racks_layer.add_child(rv)
		rv.setup(rid, Callable(cam, "is_dragging_or_recent"), workshop_overlay)
		_rack_visuals[rid] = rv
		var focus_btn: Button = rv.get_focus_button()
		if focus_btn != null:
			focus_btn.add_to_group("rack_label_" + str(rid))
		btns.append(focus_btn)

	for i in range(btns.size()):
		btns[i].focus_neighbor_left = btns[(i - 1 + btns.size()) % btns.size()].get_path()
		btns[i].focus_neighbor_right = btns[(i + 1) % btns.size()].get_path()

func _clear_room_stations_and_workers() -> void:
	for c in room_stations_layer.get_children():
		c.queue_free()
	for c in workers_layer.get_children():
		c.queue_free()
	for c in room_stations_overlay.get_children():
		c.queue_free()
	_room_slot_entries.clear()
	_worker_entries.clear()

func _get_machines_for_room(room_id: String) -> Array[String]:
	var out: Array[String] = []
	if GameState.has_method("get_machines_in_room"):
		var raw: Variant = GameState.call("get_machines_in_room", room_id)
		if typeof(raw) == TYPE_ARRAY:
			for m in raw:
				out.append(String(m))
			return out
	for eq_id in GameState.owned_equipment.keys():
		if not bool(GameState.owned_equipment.get(eq_id, false)):
			continue
		var eq_def: Dictionary = GameData.equipment_by_id.get(eq_id, {})
		var rid: String = String(eq_def.get("room_id", "fruiting_room"))
		if rid == room_id:
			out.append(String(eq_id))
	return out

func _get_workers_for_room(room_id: String) -> Array:
	if GameState.has_method("get_workers_in_room"):
		var raw: Variant = GameState.call("get_workers_in_room", room_id)
		if typeof(raw) == TYPE_ARRAY:
			return raw
	return []

func _short_machine_name(eq_id: String) -> String:
	var eq_def: Dictionary = GameData.equipment_by_id.get(eq_id, {})
	var full: String = String(eq_def.get("ui", {}).get("name", eq_id))
	var out: String = full
	if full.length() > 22:
		var parts: PackedStringArray = full.split(" ")
		if parts.size() >= 3 and parts[2] != "&" and (parts[0].length() + parts[1].length() + parts[2].length() + 2) <= 22:
			out = parts[0] + " " + parts[1] + " " + parts[2]
		elif parts.size() >= 2:
			out = parts[0] + " " + parts[1]
		else:
			out = full.substr(0, 20) + "."
	return out.strip_edges().trim_suffix("&").trim_suffix("-").strip_edges()

func _rebuild_room_stations_and_workers() -> void:
	_locked_preview_card = null
	_clear_room_stations_and_workers()
	var cfg: Dictionary = ROOM_VIEW_CONFIG.get(_active_room, ROOM_VIEW_CONFIG["fruiting_room"])
	if _previewing_locked:
		_spawn_locked_room_card(String(cfg.get("title", _active_room)))
		return
	if GameState.facility_level <= 1:
		# Sv.1 Kendi Evimiz / Balkon sade ve makinesizdir (sadece raflar ve ortaklar)
		return
	var is_home: bool = false

	# 1. Oda içi ana etkileşim istasyonu (Kompost / Paketleme / Steril Lab)
	var st_pos: Vector2 = cfg.get("station_pos", Vector2.ZERO)
	if _active_room == "compost_room":
		var bags_val: Variant = GameState.get("prepared_bags")
		var bags: int = int(bags_val) if bags_val != null else 0
		var b := _create_station_button(
			"Kompost Karıştır & Poşetle (Stok: " + str(bags) + " Poşet)",
			&"GreenButton",
			TEX_WORKSHOP_ICO,
			Vector2(260.0, 50.0)
		)
		b.pressed.connect(func():
			if cam.is_dragging_or_recent():
				return
			if GameState.has_method("produce_own_compost_batch"):
				GameState.call("produce_own_compost_batch")
				_rebuild_room_stations_and_workers()
			else:
				EventBus.toast_requested.emit("Kompost harcı karıştırılıp poşetlendi!", "success")
		)
		_room_slot_entries.append({"world_pos": st_pos, "button": b, "y_off": 0.0})

	elif _active_room == "packing_cold_room":
		var total_kg: float = 0.0
		for v in GameState.inventory_kg.values():
			total_kg += float(v)
		var pack_lbl: String = "Taze Paketle & Soğut (" + str(snappedf(total_kg, 0.1)) + " kg)"
		var b := _create_station_button(pack_lbl, &"GreenButton", TEX_MARKET_ICO, Vector2(260.0, 50.0))
		b.pressed.connect(func():
			if cam.is_dragging_or_recent():
				return
			var status_txt := "Soğuk depo taze stokları koruyor."
			if GameState.has_method("get_packing_status_tr"):
				status_txt = String(GameState.call("get_packing_status_tr"))
			EventBus.toast_requested.emit(status_txt, "success")
			EventBus.drawer_requested.emit("market")
		)
		_room_slot_entries.append({"world_pos": st_pos, "button": b, "y_off": 0.0})

	elif _active_room == "spawn_lab_room":
		var sterile_txt := "Standart Steril"
		if GameState.has_method("get_lab_sterile_level_tr"):
			sterile_txt = String(GameState.call("get_lab_sterile_level_tr"))
		var b := _create_station_button(
			"Steril Aşılama Tezgahı • " + sterile_txt,
			&"ActiveTabButton",
			TEX_COMFORT_ICO,
			Vector2(260.0, 50.0)
		)
		b.pressed.connect(func():
			if cam.is_dragging_or_recent():
				return
			EventBus.toast_requested.emit("Steril Tezgah: " + sterile_txt + " — HEPA/ULPA filtreler küf riskini kırar.", "info")
			EventBus.drawer_requested.emit("workshop")
		)
		_room_slot_entries.append({"world_pos": st_pos, "button": b, "y_off": 0.0})

	# 2. Fiziksel Makine Yuvaları (3-4 piksel yuva)
	var slot_positions: Array = cfg.get("machine_slots_home" if is_home else "machine_slots_complex", [])
	var installed: Array[String] = _get_machines_for_room(_active_room)
	for i in range(slot_positions.size()):
		var wpos: Vector2 = slot_positions[i]
		# Küçük zemin yuvası çerçevesi (2.5D piksel makine kaidesi)
		var pad := Polygon2D.new()
		pad.polygon = PackedVector2Array([
			Vector2(-24, -10), Vector2(24, -10), Vector2(30, 6), Vector2(-30, 6)
		])
		pad.position = wpos
		var has_m: bool = i < installed.size()
		pad.color = Color(0.95, 0.78, 0.34, 0.34) if has_m else Color(0.32, 0.22, 0.14, 0.30)
		room_stations_layer.add_child(pad)

		var btn_txt: String = _short_machine_name(installed[i]) if has_m else "[+ Makine Yerleştir]"
		var var_name: StringName = &"ActiveTabButton" if has_m else &"WoodButton"
		var b := _create_station_button(btn_txt, var_name, TEX_WORKSHOP_ICO if has_m else null, Vector2(174.0, 44.0))
		b.pressed.connect(func():
			if cam.is_dragging_or_recent():
				return
			EventBus.drawer_requested.emit("workshop")
		)
		_room_slot_entries.append({"world_pos": wpos, "button": b, "y_off": 8.0})

	# 3. Odadaki İşe Alınmış İşçi Aktörleri ([OTO] rozeti ile)
	var workers: Array = _get_workers_for_room(_active_room)
	var w_base: Vector2 = cfg.get("station_pos", Vector2.ZERO)
	for wi in range(workers.size()):
		var wd: Dictionary = workers[wi]
		var wid: String = String(wd.get("id", "worker"))
		var wname: String = String(wd.get("short_name", wd.get("name", "İşçi")))
		var is_auto: bool = bool(wd.get("auto", true))
		var wpos: Vector2 = w_base + Vector2(12.0 + float(wi) * 140.0, 96.0)
		if _active_room == "fruiting_room" or _active_room == "incubation_room":
			wpos = Vector2(-190.0 + float(wi) * 145.0, 172.0)

		var wroot := Node2D.new()
		wroot.position = Vector2(roundf(wpos.x), roundf(wpos.y))
		var sp := Sprite2D.new()
		sp.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		sp.texture = TEX_WORKER_SPRITE if (wi % 2 == 0) else TEX_WORKER_ALT
		sp.scale = Vector2(0.10, 0.10)
		sp.position = Vector2(0.0, -32.0)
		sp.modulate = Color(0.92, 1.0, 0.90) if is_auto else Color(0.82, 0.82, 0.82)
		wroot.add_child(sp)
		workers_layer.add_child(wroot)

		var badge_txt: String = ("[OTO] " if is_auto else "[DUR] ") + wname
		var badge := _create_station_button(badge_txt, &"GreenButton" if is_auto else &"WoodButton", null, Vector2(146.0, 38.0))
		badge.pressed.connect(func():
			if cam.is_dragging_or_recent():
				return
			if GameState.has_method("toggle_worker_auto"):
				GameState.call("toggle_worker_auto", wid)
				_rebuild_room_stations_and_workers()
		)
		_worker_entries.append({"root": wroot, "sprite": sp, "badge": badge, "phase": float(wi) * 1.4})

	_sync_room_overlay_positions()

func _create_station_button(txt: String, variation: StringName, ico: Texture2D, min_sz: Vector2) -> Button:
	var b := Button.new()
	b.text = txt
	b.theme_type_variation = variation
	if ico != null:
		b.icon = ico
	b.custom_minimum_size = min_sz
	b.focus_mode = Control.FOCUS_ALL
	room_stations_overlay.add_child(b)
	b.reset_size()
	return b

func _sync_room_overlay_positions() -> void:
	var vis: bool = not showing_besiktas_map
	room_stations_overlay.visible = vis
	if not vis:
		return
	var xf: Transform2D = get_viewport().get_canvas_transform()
	var vp: Vector2 = get_viewport_rect().size
	var top_safe: float = 114.0 if vp.x >= 820.0 else 166.0
	var bot_safe: float = vp.y - 78.0

	for entry in _room_slot_entries:
		var b: Button = entry.get("button", null)
		if not is_instance_valid(b):
			continue
		var wpos: Vector2 = entry.get("world_pos", Vector2.ZERO)
		var spos: Vector2 = xf * wpos
		var bw: float = maxf(b.size.x, b.get_combined_minimum_size().x)
		var bh: float = maxf(b.size.y, 38.0)
		var on_scr: bool = spos.x >= -bw * 0.45 and spos.x <= vp.x + bw * 0.45 and spos.y >= 40.0 and spos.y <= vp.y - 30.0
		b.visible = on_scr
		if on_scr:
			var px: float = clampf(spos.x - bw * 0.5, 8.0, maxf(8.0, vp.x - bw - 8.0))
			var py: float = clampf(spos.y + float(entry.get("y_off", 0.0)), top_safe, maxf(top_safe, bot_safe - bh))
			b.position = Vector2(roundf(px), roundf(py))

	for we in _worker_entries:
		var wroot: Node2D = we.get("root", null)
		var badge: Button = we.get("badge", null)
		if not is_instance_valid(wroot) or not is_instance_valid(badge):
			continue
		var spos: Vector2 = xf * wroot.global_position
		var bw: float = maxf(badge.size.x, badge.get_combined_minimum_size().x)
		var bh: float = maxf(badge.size.y, 36.0)
		var on_scr: bool = spos.x >= -bw * 0.4 and spos.x <= vp.x + bw * 0.4 and spos.y >= 40.0 and spos.y <= vp.y - 30.0
		badge.visible = on_scr
		if on_scr:
			var px: float = clampf(spos.x - bw * 0.5, 8.0, maxf(8.0, vp.x - bw - 8.0))
			var py: float = clampf(spos.y + 8.0, top_safe, maxf(top_safe, bot_safe - bh))
			badge.position = Vector2(roundf(px), roundf(py))
	if is_instance_valid(_locked_preview_card):
		var cw: float = minf(520.0, maxf(260.0, vp.x - 24.0))
		_locked_preview_card.custom_minimum_size = Vector2(cw, 0.0)
		_locked_preview_card.size.x = cw
		_locked_preview_card.reset_size()
		var csz: Vector2 = _locked_preview_card.get_combined_minimum_size()
		var px: float = roundf((vp.x - cw) * 0.5)
		var py: float = roundf(maxf(top_safe + 8.0, bot_safe - csz.y - 12.0))
		_locked_preview_card.position = Vector2(px, py)
		_locked_preview_card.size = Vector2(cw, csz.y)

func _spawn_locked_room_card(room_title: String) -> void:
	var info: Dictionary = LOCKED_ROOM_DESCS.get(_active_room, {"lv": 2, "unlock": "Sv.2 Külüstür Konteyner", "desc": "Bu oda tesis büyüyünce açılır."})
	var card := PanelContainer.new()
	card.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var inner := PanelContainer.new()
	inner.theme_type_variation = &"ParchmentCard"
	card.add_child(inner)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 6)
	inner.add_child(vb)

	var hdr := HBoxContainer.new()
	hdr.add_theme_constant_override("separation", 8)
	vb.add_child(hdr)

	var l_ico := TextureRect.new()
	l_ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	l_ico.texture = TEX_LOCK_ICO
	l_ico.custom_minimum_size = Vector2(22, 22)
	l_ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	l_ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	hdr.add_child(l_ico)

	var t_lbl := Label.new()
	t_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	t_lbl.theme_type_variation = &"InkBoldLabel"
	t_lbl.text = room_title + " (Önizleme • Kilitli)"
	t_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hdr.add_child(t_lbl)

	var req_lbl := Label.new()
	req_lbl.theme_type_variation = &"DangerLabel"
	req_lbl.text = String(info.get("unlock", "Sv.2")) + " ile açılır"
	req_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	vb.add_child(req_lbl)

	var req_lv: int = int(info.get("lv", 2))
	if GameState.has_method("get_facility_upgrade_requirements"):
		var req_data: Dictionary = GameState.call("get_facility_upgrade_requirements", req_lv)
		var checks: Array = req_data.get("checks", [])
		if not checks.is_empty():
			var chk_flow := HFlowContainer.new()
			chk_flow.add_theme_constant_override("h_separation", 10)
			chk_flow.add_theme_constant_override("v_separation", 4)
			for c in checks:
				var met: bool = bool(c.get("met", false))
				var clbl := Label.new()
				clbl.theme_type_variation = &"SuccessLabel" if met else &"DangerLabel"
				clbl.text = ("[✓] " if met else "[ ] ") + String(c.get("label", ""))
				chk_flow.add_child(clbl)
			vb.add_child(chk_flow)

	var d_lbl := Label.new()
	d_lbl.theme_type_variation = &"InkLabel"
	d_lbl.text = String(info.get("desc", ""))
	d_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	vb.add_child(d_lbl)

	var btn_row := HBoxContainer.new()
	btn_row.add_theme_constant_override("separation", 8)
	vb.add_child(btn_row)

	var back_btn := Button.new()
	back_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	back_btn.custom_minimum_size = Vector2(0, 44)
	back_btn.theme_type_variation = &"WoodButton"
	back_btn.text = "Odama Dön"
	back_btn.pressed.connect(func():
		var home_r: String = String(GameState.get("active_room")) if typeof(GameState.get("active_room")) == TYPE_STRING else "fruiting_room"
		if home_r == "" or not GameState.is_room_unlocked(home_r):
			home_r = "fruiting_room"
		_on_room_changed(home_r)
		if hud.has_method("set_active_room_visual"):
			hud.call("set_active_room_visual", home_r)
	)
	btn_row.add_child(back_btn)

	var up_btn := Button.new()
	up_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	up_btn.custom_minimum_size = Vector2(0, 44)
	up_btn.theme_type_variation = &"GreenButton"
	up_btn.text = "Tesis Büyüt (Atölye)"
	up_btn.pressed.connect(func():
		EventBus.drawer_requested.emit("workshop")
	)
	btn_row.add_child(up_btn)

	room_stations_overlay.add_child(card)
	_locked_preview_card = card
	_sync_room_overlay_positions()

func _on_rack_state_updated(rack_id: int) -> void:
	if _rack_visuals.has(rack_id):
		_rack_visuals[rack_id].refresh_from_state()

func _on_rack_conditioned(rack_id: int) -> void:
	if _rack_visuals.has(rack_id):
		_rack_visuals[rack_id].play_conditioned_fx()

func _on_rack_harvested(rack_id: int, _m_id: String, kg: float) -> void:
	if _rack_visuals.has(rack_id):
		_rack_visuals[rack_id].play_harvest_fx(kg)

func _get_facility_tint() -> Color:
	if showing_besiktas_map:
		return Color.WHITE
	var lv: int = clampi(GameState.facility_level, 1, 6)
	var atm: Dictionary = FACILITY_ATMOSPHERE.get(lv, FACILITY_ATMOSPHERE[1])
	return atm.get("tint", Color.WHITE)

func _get_active_room_tint() -> Color:
	var cfg: Dictionary = ROOM_VIEW_CONFIG.get(_active_room, ROOM_VIEW_CONFIG["fruiting_room"])
	return cfg.get("tint", Color.WHITE)

func _apply_time_tint(period_id: String, animate: bool) -> void:
	# Atölye içinde ASLA gece/akşam kararması yapma; dış mekan atmosferi yalnızca Beşiktaş Haritasında!
	var target_col: Color
	if showing_besiktas_map:
		target_col = TINT_COLORS.get(period_id, Color.WHITE)
	elif _previewing_locked:
		target_col = Color(1.0, 0.99, 0.96, 1.0)
	else:
		target_col = _get_facility_tint() * _get_active_room_tint()
	if not animate:
		world_tint.color = target_col
		return
	if _tint_tween and _tint_tween.is_valid():
		_tint_tween.kill()
	_tint_tween = create_tween()
	_tint_tween.tween_property(world_tint, "color", target_col, 0.65)

func _refresh_world_visuals() -> void:
	var focus_pt := Vector2.ZERO
	backdrop.visible = not showing_besiktas_map
	if showing_besiktas_map:
		world_bg.texture = tex_besiktas
		world_bg.scale = BESIKTAS_MAP_SCALE
		racks_layer.visible = false
		room_stations_layer.visible = false
		workers_layer.visible = false
		actors_ysort.visible = false
		move_marker.visible = false
		workshop_overlay.visible = false
		room_stations_overlay.visible = false
		besiktas_map.visible = true
		map_overlay.visible = true
		besiktas_map.refresh_districts_state()
	else:
		var lv: int = clampi(GameState.facility_level, 1, 6)
		var rcfg: Dictionary = ROOM_VIEW_CONFIG.get(_active_room, ROOM_VIEW_CONFIG["fruiting_room"])
		var show_racks: bool = (not _previewing_locked) and bool(rcfg.get("show_racks", true))
		if lv <= 1 and not _previewing_locked:
			world_bg.texture = tex_home
			world_bg.scale = HOME_BG_SCALE
			focus_pt = Vector2.ZERO
		else:
			world_bg.texture = tex_complex
			world_bg.scale = COMPLEX_BG_SCALE
			var atm: Dictionary = FACILITY_ATMOSPHERE.get(lv, FACILITY_ATMOSPHERE[1])
			focus_pt = rcfg.get("focus_complex", atm.get("focus", Vector2.ZERO))
		racks_layer.visible = show_racks
		workshop_overlay.visible = show_racks
		room_stations_layer.visible = not _previewing_locked
		room_stations_overlay.visible = true
		workers_layer.visible = not _previewing_locked
		actors_ysort.visible = not _previewing_locked
		besiktas_map.visible = false
		map_overlay.visible = false
	_apply_time_tint(GameState.get_time_period_id(), false)
	cam.reset_to_cover(focus_pt)
	if not showing_besiktas_map and _previewing_locked:
		var vp_sz: Vector2 = get_viewport_rect().size
		var z_target: float = 1.22 if vp_sz.y > vp_sz.x else 1.36
		cam.zoom = Vector2(z_target, z_target)
		cam.position = focus_pt
		cam.clamp_now()
	_update_room_spotlight(focus_pt)

func _setup_room_spotlight() -> void:
	if _room_spotlight_rect != null:
		return
	var wr: Node2D = $WorldRoot
	var rect := ColorRect.new()
	rect.name = "RoomSpotlightMask"
	rect.z_index = 4
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	rect.visible = false
	var tex_sz: Vector2 = tex_complex.get_size() * COMPLEX_BG_SCALE
	rect.position = -tex_sz * 0.5 - Vector2(300.0, 300.0)
	rect.size = tex_sz + Vector2(600.0, 600.0)
	var sh := Shader.new()
	sh.code = ROOM_SPOTLIGHT_SHADER
	var mat := ShaderMaterial.new()
	mat.shader = sh
	rect.material = mat
	wr.add_child(rect)
	_room_spotlight_rect = rect
	_room_spotlight_mat = mat

func _update_room_spotlight(focus_pt: Vector2) -> void:
	if _room_spotlight_rect == null or _room_spotlight_mat == null:
		return
	var show_spot: bool = (not showing_besiktas_map) and _previewing_locked
	_room_spotlight_rect.visible = show_spot
	if not show_spot:
		return
	var rel: Vector2 = focus_pt - _room_spotlight_rect.position
	var uv: Vector2 = rel / _room_spotlight_rect.size
	_room_spotlight_mat.set_shader_parameter("spot_uv", uv)
	_room_spotlight_mat.set_shader_parameter("spot_radius_uv", Vector2(0.18, 0.22))

func _on_viewport_resized() -> void:
	cam.clamp_now()
	_sync_room_overlay_positions()

func _check_verify_screenshots() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--verify-shots="):
			_is_verify_shots_run = true
			var out_dir: String = arg.substr("--verify-shots=".length())
			_run_verify_shots(out_dir)
			return

func _run_verify_shots(out_dir: String) -> void:
	DirAccess.make_dir_recursive_absolute(out_dir)
	var vp: Vector2i = DisplayServer.window_get_size()
	var prefix := "16x9"
	if vp.x < 700:
		prefix = "9x16"
	elif vp.y == 800:
		prefix = "16x10"

	# Temiz doğrulama durumu (kaydı değiştirmeden bellek içi önizleme)
	GameState.set_game_speed(0.0)
	if _partner_actors.has("can"):
		_select_partner(_partner_actors["can"], "Sıcaklık ve nem ne az ne çok; şapkalar tam kıvamında!")
	await _wait_frames(8)
	_save_shot(out_dir, prefix + "_workshop_bubble.png")

	if prefix == "16x9":
		# Partner tıklayıp zemine yönlendirme + balonun anında kapanması doğrulaması
		if _selected_partner != null:
			hud.hide_partner_bubble()
			var move_pt: Vector2 = _clamp_to_walkable_floor(Vector2(150.0, 145.0))
			_selected_partner.command_move_to(move_pt)
			_show_move_marker(move_pt)
			await _wait_frames(18)
			_save_shot(out_dir, "16x9_partner_move.png")
			_deselect_partner()

		# Faz 4 Oda + Fiziksel Makine Yuvası + OTO İşçi doğrulaması (bellek içi önizleme)
		var prev_lv: int = GameState.facility_level
		var prev_room: String = _active_room
		var prev_machines: Array = GameState.placed_machines.get("compost_room", []).duplicate() if GameState.get("placed_machines") != null else []
		var prev_workers: Dictionary = GameState.hired_workers.duplicate(true) if GameState.get("hired_workers") != null else {}
		GameState.facility_level = maxi(2, prev_lv)
		if GameState.get("placed_machines") != null:
			var pm: Array = GameState.placed_machines.get("compost_room", []).duplicate()
			if not pm.has("compost_mixer"):
				pm.append("compost_mixer")
			GameState.placed_machines["compost_room"] = pm
		if GameState.get("hired_workers") != null:
			GameState.hired_workers["compost_master"] = {"hired": true, "auto": true, "room": "compost_room"}
		_active_room = "compost_room"
		hud.set_active_room_visual("compost_room")
		_refresh_world_visuals()
		_rebuild_room_stations_and_workers()
		await _wait_frames(8)
		_save_shot(out_dir, "16x9_room_compost.png")
		GameState.facility_level = prev_lv
		if GameState.get("placed_machines") != null:
			GameState.placed_machines["compost_room"] = prev_machines
		if GameState.get("hired_workers") != null:
			GameState.hired_workers = prev_workers
		_active_room = prev_room
		hud.set_active_room_visual(prev_room)
		_refresh_world_visuals()
		_rebuild_room_stations_and_workers()

		# Radial menü doğrulaması
		if _rack_visuals.has(1):
			var rv: RackVisual = _rack_visuals[1]
			EventBus.rack_clicked.emit(1, get_viewport().get_canvas_transform() * rv.global_position)
			await _wait_frames(18)
			_save_shot(out_dir, "16x9_radial.png")
			hud.close_all_modals()

		# İklim Dengesi popup
		hud.open_climate_modal()
		await _wait_frames(8)
		_save_shot(out_dir, "16x9_climate.png")
		hud.close_all_modals()

		# 6 Aşamalı Tesis Yolculuğu (WorkshopDrawer)
		hud.open_drawer("workshop")
		await _wait_frames(8)
		_save_shot(out_dir, "16x9_workshop_drawer.png")
		hud.close_all_modals()

		# Beşiktaş 6 Bölge Sis Haritası
		EventBus.world_view_toggled.emit(true)
		await _wait_frames(8)
		_save_shot(out_dir, "16x9_besiktas_fog.png")

		# Köyiçi ve Akaretler açılınca Sude AStar2D kurye rotası
		if not GameState.unlocked_districts.has("koyici"):
			GameState.unlocked_districts.append("koyici")
		if not GameState.unlocked_districts.has("akaretler"):
			GameState.unlocked_districts.append("akaretler")
		besiktas_map.refresh_districts_state()
		besiktas_map.dispatch_courier_to_district("akaretler", "Sude -> Akaretler Şef", 2450)
		GameState.set_game_speed(2.0)
		await _wait_frames(22)
		GameState.set_game_speed(0.0)
		_save_shot(out_dir, "16x9_besiktas_courier.png")

		# Fulya Hal DistrictModal
		EventBus.district_selected.emit("fulya_hal")
		await _wait_frames(8)
		_save_shot(out_dir, "16x9_district_modal.png")
		hud.close_all_modals()

		# Pazar Çekmecesi
		hud.open_drawer("market")
		await _wait_frames(8)
		_save_shot(out_dir, "16x9_market.png")
		hud.close_all_modals()

		# Ekip, İşçiler & Karakterler + Defter çekmeceleri (geniş Web/PC minimal-scroll doğrulaması)
		hud.open_drawer("team")
		await _wait_frames(8)
		_save_shot(out_dir, "16x9_team.png")
		hud.close_all_modals()

		hud.open_drawer("codex")
		await _wait_frames(8)
		_save_shot(out_dir, "16x9_codex.png")
		hud.close_all_modals()

		# Kral Rıfkı kriz kartı portre doğrulaması
		var rifki_cr: Dictionary = {}
		for cr in GameData.crises_db.get("molds_pests_and_crises", []):
			if String(cr.get("id", "")) == "baron_rifki_dumping":
				rifki_cr = cr
				break
		if not rifki_cr.is_empty():
			hud.open_crisis({"crisis": rifki_cr, "rack_id": -1})
			await _wait_frames(8)
			_save_shot(out_dir, "16x9_rifki_crisis.png")
			hud.crisis_modal.visible = false
			hud.close_all_modals()

	elif prefix == "16x10":
		hud.open_climate_modal()
		await _wait_frames(8)
		_save_shot(out_dir, "16x10_climate.png")
		hud.close_all_modals()

		EventBus.world_view_toggled.emit(true)
		await _wait_frames(8)
		_save_shot(out_dir, "16x10_besiktas_map.png")

		EventBus.district_selected.emit("fulya_hal")
		await _wait_frames(8)
		_save_shot(out_dir, "16x10_district_modal.png")
		hud.close_all_modals()

	else:
		# 9:16 Mobil Dikey doğrulaması
		hud.open_climate_modal()
		await _wait_frames(8)
		_save_shot(out_dir, "9x16_climate.png")
		hud.close_all_modals()

		EventBus.world_view_toggled.emit(true)
		await _wait_frames(8)
		_save_shot(out_dir, "9x16_besiktas_map.png")

		if not GameState.unlocked_districts.has("koyici"):
			GameState.unlocked_districts.append("koyici")
		if not GameState.unlocked_districts.has("akaretler"):
			GameState.unlocked_districts.append("akaretler")
		besiktas_map.refresh_districts_state()
		besiktas_map.dispatch_courier_to_district("akaretler", "Sude -> Akaretler", 2450)
		GameState.set_game_speed(2.0)
		await _wait_frames(22)
		GameState.set_game_speed(0.0)
		_save_shot(out_dir, "9x16_besiktas_courier.png")

		EventBus.district_selected.emit("koyici")
		await _wait_frames(8)
		_save_shot(out_dir, "9x16_district_modal.png")
		hud.close_all_modals()

	get_tree().quit(0)

func _wait_frames(count: int) -> void:
	for _i in range(count):
		await get_tree().process_frame

func _save_shot(out_dir: String, filename: String) -> void:
	var img: Image = get_viewport().get_texture().get_image()
	if img != null:
		img.save_png(out_dir.path_join(filename))
