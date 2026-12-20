extends BoxContainer

const SEASON_TEX := {
	"spring": preload("res://assets/ui/icons/icon_season_spring.png"),
	"summer": preload("res://assets/ui/icons/icon_season_summer.png"),
	"autumn": preload("res://assets/ui/icons/icon_season_autumn.png"),
	"winter": preload("res://assets/ui/icons/icon_season_winter.png")
}

const COMFORT_TEX := {
	"cozy": preload("res://assets/ui/icons/icon_comfort_cozy.png"),
	"too_hot": preload("res://assets/ui/icons/icon_comfort_hot.png"),
	"too_cold": preload("res://assets/ui/icons/icon_comfort_cold.png"),
	"dry": preload("res://assets/ui/icons/icon_comfort_dry.png"),
	"too_humid": preload("res://assets/ui/icons/icon_act_spray.png"),
	"stuffy": preload("res://assets/ui/icons/icon_comfort_hot.png")
}

const SPEED_TEX := {
	0.0: preload("res://assets/ui/icons/icon_speed_pause.png"),
	1.0: preload("res://assets/ui/icons/icon_speed_1x.png"),
	2.0: preload("res://assets/ui/icons/icon_speed_2x.png"),
	3.0: preload("res://assets/ui/icons/icon_speed_3x.png")
}

const PERIOD_TEX := {
	"day": preload("res://assets/ui/icons/icon_day_sun.png"),
	"peak": preload("res://assets/ui/icons/icon_day_sunset.png"),
	"night": preload("res://assets/ui/icons/icon_day_moon.png")
}

const TEX_MAP := preload("res://assets/ui/icons/icon_map_besiktas.png")
const TEX_HOME := preload("res://assets/ui/icons/icon_workshop_home.png")

@onready var left_pills: HBoxContainer = $LeftPills
@onready var cash_pill: PanelContainer = $LeftPills/CashPill
@onready var cash_val: Label = $LeftPills/CashPill/HBox/Val
@onready var day_pill: PanelContainer = $LeftPills/DayPill
@onready var day_ico: TextureRect = $LeftPills/DayPill/HBox/Ico
@onready var time_ico: TextureRect = $LeftPills/DayPill/HBox/TimeIco
@onready var day_val: Label = $LeftPills/DayPill/HBox/Val
@onready var comfort_pill: PanelContainer = $LeftPills/ComfortPill
@onready var comfort_ico: TextureRect = $LeftPills/ComfortPill/HBox/Ico
@onready var comfort_val: Label = $LeftPills/ComfortPill/HBox/Val
@onready var rep_pill: PanelContainer = $LeftPills/RepPill
@onready var rep_val: Label = $LeftPills/RepPill/HBox/Val
@onready var right_btns: HBoxContainer = $RightBtns
@onready var scene_switch_btn: Button = $RightBtns/SceneSwitchBtn
@onready var speed_btn: Button = $RightBtns/SpeedBtn
@onready var settings_btn: Button = $RightBtns/SettingsBtn

var _is_map_view: bool = false
var _compact_mode: bool = false
# 0 = dar/mobil (<820px), 1 = orta (820..1179px), 2 = geniş (>=1180px). Üst şerit HER ZAMAN tek satır.
var _tier: int = 2

func _ready() -> void:
	EventBus.progression_changed.connect(_refresh_scene_switch_label)
	EventBus.partner_place_changed.connect(func(id,_place):
		if id == "sude": _refresh_scene_switch_label())
	EventBus.facility_upgraded.connect(func(_lv): _refresh_scene_switch_label())
	scene_switch_btn.pressed.connect(_on_scene_switch_pressed)
	speed_btn.pressed.connect(_on_speed_pressed)
	settings_btn.pressed.connect(func(): EventBus.settings_requested.emit())
	cash_pill.mouse_filter = Control.MOUSE_FILTER_STOP
	cash_pill.focus_mode = Control.FOCUS_ALL
	cash_pill.tooltip_text = "Kasa • Günlük giderler ve Rıfkı"
	cash_pill.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	cash_pill.gui_input.connect(func(event):
		if (event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT) or (event is InputEventScreenTouch and event.pressed) or event.is_action_pressed("ui_accept"):
			cash_pill.accept_event()
			AudioManager.play_sfx("click")
			EventBus.cashbook_requested.emit(false)
	)
	comfort_pill.mouse_filter = Control.MOUSE_FILTER_STOP
	comfort_pill.focus_mode = Control.FOCUS_ALL
	comfort_pill.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	comfort_pill.gui_input.connect(_on_comfort_pill_input)
	EventBus.cash_changed.connect(func(_n, _d, _o): refresh())
	EventBus.day_progressed.connect(func(_d, _s, _r): refresh_day_and_comfort())
	EventBus.time_period_changed.connect(func(_p, _l): refresh_day_and_comfort())
	EventBus.climate_adjusted.connect(func(_t, _r, _a): refresh_day_and_comfort())
	EventBus.reputation_changed.connect(func(_v): refresh())
	EventBus.game_speed_changed.connect(func(_s): refresh_speed())
	EventBus.world_view_toggled.connect(func(is_map):
		_is_map_view = is_map
		_refresh_scene_switch_label()
	)
	_setup_focus_chain()
	refresh()

func _setup_focus_chain() -> void:
	var items: Array[Control] = []
	for c in [cash_pill, comfort_pill, scene_switch_btn, speed_btn, settings_btn]:
		if c.visible:
			items.append(c)
	for i in range(items.size()):
		items[i].focus_neighbor_left = items[(i - 1 + items.size()) % items.size()].get_path()
		items[i].focus_neighbor_right = items[(i + 1) % items.size()].get_path()

func apply_responsive(viewport_size: Vector2) -> void:
	_compact_mode = PlatformService.is_compact_width(viewport_size)
	_tier = 0 if _compact_mode else (1 if viewport_size.x < 1180.0 else 2)
	if not is_node_ready():
		return
	vertical = false
	var sep: int = 4 if _tier == 0 else 6
	add_theme_constant_override("separation", sep)
	left_pills.add_theme_constant_override("separation", sep)
	right_btns.add_theme_constant_override("separation", sep)
	var pill_h := PlatformService.touch_minimum()
	for p in [cash_pill, day_pill, comfort_pill, rep_pill]:
		p.custom_minimum_size = Vector2(0, pill_h)
	cash_pill.custom_minimum_size.x = pill_h
	right_btns.alignment = BoxContainer.ALIGNMENT_END

	# Harita düğmesi mobilde başparmak bölgesine taşınır (alt dock yanı); düğüm node olarak kalır.

	day_ico.visible = _tier!=0 or pill_h<76
	time_ico.visible = _tier == 2
	comfort_val.visible = _tier >= 1
	var comfort_hbox := comfort_pill.get_node_or_null("HBox") as HBoxContainer
	if comfort_hbox != null:
		comfort_hbox.alignment = BoxContainer.ALIGNMENT_CENTER if _tier == 0 else BoxContainer.ALIGNMENT_BEGIN
		comfort_hbox.add_theme_constant_override("separation", 0 if _tier == 0 else 6)
	if _tier == 0:
		comfort_pill.custom_minimum_size = Vector2(pill_h, pill_h)
		day_val.add_theme_font_size_override("font_size", 20)
		scene_switch_btn.custom_minimum_size = Vector2(124, 48)
		speed_btn.custom_minimum_size = Vector2(58, 48)
		settings_btn.custom_minimum_size = Vector2(48, 48)
	elif _tier == 1:
		comfort_pill.custom_minimum_size = Vector2(0, pill_h)
		scene_switch_btn.custom_minimum_size = Vector2(124, 48)
		speed_btn.custom_minimum_size = Vector2(82, 48)
		settings_btn.custom_minimum_size = Vector2(48, 48)
	else:
		comfort_pill.custom_minimum_size = Vector2(0, pill_h)
		scene_switch_btn.custom_minimum_size = Vector2(184, 48)
		speed_btn.custom_minimum_size = Vector2(82, 48)
		settings_btn.custom_minimum_size = Vector2(48, 48)
	_refresh_scene_switch_label()
	_setup_focus_chain()
	refresh()

func refresh() -> void:
	cash_val.text = _format_tl(GameState.cash, _tier == 0)
	rep_val.text = str(GameState.reputation)
	refresh_day_and_comfort()
	refresh_speed()
	_refresh_scene_switch_label()

func refresh_day_and_comfort() -> void:
	var sid: String = GameState.get_season_id()
	var pid: String = GameState.get_time_period_id()
	day_ico.texture = SEASON_TEX.get(sid, SEASON_TEX["spring"])
	time_ico.texture = PERIOD_TEX.get(pid, PERIOD_TEX["day"])
	var clock_str: String = _get_calm_clock_text()
	if _tier == 2:
		day_val.text = "Gün " + str(GameState.day) + " • " + clock_str + " • " + GameState.get_season_name_tr()
	elif _tier == 1:
		day_val.text = "Gün " + str(GameState.day) + " • " + clock_str
	else:
		day_val.text = "G" + str(GameState.day) + (" " + clock_str if day_ico.visible and GameState.day<100 else "")
	day_pill.tooltip_text = GameState.get_season_name_tr() + " • " + GameState.get_time_period_name_tr()
	var clim: Dictionary = GameState.get_current_room_climate()
	var mood: Dictionary = SimTranslator.evaluate_room_comfort(
		float(clim.get("temp_c", 18.5)),
		float(clim.get("rh_pct", 85.0)),
		float(clim.get("co2_ppm", 780.0))
	)
	var mid: String = String(mood.get("id", "cozy"))
	comfort_ico.texture = COMFORT_TEX.get(mid, COMFORT_TEX["cozy"])
	var short_badges := {
		"cozy": "İdeal",
		"too_hot": "Sıcak",
		"too_cold": "Soğuk",
		"dry": "Kuru",
		"too_humid": "Nemli",
		"stuffy": "Havasız"
	}
	comfort_val.text = String(short_badges.get(mid, "İdeal")) if _tier == 1 else String(mood.get("badge", "Denge İdeal"))
	comfort_pill.tooltip_text = String(mood.get("hint", "")) + " (İklimi ayarlamak için tıkla)"

func _get_calm_clock_text() -> String:
	if GameState.has_method("get_clock_text_tr"):
		return String(GameState.call("get_clock_text_tr"))
	var ratio: float = clampf(GameState.day_progress / 100.0, 0.0, 0.999)
	var total_mins: int = int(floor(ratio * 1080.0)) # 06:00 -> 24:00 (18 saat)
	total_mins = int(total_mins / 15) * 15
	var hr: int = clampi(6 + int(total_mins / 60), 6, 23)
	var mn: int = total_mins % 60
	return "%02d:%02d" % [hr, mn]

func _on_comfort_pill_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		AudioManager.play_sfx("click")
		EventBus.climate_popup_requested.emit()
	elif event is InputEventScreenTouch and event.pressed:
		AudioManager.play_sfx("click")
		EventBus.climate_popup_requested.emit()
	elif event.is_action_pressed("ui_accept"):
		AudioManager.play_sfx("click")
		EventBus.climate_popup_requested.emit()

func refresh_speed() -> void:
	var spd: float = GameState.game_speed
	if spd <= 0.0:
		speed_btn.icon = SPEED_TEX[0.0]
		speed_btn.text = "Dur"
	elif spd < 1.5:
		speed_btn.icon = SPEED_TEX[1.0]
		speed_btn.text = "1x"
	elif spd < 2.5:
		speed_btn.icon = SPEED_TEX[2.0]
		speed_btn.text = "2x"
	else:
		speed_btn.icon = SPEED_TEX[3.0]
		speed_btn.text = "3x"

func _refresh_scene_switch_label() -> void:
	scene_switch_btn.visible = false # MainHUD owns the lower-right map toggle at every width.
	if _is_map_view:
		scene_switch_btn.icon = TEX_HOME
		scene_switch_btn.text = "Atölye" if _compact_mode else "Atölyeye Dön"
	else:
		scene_switch_btn.icon = TEX_MAP
		scene_switch_btn.text = ("Harita" if _compact_mode else "Beşiktaş Haritası") if GameState.partner_is_inside("sude") else "Sude’yi izle"

func _on_scene_switch_pressed() -> void:
	EventBus.world_view_toggled.emit(not _is_map_view)

func _on_speed_pressed() -> void:
	if not GameState.active_crisis.is_empty(): return
	var next_spd: float = 1.0
	if GameState.game_speed <= 0.0:
		next_spd = 1.0
	elif GameState.game_speed < 1.5:
		next_spd = 2.0
	elif GameState.game_speed < 2.5:
		next_spd = 3.0
	else:
		next_spd = 0.0
	GameState.set_game_speed(next_spd)

func _format_tl(val: int, short_form: bool = false) -> String:
	if short_form and val>=1000000: return ("%.1f Mn" % (val/1000000.0)).replace(".",",")
	var s := str(abs(val))
	var out := ""
	var cnt := 0
	for i in range(s.length() - 1, -1, -1):
		out = s[i] + out
		cnt += 1
		if cnt % 3 == 0 and i > 0:
			out = "." + out
	return ("-" if val < 0 else "") + out + ("" if short_form else " TL")
