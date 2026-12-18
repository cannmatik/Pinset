extends CanvasLayer

const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const TEX_HOME := preload("res://assets/ui/icons/icon_workshop_home.png")
const TEX_MAP := preload("res://assets/ui/icons/icon_map_besiktas.png")
const TEX_CLOSE := preload("res://assets/ui/icons/icon_close_x.png")
const ROOM_STRIP_DEFS := [
	{"id": "fruiting_room", "label": "Üretim", "full": "Üretim Odası", "short": "Üretim", "unlock_lv": 1, "unlock_name": "Sv.1 Kendi Evimiz"},
	{"id": "compost_room", "label": "Kompost", "full": "Kompost & Poşetleme", "short": "Kompost", "unlock_lv": 2, "unlock_name": "Sv.2 Külüstür Konteyner"},
	{"id": "packing_cold_room", "label": "Paketleme", "full": "Soğuk Depo & Paketleme", "short": "Paket", "unlock_lv": 2, "unlock_name": "Sv.2 Külüstür Konteyner"},
	{"id": "spawn_lab_room", "label": "Misel Lab", "full": "Misel & Steril Lab", "short": "Lab", "unlock_lv": 3, "unlock_name": "Sv.3 Mantar Çadırımız"},
	{"id": "incubation_room", "label": "Kuluçka", "full": "Kuluçka Odası", "short": "Kuluçka", "unlock_lv": 3, "unlock_name": "Sv.3 Mantar Çadırımız"}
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
@onready var racks_modal: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ActiveDrawerSlot/RacksManagerModal
@onready var toast_banner: PanelContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ToastCenter/ToastBanner
@onready var toast_label: Label = $SafeAreaRoot/LayoutVBox/CenterStage/ToastCenter/ToastBanner/ToastLabel
@onready var thumb_zone_bar: HBoxContainer = $SafeAreaRoot/LayoutVBox/CenterStage/ThumbZoneBar
@onready var rooms_float_btn: Button = $SafeAreaRoot/LayoutVBox/CenterStage/ThumbZoneBar/WorkshopButtons/RoomsFloatBtn
@onready var racks_float_btn: Button = $SafeAreaRoot/LayoutVBox/CenterStage/ThumbZoneBar/WorkshopButtons/RacksFloatBtn
@onready var map_float_btn: Button = $SafeAreaRoot/LayoutVBox/CenterStage/ThumbZoneBar/MapFloatBtn
@onready var bottom_dock: CenterContainer = $SafeAreaRoot/LayoutVBox/BottomDock
@onready var partner_bubble: PanelContainer = $PartnerBubble
@onready var partner_speaker_label: Label = $PartnerBubble/VBox/SpeakerLabel
@onready var partner_quote_label: Label = $PartnerBubble/VBox/QuoteLabel
@onready var radial_menu: Control = $RadialRackMenu
@onready var seed_wheel: PanelContainer = $SeedWheelPopup

var _drawers: Dictionary = {}
var _room_buttons: Dictionary = {}
var _active_room_id: String = ""
var _compact_room_bar: bool = false
var _active_drawer: String = ""
var cashbook := preload("res://scripts/ui/Cashbook.gd").new()
var station := preload("res://scripts/ui/StationCard.gd").new()
var _is_map_view: bool = false
var _toast_tween: Tween = null
var _bubble_tween: Tween = null
var _bubble_avoid_provider: Callable = Callable()
var _debug_panel: PanelContainer = null
var _rooms_modal: PanelContainer = null
var _rooms_list_box: VBoxContainer = null
var _rooms_header_info: Label = null
var _rooms_return_btn: Button = null
var _speed_before_crisis: float = 1.0

var lessons := preload("res://scripts/ui/TutorialDirector.gd").new()

func _ready() -> void:
	add_child(lessons)
	EventBus.lesson_requested.connect(func(id):
		if racks_modal.visible: lessons.guide_racks(racks_modal,id=="racks_refresh")
		elif _drawers.has(_active_drawer): lessons.start(id,_drawers[_active_drawer])
		_layout_modals.call_deferred())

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

	racks_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	racks_modal.clip_contents = true
	racks_modal.close_requested.connect(close_all_modals)
	racks_modal.layout_changed.connect(func():
		if racks_modal.visible:
			call_deferred("_layout_modals")
	)
	racks_modal.seed_select_requested.connect(_on_seed_wheel_requested)
	EventBus.bulk_seed_requested.connect(_on_seed_wheel_requested.bind(0,Vector2.ZERO))

	radial_menu.seed_wheel_requested.connect(_on_seed_wheel_requested)
	seed_wheel.visibility_changed.connect(_sync_backdrop_state)

	EventBus.raisa_board_requested.connect(func():
		if crisis_modal.visible: return
		close_all_modals()
		_drawers.codex.set_subtab("raisa")
		open_drawer("codex"))
	EventBus.workshop_tab_requested.connect(func(tab):
		if crisis_modal.visible: return
		close_all_modals()
		open_drawer("workshop")
		_drawers.workshop._set_main_tab(tab))
	EventBus.contract_requested.connect(func(id):
		if crisis_modal.visible: return
		if not GameState.company_founded:
			EventBus.workshop_tab_requested.emit("facility")
			return
		close_all_modals()
		_drawers.market.contract_target = id
		_drawers.market.section = "contracts"
		_drawers.market.get_node("VBox/Scroll").scroll_vertical = 0
		open_drawer("market"))
	EventBus.story_requested.connect(func(id):
		if crisis_modal.visible:
			return
		close_all_modals()
		_drawers["codex"].open_story(id)
		open_drawer("codex")
	)
	EventBus.inventory_changed.connect(_refresh_thumb_buttons)
	EventBus.partner_place_changed.connect(func(id,_place):
		if id == "sude": _refresh_thumb_buttons())
	EventBus.progression_changed.connect(_refresh_thumb_buttons)
	EventBus.drawer_requested.connect(open_drawer)
	EventBus.settings_requested.connect(open_settings)
	EventBus.climate_controls_requested.connect(open_climate_modal)
	EventBus.district_selected.connect(open_district_modal)
	EventBus.shop_selected.connect(open_district_modal)
	EventBus.rack_clicked.connect(_on_rack_clicked)
	EventBus.crisis_card_triggered.connect(open_crisis)
	EventBus.toast_requested.connect(_show_toast)
	if EventBus.has_signal("partner_quote_requested"):
		EventBus.connect("partner_quote_requested", _on_partner_quote_requested)
	if EventBus.has_signal("room_changed"):
		EventBus.connect("room_changed", _on_room_changed)
	if EventBus.has_signal("guide_step_changed"):
		EventBus.guide_step_changed.connect(func(_s): _refresh_thumb_buttons())
	if EventBus.has_signal("racks_modal_requested"):
		EventBus.connect("racks_modal_requested", open_racks_modal)
	if EventBus.has_signal("rack_state_updated"):
		EventBus.rack_state_updated.connect(func(_rid): _refresh_thumb_buttons())
	if EventBus.has_signal("rack_harvested"):
		EventBus.rack_harvested.connect(func(_rid, _mid, _kg): _refresh_thumb_buttons())
	EventBus.facility_upgraded.connect(func(_lv):
		refresh_room_bar()
		_refresh_thumb_buttons()
	)
	EventBus.world_view_toggled.connect(func(is_map: bool):
		_is_map_view = is_map
		if is_instance_valid(room_bar_center):
			room_bar_center.visible = false
		hide_partner_bubble()
		close_all_modals()
	)

	_build_room_bar()
	drawer_slot.add_child(cashbook)
	drawer_slot.add_child(station)
	station.setup(self)
	cashbook.setup(self)
	_build_rooms_modal()
	# Wrapped lesson text can briefly grow the panel before it gets its final
	# width. Restore the stage bounds when the minimum settles after a refresh.
	for panel: Control in [codex_drawer, _rooms_modal]:
		panel.minimum_size_changed.connect(func():
			if panel.visible: _layout_modals.call_deferred())
	rooms_float_btn.pressed.connect(_on_rooms_float_pressed)
	racks_float_btn.pressed.connect(func():
		if GameState.guide_step == 0 and not GameState.guide_dismissed:
			GameState.set_guide_step(1)
		open_racks_modal("all")
	)
	map_float_btn.pressed.connect(_on_map_float_pressed)
	get_viewport().size_changed.connect(_on_viewport_size_changed)
	center_stage.resized.connect(_layout_modals)
	_on_viewport_size_changed()

func _build_room_bar() -> void:
	if is_instance_valid(room_bar_hbox):
		for c in room_bar_hbox.get_children():
			c.queue_free()
	_room_buttons.clear()
	if is_instance_valid(room_bar_center):
		room_bar_center.visible = false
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
	_refresh_thumb_buttons()

func refresh_room_bar() -> void:
	if is_instance_valid(room_bar_center):
		room_bar_center.visible = false
	if _active_room_id == "":
		var gs_room: Variant = GameState.get("active_room")
		_active_room_id = String(gs_room) if typeof(gs_room) == TYPE_STRING and String(gs_room) != "" else "fruiting_room"
	_refresh_thumb_buttons()

func _refresh_thumb_buttons() -> void:
	if not is_instance_valid(thumb_zone_bar):
		return
	var blocked: bool = has_active_modal()
	thumb_zone_bar.visible = not blocked
	if blocked:
		return
	rooms_float_btn.visible = not _is_map_view and GameState.progression.allows("rooms")
	racks_float_btn.focus_neighbor_top = rooms_float_btn.get_path() if rooms_float_btn.visible else NodePath()
	var show_racks_btn := not _is_map_view
	racks_float_btn.visible = show_racks_btn
	if show_racks_btn:
		var active_cnt: int = GameState.get_active_rack_count() if GameState.has_method("get_active_rack_count") else GameState.racks.size()
		var ready_cnt := 0
		for i in range(mini(active_cnt, GameState.racks.size())):
			var st := String(SimTranslator.get_rack_stage(GameState.racks[i]).get("id", ""))
			if st == "ready_to_fruit" or st == "harvest_ready":
				ready_cnt += 1
		var kg := 0.0
		for qty in GameState.inventory_kg.values(): kg += float(qty)
		racks_float_btn.text = ("Raflar · %.1f kg" % kg).replace(".",",") if GameState.progression.allows("depot") else "Raflar"
		racks_float_btn.theme_type_variation = &"GreenButton" if ready_cnt > 0 else &"WoodButton"
	if _active_room_id != "fruiting_room":
		rooms_float_btn.text = "<- Üretime Dön"
		rooms_float_btn.theme_type_variation = &"GreenButton"
		rooms_float_btn.icon = TEX_HOME
	else:
		rooms_float_btn.text = "Tesisler"
		rooms_float_btn.theme_type_variation = &"WoodButton"
		rooms_float_btn.icon = TEX_HOME
	map_float_btn.visible = _compact_room_bar and (_is_map_view or GameState.progression.allows("map"))
	if _is_map_view:
		map_float_btn.text = "<- Atölye"
		map_float_btn.icon = TEX_HOME
		map_float_btn.theme_type_variation = &"GreenButton"
	else:
		map_float_btn.text = "Harita" if GameState.partner_is_inside("sude") else "Sude’yi izle"
		map_float_btn.icon = TEX_MAP
		map_float_btn.theme_type_variation = &"WoodButton"

func _on_rooms_float_pressed() -> void:
	if crisis_modal.visible:
		return
	if _active_room_id != "fruiting_room":
		_switch_to_fruiting_room()
		return
	open_rooms_modal()

func _on_map_float_pressed() -> void:
	if crisis_modal.visible:
		return
	EventBus.world_view_toggled.emit(not _is_map_view)

func _switch_to_fruiting_room() -> void:
	_active_room_id = "fruiting_room"
	if GameState.has_method("set_active_room"):
		GameState.call("set_active_room", "fruiting_room")
	_refresh_thumb_buttons()

func _build_rooms_modal() -> void:
	_rooms_modal = PanelContainer.new()
	_rooms_modal.name = "RoomsModal"
	_rooms_modal.visible = false
	_rooms_modal.clip_contents = true
	_rooms_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	drawer_slot.add_child(_rooms_modal)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 8)
	_rooms_modal.add_child(vb)

	var hdr := HBoxContainer.new()
	hdr.add_theme_constant_override("separation", 8)
	vb.add_child(hdr)

	var title := Label.new()
	title.theme_type_variation = &"WoodTitleLabel"
	title.text = "Çalışma Alanları"
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hdr.add_child(title)

	var close_b := Button.new()
	close_b.name = "CloseBtn"
	close_b.custom_minimum_size = Vector2(48, 48)
	close_b.theme_type_variation = &"WoodButton"
	close_b.icon = TEX_CLOSE
	close_b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	close_b.pressed.connect(close_all_modals)
	hdr.add_child(close_b)

	_rooms_header_info = Label.new()
	_rooms_header_info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	vb.add_child(_rooms_header_info)

	_rooms_return_btn = Button.new()
	_rooms_return_btn.custom_minimum_size = Vector2(0, 48)
	_rooms_return_btn.theme_type_variation = &"GreenButton"
	_rooms_return_btn.text = "<- Üretim Odama Dön"
	_rooms_return_btn.visible = false
	_rooms_return_btn.pressed.connect(func():
		_switch_to_fruiting_room()
		close_all_modals()
	)
	vb.add_child(_rooms_return_btn)

	var sc := ScrollContainer.new()
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.follow_focus = true
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.scroll_deadzone = 12
	vb.add_child(sc)
	TouchScrollHelper.attach(sc)

	_rooms_list_box = VBoxContainer.new()
	_rooms_list_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_rooms_list_box.add_theme_constant_override("separation", 6)
	sc.add_child(_rooms_list_box)

func open_rooms_modal() -> void:
	if crisis_modal.visible:
		return
	if _rooms_modal != null and _rooms_modal.visible:
		close_all_modals()
		return
	close_all_modals()
	_refresh_rooms_modal()
	_rooms_modal.visible = true
	lessons.start("rooms",_rooms_modal)
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()

func _refresh_rooms_modal() -> void:
	if _rooms_modal == null:
		return
	var tier: Dictionary = GameState.get_current_facility_tier()
	_rooms_header_info.text = "Mevcut Tesis: Sv." + str(GameState.facility_level) + " " + String(tier.get("name", "Kendi Evimiz"))
	_rooms_return_btn.visible = (_active_room_id != "fruiting_room")
	for c in _rooms_list_box.get_children():
		c.queue_free()
	for rd in ROOM_STRIP_DEFS:
		var rid: String = String(rd["id"])
		var unlocked: bool = _is_room_unlocked_safe(rid)
		var is_cur: bool = (rid == GameState.active_room)
		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 8)
		card.add_child(row)

		var info := VBoxContainer.new()
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var nm := Label.new()
		nm.theme_type_variation = &"InkBoldLabel"
		nm.text = GameState.get_room_name_tr(rid)
		info.add_child(nm)

		var st := Label.new()
		st.theme_type_variation = &"SuccessLabel" if unlocked else &"InkMutedLabel"
		st.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		if unlocked:
			st.text = "Buradasın" if is_cur else "Kullanıma hazır"
		else:
			st.text = "Sv.%d ile açılır" % GameState.get_room_unlock_lv(rid)
		info.add_child(st)
		row.add_child(info)

		var btn := Button.new()
		btn.custom_minimum_size = Vector2(114, 48)
		btn.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		if is_cur:
			btn.text = "Aktif"
			btn.disabled = true
			btn.theme_type_variation = &"ActiveTabButton"
		elif unlocked:
			btn.text = "Seç"
			btn.theme_type_variation = &"GreenButton"
		else:
			btn.text = "Kilitli"
			btn.disabled = true
			btn.icon = TEX_LOCK
			btn.theme_type_variation = &"WoodButton"
		btn.pressed.connect(func():
			if unlocked and GameState.set_active_room(rid):
				_active_room_id = rid
				close_all_modals()
		)
		row.add_child(btn)
		_rooms_list_box.add_child(card)

func has_active_modal() -> bool:
	return has_blocking_modal() or radial_menu.visible or seed_wheel.visible

func has_blocking_modal() -> bool:
	## Raf yanı menüleri hariç, ekranı kaplayan çekmece & modal'lar
	return _active_drawer != "" or settings_modal.visible or crisis_modal.visible or climate_modal.visible or district_modal.visible or cashbook.visible or station.visible or racks_modal.visible or (_rooms_modal != null and _rooms_modal.visible)

func _on_backdrop_input(event: InputEvent) -> void:
	if crisis_modal.visible:
		return
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		close_all_modals()
	elif event is InputEventScreenTouch and event.pressed:
		close_all_modals()

func open_crisis(payload: Dictionary) -> void:
	if not crisis_modal.visible:
		_speed_before_crisis = GameState.game_speed
	GameState.set_game_speed(0.0)
	close_all_modals()
	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	crisis_modal.apply_responsive(vp_size)
	crisis_modal.populate(payload)
	crisis_modal.visible = true
	lessons.start("crisis",crisis_modal)
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()

func _on_crisis_resolved() -> void:
	crisis_modal.visible = false
	GameState.set_game_speed(_speed_before_crisis)
	_sync_backdrop_state()

func open_drawer(tab_id: String) -> void:
	if not GameState.progression.allows(tab_id): return
	if crisis_modal.visible:
		return
	if tab_id == "rooms":
		open_rooms_modal()
		return
	if tab_id == "workshop" and _active_room_id != "fruiting_room" and not _is_room_unlocked_safe(_active_room_id):
		_switch_to_fruiting_room()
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
	lessons.start(target.lesson_topic() if target.has_method("lesson_topic") else tab_id,target)
	if tab_id == "workshop": EventBus.lesson_action.emit("workshop_opened")
	bottom_dock.set_active_tab(tab_id)
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()

	if InputHelper.is_gamepad() and target.has_node("VBox/Header/CloseBtn"):
		target.get_node("VBox/Header/CloseBtn").grab_focus()

func open_racks_modal(zone_filter: String = "all") -> void:
	if crisis_modal.visible:
		return
	close_all_modals()
	if racks_modal.has_method("open_with_filter"):
		racks_modal.open_with_filter(zone_filter)
	racks_modal.visible = true
	lessons.guide_racks(racks_modal)
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()
	if InputHelper.is_gamepad() and racks_modal.has_node("VBox/Header/CloseBtn"):
		racks_modal.get_node("VBox/Header/CloseBtn").grab_focus()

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
	lessons.start("climate",climate_modal)
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()
	if InputHelper.is_gamepad() and climate_modal.has_node("VBox/Scroll/Body/TempCard/VBox/ScaleRow/CoolBtn"):
		climate_modal.get_node("VBox/Scroll/Body/TempCard/VBox/ScaleRow/CoolBtn").grab_focus()

func open_district_modal(dist_id: String, target: int = -1) -> void:
	if crisis_modal.visible:
		return
	close_all_modals()
	district_modal.open_for_district(dist_id, target)
	district_modal.visible = true
	lessons.start("district",district_modal)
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
	var hold_sec: float = clampf(4.8 + float(txt.length()) * 0.045, 6.2, 9.0)
	_bubble_tween = create_tween()
	_bubble_tween.tween_interval(hold_sec)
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
	lessons.stop()
	hide_partner_bubble()
	_active_drawer = ""
	for d in _drawers.values():
		d.visible = false
	settings_modal.visible = false
	climate_modal.visible = false
	district_modal.visible = false
	cashbook.hide()
	station.hide()
	racks_modal.visible = false
	if _rooms_modal != null:
		_rooms_modal.visible = false
	radial_menu.close_menu()
	seed_wheel.close_popup()
	bottom_dock.set_active_tab("")
	_sync_backdrop_state()

func _on_rack_clicked(rack_id: int, screen_pos: Vector2) -> void:
	close_all_modals()
	radial_menu.open_for_rack(rack_id, screen_pos)

func _on_seed_wheel_requested(rack_id: int, screen_pos: Vector2) -> void:
	lessons.complete("seed")
	close_all_modals()
	seed_wheel.open_for_rack(rack_id, screen_pos)
	if rack_id>0: lessons.start("sow",seed_wheel)
	_sync_backdrop_state()

func _sync_backdrop_state() -> void:
	var any_modal: bool = has_blocking_modal() or seed_wheel.visible
	backdrop_dim.visible = any_modal
	GameState.modal_open = any_modal
	backdrop_dim.color = Color(0.07, 0.03, 0.015, 0.28 if seed_wheel.visible else 0.48)
	_refresh_thumb_buttons()

func _exit_tree() -> void:
	GameState.modal_open = false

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
	if not is_inside_tree(): return
	_fit_toast()
	cashbook.layout()
	station.layout()
	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	var stage_size: Vector2 = center_stage.size
	if stage_size.x < 100.0 or stage_size.y < 100.0:
		stage_size = Vector2(maxf(280.0, vp_size.x - 20.0), maxf(280.0, vp_size.y - 160.0))

	var portrait: bool = PlatformService.is_portrait(vp_size)
	var wide_pc: bool = (not portrait) and stage_size.x >= 960.0
	var toast_host := toast_banner.get_parent() as Control
	var reserve := 0.0
	if toast_banner.visible and (not _active_drawer.is_empty() or (station.visible and station.mode=="batch")):
		reserve = minf(152,toast_banner.get_combined_minimum_size().y+12)
		toast_host.offset_top = -reserve
		toast_host.offset_bottom = -4
	else:
		var clearance := 118 if GameState.progression.allows("rooms") else 68
		toast_host.offset_top = -clearance-52
		toast_host.offset_bottom = -clearance
	stage_size.y -= reserve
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
	var sh: float = roundf(minf(stage_size.y - 12.0, 470.0))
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

	racks_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	var rkw: float = roundf(minf(stage_size.x - 16.0, 920.0 if wide_pc else 760.0))
	var rkh: float = roundf(minf(stage_size.y - 12.0, 540.0) if not portrait else clampf(stage_size.y - 12.0, 360.0, stage_size.y - 12.0))
	var depot: bool = racks_modal._zone_filter == "depot"
	var count: int = racks_modal.grid.get_child_count()
	var rows := ceili(count / (1.0 if rkw < 760 else 2.0))
	var content_h := (104 if depot or not GameState.progression.allows("batch") else 212) + rows*104
	if lessons.panel == racks_modal: content_h += 68
	if depot:
		for item in GameState.storehouse.rows():
			content_h += maxi(0, item.lots.size()-1)*26
	rkh = minf(rkh,maxf(194,content_h))
	if depot and count <= 1:
		rkw = minf(rkw,500.0)
	racks_modal.position = Vector2(roundf(maxf(0.0, (stage_size.x - rkw) * 0.5)), roundf(maxf(0.0, (stage_size.y - rkh) * 0.5)))
	racks_modal.size = Vector2(rkw, rkh)
	racks_modal.apply_responsive(Vector2(rkw,vp_size.y))

	if _rooms_modal != null:
		_rooms_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
		var rw: float = roundf(minf(stage_size.x - 16.0, 560.0))
		_rooms_modal.size.x = rw
		var rh: float = roundf(minf(stage_size.y - 16.0, 480.0) if not portrait else minf(stage_size.y - 16.0, 560.0))
		_rooms_modal.position = Vector2(roundf(maxf(0.0, (stage_size.x - rw) * 0.5)), roundf(maxf(0.0, (stage_size.y - rh) * 0.5)))
		_rooms_modal.size = Vector2(rw, rh)

func _fit_toast() -> void:
	var available := minf(660, center_stage.size.x - 64)
	var font := toast_label.get_theme_font("font")
	var width := font.get_multiline_string_size(toast_label.text,HORIZONTAL_ALIGNMENT_LEFT,-1,toast_label.get_theme_font_size("font_size")).x
	toast_label.custom_minimum_size.x = clampf(ceilf(width)+8,100,maxf(100,available))

func _show_toast(msg: String, kind: String) -> void:
	toast_label.text = msg
	match kind:
		"success":
			toast_label.theme_type_variation = &"SuccessLabel"
		"warning":
			toast_label.theme_type_variation = &"DangerLabel"
		_:
			toast_label.theme_type_variation = &"InkBoldLabel"
	_fit_toast()
	toast_banner.visible = true
	_layout_modals.call_deferred()
	toast_banner.modulate = Color(1, 1, 1, 1)
	if _toast_tween and _toast_tween.is_valid():
		_toast_tween.kill()
	var toast_sec: float = clampf(3.6 + float(msg.length()) * 0.03, 4.4, 6.5)
	_toast_tween = create_tween()
	_toast_tween.tween_interval(toast_sec)
	_toast_tween.tween_property(toast_banner, "modulate:a", 0.0, 0.5)
	_toast_tween.tween_callback(func():
		toast_banner.visible = false
		_layout_modals.call_deferred())

func _unhandled_input(event: InputEvent) -> void:
	if crisis_modal.visible:
		return
	if event.is_action_pressed("ui_close_modal"):
		if has_active_modal():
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
	elif event.is_action_pressed("toggle_world") and (_is_map_view or GameState.progression.allows("map")):
		EventBus.world_view_toggled.emit(not _is_map_view)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("toggle_pause"):
		GameState.set_game_speed(1.0 if GameState.game_speed <= 0.0 else 0.0)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("debug_overlay") and _is_test_tools_enabled():
		_toggle_debug_overlay()
		get_viewport().set_input_as_handled()

func _is_test_tools_enabled() -> bool:
	return OS.is_debug_build()

func _cycle_tab(step: int) -> void:
	var order: Array = bottom_dock.TAB_ORDER.filter(GameState.progression.allows)
	if order.is_empty(): return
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
		sc.scroll_deadzone = 12
		outer.add_child(sc)
		TouchScrollHelper.attach(sc)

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
