extends Node2D
class_name BesiktasMapLayer
## Faz 3-4: Beşiktaş 6 Bölge Sis Haritası + 20 Kavşak AStar2D Sokak Ağı & Sude Kurye + Kral Rıfkı Hal Kamyonu

const TEX_BESIKTAS_MAP := preload("res://assets/nano_banana_3/besiktas_harita_izometrik_2k.jpg")
const DEFAULT_MAP_SCALE := Vector2(0.66, 0.66)
const DEFAULT_MAP_SIZE := Vector2(1795.2, 1009.8)

const TEX_SUDE := preload("res://assets/nano_banana_3/sude_chibi_sprite_hd.png")
const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const TEX_HOME := preload("res://assets/ui/icons/icon_workshop_home.png")
const TEX_STAR := preload("res://assets/ui/icons/icon_star_filled.png")
const TEX_BASKET := preload("res://assets/ui/icons/icon_dock_market.png")
const TEX_CROWN := preload("res://assets/ui/icons/icon_crown_rifki.png")
const PATH_RIFKI_TRUCK := "res://assets/ui/kral_rifki_truck_pixel.png"

const FOG_LOCKED_DAY := Color(0.10, 0.08, 0.07, 0.76)
const FOG_LOCKED_NIGHT := Color(0.08, 0.09, 0.14, 0.62)
const FOG_UNLOCKED_GOLD := Color(1.0, 0.84, 0.34, 0.14)
const FOG_UNLOCKED_NIGHT := Color(1.0, 0.88, 0.45, 0.18)
const BORDER_LOCKED_COLOR := Color(0.58, 0.45, 0.30, 0.78)
const BORDER_LOCKED_NIGHT := Color(0.74, 0.64, 0.46, 0.82)
const BORDER_UNLOCKED_GOLD := Color(1.0, 0.84, 0.30, 0.88)
const BORDER_UNLOCKED_NIGHT := Color(1.0, 0.90, 0.44, 0.96)
const ROAD_UNLOCKED_DAY := Color(0.96, 0.86, 0.56, 0.78)
const ROAD_UNLOCKED_NIGHT := Color(1.0, 0.92, 0.62, 0.92)
const ROAD_LOCKED_COLOR := Color(0.45, 0.36, 0.28, 0.24)
const ROAD_LOCKED_NIGHT := Color(0.58, 0.52, 0.44, 0.34)
const ROUTE_ACTIVE_GOLD := Color(1.0, 0.86, 0.24, 0.98)
const ROUTE_ACTIVE_NIGHT := Color(1.0, 0.94, 0.40, 1.0)
const ROUTE_RETURN_GOLD := Color(0.98, 0.82, 0.38, 0.78)
const RIFKI_TRUCK_TARGET_WIDTH := 80.0
const SUDE_SALES_LINES := {
	"ihlamurdere": [
		"Ihlamurdere yokuşunu bu sepetle çıktım abi, bir çay + iki kilo anlaşalım!",
		"Abla taptaze sabah kesimi, halin buzhanede beklemiş mantarına benzemez!",
	],
	"koyici": [
		"Abi bu istiridyeyi tereyağında çevir, bütün Çarşı kokusuna gelir!",
		"Köyiçi esnafı kıymet bilir; bugün 2 kilo bırakıyorum, yarın 5 kilo yaz!",
		"Abi 'düşünelim' deme, iki sokak ötedeki lokanta hepsini kapatıyor!",
	],
	"akaretler": [
		"Şefim tadımlık şapka getirdim, menüye koymazsan yarın yine kapındayım!",
		"Akaretler'de gurme tabak bizden sorulur, bu kasayı kaçırma şefim!",
	],
	"meydan_iskele": [
		"Vapur düdüğü çalmadan kasaları teslim etmem lazım, sıcak sıcak taze hasat!",
		"İskele önü kalabalık, akşama kadar bir tek şapka kalmaz tezgahta!",
	],
	"ortakoy": [
		"Ortaköy sahilde kumpirin yanına gurme mantar yakışır, dene de gör!",
	],
	"fulya_hal": [
		"Kral Rıfkı kamyonu çekmeden taze kasayı içeri alalım, şefler bekliyor!",
		"Sude geldi, kasa geldi! Beşiktaş'ın en taze şapkaları kapında!",
	],
}
const SUDE_GENERAL_LINES: Array[String] = [
	"Kral Rıfkı kamyonu çekmeden taze kasayı içeri alalım, şefler bekliyor!",
	"Sude geldi, kasa geldi! Beşiktaş'ın en taze şapkaları kapında!",
	"Sabah kesimi şapkalar sepetimde; bir kilo deneyen ertesi gün beş istiyor!",
]

@onready var fog_root: Node2D = $FogPolygons
@onready var roads_root: Node2D = $RoadsLayer
@onready var nodes_root: Node2D = $NodesLayer
@onready var active_route_outline: Line2D = $ActiveRouteOutline
@onready var active_route_line: Line2D = $ActiveRouteLine
@onready var rifki_truck_root: Node2D = $RifkiTruckRoot
@onready var rifki_truck_sprite: Sprite2D = $RifkiTruckRoot/TruckSprite
@onready var courier_root: Node2D = $CourierRoot
@onready var courier_sprite: Sprite2D = $CourierRoot/CourierSprite
@onready var courier_basket: Sprite2D = $CourierRoot/BasketSprite
@onready var delivery_particles: CPUParticles2D = $CourierRoot/DeliveryParticles

var astar := AStar2D.new()
var astar_full := AStar2D.new()
var _map_size: Vector2 = DEFAULT_MAP_SIZE
var _node_positions: Dictionary = {} # node_id: int -> Vector2
var _node_districts: Dictionary = {} # node_id: int -> String
var _node_buildings: Dictionary = {} # node_id: int -> String
var _node_markers: Dictionary = {} # node_id: int -> Polygon2D
var _edges_data: Array = []
var _edge_lines: Array[Dictionary] = []
var _district_fog: Dictionary = {} # dist_id -> Polygon2D
var _district_borders: Dictionary = {} # dist_id -> Line2D
var _district_label_world: Dictionary = {} # dist_id -> Vector2
var _district_label_pct: Dictionary = {} # dist_id -> Vector2
var _district_pins: Dictionary = {} # dist_id -> Button
var _district_tweens: Dictionary = {} # dist_id -> Tween
var _ui_parent: Control = null
var _drag_guard: Callable = Callable()
var _current_period: String = "day"

# Kral Rıfkı Eski Hal Kamyonu (Şirket kurulmadan Node 16'da sakin park/rölanti; Şirket Sv.3+ sonrası aktif devriye)
var _truck_waypoints: Array[Vector2] = []
var _truck_wp_idx: int = 1
var _truck_wait: float = 1.8
var _truck_speed: float = 36.0
var _truck_loaded: bool = false
var _truck_home_pos: Vector2 = Vector2.ZERO

# Sude Kurye Durumu
var _courier_path: Array[Vector2] = []
var _courier_idx: int = 0
var _courier_node_id: int = 0
var _courier_speed: float = 142.0
var _courier_walk_t: float = 0.0
var _courier_returning: bool = false
var _courier_delivering: bool = false
var _courier_target_district: String = ""
var _courier_target_payout: int = 0
var _courier_label_text: String = ""
var _courier_idle_wait: float = 1.0
var _courier_tour_target_node: int = -1
var _courier_tag_panel: PanelContainer = null
var _courier_tag_label: Label = null
var _sude_bubble_panel: PanelContainer = null
var _sude_bubble_label: Label = null
var _sude_hit_btn: Button = null
var _sude_bubble_timer: float = 0.0
var _sude_bubble_tween: Tween = null
var _last_sude_line: String = ""
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_rng.randomize()
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_current_period = GameState.get_time_period_id()
	courier_sprite.texture = TEX_SUDE
	courier_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	courier_basket.texture = TEX_BASKET
	courier_basket.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	courier_basket.visible = false
	_load_rifki_truck_texture()
	EventBus.district_unlocked.connect(_on_district_unlocked)
	EventBus.courier_dispatched.connect(_on_courier_dispatched)
	EventBus.time_period_changed.connect(_on_time_period_changed)
	if EventBus.has_signal("world_view_toggled"):
		EventBus.world_view_toggled.connect(_on_world_view_toggled)
	if EventBus.has_signal("company_founded_changed"):
		EventBus.company_founded_changed.connect(_on_company_founded_changed)

func _exit_tree() -> void:
	_clear_overlay_ui()

func _is_company_founded() -> bool:
	var v: Variant = GameState.get("company_founded")
	return v != null and bool(v)

func _is_night_period() -> bool:
	return _current_period == "night"

func _on_time_period_changed(period_id: String, _label_tr: String) -> void:
	_current_period = period_id
	refresh_districts_state()
	if active_route_line != null and active_route_line.visible:
		if _courier_delivering:
			active_route_line.default_color = ROUTE_ACTIVE_NIGHT if _is_night_period() else ROUTE_ACTIVE_GOLD
		elif _courier_returning:
			active_route_line.default_color = ROUTE_RETURN_GOLD

func _on_world_view_toggled(is_besiktas_map: bool) -> void:
	if not is_besiktas_map:
		_hide_sude_sales_bubble(true)
		if is_instance_valid(_courier_tag_panel):
			_courier_tag_panel.visible = false
		if is_instance_valid(_sude_hit_btn):
			_sude_hit_btn.visible = false

func _on_company_founded_changed(_is_founded: bool) -> void:
	_sync_rifki_truck_mode()
	refresh_districts_state()

func _load_rifki_truck_texture() -> void:
	if rifki_truck_sprite == null or rifki_truck_root == null:
		return
	if ResourceLoader.exists(PATH_RIFKI_TRUCK):
		var tex: Texture2D = load(PATH_RIFKI_TRUCK) as Texture2D
		if tex != null:
			rifki_truck_sprite.texture = tex
			rifki_truck_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			var tw: float = maxf(1.0, tex.get_size().x)
			var sc: float = RIFKI_TRUCK_TARGET_WIDTH / tw
			rifki_truck_sprite.scale = Vector2(sc, sc)
			var th: float = tex.get_size().y * sc
			rifki_truck_sprite.position = Vector2(0.0, -roundf(th * 0.42))
			_truck_loaded = true
			rifki_truck_root.visible = true
			return
	_truck_loaded = false
	rifki_truck_root.visible = false

func get_default_map_world_size() -> Vector2:
	if TEX_BESIKTAS_MAP != null:
		return TEX_BESIKTAS_MAP.get_size() * DEFAULT_MAP_SCALE
	return DEFAULT_MAP_SIZE

func setup(map_world_size: Vector2, ui_parent: Control, drag_guard_cb: Callable = Callable()) -> void:
	if map_world_size.x > 1.0 and map_world_size.y > 1.0:
		_map_size = map_world_size
	else:
		_map_size = get_default_map_world_size()
	_ui_parent = ui_parent
	_drag_guard = drag_guard_cb
	_current_period = GameState.get_time_period_id()
	_build_map()

func focus_first_district_pin() -> void:
	if _district_pins.has("ihlamurdere") and is_instance_valid(_district_pins["ihlamurdere"]):
		var home_pin: Button = _district_pins["ihlamurdere"]
		if home_pin.visible:
			home_pin.grab_focus()
			return
	for pin in _district_pins.values():
		if is_instance_valid(pin) and pin.visible:
			pin.grab_focus()
			return

func is_courier_active() -> bool:
	return _courier_delivering or _courier_returning

func _pct_to_world(x_pct: float, y_pct: float) -> Vector2:
	return Vector2((x_pct / 100.0 - 0.5) * _map_size.x, (y_pct / 100.0 - 0.5) * _map_size.y)

func _clear_overlay_ui() -> void:
	for b in _district_pins.values():
		if is_instance_valid(b):
			b.queue_free()
	_district_pins.clear()
	if is_instance_valid(_courier_tag_panel):
		_courier_tag_panel.queue_free()
	_courier_tag_panel = null
	_courier_tag_label = null
	if _sude_bubble_tween != null and _sude_bubble_tween.is_valid():
		_sude_bubble_tween.kill()
	_sude_bubble_tween = null
	if is_instance_valid(_sude_bubble_panel):
		_sude_bubble_panel.queue_free()
	_sude_bubble_panel = null
	_sude_bubble_label = null
	if is_instance_valid(_sude_hit_btn):
		_sude_hit_btn.queue_free()
	_sude_hit_btn = null

func _build_map() -> void:
	for tw in _district_tweens.values():
		if tw != null and tw.is_valid():
			tw.kill()
	_district_tweens.clear()

	for c in fog_root.get_children():
		c.queue_free()
	for c in roads_root.get_children():
		c.queue_free()
	for c in nodes_root.get_children():
		c.queue_free()
	_clear_overlay_ui()

	_district_fog.clear()
	_district_borders.clear()
	_district_label_world.clear()
	_district_label_pct.clear()
	_node_positions.clear()
	_node_districts.clear()
	_node_buildings.clear()
	_node_markers.clear()
	_edge_lines.clear()
	astar.clear()
	astar_full.clear()

	# 1. 6 Beşiktaş Bölgesi Fog-of-War Poligonları & 48px Ekran-Uzayı Piksel Pinler
	var districts: Array = GameData.besiktas_db.get("besiktas_districts", [])
	var pin_ids: Array[String] = []
	for d in districts:
		var did: String = String(d.get("id", ""))
		var poly_pts := PackedVector2Array()
		for pt in d.get("polygon_pct", []):
			if typeof(pt) == TYPE_ARRAY and pt.size() >= 2:
				poly_pts.append(_pct_to_world(float(pt[0]), float(pt[1])))
		if poly_pts.size() < 3:
			continue

		var unlocked: bool = GameState.is_district_unlocked(did)

		var fog := Polygon2D.new()
		fog.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		fog.antialiased = false
		fog.polygon = poly_pts
		fog.color = _get_fog_color(unlocked)
		fog_root.add_child(fog)
		_district_fog[did] = fog

		var border := Line2D.new()
		border.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		border.antialiased = false
		border.closed = true
		border.joint_mode = Line2D.LINE_JOINT_SHARP
		border.points = poly_pts
		border.width = 3.0 if unlocked else 2.0
		border.default_color = _get_border_color(unlocked)
		fog_root.add_child(border)
		_district_borders[did] = border

		var lbl_pct: Array = d.get("label_pct", [50, 50])
		var pct_vec := Vector2(float(lbl_pct[0]), float(lbl_pct[1]))
		var lpos: Vector2 = _pct_to_world(pct_vec.x, pct_vec.y)
		_district_label_pct[did] = pct_vec
		_district_label_world[did] = lpos

		if _ui_parent != null:
			var pin := Button.new()
			pin.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			pin.custom_minimum_size = Vector2(148.0, 48.0)
			pin.focus_mode = Control.FOCUS_ALL
			pin.mouse_filter = Control.MOUSE_FILTER_STOP
			pin.pressed.connect(func(): _on_pin_pressed(did))
			_ui_parent.add_child(pin)
			_district_pins[did] = pin
			pin_ids.append(did)

	_wire_pin_focus_neighbors(pin_ids)

	# 2. 20 Sokak Kavşağı (0..19) & AStar2D Grafı
	var net: Dictionary = GameData.besiktas_db.get("besiktas_street_network", {})
	var nodes: Array = net.get("nodes", [])
	for n in nodes:
		var nid: int = int(n.get("id", 0))
		var npos: Vector2 = _pct_to_world(float(n.get("x_pct", 50.0)), float(n.get("y_pct", 50.0)))
		var ndist: String = String(n.get("district", "ihlamurdere"))
		var nbuilding: String = String(n.get("building", ""))
		_node_positions[nid] = npos
		_node_districts[nid] = ndist
		_node_buildings[nid] = nbuilding
		astar.add_point(nid, npos)
		astar_full.add_point(nid, npos)

		var is_home: bool = bool(n.get("is_home", false)) or nid == 0
		var is_special: bool = is_home or String(n.get("building", "")) != ""
		var marker := Polygon2D.new()
		marker.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		marker.antialiased = false
		var r: float = 9.0 if is_home else (7.5 if is_special else 4.5)
		marker.polygon = PackedVector2Array([
			Vector2(-r, -r * 0.5), Vector2(0, -r), Vector2(r, -r * 0.5),
			Vector2(r, r * 0.5), Vector2(0, r), Vector2(-r, r * 0.5)
		])
		marker.position = npos
		nodes_root.add_child(marker)
		_node_markers[nid] = marker

	_edges_data = net.get("edges", [])
	for e in _edges_data:
		if typeof(e) != TYPE_ARRAY or e.size() < 2:
			continue
		var a: int = int(e[0])
		var b: int = int(e[1])
		if astar.has_point(a) and astar.has_point(b):
			astar.connect_points(a, b, true)
			astar_full.connect_points(a, b, true)
			var ln := Line2D.new()
			ln.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			ln.antialiased = false
			ln.points = PackedVector2Array([_node_positions[a], _node_positions[b]])
			ln.width = 3.5
			ln.begin_cap_mode = Line2D.LINE_CAP_BOX
			ln.end_cap_mode = Line2D.LINE_CAP_BOX
			roads_root.add_child(ln)
			_edge_lines.append({"a": a, "b": b, "line": ln})

	# 3. Kral Rıfkı Eski Hal Kamyonu (Node 16 Fulya Toptan Hal civarı)
	_setup_rifki_truck_patrol()

	# 4. Sude Kurye Ekran-Uzayı Etiketi & Satış Konuşma Balonu (1.0x CanvasLayer, sıfır bulanıklık)
	if _ui_parent != null:
		_courier_tag_panel = PanelContainer.new()
		_courier_tag_panel.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		_courier_tag_panel.theme_type_variation = &"ParchmentCard"
		_courier_tag_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_courier_tag_panel.visible = false
		_courier_tag_label = Label.new()
		_courier_tag_label.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		_courier_tag_label.theme_type_variation = &"InkBoldLabel"
		_courier_tag_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_courier_tag_panel.add_child(_courier_tag_label)
		_ui_parent.add_child(_courier_tag_panel)

		_sude_bubble_panel = PanelContainer.new()
		_sude_bubble_panel.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		_sude_bubble_panel.theme_type_variation = &"ParchmentCard"
		_sude_bubble_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_sude_bubble_panel.custom_minimum_size = Vector2(220.0, 0.0)
		_sude_bubble_panel.visible = false
		_sude_bubble_label = Label.new()
		_sude_bubble_label.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		_sude_bubble_label.theme_type_variation = &"InkBoldLabel"
		_sude_bubble_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		_sude_bubble_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_sude_bubble_label.custom_minimum_size = Vector2(204.0, 0.0)
		_sude_bubble_panel.add_child(_sude_bubble_label)
		_ui_parent.add_child(_sude_bubble_panel)

		_sude_hit_btn = Button.new()
		_sude_hit_btn.flat = true
		_sude_hit_btn.focus_mode = Control.FOCUS_NONE
		_sude_hit_btn.mouse_filter = Control.MOUSE_FILTER_STOP
		_sude_hit_btn.custom_minimum_size = Vector2(56.0, 64.0)
		_sude_hit_btn.tooltip_text = "Sude ile konuş"
		_sude_hit_btn.pressed.connect(_on_sude_clicked)
		_ui_parent.add_child(_sude_hit_btn)

	# Sude'yi Evimiz (node 0) noktasına yerleştir
	_courier_node_id = 0
	if _node_positions.has(0):
		courier_root.position = _node_positions[0]

	refresh_districts_state()

func _setup_rifki_truck_patrol() -> void:
	_truck_waypoints.clear()
	if not _truck_loaded:
		_load_rifki_truck_texture()
	var n16: Vector2 = _node_positions.get(16, _pct_to_world(56.5, 31.5))
	var n17: Vector2 = _node_positions.get(17, _pct_to_world(69.2, 45.5))
	var n7: Vector2 = _node_positions.get(7, _pct_to_world(41.2, 44.5))
	_truck_home_pos = n16
	# Aktif rekabet rotası: Fulya Hal (16) -> Barbaros kavşağı yakını -> Köyiçi sınırı -> Fulya Hal (16)
	_truck_waypoints.append(n16)
	_truck_waypoints.append(n16.lerp(n17, 0.55))
	_truck_waypoints.append(n16.lerp(n7, 0.35))
	_truck_wp_idx = 1
	_truck_wait = 1.8
	if rifki_truck_root != null:
		rifki_truck_root.position = _truck_home_pos
		rifki_truck_root.visible = _truck_loaded
	_sync_rifki_truck_mode()

func _sync_rifki_truck_mode() -> void:
	if rifki_truck_root == null or not _truck_loaded:
		return
	var founded: bool = _is_company_founded()
	if not founded:
		# Sv.1-2: Sakin park/rölanti halinde Node 16 Fulya Hal başında bekler
		rifki_truck_root.position = _truck_home_pos
		if rifki_truck_sprite != null:
			rifki_truck_sprite.flip_h = false
		_truck_wp_idx = 1
		_truck_wait = 2.0
	else:
		# Sv.3+ Şirket Kurulunca: Aktif devriye & rekabet modu
		_truck_wait = minf(_truck_wait, 1.2)

func _get_fog_color(unlocked: bool) -> Color:
	if unlocked:
		return FOG_UNLOCKED_NIGHT if _is_night_period() else FOG_UNLOCKED_GOLD
	return FOG_LOCKED_NIGHT if _is_night_period() else FOG_LOCKED_DAY

func _get_border_color(unlocked: bool) -> Color:
	if unlocked:
		return BORDER_UNLOCKED_NIGHT if _is_night_period() else BORDER_UNLOCKED_GOLD
	return BORDER_LOCKED_NIGHT if _is_night_period() else BORDER_LOCKED_COLOR

func _wire_pin_focus_neighbors(pin_ids: Array[String]) -> void:
	var count: int = pin_ids.size()
	if count < 2:
		return
	for i in range(count):
		var cur_id: String = pin_ids[i]
		var pin: Button = _district_pins[cur_id]
		var prev_pin: Button = _district_pins[pin_ids[(i - 1 + count) % count]]
		var next_pin: Button = _district_pins[pin_ids[(i + 1) % count]]
		pin.focus_previous = prev_pin.get_path()
		pin.focus_next = next_pin.get_path()

		var left_id: String = _find_directional_pin(cur_id, pin_ids, Vector2.LEFT)
		var right_id: String = _find_directional_pin(cur_id, pin_ids, Vector2.RIGHT)
		var up_id: String = _find_directional_pin(cur_id, pin_ids, Vector2.UP)
		var down_id: String = _find_directional_pin(cur_id, pin_ids, Vector2.DOWN)

		pin.focus_neighbor_left = (_district_pins[left_id] if left_id != "" else prev_pin).get_path()
		pin.focus_neighbor_right = (_district_pins[right_id] if right_id != "" else next_pin).get_path()
		pin.focus_neighbor_top = (_district_pins[up_id] if up_id != "" else prev_pin).get_path()
		pin.focus_neighbor_bottom = (_district_pins[down_id] if down_id != "" else next_pin).get_path()

func _find_directional_pin(from_id: String, all_ids: Array[String], dir: Vector2) -> String:
	var origin: Vector2 = _district_label_pct.get(from_id, Vector2(50.0, 50.0))
	var best_id: String = ""
	var best_score: float = INF
	for cand_id in all_ids:
		if cand_id == from_id:
			continue
		var delta: Vector2 = _district_label_pct.get(cand_id, Vector2(50.0, 50.0)) - origin
		var along: float = delta.dot(dir)
		if along <= 2.0:
			continue
		var perp: float = absf(delta.cross(dir))
		var score: float = along + perp * 1.6
		if score < best_score:
			best_score = score
			best_id = cand_id
	return best_id

func refresh_districts_state() -> void:
	var night: bool = _is_night_period()
	# AStar2D kilitleri, sokak çizgileri, kavşak renkleri ve 48px pin plakaları
	for nid in _node_positions.keys():
		var dist_id: String = String(_node_districts.get(nid, "ihlamurdere"))
		var unlocked: bool = GameState.is_district_unlocked(dist_id) or nid == 0
		astar.set_point_disabled(nid, not unlocked)
		if _node_markers.has(nid):
			var m: Polygon2D = _node_markers[nid]
			if nid == 0:
				m.color = Color(0.36, 0.94, 0.34, 1.0) if night else Color(0.30, 0.86, 0.28, 1.0)
			elif unlocked:
				m.color = Color(1.0, 0.92, 0.46, 1.0) if night else Color(1.0, 0.86, 0.36, 0.96)
			else:
				m.color = Color(0.58, 0.52, 0.44, 0.52) if night else Color(0.45, 0.36, 0.28, 0.42)

	for ed in _edge_lines:
		var a: int = int(ed["a"])
		var b: int = int(ed["b"])
		var ln: Line2D = ed["line"]
		var both_open: bool = (not astar.is_point_disabled(a)) and (not astar.is_point_disabled(b))
		ln.width = 4.0 if (both_open and night) else (3.5 if both_open else 2.0)
		if both_open:
			ln.default_color = ROAD_UNLOCKED_NIGHT if night else ROAD_UNLOCKED_DAY
		else:
			ln.default_color = ROAD_LOCKED_NIGHT if night else ROAD_LOCKED_COLOR

	for d in GameData.besiktas_db.get("besiktas_districts", []):
		var did: String = String(d.get("id", ""))
		var unlocked: bool = GameState.is_district_unlocked(did)
		if _district_fog.has(did):
			var has_active_tw: bool = _district_tweens.has(did) and _district_tweens[did] != null and _district_tweens[did].is_valid() and _district_tweens[did].is_running()
			if not has_active_tw:
				var fog: Polygon2D = _district_fog[did]
				fog.color = _get_fog_color(unlocked)
		if _district_borders.has(did):
			var bd: Line2D = _district_borders[did]
			bd.width = 3.2 if (unlocked and night) else (3.0 if unlocked else 2.0)
			bd.default_color = _get_border_color(unlocked)
		if _district_pins.has(did):
			var pin: Button = _district_pins[did]
			var short_nm: String = _short_district_name(did, String(d.get("name", did)))
			if unlocked:
				if did == "ihlamurdere":
					pin.icon = TEX_HOME
					pin.theme_type_variation = &"ActiveTabButton"
				elif did == "fulya_hal":
					pin.icon = TEX_CROWN
					pin.theme_type_variation = &"WoodButton"
				else:
					pin.icon = TEX_STAR
					pin.theme_type_variation = &"ActiveTabButton"
				pin.text = short_nm
			else:
				var cost: int = int(d.get("unlock_cost_tl", 0))
				pin.icon = TEX_LOCK
				pin.text = short_nm + " (" + _short_tl(cost) + ")"
				pin.theme_type_variation = &"WoodButton"
			pin.reset_size()

	if rifki_truck_root != null and _truck_loaded:
		var hal_open: bool = GameState.is_district_unlocked("fulya_hal")
		var founded: bool = _is_company_founded()
		if hal_open or founded or night:
			rifki_truck_root.modulate = Color.WHITE
		else:
			rifki_truck_root.modulate = Color(0.88, 0.85, 0.82, 0.96)

func _on_district_unlocked(dist_id: String) -> void:
	if _district_tweens.has(dist_id) and _district_tweens[dist_id] != null and _district_tweens[dist_id].is_valid():
		_district_tweens[dist_id].kill()
	if _district_fog.has(dist_id):
		var fog: Polygon2D = _district_fog[dist_id]
		fog.color = _get_fog_color(false)
		var tw := create_tween()
		tw.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		tw.tween_property(fog, "color", _get_fog_color(true), 0.65)
		_district_tweens[dist_id] = tw
	refresh_districts_state()

func _on_pin_pressed(dist_id: String) -> void:
	if _drag_guard.is_valid() and bool(_drag_guard.call()):
		return
	EventBus.district_selected.emit(dist_id)

func get_street_path_ids(from_id: int, to_id: int) -> PackedInt64Array:
	if not astar.has_point(from_id) or not astar.has_point(to_id):
		return PackedInt64Array()
	var ids: PackedInt64Array = astar.get_id_path(from_id, to_id)
	if ids.is_empty():
		ids = astar_full.get_id_path(from_id, to_id)
	return ids

func dispatch_courier_to_district(dist_id: String, label_tr: String = "", payout_tl: int = 0, target_node_override: int = -1) -> PackedVector2Array:
	var target_node: int = target_node_override if (target_node_override > 0 and astar.has_point(target_node_override)) else GameState.get_district_center_node(dist_id)
	if not astar.has_point(target_node):
		target_node = 4 if astar.has_point(4) else 0

	var start_node: int = _find_nearest_unlocked_node(courier_root.position)
	if not _courier_delivering and start_node == target_node and target_node != 0 and _node_positions.has(0):
		start_node = 0
		courier_root.position = _node_positions[0]
		_courier_node_id = 0

	var pts: PackedVector2Array = astar.get_point_path(start_node, target_node)
	if pts.is_empty():
		pts = astar_full.get_point_path(start_node, target_node)
	if pts.is_empty():
		pts = PackedVector2Array([_node_positions.get(0, Vector2.ZERO), _node_positions.get(target_node, Vector2.ZERO)])

	_courier_path.clear()
	for p in pts:
		_courier_path.append(p)
	_courier_idx = 0
	_courier_delivering = true
	_courier_returning = false
	_courier_tour_target_node = -1
	_hide_sude_sales_bubble(true)
	_courier_target_district = dist_id
	_courier_target_payout = payout_tl
	var d_short: String = _short_district_name(dist_id, dist_id)
	_courier_label_text = label_tr if label_tr != "" else ("Sude -> " + d_short)
	courier_basket.visible = true
	var route_col: Color = ROUTE_ACTIVE_NIGHT if _is_night_period() else ROUTE_ACTIVE_GOLD
	_set_active_route(pts, route_col, true)
	if is_instance_valid(_courier_tag_label) and is_instance_valid(_courier_tag_panel):
		_courier_tag_label.text = _courier_label_text
		_courier_tag_panel.reset_size()
		_courier_tag_panel.visible = is_visible_in_tree()
	return pts

func _set_active_route(pts: PackedVector2Array, col: Color, show_route: bool) -> void:
	active_route_line.points = pts
	active_route_line.default_color = col
	active_route_line.visible = show_route and pts.size() >= 2
	if active_route_outline != null:
		active_route_outline.points = pts
		active_route_outline.visible = active_route_line.visible

func _on_courier_dispatched(dist_id: String, target_node: int, label_tr: String, payout_tl: int) -> void:
	dispatch_courier_to_district(dist_id, label_tr, payout_tl, target_node)

func _find_nearest_unlocked_node(pos: Vector2) -> int:
	var best_id: int = 0
	var best_d: float = INF
	for nid in _node_positions.keys():
		if astar.is_point_disabled(nid):
			continue
		var d: float = pos.distance_squared_to(_node_positions[nid])
		if d < best_d:
			best_d = d
			best_id = nid
	return best_id

func _process(delta: float) -> void:
	_sync_overlay_positions()
	if not is_visible_in_tree():
		if _sude_bubble_timer > 0.0 or (is_instance_valid(_sude_bubble_panel) and _sude_bubble_panel.visible):
			_hide_sude_sales_bubble(true)
		return
	if _sude_bubble_timer > 0.0:
		_sude_bubble_timer -= delta
		if _sude_bubble_timer <= 0.0:
			_hide_sude_sales_bubble(false)
	var dt: float = delta * maxf(0.5, GameState.game_speed)
	_step_rifki_truck(dt)

	if _courier_path.is_empty():
		_courier_idle_wait -= dt
		if _courier_idle_wait <= 0.0 and is_visible_in_tree():
			_pick_idle_street_stroll()
		return

	if _courier_idx >= _courier_path.size():
		_finish_courier_leg()
		return

	var target: Vector2 = _courier_path[_courier_idx]
	var diff: Vector2 = target - courier_root.position
	var dist: float = diff.length()
	var spd: float = _courier_speed if (_courier_delivering or _courier_returning) else 72.0
	if dist <= 5.0:
		courier_root.position = target
		_courier_node_id = _find_nearest_unlocked_node(target)
		_courier_idx += 1
		if _courier_idx >= _courier_path.size():
			_finish_courier_leg()
		return

	var step: float = minf(dist, spd * dt)
	var dir: Vector2 = diff / dist
	courier_root.position += dir * step
	if absf(dir.x) > 0.08:
		courier_sprite.flip_h = dir.x < 0.0
		courier_basket.position.x = -22.0 if courier_sprite.flip_h else 22.0
	_courier_walk_t += dt
	var bounce: float = absf(sin(_courier_walk_t * 11.0)) * 3.5
	courier_sprite.position = Vector2(0.0, -30.0 - bounce)
	courier_basket.position.y = -26.0 - bounce * 0.7

func _step_rifki_truck(dt: float) -> void:
	if not _truck_loaded or rifki_truck_root == null or not is_visible_in_tree():
		return
	if not _is_company_founded():
		# Şirket kurulmadan Kral Rıfkı Fulya Hal başında sakin park/rölanti halinde kalır
		if rifki_truck_root.position.distance_squared_to(_truck_home_pos) > 4.0:
			rifki_truck_root.position = _truck_home_pos
		if rifki_truck_sprite != null:
			rifki_truck_sprite.flip_h = false
		return
	if _truck_waypoints.size() < 2:
		return
	if _truck_wait > 0.0:
		_truck_wait -= dt
		return
	var target: Vector2 = _truck_waypoints[_truck_wp_idx]
	var diff: Vector2 = target - rifki_truck_root.position
	var dist: float = diff.length()
	if dist <= 3.0:
		rifki_truck_root.position = target
		_truck_wp_idx = (_truck_wp_idx + 1) % _truck_waypoints.size()
		_truck_wait = 2.2 if _truck_wp_idx == 1 else 1.4
		return
	var step: float = minf(dist, _truck_speed * dt)
	var dir: Vector2 = diff / dist
	rifki_truck_root.position += dir * step
	if absf(dir.x) > 0.05 and rifki_truck_sprite != null:
		rifki_truck_sprite.flip_h = dir.x < 0.0

func _finish_courier_leg() -> void:
	_courier_path.clear()
	_courier_idx = 0
	courier_sprite.position = Vector2(0.0, -30.0)
	courier_basket.position.y = -26.0

	if _courier_delivering:
		_courier_delivering = false
		_courier_returning = true
		courier_basket.visible = false
		delivery_particles.restart()
		delivery_particles.emitting = true
		EventBus.courier_arrived.emit(_courier_target_district, _courier_target_payout)
		if is_instance_valid(_courier_tag_label) and is_instance_valid(_courier_tag_panel):
			if _courier_target_payout > 0:
				_courier_tag_label.text = "Teslim! +" + _format_tl(_courier_target_payout)
			else:
				_courier_tag_label.text = "Tadım Tamam! Eve Dönüyor"
			_courier_tag_panel.reset_size()
		# Eve (node 0) dönüş rotası (AStar2D)
		var cur_nid: int = _find_nearest_unlocked_node(courier_root.position)
		var back_pts: PackedVector2Array = astar.get_point_path(cur_nid, 0)
		if back_pts.is_empty():
			back_pts = astar_full.get_point_path(cur_nid, 0)
		for p in back_pts:
			_courier_path.append(p)
		_set_active_route(back_pts, ROUTE_RETURN_GOLD, true)
	elif _courier_returning:
		_courier_returning = false
		_courier_node_id = 0
		_set_active_route(PackedVector2Array(), ROUTE_ACTIVE_GOLD, false)
		if is_instance_valid(_courier_tag_panel):
			_courier_tag_panel.visible = false
		_courier_idle_wait = 3.0
	else:
		_courier_idle_wait = 3.5
		var arrived_nid: int = _courier_tour_target_node if _courier_tour_target_node >= 0 else _find_nearest_unlocked_node(courier_root.position)
		_courier_node_id = arrived_nid
		_courier_tour_target_node = -1
		var dist_id: String = String(_node_districts.get(arrived_nid, "ihlamurdere"))
		_show_sude_sales_bubble(dist_id)

func _pick_idle_street_stroll() -> void:
	var from_id: int = _find_nearest_unlocked_node(courier_root.position)
	var shop_nodes: Array[int] = []
	var fallback_nodes: Array[int] = []
	for nid in _node_positions.keys():
		if astar.is_point_disabled(nid) or nid == from_id:
			continue
		fallback_nodes.append(nid)
		var bldg: String = String(_node_buildings.get(nid, ""))
		if bldg != "" or nid == 3 or nid == 8:
			shop_nodes.append(nid)
	var pool: Array[int] = shop_nodes if not shop_nodes.is_empty() else fallback_nodes
	if pool.is_empty():
		_courier_idle_wait = 3.0
		return
	var to_id: int = pool[_rng.randi_range(0, pool.size() - 1)]
	var pts: PackedVector2Array = astar.get_point_path(from_id, to_id)
	if pts.size() < 2:
		_courier_idle_wait = 2.0
		return
	_courier_tour_target_node = to_id
	_courier_path.clear()
	for p in pts:
		_courier_path.append(p)
	_courier_idx = 0
	courier_basket.visible = true
	_hide_sude_sales_bubble(false)

func _on_sude_clicked() -> void:
	if _drag_guard.is_valid() and bool(_drag_guard.call()):
		return
	if _courier_delivering or _courier_returning:
		return
	var nid: int = _find_nearest_unlocked_node(courier_root.position)
	var dist_id: String = String(_node_districts.get(nid, "ihlamurdere"))
	_show_sude_sales_bubble(dist_id)

func _pick_sales_line(dist_id: String) -> String:
	var pool: Array[String] = []
	for s in SUDE_SALES_LINES.get(dist_id, []):
		pool.append(String(s))
	if pool.is_empty():
		pool = SUDE_GENERAL_LINES.duplicate()
	else:
		# Arada genel komik esnaf replikleriyle çeşitlendir
		for g in SUDE_GENERAL_LINES:
			if _rng.randf() < 0.35:
				pool.append(g)
	if pool.size() > 1 and _last_sude_line != "":
		pool.erase(_last_sude_line)
	var chosen: String = pool[_rng.randi_range(0, pool.size() - 1)]
	_last_sude_line = chosen
	return chosen

func _show_sude_sales_bubble(dist_id: String) -> void:
	if not is_visible_in_tree() or _courier_delivering or _courier_returning:
		return
	if not is_instance_valid(_sude_bubble_panel) or not is_instance_valid(_sude_bubble_label):
		return
	if _sude_bubble_tween != null and _sude_bubble_tween.is_valid():
		_sude_bubble_tween.kill()
	_sude_bubble_label.text = _pick_sales_line(dist_id)
	var vp_x: float = get_viewport_rect().size.x
	var max_lbl_w: float = clampf(vp_x - 48.0, 180.0, 264.0)
	_sude_bubble_label.custom_minimum_size = Vector2(max_lbl_w, 0.0)
	_sude_bubble_panel.custom_minimum_size = Vector2(max_lbl_w + 16.0, 0.0)
	_sude_bubble_panel.reset_size()
	_sude_bubble_panel.modulate = Color(1.0, 1.0, 1.0, 1.0)
	_sude_bubble_panel.visible = true
	_sude_bubble_timer = 3.4
	_sync_overlay_positions()

func _hide_sude_sales_bubble(immediate: bool = false) -> void:
	_sude_bubble_timer = 0.0
	if _sude_bubble_tween != null and _sude_bubble_tween.is_valid():
		_sude_bubble_tween.kill()
		_sude_bubble_tween = null
	if not is_instance_valid(_sude_bubble_panel):
		return
	if immediate or not _sude_bubble_panel.visible:
		_sude_bubble_panel.visible = false
		_sude_bubble_panel.modulate = Color.WHITE
		return
	_sude_bubble_tween = create_tween()
	_sude_bubble_tween.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_sude_bubble_tween.tween_property(_sude_bubble_panel, "modulate:a", 0.0, 0.25)
	_sude_bubble_tween.tween_callback(func():
		if is_instance_valid(_sude_bubble_panel):
			_sude_bubble_panel.visible = false
			_sude_bubble_panel.modulate = Color.WHITE
	)

func _sync_overlay_positions() -> void:
	var vis: bool = is_visible_in_tree()
	var xf: Transform2D = get_viewport().get_canvas_transform()
	var vp: Vector2 = get_viewport_rect().size
	var portrait: bool = vp.y > vp.x
	var top_safe: float = 158.0 if portrait else 64.0
	var bottom_safe: float = 82.0 if portrait else 76.0
	var pin_rects: Array[Rect2] = []

	for did in _district_pins.keys():
		var pin: Button = _district_pins[did]
		if not is_instance_valid(pin):
			continue
		pin.visible = vis
		if not vis:
			continue
		var wpos: Vector2 = _district_label_world.get(did, Vector2.ZERO)
		var spos: Vector2 = xf * (global_position + wpos)
		var bw: float = maxf(pin.size.x, pin.get_combined_minimum_size().x)
		var bh: float = maxf(pin.size.y, 48.0)
		var on_screen: bool = spos.x >= -bw * 0.6 and spos.x <= vp.x + bw * 0.6 and spos.y >= -bh * 0.8 and spos.y <= vp.y + bh * 0.8
		pin.visible = on_screen
		if not on_screen:
			continue
		var px: float = clampf(spos.x - bw * 0.5, 8.0, maxf(8.0, vp.x - bw - 8.0))
		var py: float = clampf(spos.y - bh * 0.5, top_safe, maxf(top_safe, vp.y - bh - bottom_safe))
		var ppos := Vector2(roundf(px), roundf(py))
		pin.position = ppos
		pin_rects.append(Rect2(ppos, Vector2(bw, bh)))

	if is_instance_valid(_courier_tag_panel):
		var show_tag: bool = vis and (_courier_delivering or _courier_returning)
		_courier_tag_panel.visible = show_tag
		if show_tag:
			var cspos: Vector2 = xf * courier_root.global_position
			var tsz: Vector2 = _courier_tag_panel.get_combined_minimum_size()
			tsz.x = maxf(tsz.x, _courier_tag_panel.size.x)
			tsz.y = maxf(tsz.y, _courier_tag_panel.size.y)
			var tx: float = clampf(cspos.x - tsz.x * 0.5, 8.0, maxf(8.0, vp.x - tsz.x - 8.0))
			var ty: float = clampf(cspos.y - tsz.y - 54.0, top_safe, maxf(top_safe, vp.y - tsz.y - bottom_safe))
			var tag_rect := Rect2(Vector2(tx, ty), tsz)
			for pr in pin_rects:
				if tag_rect.intersects(pr.grow(4.0)):
					var below_y: float = pr.end.y + 8.0
					if below_y + tsz.y <= vp.y - bottom_safe:
						ty = below_y
					elif pr.position.y - tsz.y - 8.0 >= top_safe:
						ty = pr.position.y - tsz.y - 8.0
					tag_rect = Rect2(Vector2(tx, ty), tsz)
			_courier_tag_panel.position = Vector2(roundf(tx), roundf(ty))

	if is_instance_valid(_sude_hit_btn):
		var show_hit: bool = vis and not (_courier_delivering or _courier_returning)
		_sude_hit_btn.visible = show_hit
		if show_hit:
			var cspos2: Vector2 = xf * courier_root.global_position
			_sude_hit_btn.position = Vector2(roundf(cspos2.x - 28.0), roundf(cspos2.y - 54.0))

	if is_instance_valid(_sude_bubble_panel):
		var show_bubble: bool = vis and _sude_bubble_panel.visible and not (_courier_delivering or _courier_returning)
		if not show_bubble:
			if not vis or _courier_delivering or _courier_returning:
				_sude_bubble_panel.visible = false
		else:
			var cspos3: Vector2 = xf * courier_root.global_position
			var bsz: Vector2 = _sude_bubble_panel.get_combined_minimum_size()
			bsz.x = maxf(bsz.x, _sude_bubble_panel.size.x)
			bsz.y = maxf(bsz.y, _sude_bubble_panel.size.y)
			var bx: float = clampf(cspos3.x - bsz.x * 0.5, 8.0, maxf(8.0, vp.x - bsz.x - 8.0))
			var by: float = clampf(cspos3.y - bsz.y - 58.0, top_safe, maxf(top_safe, vp.y - bsz.y - bottom_safe))
			var b_rect := Rect2(Vector2(bx, by), bsz)
			for pr in pin_rects:
				if b_rect.intersects(pr.grow(4.0)):
					var below_y2: float = pr.end.y + 8.0
					if below_y2 + bsz.y <= vp.y - bottom_safe:
						by = below_y2
					elif pr.position.y - bsz.y - 8.0 >= top_safe:
						by = pr.position.y - bsz.y - 8.0
					b_rect = Rect2(Vector2(bx, by), bsz)
			_sude_bubble_panel.position = Vector2(roundf(bx), roundf(by))

func _short_district_name(did: String, full_name: String) -> String:
	match did:
		"ihlamurdere":
			return "Ihlamurdere"
		"koyici":
			return "Köyiçi Çarşı"
		"akaretler":
			return "Akaretler"
		"meydan_iskele":
			return "Meydan & İskele"
		"fulya_hal":
			return "Fulya Hal"
		"ortakoy":
			return "Ortaköy Rıhtım"
	return full_name

func _short_tl(val: int) -> String:
	if val >= 1000:
		var k: float = float(val) / 1000.0
		if absf(k - roundf(k)) < 0.05:
			return str(int(roundf(k))) + "K TL"
		return str(snappedf(k, 0.1)) + "K TL"
	return str(val) + " TL"

func _format_tl(val: int) -> String:
	var s := str(abs(val))
	var out := ""
	var cnt := 0
	for i in range(s.length() - 1, -1, -1):
		out = s[i] + out
		cnt += 1
		if cnt % 3 == 0 and i > 0:
			out = "." + out
	return out + " TL"
