extends Node2D
class_name BesiktasMapLayer
## Faz 3-4: Beşiktaş 6 Bölge Sis Haritası + 20 Kavşak AStar2D Sokak Ağı & Sude Kurye + Kral Rıfkı Hal Kamyonu

const TEX_BESIKTAS_MAP := preload("res://assets/nano_banana_3/besiktas_harita_izometrik_2k.jpg")
const DEFAULT_MAP_SCALE := Vector2(0.85, 0.85)
const DEFAULT_MAP_SIZE := Vector2(2176.0, 1224.0)

const TEX_SUDE := preload("res://assets/nano_banana_3/sude_chibi_sprite_hd.png")
const TEX_VAPUR := preload("res://assets/ui/besiktas_vapur_sprite.png")
const TEX_STEAM_PX := preload("res://assets/ui/fx/px_sparkle_gold.png")
const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const TEX_HOME := preload("res://assets/ui/icons/icon_workshop_home.png")
const TEX_STAR := preload("res://assets/ui/icons/icon_star_filled.png")
const TEX_BASKET := preload("res://assets/ui/icons/icon_dock_market.png")
const TEX_CROWN := preload("res://assets/ui/icons/icon_crown_rifki.png")
const TEX_COIN := preload("res://assets/ui/icons/icon_lira_coin.png")
const TEX_HARVEST := preload("res://assets/ui/icons/icon_act_harvest.png")
const TEX_MAP_ICON := preload("res://assets/ui/icons/icon_map_besiktas.png")
const PATH_RIFKI_TRUCK := "res://assets/ui/kral_rifki_truck_pixel.png"

const FOG_LOCKED_DAY := Color(0.08, 0.06, 0.05, 0.68)
const FOG_LOCKED_NIGHT := Color(0.06, 0.07, 0.11, 0.62)
const FOG_SHADER_CODE := """
shader_type canvas_item;
uniform vec2 region_centers[6];
uniform vec2 region_radii[6];
uniform float region_unlock[6];
uniform vec4 fog_color : source_color = vec4(0.08, 0.06, 0.05, 0.68);

float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float noise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	float a = hash21(i);
	float b = hash21(i + vec2(1.0, 0.0));
	float c = hash21(i + vec2(0.0, 1.0));
	float d = hash21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void fragment() {
	float clear = 0.0;
	for (int i = 0; i < 6; i++) {
		float u = clamp(region_unlock[i], 0.0, 1.0);
		if (u <= 0.001) continue;
		vec2 d = (UV - region_centers[i]) / max(region_radii[i], vec2(0.01));
		float dist = length(d);
		float edge = mix(0.05, 1.0, u);
		float mask = 1.0 - smoothstep(edge * 0.62, edge * 1.18, dist);
		clear = max(clear, mask * u);
	}
	float mist = noise2(UV * vec2(9.0, 6.0) + vec2(TIME * 0.025, -TIME * 0.015));
	float mist2 = noise2(UV * vec2(18.0, 12.0) - vec2(TIME * 0.018, TIME * 0.012));
	float tex = (mist * 0.65 + mist2 * 0.35);
	float alpha = fog_color.a * (1.0 - clear) * mix(0.86, 1.08, tex);
	vec3 col = fog_color.rgb + vec3(0.03, 0.025, 0.02) * (tex - 0.5);
	COLOR = vec4(col, clamp(alpha, 0.0, 0.82));
}
"""
const DISTRICT_FOG_ORDER: Array[String] = ["ihlamurdere", "koyici", "akaretler", "meydan_iskele", "fulya_hal", "ortakoy"]
const FOG_REGION_CENTERS := {
	"ihlamurdere": Vector2(0.19, 0.24),
	"fulya_hal": Vector2(0.52, 0.16),
	"koyici": Vector2(0.47, 0.50),
	"akaretler": Vector2(0.18, 0.72),
	"meydan_iskele": Vector2(0.61, 0.77),
	"ortakoy": Vector2(0.84, 0.45),
}
const DISTRICT_FOG_RADII := {
	"ihlamurdere": Vector2(0.24, 0.24),
	"koyici": Vector2(0.22, 0.23),
	"akaretler": Vector2(0.21, 0.25),
	"meydan_iskele": Vector2(0.22, 0.24),
	"fulya_hal": Vector2(0.21, 0.22),
	"ortakoy": Vector2(0.22, 0.34),
}
const DISTRICT_PIN_PCT := {
	"ihlamurdere": Vector2(10.5, 11.0),
	"fulya_hal": Vector2(52.0, 8.5),
	"koyici": Vector2(36.0, 34.0),
	"akaretler": Vector2(14.5, 86.5),
	"meydan_iskele": Vector2(55.5, 88.5),
	"ortakoy": Vector2(85.5, 25.0),
}
const MERCHANT_SPOTS := [
	{"dist": "ihlamurdere", "pct": Vector2(26.5, 31.0), "name": "Ihlamurdere Manavı", "fav": "Yaprak İstiridye", "icon": "harvest"},
	{"dist": "ihlamurdere", "pct": Vector2(29.8, 21.5), "name": "Raisa Hoca Serası", "fav": "Kırmızı Reishi & Aslan Yelesi", "icon": "home"},
	{"dist": "koyici", "pct": Vector2(41.5, 58.0), "name": "Balık Pazarı Tezgahı", "fav": "Pembe & Yaprak İstiridye", "icon": "basket"},
	{"dist": "koyici", "pct": Vector2(53.5, 47.0), "name": "Çarşı Lokantası", "fav": "Şitake & Kral İstiridye", "icon": "coin"},
	{"dist": "akaretler", "pct": Vector2(23.5, 74.5), "name": "Akaretler Bistro", "fav": "Aslan Yelesi & Şitake", "icon": "star"},
	{"dist": "meydan_iskele", "pct": Vector2(58.0, 71.5), "name": "İskele Kafe", "fav": "Altın İstiridye & Kestane", "icon": "map"},
	{"dist": "fulya_hal", "pct": Vector2(52.5, 22.0), "name": "Fulya Hal Deposu", "fav": "Toptan İstiridye Kasaları", "icon": "crown"},
	{"dist": "ortakoy", "pct": Vector2(81.5, 51.0), "name": "Ortaköy Şef Mutfağı", "fav": "Kordiseps & Gurme Şapka", "icon": "star"},
]
const ROUTE_ACTIVE_GOLD := Color(1.0, 0.86, 0.24, 0.98)
const ROUTE_ACTIVE_NIGHT := Color(1.0, 0.94, 0.40, 1.0)
const ROUTE_RETURN_GOLD := Color(0.98, 0.82, 0.38, 0.78)
const RIFKI_TRUCK_TARGET_WIDTH := 80.0
const SUDE_SALES_LINES := {
	"ihlamurdere": [
		"Ihlamurdere yokuşunu bu sepetle çıktım abi, bir çay + iki kilo anlaşalım!",
		"Abla taptaze sabah kesimi, halin buzhanede beklemiş mantarına benzemez!",
		"Ihlamur Kasrı önünden geçerken koku mahalleyi sardı, iki kasa ayırıyorum!",
	],
	"koyici": [
		"Abi bu istiridyeyi tereyağında çevir, bütün Çarşı kokusuna gelir!",
		"Köyiçi esnafı kıymet bilir; bugün 2 kilo bırakıyorum, yarın 5 kilo yaz!",
		"Abi 'düşünelim' deme, iki sokak ötedeki lokanta hepsini kapatıyor!",
		"Köyiçi esnafı sabah ilk beni bekliyor, taze kasa geldi mi diye!",
	],
	"akaretler": [
		"Şefim tadımlık şapka getirdim, menüye koymazsan yarın yine kapındayım!",
		"Akaretler'de gurme tabak bizden sorulur, bu kasayı kaçırma şefim!",
		"Şefim geçen haftaki şapkalar tabakta kalmamış, bugünkü hasat daha da iri!",
	],
	"meydan_iskele": [
		"Vapur düdüğü çalmadan kasaları teslim etmem lazım, sıcak sıcak taze hasat!",
		"İskele önü kalabalık, akşama kadar bir tek şapka kalmaz tezgahta!",
		"Vapurun simitçisi bile mantarlı tost yapmaya başladı, yetişemiyoruz!",
	],
	"ortakoy": [
		"Ortaköy sahilde kumpirin yanına gurme mantar yakışır, dene de gör!",
		"Boğaz esintisi altında taze şapka gibisi yok, şefim menüye yaz!",
	],
	"fulya_hal": [
		"Kral Rıfkı kamyonu çekmeden taze kasayı içeri alalım, şefler bekliyor!",
		"Haldeki kasalar soğukta bekler, bizimki sabahtan mis gibi sepetle gelir!",
	],
}
const SUDE_GENERAL_LINES: Array[String] = [
	"Sude geldi, kasa geldi! Beşiktaş'ın en taze şapkaları kapında!",
	"Sabah kesimi şapkalar sepetimde; bir kilo deneyen ertesi gün beş istiyor!",
	"Abi bir çay koy, iki kilo taze istiridyeyi de tezgaha bırakayım!",
	"Beşiktaş'ın kedileri bile sepetin peşinden geliyor, koku şahane!",
	"Abla akşam yemeğine tereyağlı istiridye kavurma yap, bütün apartman kapına dizilir!",
	"Martılar vapurdan simit kapıyor, biz Beşiktaş'tan sipariş kapıyoruz!",
	"Abi 'yarın bakarız' diyen dükkan ertesi gün iki katı istiyor, benden söylemesi!",
	"Güneş açtı, Beşiktaş sokakları şenlendi; taze hasat kapıda!",
	"Yağmur yağsa da sepetin üstü kapalı, mantarlarımız kuru ve diri!",
	"¡Hola amigo! ¿Quieres setas frescas? ...Pardon abi, sizi İspanyol turist sandım! Taze istiridye ister misiniz?",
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
var _node_names: Dictionary = {} # node_id: int -> String
var _node_markers: Dictionary = {} # node_id: int -> Polygon2D
var _edges_data: Array = []
var _edge_lines: Array[Dictionary] = []
var _fog_overlay: ColorRect = null
var _fog_material: ShaderMaterial = null
var _fog_unlock_values: Array[float] = [1.0, 0.0, 0.0, 0.0, 0.0, 0.0]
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

# Boğaz Şehir Hatları Vapuru
var _vapur_root: Node2D = null
var _vapur_sprite: Sprite2D = null
var _vapur_steam: CPUParticles2D = null
var _vapur_waypoints: Array[Vector2] = []
var _vapur_wp_idx: int = 1
var _vapur_dir: int = 1
var _vapur_wait: float = 2.0
var _vapur_t: float = 0.0
var _merchant_btns: Array[Dictionary] = []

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
var _tour_mode: bool = false
var _tour_stops_remaining: int = 0
var _tour_visited_nodes: Array[int] = []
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
	if EventBus.has_signal("sude_tour_started"):
		EventBus.sude_tour_started.connect(_on_sude_tour_started)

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
	for m in _merchant_btns:
		var mb: Variant = m.get("btn")
		if is_instance_valid(mb):
			(mb as Control).queue_free()
	_merchant_btns.clear()
	if is_instance_valid(_vapur_root):
		_vapur_root.queue_free()
	_vapur_root = null
	_vapur_sprite = null
	_vapur_steam = null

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

	_fog_overlay = null
	_fog_material = null
	_district_label_world.clear()
	_district_label_pct.clear()
	_node_positions.clear()
	_node_districts.clear()
	_node_buildings.clear()
	_node_names.clear()
	_node_markers.clear()
	_edge_lines.clear()
	astar.clear()
	astar_full.clear()

	# 1. Tek Parça Çatlaksız Atmosferik Sis (ShaderMaterial) & 48px Ekran-Uzayı Piksel Pinler
	var districts: Array = GameData.besiktas_db.get("besiktas_districts", [])
	var pin_ids: Array[String] = []
	var centers: Array[Vector2] = []
	var radii: Array[Vector2] = []
	_fog_unlock_values = []
	var dist_by_id: Dictionary = {}
	for d in districts:
		var did: String = String(d.get("id", ""))
		if did == "":
			continue
		dist_by_id[did] = d
		var lbl_pct: Array = d.get("label_pct", [50, 50])
		var pct_vec: Vector2 = DISTRICT_PIN_PCT.get(did, Vector2(float(lbl_pct[0]), float(lbl_pct[1])))
		var lpos: Vector2 = _pct_to_world(pct_vec.x, pct_vec.y)
		_district_label_pct[did] = pct_vec
		_district_label_world[did] = lpos

		if _ui_parent != null:
			var pin := Button.new()
			pin.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			pin.custom_minimum_size = Vector2(0.0, 28.0)
			pin.add_theme_font_size_override("font_size", 15)
			pin.add_theme_constant_override("h_separation", 4)
			pin.focus_mode = Control.FOCUS_ALL
			pin.mouse_filter = Control.MOUSE_FILTER_STOP
			pin.pressed.connect(func(): _on_pin_pressed(did))
			_ui_parent.add_child(pin)
			_district_pins[did] = pin
			pin_ids.append(did)

	for did in DISTRICT_FOG_ORDER:
		var d_info: Dictionary = dist_by_id.get(did, {})
		var lbl_pct: Array = d_info.get("label_pct", [50, 50])
		var fog_uv: Vector2 = FOG_REGION_CENTERS.get(did, Vector2(float(lbl_pct[0]) / 100.0, float(lbl_pct[1]) / 100.0))
		centers.append(fog_uv)
		radii.append(DISTRICT_FOG_RADII.get(did, Vector2(0.22, 0.24)))
		_fog_unlock_values.append(1.0 if GameState.is_district_unlocked(did) else 0.0)

	var fog_shader := Shader.new()
	fog_shader.code = FOG_SHADER_CODE
	_fog_material = ShaderMaterial.new()
	_fog_material.shader = fog_shader
	_fog_material.set_shader_parameter("region_centers", centers)
	_fog_material.set_shader_parameter("region_radii", radii)
	_fog_material.set_shader_parameter("region_unlock", _fog_unlock_values)
	_fog_material.set_shader_parameter("fog_color", FOG_LOCKED_NIGHT if _is_night_period() else FOG_LOCKED_DAY)

	_fog_overlay = ColorRect.new()
	_fog_overlay.position = -_map_size * 0.5
	_fog_overlay.size = _map_size
	_fog_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_fog_overlay.material = _fog_material
	fog_root.add_child(_fog_overlay)

	_wire_pin_focus_neighbors(pin_ids)

	# 2. 20 Sokak Kavşağı (0..19) & AStar2D Grafı (görünmez yön bulma ağı — sıfır kılavuz çizgisi/noktası)
	var net: Dictionary = GameData.besiktas_db.get("besiktas_street_network", {})
	var nodes: Array = net.get("nodes", [])
	for n in nodes:
		var nid: int = int(n.get("id", 0))
		var npos: Vector2 = _pct_to_world(float(n.get("x_pct", 50.0)), float(n.get("y_pct", 50.0)))
		var ndist: String = String(n.get("district", "ihlamurdere"))
		var nbuilding: String = String(n.get("building", ""))
		var nname: String = String(n.get("name", ""))
		_node_positions[nid] = npos
		_node_districts[nid] = ndist
		_node_buildings[nid] = nbuilding
		_node_names[nid] = nname
		astar.add_point(nid, npos)
		astar_full.add_point(nid, npos)

	_edges_data = net.get("edges", [])
	for e in _edges_data:
		if typeof(e) != TYPE_ARRAY or e.size() < 2:
			continue
		var a: int = int(e[0])
		var b: int = int(e[1])
		if astar.has_point(a) and astar.has_point(b):
			astar.connect_points(a, b, true)
			astar_full.connect_points(a, b, true)

	# 3. Kral Rıfkı Eski Hal Kamyonu & Boğaz Şehir Hatları Vapuru & Esnaf İkonları
	_setup_rifki_truck_patrol()
	_setup_vapur()
	_setup_merchant_icons()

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
		_sude_bubble_panel.custom_minimum_size = Vector2(180.0, 0.0)
		_sude_bubble_panel.visible = false
		var bubble_pad := MarginContainer.new()
		bubble_pad.mouse_filter = Control.MOUSE_FILTER_IGNORE
		bubble_pad.add_theme_constant_override("margin_left", 8)
		bubble_pad.add_theme_constant_override("margin_right", 8)
		bubble_pad.add_theme_constant_override("margin_top", 6)
		bubble_pad.add_theme_constant_override("margin_bottom", 6)
		_sude_bubble_label = Label.new()
		_sude_bubble_label.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		_sude_bubble_label.theme_type_variation = &"InkBoldLabel"
		_sude_bubble_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		_sude_bubble_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		_sude_bubble_label.custom_minimum_size = Vector2(164.0, 0.0)
		bubble_pad.add_child(_sude_bubble_label)
		_sude_bubble_panel.add_child(bubble_pad)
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

func _setup_vapur() -> void:
	_vapur_waypoints.clear()
	_vapur_waypoints.append(_pct_to_world(73.5, 81.0)) # Beşiktaş İskelesi açıkları
	_vapur_waypoints.append(_pct_to_world(83.5, 76.0)) # Açık Boğaz suları
	_vapur_waypoints.append(_pct_to_world(91.5, 63.0)) # Ortaköy sahili
	_vapur_waypoints.append(_pct_to_world(95.5, 36.0)) # Boğaz Köprüsü altı
	_vapur_wp_idx = 1
	_vapur_dir = 1
	_vapur_wait = 2.0
	_vapur_t = 0.0

	_vapur_root = Node2D.new()
	_vapur_root.name = "BosphorusVapurRoot"
	_vapur_root.z_index = 9
	_vapur_root.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_vapur_root.position = _vapur_waypoints[0]
	add_child(_vapur_root)

	_vapur_sprite = Sprite2D.new()
	_vapur_sprite.texture = TEX_VAPUR
	_vapur_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_vapur_sprite.scale = Vector2(0.55, 0.55)
	_vapur_sprite.position = Vector2(0.0, -24.0)
	_vapur_root.add_child(_vapur_sprite)

	_vapur_steam = CPUParticles2D.new()
	_vapur_steam.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_vapur_steam.texture = TEX_STEAM_PX
	_vapur_steam.position = Vector2(-4.0, -52.0)
	_vapur_steam.amount = 3
	_vapur_steam.lifetime = 1.4
	_vapur_steam.direction = Vector2(-0.2, -1.0)
	_vapur_steam.spread = 18.0
	_vapur_steam.gravity = Vector2(0.0, -14.0)
	_vapur_steam.initial_velocity_min = 12.0
	_vapur_steam.initial_velocity_max = 20.0
	_vapur_steam.scale_amount_min = 0.7
	_vapur_steam.scale_amount_max = 1.2
	_vapur_steam.color = Color(0.95, 0.94, 0.90, 0.65)
	_vapur_root.add_child(_vapur_steam)

func _setup_merchant_icons() -> void:
	if _ui_parent == null:
		return
	for spot in MERCHANT_SPOTS:
		var btn := Button.new()
		btn.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		btn.custom_minimum_size = Vector2(30.0, 30.0)
		btn.theme_type_variation = &"WoodButton"
		btn.focus_mode = Control.FOCUS_NONE
		btn.mouse_filter = Control.MOUSE_FILTER_STOP
		var ic_key: String = String(spot.get("icon", "basket"))
		match ic_key:
			"harvest":
				btn.icon = TEX_HARVEST
			"home":
				btn.icon = TEX_HOME
			"coin":
				btn.icon = TEX_COIN
			"star":
				btn.icon = TEX_STAR
			"map":
				btn.icon = TEX_MAP_ICON
			"crown":
				btn.icon = TEX_CROWN
			_:
				btn.icon = TEX_BASKET
		btn.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
		btn.expand_icon = false
		var s_name: String = String(spot.get("name", "Esnaf"))
		var s_fav: String = String(spot.get("fav", "İstiridye"))
		btn.tooltip_text = s_name + " (" + s_fav + ")"
		btn.pressed.connect(func():
			if _drag_guard.is_valid() and bool(_drag_guard.call()):
				return
			EventBus.toast_requested.emit(s_name + " • Favori: " + s_fav, "info")
		)
		_ui_parent.add_child(btn)
		var pct: Vector2 = spot.get("pct", Vector2(50, 50))
		_merchant_btns.append({
			"btn": btn,
			"dist": String(spot.get("dist", "ihlamurdere")),
			"world": _pct_to_world(pct.x, pct.y),
		})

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
	# AStar2D kilitleri & 48px pin plakaları
	for nid in _node_positions.keys():
		var dist_id: String = String(_node_districts.get(nid, "ihlamurdere"))
		var unlocked: bool = GameState.is_district_unlocked(dist_id) or nid == 0
		astar.set_point_disabled(nid, not unlocked)

	if _fog_material != null and _fog_unlock_values.size() == DISTRICT_FOG_ORDER.size():
		for i in range(DISTRICT_FOG_ORDER.size()):
			var did_fog: String = DISTRICT_FOG_ORDER[i]
			var has_active_tw: bool = _district_tweens.has(did_fog) and _district_tweens[did_fog] != null and _district_tweens[did_fog].is_valid() and _district_tweens[did_fog].is_running()
			if not has_active_tw:
				_fog_unlock_values[i] = 1.0 if GameState.is_district_unlocked(did_fog) else 0.0
		_fog_material.set_shader_parameter("region_unlock", _fog_unlock_values)
		_fog_material.set_shader_parameter("fog_color", FOG_LOCKED_NIGHT if night else FOG_LOCKED_DAY)

	for d in GameData.besiktas_db.get("besiktas_districts", []):
		var did: String = String(d.get("id", ""))
		var unlocked: bool = GameState.is_district_unlocked(did)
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
	var idx: int = DISTRICT_FOG_ORDER.find(dist_id)
	if idx >= 0 and _fog_material != null and idx < _fog_unlock_values.size():
		var start_val: float = _fog_unlock_values[idx]
		var tw := create_tween()
		tw.set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		tw.tween_method(func(val: float):
			_fog_unlock_values[idx] = val
			if _fog_material != null:
				_fog_material.set_shader_parameter("region_unlock", _fog_unlock_values)
		, start_val, 1.0, 0.85)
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

func _set_active_route(_pts: PackedVector2Array, _col: Color, _show_route: bool) -> void:
	active_route_line.visible = false
	if active_route_outline != null:
		active_route_outline.visible = false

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
	_step_vapur(dt)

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

func _step_vapur(dt: float) -> void:
	if _vapur_root == null or _vapur_sprite == null or _vapur_waypoints.size() < 2:
		return
	_vapur_t += dt
	var bob_y: float = sin(_vapur_t * 2.6) * 2.5
	_vapur_sprite.position.y = -24.0 + bob_y
	_vapur_sprite.rotation = sin(_vapur_t * 1.9) * 0.025
	if _vapur_wait > 0.0:
		_vapur_wait -= dt
		return
	var target: Vector2 = _vapur_waypoints[_vapur_wp_idx]
	var diff: Vector2 = target - _vapur_root.position
	var dist: float = diff.length()
	if dist <= 4.0:
		_vapur_root.position = target
		if _vapur_wp_idx == 0:
			_vapur_wait = 2.5
			_vapur_dir = 1
		elif _vapur_wp_idx == _vapur_waypoints.size() - 1:
			_vapur_wait = 1.0
			_vapur_dir = -1
		_vapur_wp_idx = clampi(_vapur_wp_idx + _vapur_dir, 0, _vapur_waypoints.size() - 1)
		return
	var step: float = minf(dist, 48.0 * dt)
	var dir: Vector2 = diff / dist
	_vapur_root.position += dir * step
	if absf(dir.x) > 0.05:
		_vapur_sprite.flip_h = dir.x < 0.0
		if _vapur_steam != null:
			_vapur_steam.position.x = 4.0 if _vapur_sprite.flip_h else -4.0

func _on_sude_tour_started(_total_kg: float, _expected_tl: int) -> void:
	_tour_mode = true
	_tour_stops_remaining = 3
	_tour_visited_nodes.clear()
	_courier_idle_wait = 0.1
	if not _courier_delivering and not _courier_returning:
		_pick_idle_street_stroll()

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
		var arrived_nid: int = _courier_tour_target_node if _courier_tour_target_node >= 0 else _find_nearest_unlocked_node(courier_root.position)
		_courier_node_id = arrived_nid
		_courier_tour_target_node = -1
		var dist_id: String = String(_node_districts.get(arrived_nid, "ihlamurdere"))
		var earned_tl: int = 0
		if _tour_mode and _tour_stops_remaining > 0:
			var shop_name: String = String(_node_names.get(arrived_nid, _short_district_name(dist_id, "Beşiktaş Esnafı")))
			if GameState.has_method("complete_sude_tour_stop"):
				earned_tl = int(GameState.complete_sude_tour_stop(shop_name))
			_tour_stops_remaining -= 1
			if _tour_stops_remaining <= 0:
				_tour_mode = false
			_courier_idle_wait = 4.5
		else:
			_courier_idle_wait = 6.5
		_show_sude_sales_bubble(dist_id, earned_tl)

func _pick_idle_street_stroll() -> void:
	var from_id: int = _find_nearest_unlocked_node(courier_root.position)
	var shop_nodes: Array[int] = []
	var fallback_nodes: Array[int] = []
	for nid in _node_positions.keys():
		if astar.is_point_disabled(nid) or nid == from_id:
			continue
		if _tour_mode and _tour_visited_nodes.has(nid):
			continue
		fallback_nodes.append(nid)
		var bldg: String = String(_node_buildings.get(nid, ""))
		if bldg != "" or nid == 3 or nid == 8:
			shop_nodes.append(nid)
	var pool: Array[int] = shop_nodes if not shop_nodes.is_empty() else fallback_nodes
	if pool.is_empty() and _tour_mode:
		_tour_visited_nodes.clear()
		for nid in _node_positions.keys():
			if not astar.is_point_disabled(nid) and nid != from_id:
				pool.append(nid)
	if pool.is_empty():
		_courier_idle_wait = 3.0
		return
	var to_id: int = pool[_rng.randi_range(0, pool.size() - 1)]
	if _tour_mode:
		_tour_visited_nodes.append(to_id)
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

func _show_sude_sales_bubble(dist_id: String, earned_tl: int = 0) -> void:
	if not is_visible_in_tree() or _courier_delivering or _courier_returning:
		return
	if not is_instance_valid(_sude_bubble_panel) or not is_instance_valid(_sude_bubble_label):
		return
	if _sude_bubble_tween != null and _sude_bubble_tween.is_valid():
		_sude_bubble_tween.kill()
	var quote: String = _pick_sales_line(dist_id)
	if earned_tl > 0:
		quote += "\n(+" + _format_tl(earned_tl) + " Satış!)"
	_sude_bubble_label.text = quote
	var vp_x: float = get_viewport_rect().size.x
	var max_panel_w: float = clampf(vp_x - 36.0, 180.0, 235.0)
	var max_lbl_w: float = max_panel_w - 24.0
	_sude_bubble_label.custom_minimum_size = Vector2(max_lbl_w, 0.0)
	_sude_bubble_panel.custom_minimum_size = Vector2(180.0, 0.0)
	_sude_bubble_panel.size = Vector2(max_panel_w, 0.0)
	_sude_bubble_panel.reset_size()
	_sude_bubble_panel.modulate = Color(1.0, 1.0, 1.0, 1.0)
	_sude_bubble_panel.visible = true
	_sude_bubble_timer = clampf(4.8 + float(quote.length()) * 0.045, 6.0, 8.2)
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
		var bh: float = maxf(pin.size.y, 28.0)
		var on_screen: bool = spos.x >= -bw * 0.6 and spos.x <= vp.x + bw * 0.6 and spos.y >= -bh * 0.8 and spos.y <= vp.y + bh * 0.8
		pin.visible = on_screen
		if not on_screen:
			continue
		var px: float = clampf(spos.x - bw * 0.5, 8.0, maxf(8.0, vp.x - bw - 8.0))
		var py: float = clampf(spos.y - bh * 0.5, top_safe, maxf(top_safe, vp.y - bh - bottom_safe))
		var ppos := Vector2(roundf(px), roundf(py))
		pin.position = ppos
		pin_rects.append(Rect2(ppos, Vector2(bw, bh)))

	for m in _merchant_btns:
		var mb: Button = m.get("btn") as Button
		if not is_instance_valid(mb):
			continue
		var dist_open: bool = GameState.is_district_unlocked(String(m.get("dist", "ihlamurdere")))
		if not vis or not dist_open:
			mb.visible = false
			continue
		var mspos: Vector2 = xf * (global_position + (m.get("world", Vector2.ZERO) as Vector2))
		var m_on: bool = mspos.x >= -24.0 and mspos.x <= vp.x + 24.0 and mspos.y >= top_safe - 12.0 and mspos.y <= vp.y - bottom_safe + 12.0
		mb.visible = m_on
		if m_on:
			mb.position = Vector2(roundf(mspos.x - 15.0), roundf(mspos.y - 15.0))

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
			bsz.x = clampf(maxf(bsz.x, _sude_bubble_panel.size.x), 180.0, 235.0)
			bsz.y = maxf(bsz.y, _sude_bubble_panel.size.y)
			var head_top_y: float = cspos3.y - 72.0
			var bx: float = clampf(cspos3.x - bsz.x * 0.5, 8.0, maxf(8.0, vp.x - bsz.x - 8.0))
			var by: float = head_top_y - bsz.y - 12.0
			if by < top_safe:
				# Sude haritanın üstüne yakınsa yüzüne indirme; sağına veya soluna yerleştir
				var right_x: float = cspos3.x + 38.0
				var left_x: float = cspos3.x - bsz.x - 38.0
				if right_x + bsz.x <= vp.x - 8.0:
					bx = right_x
				else:
					bx = maxf(8.0, left_x)
				by = clampf(cspos3.y - bsz.y * 0.75, top_safe, maxf(top_safe, vp.y - bsz.y - bottom_safe))
			var sude_face_rect := Rect2(cspos3.x - 30.0, cspos3.y - 74.0, 60.0, 78.0)
			var b_rect := Rect2(Vector2(bx, by), bsz)
			for pr in pin_rects:
				if b_rect.intersects(pr.grow(4.0)):
					var cand_above: float = pr.position.y - bsz.y - 8.0
					var cand_below: float = pr.end.y + 8.0
					if cand_above >= top_safe and not Rect2(Vector2(bx, cand_above), bsz).intersects(sude_face_rect):
						by = cand_above
					elif cand_below + bsz.y <= vp.y - bottom_safe and not Rect2(Vector2(bx, cand_below), bsz).intersects(sude_face_rect):
						by = cand_below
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
