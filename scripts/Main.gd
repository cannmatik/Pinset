extends Node2D
## Ana Sahne (Faz 1-4): 2.5D Canlı Raflar (4 Mikoloji Evresi), 5 Ayrı Oda Görünümü, Fiziksel Makine Yuvaları,
## OTO İşçi Aktörleri, Sabit İç Mekan Işığı + Dış Mekan Beşiktaş Haritası Gece-Gündüz Atmosferi,
## 1.0x Ekran-Uzayı Net Piksel Etiketler, Seçilebilir Ortaklar ve 20 Kavşak AStar2D Sude Kurye Ağı

const PARTNER_ACTOR_SCENE := preload("res://scenes/world/PartnerActor.tscn")
const TEX_WORKSHOP_ICO := preload("res://assets/ui/icons/icon_dock_workshop.png")
const TEX_MARKET_ICO := preload("res://assets/ui/icons/icon_dock_market.png")
const TEX_COMFORT_ICO := preload("res://assets/ui/icons/icon_comfort_cozy.png")
const WORKER_ART := "res://assets/workers/%s.png"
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
	"compost_room": {"lv": 2, "unlock": "Sv.2 Külüstür Konteyner", "desc": "Hazır kompost masrafını bırakıp kendi kompostunu karıştırdığın ve otomatik poşetlediğin oda."},
	"packing_cold_room": {"lv": 2, "unlock": "Sv.2 Külüstür Konteyner", "desc": "Hasat edilen taze mantarları +2°C soğuk dolapta koruyup nefes alan paketlere doldurduğun oda."},
	"spawn_lab_room": {"lv": 3, "unlock": "Sv.3 Mantar Çadırımız", "desc": "HEPA H14 ve ULPA U15 filtrelerle küfsüz steril aşılama ve sıvı misel üretimi yapılan temiz oda."},
	"incubation_room": {"lv": 3, "unlock": "Sv.3 Mantar Çadırımız", "desc": "Aşılanan torbaların şoklama öncesi ılık ve sakin iklimde bembeyaz misel sardığı kuluçka odası."}
}

# Oda kesiti (cutout) 1.0x kamerada ferah oturur; çevresini Beşiktaş avlu manzarası (BackdropScenery) kaplar
const HOME_BG_SCALE := Vector2(0.84, 0.84)       # 1600x1000 -> 1344x840
const HOME_COORD_K := 0.84 / 0.98                # Balkon yerleşimleri 0.98 ölçeğinde ayarlandı; 0.84'e orantılanır
const COMPLEX_BG_SCALE := Vector2(0.88, 0.88)    # 2720x1530 -> 2394x1346 (geniş, ferah 5 odalı kompleks)
const BACKDROP_SCALE := Vector2(2.0, 2.0)        # 1344x756 -> 2688x1512: tüm kamera sınırlarını kenarsız kaplar
const BESIKTAS_MAP_SCALE := Vector2(1.2, 1.2)

const FloorPlan := preload("res://scripts/world/WorkshopFloor.gd")
const LOCATIONS := {
	2:preload("res://assets/map/container.png"),
	3:preload("res://assets/map/tent.png"),
	4:preload("res://assets/map/greenhouse.png"),
	5:preload("res://assets/map/isolated.png")
}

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
		"focus_complex": Vector2(-520,340),
		"station_pos": Vector2(-520,164)
	},
	"compost_room": {
		"title": "Kompost & Poşetleme",
		"show_racks": false,
		"tint": Color(1.00, 0.98, 0.94, 1.0),
		"focus_complex": Vector2(0,135),
		"station_pos": Vector2(0,-41)
	},
	"packing_cold_room": {
		"title": "Soğuk Depo & Paketleme",
		"show_racks": false,
		"tint": Color(0.95, 0.99, 1.00, 1.0),
		"focus_complex": Vector2(550,360),
		"station_pos": Vector2(550,184)
	},
	"spawn_lab_room": {
		"title": "Misel & Steril Lab",
		"show_racks": false,
		"tint": Color(0.97, 1.00, 0.99, 1.0),
		"focus_complex": Vector2(620,-104),
		"station_pos": Vector2(620,-280)
	},
	"incubation_room": {
		"title": "Kuluçka Odası",
		"show_racks": true,
		"tint": Color(1.00, 0.98, 0.93, 1.0),
		"focus_complex": Vector2(-480,-150),
		"station_pos": Vector2(-480,-326)
	}
}
const ROOM_USAGE_TOASTS := {
	"compost_room": "Kompost Odası: Kendi kompostunu karıştırıp ekime hazır poşet üretirsin.",
	"packing_cold_room": "Soğuk Depo & Paketleme: Hasadı serin tutar ve satışa paketlersin.",
	"spawn_lab_room": "Misel & Steril Lab: Küfsüz steril aşılama ve misel üretimi yaparsın.",
	"incubation_room": "Kuluçka Odası: Aşılanan torbalar şoklama öncesi burada misel sarar."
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

var machines := preload("res://scripts/world/MachinePlacement.gd").new()
var atlas := preload("res://scripts/world/NeighborhoodView.gd").new()
var showing_besiktas_map: bool = false
var _pending_watch_sude: bool = false
var _active_room: String = "fruiting_room"
var _previewing_locked: bool = false
var _locked_preview_card: PanelContainer = null
var _partner_actors: Dictionary = {}
var _selected_partner: PartnerActor = null
var _room_slot_entries: Array[Dictionary] = [] # {world_pos: Vector2, button: Button, y_off: float}
var _worker_entries: Array[Dictionary] = []    # {root: Node2D, sprite: Sprite2D, badge: Button, phase: float}
var _room_spotlight_rect: ColorRect = null
var _room_spotlight_mat: ShaderMaterial = null
var _worker_anim_t: float = 0.0
var _harvest_message := ""
var _harvest_until := 0.0
var _status_tick := 0.0
var _tint_tween: Tween = null
var _marker_tween: Tween = null
var _curtain_layer: CanvasLayer = null
var _curtain_rect: ColorRect = null
var _curtain_mat: ShaderMaterial = null
var _curtain_badge: PanelContainer = null
var _curtain_label: Label = null
var _curtain_progress: float = 0.0
var _transition_seq: int = 0
var _curtain_tween: Tween = null
var _cam_transition_tween: Tween = null
var _last_actor_tap_msec: int = -1000
var _last_floor_tap_msec: int = -1000
var _scene_uptime: float = 0.0
var _nudge_check_accum: float = 0.0
var _is_verify_shots_run: bool = false

var tex_home := preload("res://assets/nano_banana_3/ev_ve_balkon_cutout.png")
var tex_complex := preload("res://assets/nano_banana_3/tesis_izometrik_cutout.png")
var tex_besiktas := preload("res://assets/map/besiktas.png")

var live_stock := preload("res://scripts/world/LiveStock.gd").new()

func _ready() -> void:
	racks_layer.add_child(live_stock)
	# Direct game launches (including F6) also respect the story revision.
	if get_tree().current_scene == self and GameState.needs_intro():
		GameState.simulation_active = false
		process_mode = Node.PROCESS_MODE_DISABLED
		get_tree().change_scene_to_file.call_deferred("res://scenes/IntroCutscene.tscn")
		return
	GameState.simulation_active = true
	if get_tree().root.has_node("AudioManager"):
		get_tree().root.get_node("AudioManager").play_bgm("bgm_workshop_cozy", 0.8)
	var gs_room: Variant = GameState.get("active_room")
	if typeof(gs_room) == TYPE_STRING and String(gs_room) != "":
		_active_room = String(gs_room)
	besiktas_map.setup(tex_besiktas.get_size() * BESIKTAS_MAP_SCALE, map_overlay, Callable(cam, "is_dragging_or_recent"))
	_spawn_partner_actors()
	backdrop.scale = BACKDROP_SCALE
	backdrop.position = Vector2.ZERO
	_setup_transition_curtain()
	_setup_room_spotlight()
	cam.set_cover_sprite(backdrop)
	cam.setup(world_bg, func() -> bool:
		return hud.has_active_modal() or (_curtain_rect != null and _curtain_rect.visible)
	)
	EventBus.team_updated.connect(_refresh_partner_patrols)
	EventBus.placement_changed.connect(func():
		_rebuild_room_stations_and_workers()
		for cid in _partner_actors:
			_partner_actors[cid].set_waypoints(FloorPlan.patrol(cid),true))
	EventBus.inventory_changed.connect(func():
		if _active_room == "packing_cold_room": _rebuild_room_stations_and_workers())
	EventBus.worker_harvested.connect(func(kg):
		_harvest_message = ("+%.1f kg" % kg).replace(".",",")
		_harvest_until = _worker_anim_t+3.0 if not showing_besiktas_map else 0.0
		_status_tick = 0.0)
	EventBus.time_period_changed.connect(func(pid: String, _lbl: String): _apply_time_tint(pid, true))
	EventBus.facility_upgraded.connect(func(_lv):
		_previewing_locked = false
		_refresh_partner_patrols()
		_active_room = String(GameState.get("active_room")) if typeof(GameState.get("active_room")) == TYPE_STRING else "fruiting_room"
		_refresh_world_visuals()
		_rebuild_room_stations_and_workers()
		_apply_time_tint(GameState.get_time_period_id(), true)
		if _lv == 2 and not GameState.progression.flags.has("sv2_rooms_welcomed"):
			GameState.progression.record("sv2_rooms_welcomed")
			EventBus.toast_requested.emit("2. Tesise geçtin! Odalar’dan Kompost ve Soğuk Depo odalarını gezerek kullanımı öğren.", "success")
			GameState.save_game.call_deferred()
	)
	if EventBus.has_signal("room_changed"):
		EventBus.connect("room_changed", _on_room_changed)
	if EventBus.has_signal("machine_placed"):
		EventBus.connect("machine_placed", func(_r, _e): _rebuild_room_stations_and_workers())
	if EventBus.has_signal("worker_hired"):
		EventBus.worker_hired.connect(func(_w):
			_rebuild_room_stations_and_workers()
			_refresh_partner_patrols())
	EventBus.partner_place_changed.connect(_sync_partner_place)
	EventBus.partner_place_changed.connect(func(id, place):
		if showing_besiktas_map and id=="sude" and place=="workshop":
			_apply_time_tint(GameState.get_time_period_id(),true))
	EventBus.follow_sude_requested.connect(_watch_sude)
	EventBus.sude_tour_started.connect(func(_kg, _tl):
		if is_instance_valid(cloud_nudge_modal) and cloud_nudge_modal.visible:
			cloud_nudge_modal.close_nudge()
		_watch_sude())
	EventBus.world_view_toggled.connect(func(is_map: bool):
		if is_map and is_instance_valid(cloud_nudge_modal) and cloud_nudge_modal.visible:
			cloud_nudge_modal.close_nudge()
		var changed := (showing_besiktas_map != is_map)
		showing_besiktas_map = is_map
		cam.map_navigation = is_map
		if not is_map:
			_pending_watch_sude = false
		var apply_view := func():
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
			atlas.apply_map_view(is_map)
			if is_map and _pending_watch_sude and not GameState.partner_is_inside("sude"):
				atlas.track_sude()
		if changed and not _instant_transitions():
			var dest_label := "BEŞİKTAŞ HARİTASI" if is_map else "ATÖLYE"
			play_pixel_transition(dest_label, apply_view, 0.12, 0.16, 0.94, func():
				if showing_besiktas_map and _pending_watch_sude and not GameState.partner_is_inside("sude"):
					atlas.track_sude()
				_pending_watch_sude = false
				if not showing_besiktas_map and hud.has_method("flush_pending_workshop_crisis"):
					hud.flush_pending_workshop_crisis()
			)
		else:
			apply_view.call()
			if showing_besiktas_map and _pending_watch_sude and not GameState.partner_is_inside("sude"):
				atlas.track_sude()
			_pending_watch_sude = false
			if not is_map and hud.has_method("flush_pending_workshop_crisis"):
				hud.flush_pending_workshop_crisis()
	)

	add_child(atlas)
	atlas.setup(self)
	map_overlay.get_parent().add_child(machines)
	machines.setup(self)
	hud.backdrop_dim.visibility_changed.connect(func():
		if hud.backdrop_dim.visible and cloud_nudge_modal.visible:
			cloud_nudge_modal.close_nudge())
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
	if showing_besiktas_map or GameState.sude_tour_active or hud.has_active_modal() or not GameState.active_crisis.is_empty():
		return
	if is_instance_valid(cloud_nudge_modal) and cloud_nudge_modal.visible:
		return
	if machines.machine != "" or GameState.ledger.closed() or GameState.ledger.arrears>0:
		return
	if not GameState.guide_dismissed and GameState.guide_step < 8:
		return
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

func _move_harvester(we: Dictionary, dt: float) -> void:
	var actor: Node2D = we.root
	var sp: Sprite2D = we.sprite
	var carry: Sprite2D = we.carry
	if _status_tick<=0:
		var target := GameState.stocking_target()
		var loading := target>=0
		var count := GameState.get_active_rack_count()
		if target<0:
			for i in count:
				var rack: Dictionary = GameState.racks[i]
				if rack.progress>=99.95 and rack.mold_id=="":
					target=i
					break
		var delivering := _worker_anim_t<_harvest_until
		# Walk the floor next to the assigned bay. Return with the basket after collection.
		if target<0 and not delivering: target=int(_worker_anim_t/3.0)%count
		var goal: Vector2 = we.foot
		if target>=0 and target<live_stock.visits.size() and not delivering:
			var face: Vector2 = live_stock.to_global(live_stock.visits[target])
			var offset := Vector2(52,34) if FloorPlan.small(_active_room) else Vector2(16,32)
			goal = FloorPlan._free_point(face+offset,_active_room,FloorPlan._machine_bounds(_active_room))
		if goal.distance_to(we.dest)>1:
			we.dest = goal
			we.route = FloorPlan.route(actor.position,goal,_active_room,true)
		carry.visible = loading or delivering
		carry.texture = live_stock.items[10 if delivering else 0]
	var path: PackedVector2Array = we.route
	var moving := not path.is_empty()
	if moving:
		var dest := path[0]
		if absf(dest.x-actor.position.x)>1: sp.flip_h = dest.x<actor.position.x
		actor.position = actor.position.move_toward(dest,dt*132.0)
		if actor.position.is_equal_approx(dest): we.route = path.slice(1)
	var bob := roundf(absf(sin(_worker_anim_t*(10.0 if moving else 3.0)))*2.5)
	sp.position.y = -64.0*sp.scale.y-bob
	carry.position = Vector2(-15 if sp.flip_h else 15,sp.position.y*0.62)

func _process(delta: float) -> void:
	_scene_uptime += delta
	_nudge_check_accum += delta
	if _nudge_check_accum >= 0.8:
		_nudge_check_accum = 0.0
		_maybe_trigger_cloud_backup_nudge()
	if showing_besiktas_map:
		return
	var speed := 0.0 if GameState.lesson_paused or GameState.ledger.closed() else minf(GameState.game_speed,1.5)
	_worker_anim_t += delta*speed
	_status_tick -= delta
	for we in _worker_entries:
		var sp: Sprite2D = we.get("sprite", null)
		if is_instance_valid(sp):
			if we.badge:
				_move_harvester(we,delta*speed)
			var ph: float = float(we.get("phase", 0.0))
			var phase := fmod(_worker_anim_t+ph,6.0)
			var t := clampf(phase/2.0,0,1) if phase<3 else clampf((5.0-phase)/2.0,0,1)
			var walking := phase<2.0 or (phase>=3.0 and phase<5.0)
			var foot: Vector2 = we.foot
			if not we.badge:
				we.root.position = foot.lerp(we.dest,t).round()
				sp.flip_h = (we.dest.x < foot.x) == (phase < 3.0)
				sp.position.y = -64.0 * sp.scale.y - roundf(absf(sin(_worker_anim_t * (9.0 if walking else 3.0)))*2.5)
			if we.badge and _status_tick<=0:
				var note := _harvest_message if _worker_anim_t<_harvest_until else GameState.harvest_worker_status()
				we.badge.text = "Hüseyin  •  "+note
				we.badge.theme_type_variation = &"GreenButton" if _worker_anim_t<_harvest_until else &"WoodButton"
				we.badge.reset_size()
	if _status_tick<=0: _status_tick = 0.25
	_sync_room_overlay_positions()

func _on_room_changed(room_id: String) -> void:
	if not ROOM_VIEW_CONFIG.has(room_id):
		return
	var prev_room := _active_room
	var prev_pos := cam.position
	var unlocked: bool = true
	if GameState.has_method("is_room_unlocked"):
		unlocked = bool(GameState.call("is_room_unlocked", room_id))
	_previewing_locked = not unlocked
	if unlocked:
		var rflag := "room_" + room_id
		if not GameState.progression.flags.has(rflag):
			GameState.progression.record(rflag)
			if ROOM_USAGE_TOASTS.has(room_id):
				EventBus.toast_requested.emit(ROOM_USAGE_TOASTS[room_id], "info")
			GameState.save_game.call_deferred()
	_active_room = room_id
	_refresh_partner_patrols()
	_deselect_partner()
	hud.hide_partner_bubble()
	_refresh_world_visuals()
	_rebuild_room_stations_and_workers()
	if prev_room != room_id and not showing_besiktas_map:
		_play_room_transition(prev_pos)

func _instant_transitions() -> bool:
	return DisplayServer.get_name() == "headless" or ("--isolated-test" in OS.get_cmdline_user_args()) or ("--isolated-test" in OS.get_cmdline_args())

func _setup_transition_curtain() -> void:
	if _curtain_layer != null:
		return
	_curtain_layer = CanvasLayer.new()
	_curtain_layer.name = "TransitionCurtain"
	_curtain_layer.layer = 9
	_curtain_rect = ColorRect.new()
	_curtain_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_curtain_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_curtain_rect.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var sh := Shader.new()
	sh.code = "shader_type canvas_item;\nuniform float progress : hint_range(0.0, 1.0) = 0.0;\nuniform vec4 curtain_color : source_color = vec4(0.11, 0.055, 0.025, 1.0);\nuniform vec2 grid_size = vec2(160.0, 90.0);\nvoid fragment() {\n\tvec2 cell = (floor(UV * grid_size) + 0.5) / grid_size;\n\tvec2 d = (cell - vec2(0.5)) * vec2(grid_size.x / grid_size.y, 1.0);\n\tfloat dist = length(d);\n\tfloat max_dist = length(vec2(0.5 * (grid_size.x / grid_size.y), 0.5)) + 0.04;\n\tfloat radius = mix(max_dist, -0.04, progress);\n\tCOLOR = (dist >= radius) ? curtain_color : vec4(0.0);\n}\n"
	_curtain_mat = ShaderMaterial.new()
	_curtain_mat.shader = sh
	_curtain_mat.set_shader_parameter("progress", 0.0)
	_curtain_rect.material = _curtain_mat
	_curtain_rect.visible = false
	_curtain_layer.add_child(_curtain_rect)
	_curtain_badge = PanelContainer.new()
	_curtain_badge.name = "TransitionSign"
	_curtain_badge.theme = load("res://ui/themes/pinset_pixel_theme.tres")
	_curtain_badge.theme_type_variation = &"ParchmentCard"
	_curtain_badge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_curtain_badge.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_curtain_badge.set_anchors_preset(Control.PRESET_CENTER)
	_curtain_badge.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_curtain_badge.grow_vertical = Control.GROW_DIRECTION_BOTH
	_curtain_badge.visible = false
	_curtain_label = Label.new()
	_curtain_label.theme_type_variation = &"InkBoldLabel"
	_curtain_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_curtain_label.text = ""
	_curtain_badge.add_child(_curtain_label)
	_curtain_layer.add_child(_curtain_badge)
	add_child(_curtain_layer)

func _set_curtain_progress(val: float) -> void:
	_curtain_progress = clampf(val, 0.0, 1.0)
	if _curtain_mat != null:
		_curtain_mat.set_shader_parameter("progress", _curtain_progress)
	if _curtain_badge != null:
		_curtain_badge.visible = (_curtain_progress >= 0.42) and _curtain_label != null and _curtain_label.text != ""

func play_pixel_transition(label_text: String, on_midpoint: Callable, close_dur: float = 0.12, open_dur: float = 0.16, zoom_from: float = 0.94, on_complete: Callable = Callable()) -> void:
	if _instant_transitions() or _curtain_rect == null or _curtain_mat == null:
		if on_midpoint.is_valid():
			on_midpoint.call()
		if on_complete.is_valid():
			on_complete.call()
		return
	_transition_seq += 1
	var seq := _transition_seq
	if _curtain_tween and _curtain_tween.is_valid():
		_curtain_tween.kill()
	if _cam_transition_tween and _cam_transition_tween.is_valid():
		_cam_transition_tween.kill()
	_curtain_label.text = label_text
	_curtain_rect.visible = true
	var start_p := _curtain_progress
	var pre_zoom := cam.zoom
	_cam_transition_tween = create_tween()
	_cam_transition_tween.tween_property(cam, "zoom", pre_zoom * 1.06, close_dur).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	_curtain_tween = create_tween()
	_curtain_tween.tween_method(_set_curtain_progress, start_p, 1.0, close_dur).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	_curtain_tween.tween_callback(func():
		if seq != _transition_seq:
			return
		if on_midpoint.is_valid():
			on_midpoint.call()
		AudioManager.play_sfx("switch")
		var target_zoom := cam.zoom
		if _cam_transition_tween and _cam_transition_tween.is_valid():
			_cam_transition_tween.kill()
		cam.zoom = target_zoom * zoom_from
		_cam_transition_tween = create_tween()
		_cam_transition_tween.tween_property(cam, "zoom", target_zoom, open_dur).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	)
	_curtain_tween.tween_method(_set_curtain_progress, 1.0, 0.0, open_dur).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_curtain_tween.tween_callback(func():
		if seq != _transition_seq:
			return
		_curtain_rect.visible = false
		_curtain_badge.visible = false
		if cam._follow_target != null:
			cam._track_actor()
		if on_complete.is_valid():
			on_complete.call()
	)

func _play_scene_transition(start_alpha: float, duration: float, zoom_ratio: float) -> void:
	if _instant_transitions() or _curtain_rect == null or _curtain_mat == null:
		return
	_transition_seq += 1
	var seq := _transition_seq
	if _curtain_tween and _curtain_tween.is_valid():
		_curtain_tween.kill()
	if _cam_transition_tween and _cam_transition_tween.is_valid():
		_cam_transition_tween.kill()
	_curtain_label.text = ""
	_curtain_badge.visible = false
	_curtain_rect.visible = true
	_curtain_tween = create_tween()
	_curtain_tween.tween_method(_set_curtain_progress, clampf(start_alpha, 0.0, 1.0), 0.0, duration).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_curtain_tween.tween_callback(func():
		if seq == _transition_seq:
			_curtain_rect.visible = false
	)
	var target_zoom := cam.zoom
	cam.zoom = target_zoom * zoom_ratio
	_cam_transition_tween = create_tween()
	_cam_transition_tween.tween_property(cam, "zoom", target_zoom, duration).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)

func _play_room_transition(prev_pos: Vector2) -> void:
	if _instant_transitions() or _curtain_rect == null or _curtain_mat == null:
		return
	_transition_seq += 1
	var seq := _transition_seq
	if _curtain_tween and _curtain_tween.is_valid():
		_curtain_tween.kill()
	if _cam_transition_tween and _cam_transition_tween.is_valid():
		_cam_transition_tween.kill()
	_curtain_label.text = ""
	_curtain_badge.visible = false
	_curtain_rect.visible = true
	_curtain_tween = create_tween()
	_curtain_tween.tween_method(_set_curtain_progress, 0.55, 0.0, 0.24).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_curtain_tween.tween_callback(func():
		if seq == _transition_seq:
			_curtain_rect.visible = false
	)
	var target_pos := cam.position
	var delta_vec := prev_pos - target_pos
	if delta_vec.length() > 4.0:
		var nudge := delta_vec.normalized() * minf(delta_vec.length() * 0.25, 36.0)
		cam.position = (target_pos + nudge).round()
		_cam_transition_tween = create_tween()
		_cam_transition_tween.tween_property(cam, "position", target_pos, 0.24).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		_cam_transition_tween.tween_callback(func():
			cam.position = target_pos.round()
			cam.clamp_now()
			cam.reset_smoothing())

func _unhandled_input(event: InputEvent) -> void:
	if showing_besiktas_map or hud.has_active_modal() or machines.machine != "":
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
	var rack := live_stock.pick_rack(tap_pos)
	if rack>0:
		_deselect_partner()
		EventBus.rack_clicked.emit(rack,tap_pos)
		get_viewport().set_input_as_handled()
		return

	if _selected_partner != null and is_instance_valid(_selected_partner):
		var world_pos: Vector2 = get_viewport().get_canvas_transform().affine_inverse() * tap_pos
		var clamped_pos: Vector2 = _clamp_to_walkable_floor(world_pos)
		if _selected_partner.command_move_to(clamped_pos):
			_show_move_marker(clamped_pos)
		else:
			EventBus.toast_requested.emit("Yol kapalı. Makineyi taşıyabilirsin.", "info")

func _clamp_to_walkable_floor(world_pos: Vector2) -> Vector2:
	var room := GameState.partner_room(_selected_partner.char_id) if is_instance_valid(_selected_partner) else GameState.active_room
	return FloorPlan.nearest(world_pos,room)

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
		var pts := FloorPlan.patrol(cid)
		actor.setup(cid, load(sp_path), pts, Callable(cam, "is_dragging_or_recent"), i)
		actor.partner_tapped.connect(_on_partner_tapped)
		_partner_actors[cid] = actor
		_sync_partner_place(cid, GameState.partner_places.get(cid, "workshop"))

func _sync_partner_place(cid: String, place: String) -> void:
	var actor: PartnerActor = _partner_actors.get(cid)
	if not is_instance_valid(actor):
		return
	actor.visible = place == "workshop" and (GameState.facility_level==1 or GameState.partner_room(cid)==_active_room)
	actor.set_process(actor.visible)
	if not actor.visible and _selected_partner == actor:
		_deselect_partner()
		hud.hide_partner_bubble()

func _watch_sude() -> void:
	if GameState.partner_is_inside("sude"):
		return
	_pending_watch_sude = true
	hud.close_all_modals()
	if showing_besiktas_map:
		atlas.track_sude()
		_pending_watch_sude = false
		return
	EventBus.world_view_toggled.emit(true)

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

func _refresh_partner_patrols() -> void:
	for cid in _partner_actors:
		_sync_partner_place(cid,GameState.partner_places.get(cid,"workshop"))
		_partner_actors[cid].set_waypoints(FloorPlan.patrol(cid))

func floor_focus(room: String) -> Vector2:
	if FloorPlan.small(room): return FloorPlan.contact(FloorPlan.CENTERS[room])
	return ROOM_VIEW_CONFIG[room].focus_complex

func _clear_room_stations_and_workers() -> void:
	for c in room_stations_layer.get_children():
		c.queue_free()
	for c in workers_layer.get_children():
		c.queue_free()
	for c in room_stations_overlay.get_children():
		c.queue_free()
	_room_slot_entries.clear()
	_worker_entries.clear()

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
	var st_pos: Vector2 = floor_focus(_active_room)+Vector2(0,-204) if FloorPlan.small(_active_room) else cfg.get("station_pos", Vector2.ZERO)
	if _active_room == "compost_room":
		var b := _create_station_button(
			"Ekim için hazırla",
			&"GreenButton",
			TEX_WORKSHOP_ICO,
			Vector2(260.0, 50.0)
		)
		b.pressed.connect(func():
			if cam.is_dragging_or_recent():
				return
			hud.station.open("batch")
		)
		_room_slot_entries.append({"world_pos": st_pos, "button": b, "y_off": 0.0})

	elif _active_room == "packing_cold_room":
		var total_kg := GameState.storehouse.packable_kg()
		var pack_lbl := ("Hasadı paketle   •   %.1f kg" % total_kg).replace(".",",") if total_kg > 0 else "Hasadı paketle"
		var b := _create_station_button(pack_lbl, &"GreenButton", TEX_MARKET_ICO, Vector2(260.0, 50.0))
		b.pressed.connect(func():
			if cam.is_dragging_or_recent():
				return
			hud.station.open("pack")
		)
		_room_slot_entries.append({"world_pos": st_pos, "button": b, "y_off": 0.0})

	elif _active_room == "incubation_room":
		var b := _create_station_button("Kuluçka takibi",&"GreenButton",TEX_WORKSHOP_ICO,Vector2(260,50))
		b.pressed.connect(func():
			if not cam.is_dragging_or_recent(): hud.station.open("incubation"))
		_room_slot_entries.append({"world_pos":st_pos,"button":b,"y_off":0.0})
	elif _active_room == "spawn_lab_room":
		var sterile_txt := "Standart Steril"
		if GameState.has_method("get_lab_sterile_level_tr"):
			sterile_txt = String(GameState.call("get_lab_sterile_level_tr"))
		var b := _create_station_button(
			"Misel tezgâhı",
			&"ActiveTabButton",
			TEX_COMFORT_ICO,
			Vector2(260.0, 50.0)
		)
		b.pressed.connect(func():
			if cam.is_dragging_or_recent():
				return
			EventBus.toast_requested.emit("Laboratuvar ekipmanını bu odada kurabilirsin.", "info")
			EventBus.drawer_requested.emit("workshop")
		)
		_room_slot_entries.append({"world_pos": st_pos, "button": b, "y_off": 0.0})

	# 2. Odadaki İşe Alınmış İşçi Aktörleri (yalnızca piksel karakter sprite'ı, zeminde dev pankart yok)
	var workers: Array = _get_workers_for_room(_active_room)
	for wi in range(workers.size()):
		var wd: Dictionary = workers[wi]
		var is_auto: bool = bool(wd.get("auto", true))
		var wpos := FloorPlan.worker(_active_room,wi)
		var wroot := Node2D.new()
		wroot.name = wd.id
		wroot.position = Vector2(roundf(wpos.x), roundf(wpos.y))
		var sp := Sprite2D.new()
		sp.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		sp.texture = load(WORKER_ART % wd.id)
		sp.scale = Vector2.ONE * (0.6875 if FloorPlan.small(_active_room) else 0.5)
		sp.position = Vector2(0.0, -64.0 * sp.scale.y)
		sp.modulate = Color(0.92, 1.0, 0.90) if is_auto else Color(0.82, 0.82, 0.82)
		wroot.add_child(sp)
		workers_layer.add_child(wroot)
		var speak := Button.new()
		speak.flat = true
		speak.focus_mode = Control.FOCUS_NONE
		speak.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		speak.tooltip_text = GameState.get_worker_def(wd.id).first_name + " ile konuş"
		speak.pressed.connect(func():
			if not cam.is_dragging_or_recent(): AudioManager.worker_line(wd.id))
		room_stations_overlay.add_child(speak)
		var badge: Button
		var carry: Sprite2D
		if wd.id=="harvest_worker":
			carry = Sprite2D.new()
			carry.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			carry.scale = Vector2.ONE*0.38*sp.scale.x
			wroot.add_child(carry)
			badge = _create_station_button("Hüseyin  •  "+GameState.harvest_worker_status(),&"WoodButton",null,Vector2(148,48))
			badge.pressed.connect(func():
				if cam.is_dragging_or_recent(): return
				var job := GameState.harvest_worker_status()
				if job == "Poşet bekliyor": EventBus.station_requested.emit("batch","worker")
				elif job == "Depoda yer aç": hud.open_racks_modal("depot")
				elif job == "Kasayı aç": EventBus.cashbook_requested.emit(false)
				else: hud.open_racks_modal()
			)
		_worker_entries.append({"root":wroot,"sprite":sp,"badge":badge,"phase":float(wi)*1.4,
			"foot":wpos,"speak":speak,"carry":carry,"route":PackedVector2Array(),"dest":FloorPlan.worker_lane(_active_room,wpos)})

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
	var vis: bool = not showing_besiktas_map and machines.machine == "" and not hud.has_active_modal()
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
		if not is_instance_valid(wroot): continue
		var height := maxf(48,128*we.sprite.scale.y*xf.get_scale().y)
		we.speak.size = Vector2(maxf(48,height*0.60),height)
		we.speak.position = (xf*wroot.position-Vector2(we.speak.size.x/2,height)).round()
		if not is_instance_valid(badge): continue
		var spos: Vector2 = xf * wroot.position
		var bw: float = maxf(badge.size.x, badge.get_combined_minimum_size().x)
		var bh: float = maxf(badge.size.y, 36.0)
		var on_scr: bool = spos.x >= -bw * 0.4 and spos.x <= vp.x + bw * 0.4 and spos.y >= 40.0 and spos.y <= vp.y - 30.0
		badge.visible = on_scr
		if on_scr:
			var px: float = clampf(spos.x - bw * 0.5, 8.0, maxf(8.0, vp.x - bw - 8.0))
			var py: float = clampf(spos.y + 8.0, top_safe, maxf(top_safe, bot_safe - bh))
			badge.position = Vector2(roundf(px), roundf(py))
			for item in [hud.rooms_float_btn,hud.racks_float_btn,hud.map_float_btn,hud.depot_float_btn,hud.toast_banner]:
				if item.is_visible_in_tree() and item.get_global_rect().intersects(badge.get_global_rect()):
					badge.position.y = maxf(top_safe,roundf(spos.y-100*cam.zoom.y-bh))
					break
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
				clbl.text = ("Tamam   " if met else "Eksik   ") + String(c.get("label", ""))
				clbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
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
	up_btn.text = "Seviye Atlat"
	up_btn.pressed.connect(func():
		EventBus.drawer_requested.emit("workshop")
	)
	btn_row.add_child(up_btn)

	room_stations_overlay.add_child(card)
	_locked_preview_card = card
	_sync_room_overlay_positions()

func _get_facility_tint() -> Color:
	if showing_besiktas_map:
		return Color.WHITE
	var lv: int = clampi(GameState.facility_level, 1, 6)
	var atm: Dictionary = FACILITY_ATMOSPHERE.get(lv, FACILITY_ATMOSPHERE[1])
	return atm.get("tint", Color.WHITE)

func _get_active_room_tint() -> Color:
	var cfg: Dictionary = ROOM_VIEW_CONFIG.get(_active_room, ROOM_VIEW_CONFIG["fruiting_room"])
	return cfg.get("tint", Color.WHITE)

func _apply_time_tint(_period_id: String, animate: bool) -> void:
	# Atölye içinde ASLA gece/akşam kararması yapma; dış mekan atmosferi yalnızca Beşiktaş Haritasında!
	var target_col: Color
	if showing_besiktas_map:
		target_col = TINT_COLORS.get(GameState.street_period(), Color.WHITE)
	elif _previewing_locked:
		target_col = Color(1.0, 0.99, 0.96, 1.0)
	else:
		target_col = _get_facility_tint() * _get_active_room_tint()
	if _tint_tween and _tint_tween.is_valid():
		_tint_tween.kill()
	if not animate:
		world_tint.color = target_col
		return
	_tint_tween = create_tween()
	_tint_tween.tween_property(world_tint, "color", target_col, 0.65)

func _refresh_world_visuals() -> void:
	AudioManager.sync_rack_audio(_active_room,showing_besiktas_map)
	var focus_pt := Vector2.ZERO
	backdrop.visible = not showing_besiktas_map
	if showing_besiktas_map:
		cam.set_min_zoom_override(0.45)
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
			cam.set_min_zoom_override(0.0)
			world_bg.texture = tex_home
			world_bg.scale = HOME_BG_SCALE
			focus_pt = Vector2.ZERO
		elif FloorPlan.small(_active_room):
			cam.set_min_zoom_override(0.83)
			world_bg.texture = LOCATIONS[lv]
			world_bg.scale = Vector2.ONE*FloorPlan.SOLO_SCALE
			focus_pt = floor_focus(_active_room)
		else:
			cam.set_min_zoom_override(WorkshopCamera.COMPLEX_MIN_ZOOM)
			world_bg.texture = tex_complex
			world_bg.scale = COMPLEX_BG_SCALE
			var atm: Dictionary = FACILITY_ATMOSPHERE.get(lv, FACILITY_ATMOSPHERE[1])
			focus_pt = rcfg.get("focus_complex", atm.get("focus", Vector2.ZERO))
		racks_layer.visible = not _previewing_locked
		live_stock.configure(world_bg,world_bg.texture==tex_complex)
		workshop_overlay.visible = show_racks
		room_stations_layer.visible = not _previewing_locked
		room_stations_overlay.visible = true
		workers_layer.visible = not _previewing_locked
		actors_ysort.visible = not _previewing_locked
		besiktas_map.visible = false
		map_overlay.visible = false
	_apply_time_tint(GameState.get_time_period_id(), false)
	cam.reset_to_cover(focus_pt)
	if not showing_besiktas_map and GameState.facility_level>=2:
		cam._apply_zoom(1.32 if _active_room in ["compost_room","packing_cold_room"] else (0.94 if _active_room=="fruiting_room" else 1.08))
		cam.position = focus_pt
		cam.clamp_now()
		cam.reset_smoothing()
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
		var prev_workers: Dictionary = GameState.hired_workers.duplicate(true) if GameState.get("hired_workers") != null else {}
		GameState.facility_level = maxi(2, prev_lv)
		if GameState.get("hired_workers") != null:
			GameState.hired_workers["compost_master"] = {"hired": true, "auto": true, "room": "compost_room"}
		_active_room = "compost_room"
		hud.set_active_room_visual("compost_room")
		_refresh_world_visuals()
		_rebuild_room_stations_and_workers()
		await _wait_frames(8)
		_save_shot(out_dir, "16x9_room_compost.png")
		GameState.facility_level = prev_lv
		if GameState.get("hired_workers") != null:
			GameState.hired_workers = prev_workers
		_active_room = prev_room
		hud.set_active_room_visual(prev_room)
		_refresh_world_visuals()
		_rebuild_room_stations_and_workers()

		hud.open_racks_modal()
		await _wait_frames(8)
		_save_shot(out_dir, "16x9_racks.png")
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
