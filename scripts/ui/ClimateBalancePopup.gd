extends PanelContainer

signal close_requested

@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var mood_label: Label = $VBox/Scroll/Body/StatusCard/VBox/MoodLabel
@onready var hint_label: Label = $VBox/Scroll/Body/StatusCard/VBox/HintLabel
@onready var stage_hint_label: Label = $VBox/Scroll/Body/StatusCard/VBox/StageHintLabel
@onready var temp_val: Label = $VBox/Scroll/Body/TempCard/VBox/TopRow/Val
@onready var temp_zone_bar: Control = $VBox/Scroll/Body/TempCard/VBox/ScaleRow/TempZoneBar
@onready var temp_marker: ColorRect = $VBox/Scroll/Body/TempCard/VBox/ScaleRow/TempZoneBar/Marker
@onready var cool_btn: Button = $VBox/Scroll/Body/TempCard/VBox/ScaleRow/CoolBtn
@onready var heat_btn: Button = $VBox/Scroll/Body/TempCard/VBox/ScaleRow/HeatBtn
@onready var hum_val: Label = $VBox/Scroll/Body/HumCard/VBox/TopRow/Val
@onready var hum_zone_bar: Control = $VBox/Scroll/Body/HumCard/VBox/ScaleRow/HumZoneBar
@onready var hum_marker: ColorRect = $VBox/Scroll/Body/HumCard/VBox/ScaleRow/HumZoneBar/Marker
@onready var dry_btn: Button = $VBox/Scroll/Body/HumCard/VBox/ScaleRow/DryBtn
@onready var hum_btn: Button = $VBox/Scroll/Body/HumCard/VBox/ScaleRow/HumBtn
@onready var air_val: Label = $VBox/Scroll/Body/AirCard/Row/Info/AirVal
@onready var air_btn: Button = $VBox/Scroll/Body/AirCard/Row/AirBtn
@onready var auto_climate_btn: Button = $VBox/Scroll/Body/AutoClimateCard/Row/AutoClimateBtn

var _temp_norm: float = 0.5
var _hum_norm: float = 0.5

func _ready() -> void:
	TouchScrollHelper.attach($VBox/Scroll)
	close_btn.pressed.connect(func(): close_requested.emit())
	cool_btn.pressed.connect(func(): GameState.adjust_room_temp(-1); refresh())
	heat_btn.pressed.connect(func(): GameState.adjust_room_temp(1); refresh())
	dry_btn.pressed.connect(func(): GameState.adjust_room_rh(-1); refresh())
	hum_btn.pressed.connect(func(): GameState.adjust_room_rh(1); refresh())
	air_btn.pressed.connect(func(): GameState.trigger_fresh_air(); refresh())
	auto_climate_btn.pressed.connect(func():
		if GameState.has_method("toggle_auto_setting"):
			GameState.call("toggle_auto_setting", "climate")
		refresh()
	)

	temp_zone_bar.resized.connect(_position_markers)
	hum_zone_bar.resized.connect(_position_markers)

	EventBus.climate_adjusted.connect(func(_t, _r, _a): if visible: refresh())
	EventBus.time_period_changed.connect(func(_p, _l): if visible: refresh())
	EventBus.rack_state_updated.connect(func(_rid): if visible: refresh())
	if EventBus.has_signal("auto_settings_changed"):
		EventBus.connect("auto_settings_changed", func(_s): if visible: refresh())

	# Eksiksiz Gamepad / Steam Deck focus zinciri
	cool_btn.focus_neighbor_top = close_btn.get_path()
	cool_btn.focus_neighbor_right = heat_btn.get_path()
	cool_btn.focus_neighbor_bottom = dry_btn.get_path()
	heat_btn.focus_neighbor_top = close_btn.get_path()
	heat_btn.focus_neighbor_left = cool_btn.get_path()
	heat_btn.focus_neighbor_bottom = hum_btn.get_path()
	dry_btn.focus_neighbor_top = cool_btn.get_path()
	dry_btn.focus_neighbor_right = hum_btn.get_path()
	dry_btn.focus_neighbor_bottom = air_btn.get_path()
	hum_btn.focus_neighbor_top = heat_btn.get_path()
	hum_btn.focus_neighbor_left = dry_btn.get_path()
	hum_btn.focus_neighbor_bottom = air_btn.get_path()
	air_btn.focus_neighbor_top = hum_btn.get_path()
	air_btn.focus_neighbor_bottom = auto_climate_btn.get_path()
	auto_climate_btn.focus_neighbor_top = air_btn.get_path()
	auto_climate_btn.focus_neighbor_bottom = close_btn.get_path()
	close_btn.focus_neighbor_bottom = cool_btn.get_path()
	close_btn.focus_neighbor_top = auto_climate_btn.get_path()
	refresh()

func refresh() -> void:
	var unlocked := GameState.progression.allows("automation")
	$VBox/Scroll/Body/AutoClimateCard.visible = unlocked
	air_btn.focus_neighbor_bottom = auto_climate_btn.get_path() if unlocked else close_btn.get_path()
	close_btn.focus_neighbor_top = auto_climate_btn.get_path() if unlocked else air_btn.get_path()
	var clim: Dictionary = GameState.get_current_room_climate()
	var t_c: float = float(clim.get("temp_c", 18.0))
	var rh: float = float(clim.get("rh_pct", 85.0))
	var co2: float = float(clim.get("co2_ppm", 800.0))

	var mood: Dictionary = SimTranslator.evaluate_room_comfort(t_c, rh, co2)
	var sev: int = int(mood.get("severity", 0))
	mood_label.text = String(mood.get("badge", "Denge İdeal"))
	mood_label.theme_type_variation = &"SuccessLabel" if sev == 0 else (&"DangerLabel" if sev >= 2 else &"InkBoldLabel")
	hint_label.text = String(mood.get("hint", ""))
	if sev>0:
		hint_label.text += " Büyüme yavaşlayabilir." if sev==1 else " Kalite düşebilir, kriz riski artar."
	stage_hint_label.text = GameState.get_active_climate_hint_tr()

	var t_info: Dictionary = SimTranslator.get_temp_level_info(t_c)
	_temp_norm = clampf(float(t_info.get("norm", 0.5)), 0.04, 0.96)
	temp_val.text = String(t_info.get("label", "İdeal"))
	temp_val.theme_type_variation = _tone_to_variation(String(t_info.get("tone", "ok")))
	cool_btn.disabled = GameState.climate_temp_trim <= -3
	heat_btn.disabled = GameState.climate_temp_trim >= 3

	var h_info: Dictionary = SimTranslator.get_rh_level_info(rh)
	_hum_norm = clampf(float(h_info.get("norm", 0.5)), 0.04, 0.96)
	hum_val.text = String(h_info.get("label", "İdeal"))
	hum_val.theme_type_variation = _tone_to_variation(String(h_info.get("tone", "ok")))
	dry_btn.disabled = GameState.climate_rh_trim <= -3
	hum_btn.disabled = GameState.climate_rh_trim >= 3

	var a_info: Dictionary = SimTranslator.get_air_level_info(co2)
	air_val.text = String(a_info.get("label", "Dengeli Hava")) + (" (Aktif)" if GameState.fresh_air_timer > 0.0 else "")
	air_val.theme_type_variation = _tone_to_variation(String(a_info.get("tone", "ok")))

	var raw_auto = GameState.get("auto_settings")
	var auto_d: Dictionary = raw_auto if raw_auto is Dictionary else {}
	var auto_clim_on: bool = bool(auto_d.get("climate", false))
	auto_climate_btn.text = "Oto İklim: Açık" if auto_clim_on else "Oto İklim: Kapalı"
	auto_climate_btn.theme_type_variation = &"GreenButton" if auto_clim_on else &"WoodButton"

	_position_markers()
	call_deferred("_position_markers")

func _position_markers() -> void:
	if is_instance_valid(temp_zone_bar) and is_instance_valid(temp_marker):
		var tw: float = maxf(24.0, temp_zone_bar.size.x)
		var mw: float = temp_marker.size.x
		temp_marker.position = Vector2(roundf(_temp_norm * (tw - mw)), -2.0)
	if is_instance_valid(hum_zone_bar) and is_instance_valid(hum_marker):
		var hw: float = maxf(24.0, hum_zone_bar.size.x)
		var hmw: float = hum_marker.size.x
		hum_marker.position = Vector2(roundf(_hum_norm * (hw - hmw)), -2.0)

func _tone_to_variation(tone: String) -> StringName:
	match tone:
		"ok":
			return &"SuccessLabel"
		"danger", "warn":
			return &"DangerLabel"
		_:
			return &"InkBoldLabel"
