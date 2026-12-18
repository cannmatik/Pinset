extends CanvasLayer

const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const ROOM_STRIP_DEFS := [
	{"id": "fruiting_room", "label": "Üretim", "short": "Üretim", "unlock_lv": 1, "unlock_name": "Sv.1 Kendi Evimiz"},
	{"id": "compost_room", "label": "Kompost", "short": "Kompost", "unlock_lv": 2, "unlock_name": "Sv.2 Külüstür Konteyner"},
	{"id": "packing_cold_room", "label": "Paketleme", "short": "Paket", "unlock_lv": 2, "unlock_name": "Sv.2 Külüstür Konteyner"},
	{"id": "spawn_lab_room", "label": "Misel Lab", "short": "Lab", "unlock_lv": 3, "unlock_name": "Sv.3 Mantar Çadırımız"},
	{"id": "incubation_room", "label": "Kuluçka", "short": "Kuluçka", "unlock_lv": 3, "unlock_name": "Sv.3 Mantar Çadırımız"}
]

@onready var backdrop_dim: ColorRect = $BackdropDim
@onready var safe_area_root: MarginContainer = $SafeAreaRoot
@onready var top_bar: BoxContainer = $SafeAreaRoot/LayoutVBox/TopResourceBar
@onready var room_bar_center: CenterContainer = $SafeAreaRoot/LayoutVBox/RoomBarCenter
@onready var room_bar_hbox: HBoxContainer = $SafeAreaRoot/LayoutVBox/RoomBarCenter/RoomBarPanel/RoomBarHBox
@onready var center_stage: Control = $SafeAreaRoot/LayoutVBox/CenterStage
@onready var drawer_slot: Control = $SafeAreaRoot/LayoutVBox/CenterStage/ActiveDrawerSlot
@onready var workshop_drawer: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ActiveDrawerSlot/WorkshopDrawer
@onready var team_drawer: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ActiveDrawerSlot/TeamDrawer
@onready var market_drawer: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ActiveDrawerSlot/MarketDrawer
@onready var codex_drawer: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ActiveDrawerSlot/CodexDrawer
@onready var settings_modal: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ActiveDrawerSlot/SettingsModal
@onready var crisis_modal: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ActiveDrawerSlot/CrisisCardModal
@onready var climate_modal: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ActiveDrawerSlot/ClimateBalancePopup
@onready var district_modal: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ActiveDrawerSlot/DistrictModal
@onready var toast_banner: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ToastCenter/ToastBanner
@onready var toast_label: Label = $SafeAreaRoot/LayoutVBox/CenterStage/ToastCenter/ToastBanner/ToastLabel
@onready var bottom_dock: CenterContainer = $SafeAreaRoot/LayoutVBox/BottomDock
@onready var partner_bubble: PanelContainer = $PartnerBubble
@onready var partner_speaker_label: Label = $PartnerBubble/VBox/SpeakerLabel
@onready var partner_quote_label: Label = $PartnerBubble/VBox/QuoteLabel
@onready var radial_menu: Control = $RadialRackMenu
@onready var seed_wheel: PanelContainer = $SeedWheelPopup

var _drawers: Dictionary = {}
var _room_buttons: Dictionary = {}
var _active_room_id: String = "fruiting_room"
var _compact_room_bar: bool = false
var _active_drawer: String = ""
var _is_map_view: bool = false
var _toast_tween: Tween = null
var _bubble_tween: Tween = null
var _bubble_avoid_provider: Callable = Callable()
var _debug_panel: PanelContainer = null
var _speed_before_crisis: float = 1.0

func _ready() -> void:
	_drawers = {
		"workshop": workshop_drawer,
		"team": team_drawer,
		"market": market_drawer,
		"codex": codex_drawer
	}

	backdrop_dim.gui_input.connect(_on_backdrop_input)
	for d in _drawers.values():
		d.set_anchors_preset(Control.PRESET_TOP_LEFT)
		d.clip_contents = true
		d.close_requested.connect(close_all_modals)
	settings_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	settings_modal.clip_contents = true
	settings_modal.close_requested.connect(close_all_modals)

	crisis_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	crisis_modal.clip_contents = true
	crisis_modal.resolved.connect(_on_crisis_resolved)

	climate_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	climate_modal.clip_contents = true
	climate_modal.close_requested.connect(close_all_modals)

	district_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	district_modal.clip_contents = true
	district_modal.close_requested.connect(close_all_modals)

	radial_menu.seed_wheel_requested.connect(_on_seed_wheel_requested)
	seed_wheel.visibility_changed.connect(_sync_backdrop_state)

	EventBus.drawer_requested.connect(open_drawer)
	EventBus.settings_requested.connect(open_settings)
	EventBus.climate_controls_requested.connect(open_climate_modal)
	EventBus.district_selected.connect(open_district_modal)
	EventBus.rack_clicked.connect(_on_rack_clicked)
	EventBus.crisis_card_triggered.connect(open_crisis)
	EventBus.toast_requested.connect(_show_toast)
	if EventBus.has_signal("partner_quote_requested"):
		EventBus.connect("partner_quote_requested", _on_partner_quote_requested)
	if EventBus.has_signal("room_changed"):
		EventBus.connect("room_changed", _on_room_changed)
	EventBus.facility_upgraded.connect(func(_lv): refresh_room_bar())
	EventBus.world_view_toggled.connect(func(is_map: bool):
		_is_map_view = is_map
		if is_instance_valid(room_bar_center):
			room_bar_center.visible = not is_map
		hide_partner_bubble()
		close_all_modals()
	)

	_build_room_bar()
	get_viewport().size_changed.connect(_on_viewport_size_changed)
	center_stage.resized.connect(_layout_modals)
	_on_viewport_size_changed()
	if _is_test_tools_enabled() and OS.has_feature("web"):
		_spawn_web_test_pill()

func _build_room_bar() -> void:
	for c in room_bar_hbox.get_children():
		c.queue_free()
	_room_buttons.clear()
	var btns: Array[Button] = []
	for rd in ROOM_STRIP_DEFS:
		var rid: String = String(rd["id"])
		var b := Button.new()
		b.custom_minimum_size = Vector2(96.0, 38.0)
		b.pressed.connect(func(): _on_room_btn_pressed(rid))
		room_bar_hbox.add_child(b)
		_room_buttons[rid] = b
		btns.append(b)
	for i in range(btns.size()):
		btns[i].focus_neighbor_left = btns[(i - 1 + btns.size()) % btns.size()].get_path()
		btns[i].focus_neighbor_right = btns[(i + 1) % btns.size()].get_path()
	refresh_room_bar()

func _on_room_changed(room_id: String) -> void:
	_active_room_id = room_id
	refresh_room_bar()

func _on_room_btn_pressed(room_id: String) -> void:
	if crisis_modal.visible:
		return
	var unlocked: bool = _is_room_unlocked_safe(room_id)
	close_all_modals()
	_active_room_id = room_id
	if unlocked:
		if GameState.has_method("set_active_room"):
			GameState.call("set_active_room", room_id)
		elif EventBus.has_signal("room_changed"):
			EventBus.emit_signal("room_changed", room_id)
	else:
		if EventBus.has_signal("room_changed"):
			EventBus.emit_signal("room_changed", room_id)
	refresh_room_bar()

func _is_room_unlocked_safe(room_id: String) -> bool:
	if GameState.has_method("is_room_unlocked"):
		return bool(GameState.call("is_room_unlocked", room_id))
	for rd in ROOM_STRIP_DEFS:
		if String(rd["id"]) == room_id:
			return GameState.facility_level >= int(rd["unlock_lv"])
	return true

func set_active_room_visual(room_id: String) -> void:
	_active_room_id = room_id
	for rd in ROOM_STRIP_DEFS:
		var rid: String = String(rd["id"])
		if not _room_buttons.has(rid):
			continue
		var b: Button = _room_buttons[rid]
		var unlocked: bool = _is_room_unlocked_safe(rid)
		b.icon = null if unlocked else TEX_LOCK
		b.theme_type_variation = &"ActiveTabButton" if (rid == _active_room_id and unlocked) else &"WoodButton"
		b.modulate = Color(1.0, 1.0, 1.0, 1.0) if unlocked else Color(0.82, 0.78, 0.72, 0.92)

func refresh_room_bar() -> void:
	if not is_instance_valid(room_bar_center):
		return
	room_bar_center.visible = not _is_map_view
	var cur_room: String = _active_room_id
	if cur_room == "":
		var gs_room: Variant = GameState.get("active_room")
		cur_room = String(gs_room) if typeof(gs_room) == TYPE_STRING and String(gs_room) != "" else "fruiting_room"
		_active_room_id = cur_room
	for rd in ROOM_STRIP_DEFS:
		var rid: String = String(rd["id"])
		if not _room_buttons.has(rid):
			continue
		var b: Button = _room_buttons[rid]
		var unlocked: bool = _is_room_unlocked_safe(rid)
		var lbl: String = String(rd["short"] if _compact_room_bar else rd["label"])
		b.text = lbl
		b.icon = null if unlocked else TEX_LOCK
		b.custom_minimum_size = Vector2(82.0 if _compact_room_bar else 112.0, 38.0 if _compact_room_bar else 36.0)
		if rid == cur_room:
			b.theme_type_variation = &"ActiveTabButton"
		else:
			b.theme_type_variation = &"WoodButton"
		b.modulate = Color(1.0, 1.0, 1.0, 1.0) if (unlocked or rid == cur_room) else Color(0.82, 0.78, 0.72, 0.92)
		b.tooltip_text = (lbl + " Odası") if unlocked else (lbl + " • " + String(rd["unlock_name"]) + " ile açılır (Önizlemek için tıkla)")

func has_active_modal() -> bool:
	return _active_drawer != "" or settings_modal.visible or crisis_modal.visible or climate_modal.visible or district_modal.visible or radial_menu.visible or seed_wheel.visible

func _on_backdrop_input(event: InputEvent) -> void:
	if crisis_modal.visible:
		return
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		close_all_modals()
	elif event is InputEventScreenTouch and event.pressed:
		close_all_modals()

func open_crisis(payload: Dictionary) -> void:
	if GameState.game_speed > 0.0:
		_speed_before_crisis = GameState.game_speed
	GameState.set_game_speed(0.0)
	close_all_modals()
	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	crisis_modal.apply_responsive(vp_size)
	crisis_modal.populate(payload)
	crisis_modal.visible = true
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()

func _on_crisis_resolved() -> void:
	crisis_modal.visible = false
	GameState.set_game_speed(maxf(1.0, _speed_before_crisis))
	_sync_backdrop_state()

func open_drawer(tab_id: String) -> void:
	if crisis_modal.visible:
		return
	if _active_drawer == tab_id and _drawers.has(tab_id) and _drawers[tab_id].visible:
		close_all_modals()
		return
	if not _drawers.has(tab_id):
		return

	close_all_modals()
	_active_drawer = tab_id
	var target: PanelContainer = _drawers[tab_id]
	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	if tab_id == "workshop" and target.has_method("open_on_current_room"):
		target.open_on_current_room()
	if target.has_method("apply_responsive"):
		target.apply_responsive(vp_size)
	if target.has_method("refresh"):
		target.refresh()
	target.visible = true
	bottom_dock.set_active_tab(tab_id)
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()

	if InputHelper.is_gamepad() and target.has_node("VBox/Header/CloseBtn"):
		target.get_node("VBox/Header/CloseBtn").grab_focus()

func open_settings() -> void:
	if crisis_modal.visible:
		return
	if settings_modal.visible:
		close_all_modals()
		return
	close_all_modals()
	if settings_modal.has_method("refresh"):
		settings_modal.refresh()
	settings_modal.visible = true
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()
	if InputHelper.is_gamepad() and settings_modal.has_node("VBox/AudioCard/VBox/MasterRow/Slider"):
		settings_modal.get_node("VBox/AudioCard/VBox/MasterRow/Slider").grab_focus()

func open_climate_modal() -> void:
	if crisis_modal.visible:
		return
	if climate_modal.visible:
		close_all_modals()
		return
	close_all_modals()
	climate_modal.refresh()
	climate_modal.visible = true
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()
	if InputHelper.is_gamepad() and climate_modal.has_node("VBox/Scroll/Body/TempCard/VBox/ScaleRow/CoolBtn"):
		climate_modal.get_node("VBox/Scroll/Body/TempCard/VBox/ScaleRow/CoolBtn").grab_focus()

func open_district_modal(dist_id: String) -> void:
	if crisis_modal.visible:
		return
	close_all_modals()
	district_modal.open_for_district(dist_id)
	district_modal.visible = true
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()
	if InputHelper.is_gamepad() and district_modal.has_node("VBox/Header/CloseBtn"):
		district_modal.get_node("VBox/Header/CloseBtn").grab_focus()

func set_bubble_avoid_provider(cb: Callable) -> void:
	_bubble_avoid_provider = cb

func _on_partner_quote_requested(char_id: String, quote_text: String, screen_pos: Vector2) -> void:
	show_partner_bubble(char_id, quote_text, screen_pos)

func show_partner_bubble(char_id: String, quote_text: String, screen_pos: Vector2) -> void:
	var txt: String = quote_text.strip_edges()
	if txt == "" or _is_map_view or has_active_modal():
		hide_partner_bubble()
		return

	var speaker: String = ""
	if char_id != "":
		var ch: Dictionary = GameData.character_by_id.get(char_id, {})
		speaker = String(ch.get("name", char_id.capitalize()))
	partner_speaker_label.text = speaker
	partner_speaker_label.visible = speaker != ""

	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	var max_w: float = minf(268.0, maxf(180.0, vp_size.x - 36.0))
	partner_quote_label.custom_minimum_size = Vector2(minf(max_w - 24.0, 232.0), 0.0)
	partner_quote_label.text = txt

	partner_bubble.custom_minimum_size = Vector2(0.0, 0.0)
	partner_bubble.size = Vector2(max_w, 0.0)
	partner_bubble.reset_size()
	partner_bubble.visible = true
	partner_bubble.modulate = Color(1.0, 1.0, 1.0, 1.0)
	_position_partner_bubble(screen_pos, vp_size)
	call_deferred("_position_partner_bubble", screen_pos, vp_size)

	if _bubble_tween and _bubble_tween.is_valid():
		_bubble_tween.kill()
	_bubble_tween = create_tween()
	_bubble_tween.tween_interval(2.5)
	_bubble_tween.tween_property(partner_bubble, "modulate:a", 0.0, 0.35)
	_bubble_tween.tween_callback(func(): partner_bubble.visible = false)

func hide_partner_bubble() -> void:
	if _bubble_tween and _bubble_tween.is_valid():
		_bubble_tween.kill()
		_bubble_tween = null
	if is_instance_valid(partner_bubble):
		partner_bubble.visible = false
		partner_bubble.modulate = Color(1.0, 1.0, 1.0, 1.0)

func _position_partner_bubble(screen_pos: Vector2, vp_size: Vector2) -> void:
	if not is_instance_valid(partner_bubble) or not partner_bubble.visible:
		return
	var max_w: float = minf(268.0, maxf(180.0, vp_size.x - 36.0))
	partner_bubble.size = Vector2(max_w, 0.0)
	partner_bubble.reset_size()
	var bsz: Vector2 = partner_bubble.get_combined_minimum_size()
	bsz.x = minf(max_w, maxf(bsz.x, 196.0))
	partner_bubble.size = Vector2(roundf(bsz.x), roundf(bsz.y))
	bsz = partner_bubble.size

	var min_x: float = 12.0
	var max_x: float = maxf(min_x, vp_size.x - bsz.x - 12.0)
	var room_h: float = room_bar_center.size.y + 8.0 if (is_instance_valid(room_bar_center) and room_bar_center.visible) else 0.0
	var top_safe: float = maxf(68.0, top_bar.size.y + room_h + 18.0)
	var bot_safe: float = maxf(top_safe + bsz.y, vp_size.y - maxf(76.0, bottom_dock.size.y + 20.0))
	var max_y: float = maxf(top_safe, bot_safe - bsz.y)

	var avoid_rects: Array = []
	if _bubble_avoid_provider.is_valid():
		var raw: Variant = _bubble_avoid_provider.call()
		if typeof(raw) == TYPE_ARRAY:
			avoid_rects = raw
	# Karakterin gövdesi ve ayak altındaki altın seçim halkasını da kapatma
	avoid_rects.append(Rect2(screen_pos.x - 34.0, screen_pos.y - 4.0, 68.0, 96.0))

	var candidates: Array[Vector2] = [
		Vector2(screen_pos.x + 40.0, screen_pos.y + 10.0 - bsz.y * 0.35),
		Vector2(screen_pos.x - bsz.x - 40.0, screen_pos.y + 10.0 - bsz.y * 0.35),
		Vector2(screen_pos.x - bsz.x * 0.5, screen_pos.y - bsz.y - 12.0),
		Vector2(screen_pos.x - bsz.x * 0.5, screen_pos.y + 98.0),
		Vector2((vp_size.x - bsz.x) * 0.5, max_y)
	]

	var best_pos := Vector2(clampf(candidates[0].x, min_x, max_x), clampf(candidates[0].y, top_safe, max_y))
	var best_overlap: float = INF
	for c in candidates:
		var clamped := Vector2(clampf(c.x, min_x, max_x), clampf(c.y, top_safe, max_y))
		var rect := Rect2(clamped, bsz)
		var ov: float = 0.0
		for ar in avoid_rects:
			if ar is Rect2 and rect.intersects(ar):
				var inter: Rect2 = rect.intersection(ar)
				ov += inter.size.x * inter.size.y
		if ov < best_overlap:
			best_overlap = ov
			best_pos = clamped
			if ov <= 0.1:
				break

	partner_bubble.position = Vector2(roundf(best_pos.x), roundf(best_pos.y))

func close_all_modals() -> void:
	hide_partner_bubble()
	_active_drawer = ""
	for d in _drawers.values():
		d.visible = false
	settings_modal.visible = false
	climate_modal.visible = false
	district_modal.visible = false
	radial_menu.close_menu()
	seed_wheel.close_popup()
	bottom_dock.set_active_tab("")
	_sync_backdrop_state()

func _on_rack_clicked(rack_id: int, screen_pos: Vector2) -> void:
	close_all_modals()
	radial_menu.open_for_rack(rack_id, screen_pos)

func _on_seed_wheel_requested(rack_id: int, screen_pos: Vector2) -> void:
	close_all_modals()
	seed_wheel.open_for_rack(rack_id, screen_pos)
	_sync_backdrop_state()

func _sync_backdrop_state() -> void:
	var any_modal: bool = _active_drawer != "" or settings_modal.visible or crisis_modal.visible or climate_modal.visible or district_modal.visible or seed_wheel.visible
	backdrop_dim.visible = any_modal
	backdrop_dim.color = Color(0.07, 0.03, 0.015, 0.28 if seed_wheel.visible else 0.48)

func _on_viewport_size_changed() -> void:
	PlatformService.sync_responsive_viewport_scale(get_window())
	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	PlatformService.apply_safe_area_margins(safe_area_root, 10)
	top_bar.apply_responsive(vp_size)
	_compact_room_bar = PlatformService.is_compact_width(vp_size)
	refresh_room_bar()
	bottom_dock.apply_responsive(vp_size)
	crisis_modal.apply_responsive(vp_size)
	for d in _drawers.values():
		if d.has_method("apply_responsive"):
			d.apply_responsive(vp_size)
	call_deferred("_layout_modals")

func _layout_modals() -> void:
	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	var stage_size: Vector2 = center_stage.size
	if stage_size.x < 100.0 or stage_size.y < 100.0:
		stage_size = Vector2(maxf(280.0, vp_size.x - 20.0), maxf(280.0, vp_size.y - 160.0))

	var portrait: bool = PlatformService.is_portrait(vp_size)
	var wide_pc: bool = (not portrait) and stage_size.x >= 960.0
	for d in _drawers.values():
		d.set_anchors_preset(Control.PRESET_TOP_LEFT)
		var max_w: float = 1180.0 if wide_pc else 920.0
		var max_h: float = 560.0 if wide_pc else 500.0
		var pad_x: float = 20.0 if wide_pc else 16.0
		var w: float = roundf(minf(stage_size.x - pad_x, max_w) if not portrait else (stage_size.x - 8.0))
		d.size.x = w
		var h: float = roundf(minf(stage_size.y - 12.0, max_h) if not portrait else clampf(stage_size.y - 12.0, 320.0, stage_size.y - 12.0))
		var px: float = roundf(maxf(0.0, (stage_size.x - w) * 0.5))
		var py: float = roundf((stage_size.y - h) if portrait else maxf(0.0, (stage_size.y - h) * 0.5))
		d.position = Vector2(px, py)
		d.size = Vector2(w, h)

	settings_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	var sw: float = roundf(minf(stage_size.x - 16.0, 480.0))
	settings_modal.size.x = sw
	var sh: float = roundf(minf(stage_size.y - 16.0, 390.0))
	settings_modal.position = Vector2(roundf(maxf(0.0, (stage_size.x - sw) * 0.5)), roundf(maxf(0.0, (stage_size.y - sh) * 0.5)))
	settings_modal.size = Vector2(sw, sh)

	crisis_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	var cw: float = roundf(minf(stage_size.x - 16.0, 660.0 if wide_pc else 620.0))
	crisis_modal.size.x = cw
	var ch: float = roundf(minf(stage_size.y - 16.0, 440.0) if not portrait else minf(stage_size.y - 16.0, 460.0))
	crisis_modal.position = Vector2(roundf(maxf(0.0, (stage_size.x - cw) * 0.5)), roundf(maxf(0.0, (stage_size.y - ch) * 0.5)))
	crisis_modal.size = Vector2(cw, ch)

	climate_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	var clw: float = roundf(minf(stage_size.x - 16.0, 560.0))
	climate_modal.size.x = clw
	var clh: float = roundf(minf(stage_size.y - 12.0, 535.0) if not portrait else minf(stage_size.y - 12.0, 620.0))
	climate_modal.position = Vector2(roundf(maxf(0.0, (stage_size.x - clw) * 0.5)), roundf(maxf(0.0, (stage_size.y - clh) * 0.5)))
	climate_modal.size = Vector2(clw, clh)

	district_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	var dw: float = roundf(minf(stage_size.x - 16.0, 580.0))
	district_modal.size.x = dw
	var dh: float = roundf(minf(stage_size.y - 12.0, 520.0) if not portrait else minf(stage_size.y - 12.0, 620.0))
	district_modal.position = Vector2(roundf(maxf(0.0, (stage_size.x - dw) * 0.5)), roundf(maxf(0.0, (stage_size.y - dh) * 0.5)))
	district_modal.size = Vector2(dw, dh)

func _show_toast(msg: String, kind: String) -> void:
	toast_label.text = msg
	match kind:
		"success":
			toast_label.theme_type_variation = &"SuccessLabel"
		"warning":
			toast_label.theme_type_variation = &"DangerLabel"
		_:
			toast_label.theme_type_variation = &"InkBoldLabel"
	toast_banner.visible = true
	toast_banner.modulate = Color(1, 1, 1, 1)
	if _toast_tween and _toast_tween.is_valid():
		_toast_tween.kill()
	_toast_tween = create_tween()
	_toast_tween.tween_interval(2.0)
	_toast_tween.tween_property(toast_banner, "modulate:a", 0.0, 0.5)
	_toast_tween.tween_callback(func(): toast_banner.visible = false)

func _unhandled_input(event: InputEvent) -> void:
	if crisis_modal.visible:
		return
	if event.is_action_pressed("ui_close_modal"):
		if _active_drawer != "" or settings_modal.visible or climate_modal.visible or district_modal.visible or radial_menu.visible or seed_wheel.visible:
			close_all_modals()
			get_viewport().set_input_as_handled()
			return
	if event.is_action_pressed("ui_tab_1"):
		open_drawer("workshop")
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("ui_tab_2"):
		open_drawer("team")
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("ui_tab_3"):
		open_drawer("market")
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("ui_tab_4"):
		open_drawer("codex")
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("tab_prev"):
		_cycle_tab(-1)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("tab_next"):
		_cycle_tab(1)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("toggle_world"):
		EventBus.world_view_toggled.emit(not _is_map_view)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("toggle_pause"):
		GameState.set_game_speed(1.0 if GameState.game_speed <= 0.0 else 0.0)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("debug_overlay") and _is_test_tools_enabled():
		_toggle_debug_overlay()
		get_viewport().set_input_as_handled()

func _is_test_tools_enabled() -> bool:
	if OS.is_debug_build():
		return true
	if OS.has_feature("web") and Engine.has_singleton("JavaScriptBridge"):
		var res: Variant = JavaScriptBridge.eval("window.location.search.indexOf('test=1') >= 0")
		return bool(res)
	return false

func _spawn_web_test_pill() -> void:
	var btn := Button.new()
	btn.name = "WebTestExplorerPill"
	btn.text = "Evreler (Test)"
	btn.theme_type_variation = &"WoodButton"
	btn.custom_minimum_size = Vector2(124, 38)
	btn.position = Vector2(14, 72)
	btn.pressed.connect(_toggle_debug_overlay)
	add_child(btn)

func _cycle_tab(step: int) -> void:
	var order: Array = bottom_dock.TAB_ORDER
	if _active_drawer == "":
		open_drawer(String(order[0] if step > 0 else order[order.size() - 1]))
		return
	var idx: int = order.find(_active_drawer)
	if idx < 0:
		open_drawer(String(order[0]))
		return
	var next_idx: int = (idx + step + order.size()) % order.size()
	open_drawer(String(order[next_idx]))

func _toggle_debug_overlay() -> void:
	if not _is_test_tools_enabled():
		return
	if _debug_panel == null:
		var vp: Vector2 = get_viewport().get_visible_rect().size
		var pw: float = minf(390.0, maxf(290.0, vp.x - 24.0))
		var ph: float = minf(480.0, maxf(300.0, vp.y - 140.0))
		_debug_panel = PanelContainer.new()
		_debug_panel.position = Vector2(16, 76)
		_debug_panel.custom_minimum_size = Vector2(pw, ph)
		_debug_panel.size = Vector2(pw, ph)

		var outer := VBoxContainer.new()
		outer.add_theme_constant_override("separation", 6)
		_debug_panel.add_child(outer)

		var hdr := HBoxContainer.new()
		hdr.add_theme_constant_override("separation", 8)
		outer.add_child(hdr)

		var title := Label.new()
		title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		title.theme_type_variation = &"WoodTitleLabel"
		title.add_theme_font_size_override("font_size", 20)
		title.text = "Evre & Senaryo Gezgini"
		hdr.add_child(title)

		var close_dbg := Button.new()
		close_dbg.custom_minimum_size = Vector2(40, 36)
		close_dbg.theme_type_variation = &"WoodButton"
		close_dbg.text = "X"
		close_dbg.pressed.connect(func(): _debug_panel.visible = false)
		hdr.add_child(close_dbg)

		var sc := ScrollContainer.new()
		sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
		outer.add_child(sc)

		var vb := VBoxContainer.new()
		vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		vb.add_theme_constant_override("separation", 8)
		sc.add_child(vb)

		var l_tiers := Label.new()
		l_tiers.theme_type_variation = &"WoodSuccessLabel"
		l_tiers.text = "1) Tesis Evreleri (Tek Tık)"
		vb.add_child(l_tiers)

		var g_tiers := GridContainer.new()
		g_tiers.columns = 2
		g_tiers.add_theme_constant_override("h_separation", 6)
		g_tiers.add_theme_constant_override("v_separation", 6)
		vb.add_child(g_tiers)
		for row_def in [
			[1, "Sv.1 Ev / Balkon"],
			[2, "Sv.2 Konteyner"],
			[3, "Sv.3 Çadır+Şirket"],
			[4, "Sv.4 Ranzalı Sera"],
			[5, "Sv.5 İzole Oda"],
			[6, "Sv.6 Biyoteknoloji"]
		]:
			var lv_num: int = int(row_def[0])
			var b := Button.new()
			b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			b.custom_minimum_size = Vector2(0, 40)
			b.theme_type_variation = &"WoodButton"
			b.text = String(row_def[1])
			b.pressed.connect(func(): GameState.apply_showcase_tier(lv_num))
			g_tiers.add_child(b)

		var l_rack := Label.new()
		l_rack.theme_type_variation = &"WoodSuccessLabel"
		l_rack.text = "2) Raf #1 Büyüme Evreleri"
		vb.add_child(l_rack)

		var g_rack := GridContainer.new()
		g_rack.columns = 3
		g_rack.add_theme_constant_override("h_separation", 6)
		g_rack.add_theme_constant_override("v_separation", 6)
		vb.add_child(g_rack)
		for r_def in [
			["compost", "Kompost"],
			["incubation", "Kuluçka"],
			["ready_to_fruit", "Şokla!"],
			["fruiting_pin", "Pinleme"],
			["fruiting_cap", "Şapka"],
			["harvest_ready", "HASAT!"]
		]:
			var st_key: String = String(r_def[0])
			var rb := Button.new()
			rb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			rb.custom_minimum_size = Vector2(0, 40)
			rb.theme_type_variation = &"WoodButton"
			rb.text = String(r_def[1])
			rb.pressed.connect(func(): GameState.set_rack_stage_for_debug(1, st_key))
			g_rack.add_child(rb)

		var l_cr := Label.new()
		l_cr.theme_type_variation = &"WoodSuccessLabel"
		l_cr.text = "3) Kriz, Denetim & Rıfkı"
		vb.add_child(l_cr)

		var g_cr := GridContainer.new()
		g_cr.columns = 2
		g_cr.add_theme_constant_override("h_separation", 6)
		g_cr.add_theme_constant_override("v_separation", 6)
		vb.add_child(g_cr)
		for cr_def in [
			["baron_rifki_dumping", "Kral Rıfkı Damping"],
			["official_hygiene_inspection", "Hijyen Denetimi"],
			["cold_chain_audit", "Soğuk Zincir Denetimi"],
			["trichoderma_green_mold", "Yeşil Küf Krizi"],
			["false_alarm_metabolites", "Yanlış Alarm"]
		]:
			var cr_key: String = String(cr_def[0])
			var cb := Button.new()
			cb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			cb.custom_minimum_size = Vector2(0, 40)
			cb.theme_type_variation = &"WoodButton"
			cb.text = String(cr_def[1])
			cb.pressed.connect(func():
				_debug_panel.visible = false
				GameState.trigger_crisis_by_id(cr_key, 1)
			)
			g_cr.add_child(cb)

		var l_tools := Label.new()
		l_tools.theme_type_variation = &"WoodSuccessLabel"
		l_tools.text = "4) Hızlı Araçlar"
		vb.add_child(l_tools)

		var unlock_all := Button.new()
		unlock_all.custom_minimum_size = Vector2(0, 44)
		unlock_all.theme_type_variation = &"GreenButton"
		unlock_all.text = "Hepsini Aç (32 Makine + 5 İşçi + 6 Bölge)"
		unlock_all.pressed.connect(func(): GameState.unlock_everything_for_debug())
		vb.add_child(unlock_all)

		var h_row := HBoxContainer.new()
		h_row.add_theme_constant_override("separation", 6)
		vb.add_child(h_row)

		var add_cash := Button.new()
		add_cash.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		add_cash.custom_minimum_size = Vector2(0, 42)
		add_cash.theme_type_variation = &"GreenButton"
		add_cash.text = "+500.000 TL"
		add_cash.pressed.connect(func():
			GameState.cash += 500000
			EventBus.cash_changed.emit(GameState.cash, 500000, Vector2.ZERO)
		)
		h_row.add_child(add_cash)

		var intro_btn := Button.new()
		intro_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		intro_btn.custom_minimum_size = Vector2(0, 42)
		intro_btn.theme_type_variation = &"WoodButton"
		intro_btn.text = "İntroyu Oynat"
		intro_btn.pressed.connect(func():
			_debug_panel.visible = false
			get_tree().change_scene_to_file("res://scenes/IntroCutscene.tscn")
		)
		h_row.add_child(intro_btn)

		var rst := Button.new()
		rst.custom_minimum_size = Vector2(0, 42)
		rst.theme_type_variation = &"WoodButton"
		rst.text = "Kaydı Sıfırla (Baştan Başla)"
		rst.pressed.connect(func(): GameState.reset_save_for_debug())
		vb.add_child(rst)

		add_child(_debug_panel)
		_debug_panel.visible = true
	else:
		_debug_panel.visible = not _debug_panel.visible
