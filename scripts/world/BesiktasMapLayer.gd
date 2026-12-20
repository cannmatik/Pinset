extends Node2D
class_name BesiktasMapLayer
## Faz 3-4: Beşiktaş 6 Bölge Sis Haritası + 70 Durak AStar2D Sokak Ağı & Sude Kurye + Kral Rıfkı Hal Kamyonu

const TEX_BESIKTAS_MAP := preload("res://assets/map/besiktas.png")
const DEFAULT_MAP_SCALE := Vector2(1.2, 1.2)
const DEFAULT_MAP_SIZE := Vector2(2006.4, 1129.2)

const TEX_SUDE := preload("res://assets/nano_banana_3/sude_chibi_sprite_hd.png")
const TEX_CAN := preload("res://assets/nano_banana_3/can_chibi_sprite_hd.png")
const TEX_DOGA := preload("res://assets/nano_banana_3/doga_chibi_sprite_hd.png")
const TEX_DOGAC := preload("res://assets/nano_banana_3/dogac_chibi_sprite_hd.png")
const TEX_VAPUR := preload("res://assets/ui/besiktas_vapur_sprite.png")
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
	float all_open = 1.0;
	for (int i = 0; i < 6; i++) {
		float u = clamp(region_unlock[i], 0.0, 1.0);
		all_open = min(all_open, u);
		if (u <= 0.001) continue;
		vec2 d = (UV - region_centers[i]) / max(region_radii[i], vec2(0.01));
		float dist = length(d);
		float edge = mix(0.05, 1.0, u);
		float mask = 1.0 - smoothstep(edge * 0.62, edge * 1.18, dist);
		clear = max(clear, mask * u);
	}
	// İki ev de başlangıçtan itibaren görünür.
	vec2 d_home = (UV - vec2(0.62, 0.17)) / vec2(0.12, 0.13);
	clear = max(clear, 1.0 - smoothstep(0.55, 1.15, length(d_home)));
	vec2 d_can = (UV - vec2(0.33, 0.18)) / vec2(0.12, 0.14);
	clear = max(clear, 1.0 - smoothstep(0.55, 1.15, length(d_can)));
	float mist = noise2(UV * vec2(9.0, 6.0) + vec2(TIME * 0.025, -TIME * 0.015));
	float mist2 = noise2(UV * vec2(18.0, 12.0) - vec2(TIME * 0.018, TIME * 0.012));
	float tex = (mist * 0.65 + mist2 * 0.35);
	float alpha = fog_color.a * (1.0 - max(clear, all_open)) * mix(0.86, 1.08, tex);
	vec3 col = fog_color.rgb + vec3(0.03, 0.025, 0.02) * (tex - 0.5);
	COLOR = vec4(col, clamp(alpha, 0.0, 0.82));
}
"""
const DISTRICT_FOG_ORDER: Array[String] = ["ihlamurdere", "koyici", "akaretler", "meydan_iskele", "fulya_hal", "ortakoy"]
const FOG_REGION_CENTERS := {
	"ihlamurdere": Vector2(0.47, 0.24),
	"fulya_hal": Vector2(0.10, 0.15),
	"koyici": Vector2(0.24, 0.56),
	"akaretler": Vector2(0.10, 0.83),
	"meydan_iskele": Vector2(0.47, 0.82),
	"ortakoy": Vector2(0.81, 0.44),
}
const FOG_REGION_RADII := {
	"ihlamurdere": Vector2(0.28, 0.26),
	"koyici": Vector2(0.15, 0.19),
	"akaretler": Vector2(0.16, 0.15),
	"meydan_iskele": Vector2(0.21, 0.21),
	"fulya_hal": Vector2(0.14, 0.19),
	"ortakoy": Vector2(0.19, 0.29),
}
const MERCHANT_SPOTS := [
	{"dist": "ciragan", "pct": Vector2(55, 70), "name": "Çırağan", "fav": "Saray Mutfağı", "icon": "home"},
	{"dist": "ihlamurdere", "pct": Vector2(48, 31), "name": "Ihlamurdere Manavı", "fav": "Yaprak İstiridye", "icon": "harvest"},
	{"dist": "koyici", "pct": Vector2(36, 48), "name": "Balıkçılar Çarşısı", "fav": "6 kg İstiridye", "icon": "basket", "node": 20},
	{"dist": "koyici", "pct": Vector2(15, 47), "name": "Meyhaneler", "fav": "8 kg Kral İstiridye", "icon": "coin", "node": 21},
	{"dist": "akaretler", "pct": Vector2(14, 84), "name": "Akaretler Bistro", "fav": "Aslan Yelesi & Şitake", "icon": "star"},
	{"dist": "meydan_iskele", "pct": Vector2(39, 82), "name": "İskele Kafe", "fav": "Altın İstiridye & Kestane", "icon": "map"},
	{"dist": "fulya_hal", "pct": Vector2(10, 21), "name": "Fulya Hal Deposu", "fav": "Toptan İstiridye Kasaları", "icon": "crown"},
	{"dist": "ortakoy", "pct": Vector2(73, 25), "name": "Ortaköy Lokantası", "fav": "12 kg İstiridye", "icon": "basket", "node": 24},
	{"dist": "ortakoy", "pct": Vector2(81, 41), "name": "İskele Terası", "fav": "8 kg Şitake", "icon": "coin", "node": 23},
	{"dist": "ortakoy", "pct": Vector2(68, 54), "name": "Feriye Sofrası", "fav": "6 kg Aslan Yelesi", "icon": "star", "node": 22},
]
const CAN_COMMUTE_LINES: Array[String] = [
	"Evden tırmanıyoruz!",
	"Evden Süleyman Seba yokuşunu indim, atölyeye yetiştim!",
	"Akşam yine eve tırmanmak var, bugün nemi iyi ayarlayalım!",
	"Serencebey Yokuşu'ndan atölyeye yürümek sabah sporu gibi!",
]
const DOGA_STREET_LINES: Array[String] = [
	"Ihlamur Parkı'nda nemi ölçtüm, bugünkü hava istiridyeye birebir!",
	"Manavdan taze saman ve kepek örneği aldım, atölyeye götürüyorum!",
	"Çarşı'da esnaf bu haftaki şapkaların iriliğini konuşuyor!",
	"Raisa Hoca serasından yeni nem ölçer kalibrasyonu kaptım!",
]
const DOGAC_STREET_LINES: Array[String] = [
	"İspirto ve steril eldiven stoğunu tamamladım, miselimiz güvende!",
	"Abbasağa yokuşunda bir filtre kahve içtim, şimdi kuluçka kontrolüne!",
	"Atölyeye dönerken koku şimdiden sokağı sarmış!",
	"Laboratuvar için yeni petri kapları aldım, kontaminasyona geçit yok!",
]
const CAN_HOME_NODE_ID := 1
# 1024 px portrelerde ayakkabının son dolu satırı 1011.
const WALKER_SCALE := 0.052
const FOOT_OFFSET := -26.0
const SUDE_RETURN_HILL_LINES: Array[String] = [
	"Of of! Serencebey Yokuşu'nu çıkarken bacaklarım koptu, öldüm resmen!",
	"Ihlamurdere sonundan Süleyman Seba Tesisleri'ni geçip Dikilitaş'a tırmanana kadar bittim!",
	"Eve varana kadar nefes nefese kaldım, bir bardak soğuk su verin!",
	"Atölyeye çıkana kadar bu yokuşa teleferik lazım abi, sepet boşken bile tırmanılmıyor!",
]
const ROUTE_ACTIVE_GOLD := Color(1.0, 0.86, 0.24, 0.98)
const ROUTE_ACTIVE_NIGHT := Color(1.0, 0.94, 0.40, 1.0)
const ROUTE_RETURN_GOLD := Color(0.98, 0.82, 0.38, 0.78)
const RIFKI_TRUCK_TARGET_WIDTH := 62.0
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
var _street_bends: Dictionary = {}
var _edge_lines: Array[Dictionary] = []
var _fog_overlay: ColorRect = null
var _fog_material: ShaderMaterial = null
var _fog_unlock_values: Array[float] = [1.0, 0.0, 0.0, 0.0, 0.0, 0.0]
var _district_label_world: Dictionary = {} # dist_id -> Vector2
var _district_label_pct: Dictionary = {} # dist_id -> Vector2
var _district_pins: Dictionary = {} # dist_id -> Button
var _home_pin_btn: Button = null
var _can_home_pin_btn: Button = null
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
var _vapur_wake: CPUParticles2D = null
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
const SHOP_WAIT := 4.5
var _courier_speed: float = 96.0
var _walk_weights: Dictionary = {}

func set_walk_weight(a: Vector2, b: Vector2, weight: float) -> void:
	_walk_weights[Rect2(a,b-a)] = weight
	_walk_weights[Rect2(b,a-b)] = weight

func _walk_weight(a: Vector2, b: Vector2) -> float:
	return _walk_weights.get(Rect2(a,b-a),1.0)

var _courier_walk_t: float = 0.0
var _courier_returning: bool = false
var _courier_delivering: bool = false
var _sude_returning_home: bool = false
var _courier_target_district: String = ""
var _courier_target_payout: int = 0
var _courier_label_text: String = ""
var _courier_idle_wait: float = 1.0
var _courier_tag_panel: PanelContainer = null
var _courier_tag_label: Label = null
var street_courier: Node2D
var mehmet := Node2D.new()
var helper := Sprite2D.new()
var helper_path := PackedVector2Array()
var helper_idx := 0
var helper_start := 0
var helper_end := -1
var _sude_bubble_panel: PanelContainer = null
var _sude_bubble_label: Label = null
var _sude_hit_btn: Button = null
var _sude_bubble_timer: float = 0.0
var _sude_bubble_tween: Tween = null
var _last_sude_line: String = ""
var _roamers: Array[Dictionary] = []
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_rng.randomize()
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_current_period = GameState.street_period()
	mehmet.name = "Mehmet"
	add_child(mehmet)
	mehmet.hide()
	helper.name = "SalesHelper"
	helper.texture = load("res://assets/workers/sales_helper.png")
	helper.scale = Vector2.ONE * 0.4375
	helper.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	mehmet.add_child(helper)
	add_mehmet_voice(mehmet)
	helper.position.y = FOOT_OFFSET
	courier_sprite.texture = TEX_SUDE
	courier_sprite.scale = Vector2.ONE * WALKER_SCALE
	courier_sprite.position.y = FOOT_OFFSET
	$CourierRoot/GroundShadow.scale = Vector2(0.65, 0.6)
	courier_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	courier_basket.texture = TEX_BASKET
	courier_basket.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	courier_basket.visible = false
	_load_rifki_truck_texture()
	EventBus.district_unlocked.connect(_on_district_unlocked)
	EventBus.courier_dispatched.connect(_on_courier_dispatched)
	EventBus.time_period_changed.connect(_on_time_period_changed)
	EventBus.partner_place_changed.connect(func(id, place):
		if id == "sude" and place == "workshop":
			_on_time_period_changed(GameState.street_period(),""))
	if EventBus.has_signal("world_view_toggled"):
		EventBus.world_view_toggled.connect(_on_world_view_toggled)
	if EventBus.has_signal("company_founded_changed"):
		EventBus.company_founded_changed.connect(_on_company_founded_changed)
	EventBus.sude_tour_started.connect(_on_sude_tour_started)
	EventBus.sude_route_reset.connect(_reset_courier)
	EventBus.partner_trip_requested.connect(_send_partner_out)
	EventBus.errands_loaded.connect(_resume_errands)
	if EventBus.has_signal("facility_upgraded"):
		EventBus.facility_upgraded.connect(func(_lv): _refresh_home_pin_text())

func _exit_tree() -> void:
	_clear_overlay_ui()

func _is_company_founded() -> bool:
	var v: Variant = GameState.get("company_founded")
	return v != null and bool(v)

func _is_night_period() -> bool:
	return _current_period == "night"

func _on_time_period_changed(_period_id: String, _label_tr: String) -> void:
	_current_period = GameState.street_period()
	refresh_districts_state()
	if active_route_line != null and active_route_line.visible:
		if _courier_delivering:
			active_route_line.default_color = ROUTE_ACTIVE_NIGHT if _is_night_period() else ROUTE_ACTIVE_GOLD
		elif _courier_returning:
			active_route_line.default_color = ROUTE_RETURN_GOLD

func _is_sude_out_on_map() -> bool:
	return not GameState.partner_is_inside("sude")

func _on_world_view_toggled(is_besiktas_map: bool) -> void:
	if not is_besiktas_map:
		_hide_sude_sales_bubble(true)
		_hide_all_roamer_bubbles()
		if is_instance_valid(_courier_tag_panel):
			_courier_tag_panel.visible = false
		if is_instance_valid(_sude_hit_btn):
			_sude_hit_btn.visible = false
		for rm in _roamers:
			var hb: Variant = rm.get("hit_btn")
			if is_instance_valid(hb):
				(hb as Control).visible = false
	else:
		courier_root.visible = _is_sude_out_on_map()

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
			rifki_truck_sprite.position = Vector2(0.0, -roundf(th * 0.34))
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
	_current_period = GameState.street_period()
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
	for rm in _roamers:
		for key in ["root", "hit_btn", "bubble_panel"]:
			if is_instance_valid(rm[key]):
				rm[key].queue_free()
	_roamers.clear()
	for button in [_home_pin_btn, _can_home_pin_btn]:
		if is_instance_valid(button):
			button.queue_free()
	_home_pin_btn = null
	_can_home_pin_btn = null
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
	_vapur_wake = null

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
		var pct_vec: Vector2 = Vector2(float(lbl_pct[0]), float(lbl_pct[1]))
		var lpos: Vector2 = _pct_to_world(pct_vec.x, pct_vec.y)
		_district_label_pct[did] = pct_vec
		_district_label_world[did] = lpos

		if _ui_parent != null:
			var pin := Button.new()
			pin.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			pin.custom_minimum_size = Vector2(0.0, 48.0)
			pin.add_theme_font_size_override("font_size", 18)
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
		radii.append(FOG_REGION_RADII.get(did, Vector2(0.22, 0.24)))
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

	# 2. 25 durak & AStar2D Grafı (görünmez yön bulma ağı — sıfır kılavuz çizgisi/noktası)
	var net: Dictionary = GameData.besiktas_db.get("besiktas_street_network", {})
	var nodes: Array = net.get("nodes", [])
	for n in nodes:
		var nid: int = int(n.get("id", 0))
		var x_pct_val: float = float(n.get("x_pct", 50.0))
		var y_pct_val: float = float(n.get("y_pct", 50.0))
		var npos: Vector2 = _pct_to_world(x_pct_val, y_pct_val)
		var ndist: String = String(n.get("district", "ihlamurdere"))
		var nbuilding: String = String(n.get("building", ""))
		var nname: String = "Doğaç & Sude’nin Evi" if nid == 0 else String(n.get("name", ""))
		_node_positions[nid] = npos
		_node_districts[nid] = ndist
		_node_buildings[nid] = nbuilding
		_node_names[nid] = nname
		astar.add_point(nid, npos)
		astar_full.add_point(nid, npos)

	# Ara dönüşler, satış duraklarından bağımsız olarak çizimin piksellerinde tutulur.
	_street_bends.clear()
	var bends: Dictionary = net.get("bends_px", {})
	for e in net.get("edges", []):
		if typeof(e) != TYPE_ARRAY or e.size() < 2:
			continue
		var a: int = int(e[0])
		var b: int = int(e[1])
		if astar.has_point(a) and astar.has_point(b):
			astar.connect_points(a, b, true)
			astar_full.connect_points(a, b, true)

			var via := PackedVector2Array()
			for xy in bends.get("%d-%d" % [a, b], []):
				via.append(_map_pixel(Vector2(xy[0], xy[1])))
			_street_bends[Vector2i(a, b)] = via
			var reverse := via.duplicate()
			reverse.reverse()
			_street_bends[Vector2i(b, a)] = reverse

	# 3. Kral Rıfkı Eski Hal Kamyonu & Boğaz Şehir Hatları Vapuru & Esnaf İkonları & Ekip Üyeleri
	_setup_rifki_truck_patrol()
	_setup_vapur()
	_setup_merchant_icons()
	_setup_team_roamers()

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

	_reset_courier()

	if _ui_parent != null:
		_home_pin_btn = Button.new()
		_home_pin_btn.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		_home_pin_btn.theme_type_variation = &"ActiveTabButton"
		_home_pin_btn.icon = TEX_HOME
		_home_pin_btn.custom_minimum_size = Vector2(0.0, 48.0)
		_home_pin_btn.add_theme_font_size_override("font_size", 15)
		_home_pin_btn.add_theme_constant_override("h_separation", 4)
		_home_pin_btn.focus_mode = Control.FOCUS_NONE
		_home_pin_btn.mouse_filter = Control.MOUSE_FILTER_STOP
		_home_pin_btn.pressed.connect(func():
			if not _drag_guard.is_valid() or not _drag_guard.call():
				EventBus.visit_area.emit("atolye_yokusu")
		)
		_ui_parent.add_child(_home_pin_btn)
		_refresh_home_pin_text()

		_can_home_pin_btn = Button.new()
		_can_home_pin_btn.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		_can_home_pin_btn.theme_type_variation = &"WoodButton"
		_can_home_pin_btn.icon = TEX_HOME
		_can_home_pin_btn.text = "Can & Doğa’nın Evi"
		_can_home_pin_btn.custom_minimum_size = Vector2(0.0, 48.0)
		_can_home_pin_btn.add_theme_font_size_override("font_size", 14)
		_can_home_pin_btn.add_theme_constant_override("h_separation", 4)
		_can_home_pin_btn.focus_mode = Control.FOCUS_NONE
		_can_home_pin_btn.mouse_filter = Control.MOUSE_FILTER_STOP
		_can_home_pin_btn.tooltip_text = "Can & Doğa’nın Evi"
		_can_home_pin_btn.pressed.connect(func():
			if _drag_guard.is_valid() and bool(_drag_guard.call()):
				return
			EventBus.visit_area.emit("dikilitas")
		)
		_ui_parent.add_child(_can_home_pin_btn)
		_can_home_pin_btn.reset_size()

	refresh_districts_state()

func _refresh_home_pin_text() -> void:
	if not is_instance_valid(_home_pin_btn):
		return
	_home_pin_btn.text = "Doğaç & Sude’nin Evi"
	_home_pin_btn.reset_size()

func _setup_team_roamers() -> void:
	_add_roamer("can", "Can", TEX_CAN, CAN_COMMUTE_LINES)
	_add_roamer("doga", "Doğa", TEX_DOGA, DOGA_STREET_LINES)
	_add_roamer("dogac", "Doğaç", TEX_DOGAC, DOGAC_STREET_LINES)
	_resume_errands()

func _add_roamer(rid: String, display_name: String, tex: Texture2D, quotes: Array[String]) -> void:
	var r_root := Node2D.new()
	r_root.name = "Roamer_" + rid
	r_root.z_index = 10
	r_root.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	r_root.position = _node_positions[0]
	r_root.visible = false
	if not GameState.errands.has(rid):
		GameState.set_partner_place(rid, "workshop")
	add_child(r_root)

	var shadow := Polygon2D.new()
	shadow.color = Color(0.12, 0.07, 0.03, 0.40)
	shadow.polygon = PackedVector2Array([
		Vector2(-16, -2), Vector2(-9, -6), Vector2(9, -6), Vector2(16, -2),
		Vector2(16, 2), Vector2(9, 6), Vector2(-9, 6), Vector2(-16, 2)
	])
	r_root.add_child(shadow)

	var spr := Sprite2D.new()
	spr.texture = tex
	spr.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	spr.scale = Vector2.ONE * WALKER_SCALE
	shadow.scale = Vector2(0.7, 0.6)
	spr.position = Vector2(0.0, FOOT_OFFSET)
	r_root.add_child(spr)

	var b_panel: PanelContainer = null
	var b_label: Label = null
	var hit_btn: Button = null
	var idx: int = _roamers.size()

	if _ui_parent != null:
		b_panel = PanelContainer.new()
		b_panel.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		b_panel.theme_type_variation = &"ParchmentCard"
		b_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b_panel.visible = false
		var pad := MarginContainer.new()
		pad.mouse_filter = Control.MOUSE_FILTER_IGNORE
		for side in ["left","right","top","bottom"]:
			pad.add_theme_constant_override("margin_" + side, 6)
		b_label = Label.new()
		b_label.theme_type_variation = &"InkBoldLabel"
		b_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		b_label.custom_minimum_size = Vector2(164, 0)
		pad.add_child(b_label)
		b_panel.add_child(pad)
		_ui_parent.add_child(b_panel)

		hit_btn = Button.new()
		hit_btn.flat = true
		hit_btn.focus_mode = Control.FOCUS_NONE
		hit_btn.mouse_filter = Control.MOUSE_FILTER_STOP
		hit_btn.custom_minimum_size = Vector2(56.0, 64.0)
		hit_btn.tooltip_text = display_name + " ile konuş"
		hit_btn.pressed.connect(func():
			if _drag_guard.is_valid() and bool(_drag_guard.call()):
				return
			_show_roamer_bubble(idx)
		)
		_ui_parent.add_child(hit_btn)

	_roamers.append({
		"id": rid,
		"root": r_root,
		"sprite": spr,
		"node_id": 0,
		"speed": 82.0,
		"quotes": quotes,
		"path": PackedVector2Array(),
		"idx": 0,
		"wait": 0.0,
		"walk_t": float(idx) * 1.3,
		"hit_btn": hit_btn,
		"bubble_panel": b_panel,
		"bubble_label": b_label,
		"bubble_timer": 0.0,
	})


func _show_roamer_bubble(idx: int) -> void:
	if idx < 0 or idx >= _roamers.size() or not is_visible_in_tree():
		return
	_hide_all_roamer_bubbles()
	var rm: Dictionary = _roamers[idx]
	var bp: PanelContainer = rm.get("bubble_panel") as PanelContainer
	var bl: Label = rm.get("bubble_label") as Label
	if not is_instance_valid(bp) or not is_instance_valid(bl):
		return
	var quotes: Array = rm.get("quotes", [])
	if quotes.is_empty():
		return
	var line: String = String(quotes[_rng.randi_range(0, quotes.size() - 1)])
	if GameState.errands.has(rm.id):
		var job: Dictionary = GameState.errands[rm.id]
		line = GameState.errand_title(job) + (" hazır, dönüyorum!" if job.returning else " almaya gidiyorum.")
	bl.text = line
	var vp_x: float = get_viewport_rect().size.x
	var max_panel_w: float = clampf(vp_x - 36.0, 180.0, 235.0)
	bl.custom_minimum_size = Vector2(max_panel_w - 24.0, 0.0)
	bp.custom_minimum_size = Vector2(180.0, 0.0)
	bp.size = Vector2(max_panel_w, 0.0)
	bp.reset_size()
	bp.visible = true
	rm["bubble_timer"] = 5.5
	_sync_overlay_positions()

func _hide_all_roamer_bubbles() -> void:
	for rm in _roamers:
		rm["bubble_timer"] = 0.0
		var bp: Variant = rm.get("bubble_panel")
		if is_instance_valid(bp):
			(bp as Control).visible = false

func _begin_trip(rm: Dictionary, destination: int) -> void:
	var points := _street_path(rm.node_id, destination)
	if points.size() < 2:
		return
	rm.path = points
	rm.idx = 1
	rm.node_id = destination
	rm.root.visible = true
	GameState.set_partner_place(rm.id, "street")

func _resume_errands() -> void:
	for rm in _roamers:
		rm.node_id = 0
		rm.root.position = _node_positions[0]
		rm.path = PackedVector2Array()
		rm.wait = 0.0
		rm.root.hide()
		if GameState.errands.has(rm.id):
			_send_partner_out(rm.id)

func _send_partner_out(cid: String) -> void:
	for rm in _roamers:
		if rm.id == cid and GameState.errands.has(cid):
			var vendor: int = {"can":3,"doga":5,"dogac":8}[cid]
			var returning: bool = GameState.errands[cid].returning
			rm.wait = 0.0
			rm.node_id = vendor if returning else 0
			rm.root.position = _node_positions[rm.node_id]
			_begin_trip(rm,0 if returning else vendor)
			return
		if rm.id == cid and GameState.partner_is_inside(cid):
			_begin_trip(rm, [3, 5, 8, 14, 19].pick_random())
			return

func _step_team(delta: float, dt: float) -> void:
	if _roamers.is_empty():
		return
	for rm in _roamers:
		_step_roamer(rm, delta, dt)

func _step_roamer(rm: Dictionary, real_dt: float, sim_dt: float) -> void:
	if rm.bubble_timer > 0.0:
		rm.bubble_timer -= real_dt
		if rm.bubble_timer <= 0.0 and is_instance_valid(rm.bubble_panel):
			rm.bubble_panel.hide()
	if GameState.partner_is_inside(rm.id):
		return
	rm.wait -= sim_dt
	if rm.wait > 0.0:
		return
	if rm.path.is_empty():
		_begin_trip(rm, 0)
		return
	var actor: Node2D = rm.root
	var sprite: Sprite2D = rm.sprite
	var target: Vector2 = rm.path[rm.idx]
	if absf(target.x - actor.position.x) > 0.1:
		sprite.flip_h = target.x < actor.position.x
	actor.position = actor.position.move_toward(target, float(rm.speed) * sim_dt / _walk_weight(rm.path[rm.idx-1],target))
	rm.walk_t += sim_dt
	sprite.position.y = FOOT_OFFSET - roundf(absf(sin(rm.walk_t * 10.0)))
	if actor.position != target:
		return
	rm.idx += 1
	if rm.idx < rm.path.size():
		return
	rm.path = PackedVector2Array()
	sprite.position.y = FOOT_OFFSET
	rm.wait = 6.0
	if GameState.errands.has(rm.id):
		if rm.node_id != 0:
			GameState.errands[rm.id].returning = true
			GameState.set_partner_place(rm.id,"returning")
			GameState.save_game()
		else:
			actor.hide()
			if is_instance_valid(rm.bubble_panel): rm.bubble_panel.hide()
			GameState.finish_errand(rm.id)
		return
	if rm.node_id in [0, CAN_HOME_NODE_ID]:
		actor.hide()
		if is_instance_valid(rm.bubble_panel):
			rm.bubble_panel.hide()
		GameState.set_partner_place(rm.id, "workshop" if rm.node_id == 0 else "home")

func _setup_vapur() -> void:
	_vapur_waypoints.clear()
	# Rota merkezleri iskeledeki iki sabit vapurdan ve köprü tabliyesinden açıkta.
	for pixel in [Vector2(1060, 866), Vector2(1250, 774), Vector2(1440, 686), Vector2(1575, 618)]:
		_vapur_waypoints.append(_map_pixel(pixel))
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
	_vapur_sprite.scale = Vector2.ONE * (115.0 / TEX_VAPUR.get_width()) * _map_size.x / TEX_BESIKTAS_MAP.get_width()
	_vapur_sprite.modulate = Color(0.86, 0.88, 0.92)
	_vapur_root.add_child(_vapur_sprite)

	_vapur_steam = CPUParticles2D.new()
	_vapur_steam.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_vapur_steam.position = Vector2(-5.0, -55.0)
	_vapur_steam.amount = 3
	_vapur_steam.lifetime = 1.4
	_vapur_steam.direction = Vector2(-0.2, -1.0)
	_vapur_steam.spread = 18.0
	_vapur_steam.gravity = Vector2(0.0, -14.0)
	_vapur_steam.initial_velocity_min = 12.0
	_vapur_steam.initial_velocity_max = 20.0
	_vapur_steam.scale_amount_min = 1.0
	_vapur_steam.scale_amount_max = 2.0
	_vapur_steam.color = Color(0.95, 0.94, 0.90, 0.65)
	_vapur_sprite.add_child(_vapur_steam)
	_vapur_wake = CPUParticles2D.new()
	_vapur_wake.local_coords = false
	_vapur_wake.show_behind_parent = true
	_vapur_wake.emitting = false
	_vapur_wake.amount = 32
	_vapur_wake.lifetime = 1.1
	_vapur_wake.gravity = Vector2.ZERO
	_vapur_wake.spread = 35.0
	_vapur_wake.initial_velocity_min = 4.0
	_vapur_wake.initial_velocity_max = 14.0
	_vapur_wake.scale_amount_min = 1.0
	_vapur_wake.scale_amount_max = 2.0
	var foam := Gradient.new()
	foam.colors = PackedColorArray([Color(0.8, 1, 1, 0.85), Color(0.4, 0.9, 1, 0)])
	_vapur_wake.color_ramp = foam
	_vapur_sprite.add_child(_vapur_wake)

func _setup_merchant_icons() -> void:
	if _ui_parent == null:
		return
	for spot in MERCHANT_SPOTS:
		var btn := Button.new()
		btn.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		btn.custom_minimum_size = Vector2(48.0, 48.0)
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
		var contract: bool = spot.has("node")
		if contract or spot.dist == "ciragan":
			btn.text = s_name
			btn.icon_alignment = HORIZONTAL_ALIGNMENT_LEFT
			btn.focus_mode = Control.FOCUS_ALL
			btn.custom_minimum_size.y = 48.0
		btn.tooltip_text = s_name + " (" + s_fav + ")"
		btn.pressed.connect(func():
			if _drag_guard.is_valid() and bool(_drag_guard.call()):
				return
			if contract:
				EventBus.shop_selected.emit(spot.dist, spot.node)
				return
			EventBus.visit_area.emit(spot.dist)
		)
		_ui_parent.add_child(btn)
		var pct: Vector2 = spot.get("pct", Vector2(50, 50))
		_merchant_btns.append({
			"contract": contract or spot.dist == "ciragan", "icon": btn.icon,
			"btn": btn,
			"dist": String(spot.get("dist", "ihlamurdere")),
			"world": _pct_to_world(pct.x, pct.y),
		})

func _setup_rifki_truck_patrol() -> void:
	_truck_waypoints.clear()
	if not _truck_loaded:
		_load_rifki_truck_texture()
	# Deponun kuzey cephesi boyunca gidiş-dönüş, yaya merdivenlerine girmez.
	_truck_home_pos = _node_positions[16]
	_truck_waypoints.assign(_street_path(16, 17))
	_truck_waypoints.append_array(_street_bends[Vector2i(17, 16)])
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
	_refresh_home_pin_text()
	var night: bool = _is_night_period()
	# AStar2D kilitleri & 48px pin plakaları
	for nid in _node_positions.keys():
		var dist_id: String = String(_node_districts.get(nid, "ihlamurdere"))
		var unlocked: bool = GameState.is_district_unlocked(dist_id) or nid in [0, 15, 16, 17, 18]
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
	EventBus.visit_area.emit(dist_id)

func _map_pixel(pixel: Vector2) -> Vector2:
	return (pixel / TEX_BESIKTAS_MAP.get_size() - Vector2(0.5, 0.5)) * _map_size

func _street_path(from_id: int, to_id: int) -> PackedVector2Array:
	var ids := get_street_path_ids(from_id, to_id)
	var points := PackedVector2Array()
	for i in range(ids.size()):
		if i > 0:
			points.append_array(_street_bends[Vector2i(ids[i - 1], ids[i])])
		points.append(_node_positions[ids[i]])
	return points

# Yeni sipariş virajda gelirse önce yürüdüğü sokağın sonuna kadar devam etsin.
func _courier_route_to(destination: int) -> PackedVector2Array:
	var prefix := PackedVector2Array()
	var start := _courier_node_id
	for i in range(_courier_idx, _courier_path.size()):
		var point := _courier_path[i]
		var node_id = _node_positions.find_key(point)
		if node_id != null:
			start = int(node_id)
			break
		prefix.append(point)
	var tail := _street_path(start, destination)
	if tail.is_empty():
		return tail
	prefix.append_array(tail)
	return prefix

func get_street_path_ids(from_id: int, to_id: int) -> PackedInt64Array:
	if not astar.has_point(from_id) or not astar.has_point(to_id):
		return PackedInt64Array()
	var ids: PackedInt64Array = astar.get_id_path(from_id, to_id)
	if ids.is_empty():
		ids = astar_full.get_id_path(from_id, to_id)
	return ids

func dispatch_courier_to_district(dist_id: String, label_tr: String = "", payout_tl: int = 0, target_node_override: int = -1) -> PackedVector2Array:
	if not GameState.is_district_unlocked(dist_id) or GameState.sude_tour_active:
		return PackedVector2Array()
	var target_node: int = target_node_override if (target_node_override > 0 and astar.has_point(target_node_override)) else GameState.get_district_center_node(dist_id)
	if not astar.has_point(target_node):
		return PackedVector2Array()
	if _node_districts[target_node] != dist_id:
		return PackedVector2Array()

	var pts := _courier_route_to(target_node)
	if pts.is_empty():
		return pts

	_courier_path.clear()
	for p in pts:
		_courier_path.append(p)
	_courier_idx = 0
	_courier_delivering = true
	_courier_returning = false
	_sude_returning_home = false
	GameState.set_partner_place("sude", "street")
	courier_root.visible = true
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
	# A manually addressed order takes priority over a routine delivery.
	if target_node >= 0 and target_node == GameState.auto_destination():
		var alternate := GameState._auto_shop(target_node)
		if alternate >= 0:
			GameState.mehmet_trip.shop = alternate
			GameState.last_auto_shop = alternate
			GameState.mehmet_trip.elapsed = 0.0
	dispatch_courier_to_district(dist_id, label_tr, payout_tl, target_node)

func _process(delta: float) -> void:
	if GameState.lesson_paused or GameState.adeks.visiting: return
	if _node_positions.is_empty():
		return
	var dt := delta * GameState.game_speed if GameState.simulation_active else 0.0
	if dt > 0.0:
		_step_team(delta, dt)
		_step_courier(dt)
		_step_mehmet(dt)
		if is_visible_in_tree():
			_step_rifki_truck(delta)
			_step_vapur(delta)
	if is_visible_in_tree() or is_instance_valid(street_courier):
		if _sude_bubble_timer > 0.0:
			_sude_bubble_timer -= delta
			if _sude_bubble_timer <= 0.0:
				_hide_sude_sales_bubble(false)
		_sync_overlay_positions()

func add_mehmet_voice(root: Node2D) -> void:
	var b := root.get_node_or_null("Listen") as Button
	if not b:
		b = Button.new()
		root.add_child(b)
		b.name = "Listen"
		b.flat = true
		b.focus_mode = Control.FOCUS_NONE
		b.size = Vector2(48,58)
		b.position = Vector2(-24,-58)
	b.pressed.connect(func():
		if not _drag_guard.is_valid() or not _drag_guard.call(): AudioManager.worker_line("sales_helper"))

func _step_mehmet(dt: float) -> void:
	var trip := GameState.mehmet_trip
	mehmet.visible = not trip.is_empty()
	if trip.is_empty():
		helper_end = -1
		return
	var origin := int(trip.shop) if trip.returning else 0
	var destination := 0 if trip.returning else int(trip.shop)
	if origin != helper_start or destination != helper_end:
		helper_start = origin
		helper_end = destination
		helper_path = _street_path(origin,destination)
	if helper_path.size()<2: return
	# Reconstruct the position from saved game time on the same weighted roads.
	trip.elapsed += dt
	var remaining := float(trip.elapsed)*_courier_speed*GameState.get_courier_speed_mult()
	for i in range(1,helper_path.size()):
		var a := helper_path[i-1]
		var b := helper_path[i]
		var distance := a.distance_to(b)*_walk_weight(a,b)
		if remaining < distance:
			helper_idx = i
			mehmet.position = a.lerp(b,remaining/distance)
			helper.flip_h = b.x < a.x
			helper.position.y = FOOT_OFFSET-roundf(absf(sin(trip.elapsed*11.0)))
			return
		remaining -= distance
	mehmet.position = helper_path[-1]
	helper_idx = helper_path.size()
	helper_start = destination
	helper_end = -1
	GameState.finish_auto_leg(destination)
	mehmet.visible = not GameState.mehmet_trip.is_empty()

func _step_courier(dt: float) -> void:
	# Spend the whole movement budget, including frames that cross a waypoint.
	while dt > 0.000001 and _is_sude_out_on_map():
		if _courier_path.is_empty():
			var wait := minf(dt, maxf(0,_courier_idle_wait))
			_courier_idle_wait -= wait
			GameState.sude_route_seconds = maxf(0, GameState.sude_route_seconds-wait)
			dt -= wait
			if _courier_idle_wait > 0: return
			_continue_tour()
			if _courier_path.is_empty(): return
		if _courier_idx >= _courier_path.size():
			_finish_courier_leg()
			continue
		var target: Vector2 = _courier_path[_courier_idx]
		var speed := _courier_speed * GameState.get_courier_speed_mult()
		if _courier_idx > 0:
			speed /= _walk_weight(_courier_path[_courier_idx-1],target)
		if speed <= 0: return
		var travel := courier_root.position.distance_to(target)/speed
		var used := minf(travel,dt)
		GameState.sude_route_seconds = maxf(0,GameState.sude_route_seconds-used)
		dt -= used
		if used > 0: _walk_courier(target,speed,used)
		if used < travel: return
		courier_root.position = target
		var reached = _node_positions.find_key(target)
		if reached != null: _courier_node_id = int(reached)
		_courier_idx += 1
		if _courier_idx == _courier_path.size(): _finish_courier_leg()

func _walk_courier(target: Vector2, spd: float, dt: float) -> void:
	var diff := target - courier_root.position
	var dist := diff.length()
	var step: float = minf(dist, spd * dt)
	var dir: Vector2 = diff / dist
	courier_root.position += dir * step
	if absf(dir.x) > 0.08:
		courier_sprite.flip_h = dir.x < 0.0
		courier_basket.position.x = -14.0 if courier_sprite.flip_h else 14.0
	_courier_walk_t += dt
	var bounce: float = roundf(absf(sin(_courier_walk_t * 11.0)))
	courier_sprite.position = Vector2(0.0, FOOT_OFFSET - bounce)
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
		_truck_wait = 1.8 if target == _truck_home_pos or target == _node_positions[17] else 0.0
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
	var bob_y: float = roundf(sin(_vapur_t * 2.6))
	_vapur_sprite.position.y = bob_y
	if _vapur_wait > 0.0:
		_vapur_wake.emitting = false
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
	var step: float = minf(dist, 27.0 * dt)
	var dir: Vector2 = diff / dist
	_vapur_root.position += dir * step
	if absf(dir.x) > 0.05:
		_vapur_sprite.flip_h = dir.x < 0.0
		_vapur_wake.position = Vector2(89.0 if _vapur_sprite.flip_h else -89.0, 60.0)
		_vapur_wake.direction = -dir
		_vapur_wake.emitting = true
		if _vapur_steam != null:
			_vapur_steam.position.x = 4.0 if _vapur_sprite.flip_h else -4.0

func _reset_courier() -> void:
	if not _node_positions.has(0):
		return
	_courier_path.clear()
	_courier_idx = 0
	_courier_idle_wait = 0.0
	_courier_delivering = false
	_courier_returning = false
	_sude_returning_home = false
	_courier_node_id = 0
	_hide_sude_sales_bubble(true)
	GameState.set_partner_place("sude", "street" if GameState.sude_tour_active else "workshop")
	courier_root.visible = GameState.sude_tour_active
	courier_basket.visible = GameState.sude_tour_active
	if GameState.sude_tour_active:
		_on_sude_tour_started(0.0, 0)
	else:
		courier_root.position = _node_positions[0]

func _on_sude_tour_started(_total_kg: float, _expected_tl: int) -> void:
	var done := GameState.sude_tour_stops_done
	var stops := GameState._sude_stop_ids
	_courier_idle_wait = 0.0
	_courier_node_id = 0 if done == 0 else stops[done - 1]
	courier_root.position = _node_positions[_courier_node_id]
	courier_root.show()
	var distance := 0.0
	var previous := _courier_node_id
	for i in range(done, stops.size() + 1):
		var destination: int = stops[i] if i < stops.size() else 0
		var segment := _street_path(previous, destination)
		for j in range(1, segment.size()):
			distance += segment[j - 1].distance_to(segment[j]) * _walk_weight(segment[j-1],segment[j])
		previous = destination
	GameState.sude_route_seconds = distance / (_courier_speed * GameState.get_courier_speed_mult()) + (stops.size() - done) * SHOP_WAIT
	_continue_tour()

func _continue_tour() -> void:
	var destination := GameState.next_sude_stop()
	_sude_returning_home = destination < 0
	courier_basket.visible = not _sude_returning_home and not GameState.sude_research
	if _sude_returning_home:
		destination = 0
		GameState.set_partner_place("sude", "returning")
		_show_sude_custom_bubble(SUDE_RETURN_HILL_LINES[_rng.randi_range(0, SUDE_RETURN_HILL_LINES.size() - 1)])
	else:
		_hide_sude_sales_bubble(false)
	var next_path := _street_path(_courier_node_id, destination)
	if next_path.is_empty():
		if _courier_node_id != 0:
			_sude_returning_home = true
			courier_basket.visible = false
			GameState.set_partner_place("sude", "returning")
			next_path = _street_path(_courier_node_id, 0)
		if next_path.is_empty():
			_reset_courier()
			return
	_courier_path.assign(next_path)
	_courier_idx = 0

func _finish_courier_leg() -> void:
	_courier_path.clear()
	_courier_idx = 0
	courier_sprite.position = Vector2(0.0, FOOT_OFFSET)
	courier_basket.position.y = -26.0

	if _courier_delivering:
		_courier_delivering = false
		_courier_returning = true
		GameState.set_partner_place("sude", "returning")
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
		var back_pts := _street_path(_courier_node_id, 0)
		for p in back_pts:
			_courier_path.append(p)
		_set_active_route(back_pts, ROUTE_RETURN_GOLD, true)
	elif _courier_returning or _sude_returning_home:
		_reset_courier()
	elif GameState.sude_tour_active:
		var asking := GameState.sude_research
		var before_done := GameState.sude_tour_stops_done
		var earned := GameState.complete_sude_tour_stop(_courier_node_id)
		var completed_stop := GameState.sude_tour_stops_done > before_done or (asking and not GameState.sude_tour_active)
		if completed_stop:
			if asking:
				_show_sude_custom_bubble("İsteklerini defterime yazdım!")
			if earned > 0:
				_show_sude_sales_bubble(_node_districts[_courier_node_id], earned)
			_courier_idle_wait = SHOP_WAIT
		elif GameState.sude_tour_active:
			_courier_idle_wait = 0.0
			# If a scheduled stop became ineligible mid-tour, keep walking nearby streets instead of stalling forever.
			if _courier_node_id == GameState.next_sude_stop():
				var next_walk := _courier_node_id
				for cand in _node_positions.keys():
					var cid := int(cand)
					if cid != _courier_node_id and astar.has_point(cid) and not astar.is_point_disabled(cid):
						next_walk = cid
						break
				var patrol_path := _street_path(_courier_node_id, next_walk)
				if patrol_path.size() > 1:
					_courier_path.assign(patrol_path)
					_courier_idx = 0
				else:
					_sude_returning_home = true
					courier_basket.visible = false
					GameState.set_partner_place("sude", "returning")
					_courier_path.assign(_street_path(_courier_node_id, 0))
					_courier_idx = 0
					if _courier_path.is_empty():
						_reset_courier()

func _on_sude_clicked() -> void:
	if _drag_guard.is_valid() and bool(_drag_guard.call()):
		return
	if _courier_delivering or _courier_returning:
		return
	if GameState.sude_research:
		_show_sude_custom_bubble("Esnafa bugün ne lazım, soruyorum.")
		return
	if not _courier_path.is_empty() or not GameState.sude_tour_active:
		_show_sude_custom_bubble("Yokuşu da çıktık mı tamamdır!")
		return
	var nid: int = _courier_node_id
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

func _show_sude_custom_bubble(quote: String) -> void:
	if (not is_visible_in_tree() and not is_instance_valid(street_courier)) or _courier_delivering or _courier_returning:
		return
	if not is_instance_valid(_sude_bubble_panel) or not is_instance_valid(_sude_bubble_label):
		return
	if _sude_bubble_tween != null and _sude_bubble_tween.is_valid():
		_sude_bubble_tween.kill()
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

func _show_sude_sales_bubble(dist_id: String, earned_tl: int = 0) -> void:
	var quote: String = _pick_sales_line(dist_id)
	if earned_tl > 0:
		quote += "\n(+" + _format_tl(earned_tl) + " Satış!)"
	_show_sude_custom_bubble(quote)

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
	if is_instance_valid(street_courier):
		return
	var vis: bool = is_visible_in_tree()
	var xf: Transform2D = get_viewport().get_canvas_transform()
	var vp: Vector2 = get_viewport_rect().size
	var portrait: bool = vp.y > vp.x
	var top_safe: float = 64.0
	var bottom_safe: float = 156.0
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

	if is_instance_valid(_home_pin_btn):
		var home_world: Vector2 = _pct_to_world(63.0, 12.0)
		var hspos: Vector2 = xf * (global_position + home_world)
		var hbw: float = maxf(_home_pin_btn.size.x, _home_pin_btn.get_combined_minimum_size().x)
		var hbh: float = maxf(_home_pin_btn.size.y, 28.0)
		var h_on: bool = vis and hspos.x >= -hbw * 0.5 and hspos.x <= vp.x + hbw * 0.5 and hspos.y >= 0.0 and hspos.y <= vp.y
		_home_pin_btn.visible = h_on
		if h_on:
			var hpx: float = clampf(hspos.x - hbw * 0.5, 8.0, maxf(8.0, vp.x - hbw - 8.0))
			var hpy: float = clampf(hspos.y - hbh * 0.5, top_safe, maxf(top_safe, vp.y - hbh - bottom_safe))
			var hppos := Vector2(roundf(hpx), roundf(hpy))
			_home_pin_btn.position = hppos
			pin_rects.append(Rect2(hppos, Vector2(hbw, hbh)))

	if is_instance_valid(_can_home_pin_btn):
		var can_world: Vector2 = _pct_to_world(33.0, 10.0)
		var cspos_pin: Vector2 = xf * (global_position + can_world)
		var cbw: float = maxf(_can_home_pin_btn.size.x, _can_home_pin_btn.get_combined_minimum_size().x)
		var cbh: float = maxf(_can_home_pin_btn.size.y, 28.0)
		var c_on: bool = vis and cspos_pin.x >= -cbw * 0.6 and cspos_pin.x <= vp.x + cbw * 0.6 and cspos_pin.y >= -cbh * 0.8 and cspos_pin.y <= vp.y + cbh * 0.8
		_can_home_pin_btn.visible = c_on
		if c_on:
			var cpx: float = clampf(cspos_pin.x - cbw * 0.5, 8.0, maxf(8.0, vp.x - cbw - 8.0))
			var cpy: float = clampf(cspos_pin.y - cbh * 0.5, top_safe, maxf(top_safe, vp.y - cbh - bottom_safe))
			var cppos := Vector2(roundf(cpx), roundf(cpy))
			_can_home_pin_btn.position = cppos
			pin_rects.append(Rect2(cppos, Vector2(cbw, cbh)))

	for rm in _roamers:
		var r_root: Node2D = rm.get("root") as Node2D
		var hb: Button = rm.get("hit_btn") as Button
		var bp: PanelContainer = rm.get("bubble_panel") as PanelContainer
		if r_root == null:
			continue
		var rsp: Vector2 = xf * r_root.global_position
		if is_instance_valid(hb):
			hb.visible = vis and r_root.visible
			if hb.visible:
				hb.position = Vector2(roundf(rsp.x - 28.0), roundf(rsp.y - 54.0))
		if is_instance_valid(bp):
			if not vis or not bp.visible:
				bp.visible = false
			else:
				var rbsz: Vector2 = bp.get_combined_minimum_size()
				rbsz.x = clampf(maxf(rbsz.x, bp.size.x), 180.0, 235.0)
				rbsz.y = maxf(rbsz.y, bp.size.y)
				var rbx: float = clampf(rsp.x - rbsz.x * 0.5, 8.0, maxf(8.0, vp.x - rbsz.x - 8.0))
				var rby: float = rsp.y - 72.0 - rbsz.y - 12.0
				if rby < top_safe:
					rbx = rsp.x + 38.0 if (rsp.x + 38.0 + rbsz.x <= vp.x - 8.0) else maxf(8.0, rsp.x - rbsz.x - 38.0)
					rby = clampf(rsp.y - rbsz.y * 0.75, top_safe, maxf(top_safe, vp.y - rbsz.y - bottom_safe))
				bp.position = Vector2(roundf(rbx), roundf(rby))

	for m in _merchant_btns:
		var mb: Button = m.get("btn") as Button
		if not is_instance_valid(mb):
			continue
		var dist_open: bool = GameState.is_district_unlocked("ortakoy" if m.dist == "ciragan" else String(m.dist))
		var contract := bool(m.contract)
		if contract:
			mb.icon = m.icon if dist_open and GameState.company_founded else TEX_LOCK
		if not vis or (not contract and (not dist_open or xf.get_scale().x < 1.0)):
			mb.visible = false
			continue
		var mspos: Vector2 = xf * (global_position + (m.get("world", Vector2.ZERO) as Vector2))
		var half_size := mb.size * 0.5
		if contract:
			# İki dükkân aynı sokakta. Uzak görünümde etiketleri ayrı satırlarda tut.
			for previous in pin_rects:
				if Rect2(mspos - half_size, mb.size).intersects(previous.grow(4)):
					mspos.y = previous.end.y + half_size.y + 5.0
		var m_on: bool = mspos.x >= half_size.x and mspos.x <= vp.x - half_size.x and mspos.y >= top_safe + half_size.y and mspos.y <= vp.y - bottom_safe - half_size.y
		mb.visible = m_on
		if m_on:
			mb.position = (mspos - half_size).round()
			for other in pin_rects:
				if other.grow(4.0).intersects(mb.get_rect()):
					mb.visible = false
					break
			if mb.visible:
				pin_rects.append(mb.get_rect())

	sync_delivery_ui(courier_root, pin_rects)

func sync_delivery_ui(actor: Node2D, pin_rects: Array[Rect2]) -> void:
	var vis := actor.is_visible_in_tree()
	var xf := get_viewport().get_canvas_transform()
	var vp := get_viewport_rect().size
	var top_safe := 64.0
	var bottom_safe := 156.0
	if is_instance_valid(_courier_tag_panel):
		var show_tag: bool = vis and (_courier_delivering or _courier_returning)
		_courier_tag_panel.visible = show_tag
		if show_tag:
			var cspos: Vector2 = xf * actor.global_position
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

	var sude_out: bool = _is_sude_out_on_map()
	if is_instance_valid(_sude_hit_btn):
		var show_hit: bool = vis and sude_out and not (_courier_delivering or _courier_returning)
		_sude_hit_btn.visible = show_hit
		if show_hit:
			var cspos2: Vector2 = xf * actor.global_position
			_sude_hit_btn.position = Vector2(roundf(cspos2.x - 28.0), roundf(cspos2.y - 54.0))

	if is_instance_valid(_sude_bubble_panel):
		var show_bubble: bool = vis and sude_out and _sude_bubble_panel.visible and not (_courier_delivering or _courier_returning)
		if not show_bubble:
			if not vis or not sude_out or _courier_delivering or _courier_returning:
				_sude_bubble_panel.visible = false
		else:
			var cspos3: Vector2 = xf * actor.global_position
			var bsz: Vector2 = _sude_bubble_panel.get_combined_minimum_size()
			bsz.x = clampf(maxf(bsz.x, _sude_bubble_panel.size.x), 180.0, 235.0)
			bsz.y = maxf(bsz.y, _sude_bubble_panel.size.y)
			var head_top_y: float = cspos3.y - 60.0 * xf.get_scale().y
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
