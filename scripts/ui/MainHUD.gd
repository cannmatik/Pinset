extends CanvasLayer

const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const TEX_HOME := preload("res://assets/ui/icons/icon_workshop_home.png")
const TEX_MAP := preload("res://assets/ui/icons/icon_map_besiktas.png")
const TEX_MARKET := preload("res://assets/ui/icons/icon_dock_market.png")
const TEX_CLOSE := preload("res://assets/ui/icons/icon_close_x.png")
const ROOM_STRIP_DEFS := [
	{"id": "fruiting_room", "label": "Üretim", "full": "Üretim Odası", "short": "Üretim", "unlock_lv": 1, "unlock_name": "Sv.1 Kendi Evimiz"},
	{"id": "compost_room", "label": "Kompost", "full": "Kompost & Poşetleme", "short": "Kompost", "unlock_lv": 2, "unlock_name": "Sv.2 Külüstür Konteyner"},
	{"id": "packing_cold_room", "label": "Paketleme", "full": "Soğuk Depo & Paketleme", "short": "Paket", "unlock_lv": 2, "unlock_name": "Sv.2 Külüstür Konteyner"},
	{"id": "spawn_lab_room", "label": "Misel Lab", "full": "Misel & Steril Lab", "short": "Lab", "unlock_lv": 3, "unlock_name": "Sv.3 Mantar Çadırımız"},
	{"id": "incubation_room", "label": "Kuluçka", "full": "Kuluçka Odası", "short": "Kuluçka", "unlock_lv": 3, "unlock_name": "Sv.3 Mantar Çadırımız"}
]
const ROOM_USAGE_DESCS := {
	"fruiting_room": "Mantarların büyüyüp hasat edildiği ana oda.",
	"compost_room": "Kendi kompostunu hazırlayıp ekime hazır poşet üretirsin.",
	"packing_cold_room": "Hasadı serin tutar ve satışa paketlersin.",
	"spawn_lab_room": "Steril ortamda misel üretip küfü azaltırsın.",
	"incubation_room": "Aşılanan torbalar şoklama öncesi burada dinlenir."
}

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
@onready var map_float_btn: Button = $SafeAreaRoot/LayoutVBox/CenterStage/ThumbZoneBar/TravelButtons/MapFloatBtn
@onready var depot_float_btn: Button = $SafeAreaRoot/LayoutVBox/CenterStage/ThumbZoneBar/TravelButtons/DepotFloatBtn
@onready var bottom_dock: CenterContainer = $SafeAreaRoot/LayoutVBox/BottomDock
@onready var partner_bubble: PanelContainer = $PartnerBubble
@onready var partner_speaker_label: Label = $PartnerBubble/VBox/SpeakerLabel
@onready var partner_quote_label: Label = $PartnerBubble/VBox/QuoteLabel
@onready var radial_menu: Control = $RadialRackMenu
@onready var seed_wheel: PanelContainer = $SeedWheelPopup

var _drawers: Dictionary = {}
var _room_buttons: Dictionary = {}
var _active_room_id: String = ""
var _active_drawer: String = ""
var cashbook := preload("res://scripts/ui/Cashbook.gd").new()
var station := preload("res://scripts/ui/StationCard.gd").new()
var _is_map_view: bool = false
var _toast_tween: Tween = null
var _pending_warning := ""
var _bubble_tween: Tween = null
var _bubble_avoid_provider: Callable = Callable()
var _debug_panel: PanelContainer = null
var _rooms_modal: PanelContainer = null
var _rooms_list_box: VBoxContainer = null
var _rooms_header_info: Label = null
var _rooms_return_btn: Button = null
var _speed_before_crisis: float = 1.0
var _pending_workshop_crisis: Dictionary = {}

var lessons := preload("res://scripts/ui/TutorialDirector.gd").new()
var analytics := preload("res://scripts/AnalyticsBridge.gd").new()
var _racks_badge: PanelContainer = null
var _racks_badge_label: Label = null
var _modal_tween: Tween = null
var _backdrop_tween: Tween = null
var _modal_target_y: float = 0.0
var _animated_panel: Control = null

var partner_task := Button.new()
var speaker_id := ""
func _ready() -> void:
	partner_quote_label.get_parent().add_child(partner_task)
	partner_task.custom_minimum_size.y = 48
	partner_task.theme_type_variation = &"GreenButton"
	partner_task.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	partner_task.pressed.connect(func():
		if GameState.start_shift(speaker_id): hide_partner_bubble())
	add_child(lessons)
	add_child(analytics)
	_build_racks_badge()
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
		d.close_requested.connect(func():
			if return_job!="": _back()
			else: close_all_modals())
	settings_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	settings_modal.clip_contents = true
	settings_modal.close_requested.connect(close_all_modals)

	crisis_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	crisis_modal.clip_contents = true
	crisis_modal.resolved.connect(_on_crisis_resolved)

	climate_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	climate_modal.clip_contents = true
	climate_modal.close_requested.connect(_back)

	district_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	district_modal.clip_contents = true
	district_modal.close_requested.connect(_back)

	racks_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	racks_modal.clip_contents = true
	racks_modal.close_requested.connect(_back)
	racks_modal.layout_changed.connect(func():
		if racks_modal.visible:
			call_deferred("_layout_modals")
	)
	racks_modal.sell_requested.connect(func():
		lessons.complete("depot")
		market_drawer.section = "market"
		open_drawer("market"))
	racks_modal.seed_select_requested.connect(_on_seed_wheel_requested)
	EventBus.bulk_seed_requested.connect(_on_seed_wheel_requested.bind(0,Vector2.ZERO))

	racks_modal.edit_rack_type.connect(func(id):
		if crisis_modal.visible: return
		open_drawer("workshop")
		workshop_drawer.edit_rack_type(id))
	workshop_drawer.return_to_racks.connect(func(): open_racks_modal(racks_modal._zone_filter))
	radial_menu.visibility_changed.connect(_sync_backdrop_state)
	radial_menu.seed_wheel_requested.connect(_on_seed_wheel_requested)
	seed_wheel.visibility_changed.connect(_sync_backdrop_state)

	EventBus.raisa_board_requested.connect(func():
		if crisis_modal.visible: return
		close_all_modals()
		_drawers.codex.set_subtab("raisa")
		open_drawer("codex"))
	EventBus.job_requested.connect(_open_job)
	EventBus.workshop_tab_requested.connect(func(tab):
		if crisis_modal.visible: return
		close_all_modals()
		open_drawer("workshop")
		if tab == "sales_helper":
			var workers = workshop_drawer.worker_panel
			workers.index = workers.JOBS.find(tab)
			tab = "automation"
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
	EventBus.market_updated.connect(_refresh_thumb_buttons)
	EventBus.partner_place_changed.connect(func(id,_place):
		if id == "sude": _refresh_thumb_buttons())
	if EventBus.has_signal("sude_tour_finished"):
		EventBus.sude_tour_finished.connect(func(_tl): _refresh_thumb_buttons())
	if EventBus.has_signal("cloud_save_loaded"):
		EventBus.cloud_save_loaded.connect(_on_cloud_save_loaded)
	EventBus.progression_changed.connect(_refresh_thumb_buttons)
	EventBus.drawer_requested.connect(open_drawer)
	EventBus.settings_requested.connect(open_settings)
	EventBus.climate_controls_requested.connect(open_climate_modal)
	EventBus.climate_adjusted.connect(func(_t,_h,_a): GameState.progression.record("climate"))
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
		if not is_map and not _pending_workshop_crisis.is_empty():
			if _instant_transitions():
				flush_pending_workshop_crisis()
		_refresh_thumb_buttons()
	)

	_build_room_bar()
	drawer_slot.add_child(cashbook)
	drawer_slot.add_child(station)
	station.setup(self)
	cashbook.setup(self)
	_build_rooms_modal()
	# Use the scrolling content's natural height, including wrapped text and lessons.
	for panel in _drawers.values()+[cashbook,station,settings_modal,district_modal,climate_modal,crisis_modal,_rooms_modal]:
		var sc: ScrollContainer = panel.find_children("*","ScrollContainer",true,false)[0]
		sc.sort_children.connect(func(): _fit_pending[panel] = sc)
	# Wrapped lesson text can briefly grow the panel before it gets its final
	# width. Restore the stage bounds when the minimum settles after a refresh.
	for panel: Control in [codex_drawer, _rooms_modal]:
		panel.minimum_size_changed.connect(func():
			if panel.visible: _layout_modals.call_deferred())
	rooms_float_btn.pressed.connect(_on_rooms_float_pressed)
	racks_float_btn.pressed.connect(func():
		GameState.progression.practiced("rack")
		if GameState.guide_step == 0 and not GameState.guide_dismissed:
			GameState.set_guide_step(1)
		open_racks_modal("all")
	)
	depot_float_btn.pressed.connect(open_racks_modal.bind("depot"))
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
	var calling := bool(GameState.story.state.deal_call) and GameState.story.can_delegate()
	rooms_float_btn.visible = (calling or (GameState.shop_call>0 and GameState.progression.allows("codex"))) if _is_map_view else GameState.progression.allows("rooms")
	racks_float_btn.focus_neighbor_top = rooms_float_btn.get_path() if rooms_float_btn.visible else NodePath()
	var show_racks_btn := GameState.progression.allows("racks")
	racks_float_btn.visible = show_racks_btn
	if show_racks_btn:
		var active_cnt: int = GameState.get_active_rack_count() if GameState.has_method("get_active_rack_count") else GameState.racks.size()
		var ready_cnt := 0
		var to_open := 0
		for i in range(mini(active_cnt, GameState.racks.size())):
			var st := String(SimTranslator.get_rack_stage(GameState.racks[i]).get("id", ""))
			if st == "ready_to_fruit": to_open += 1
			elif st == "harvest_ready": ready_cnt += 1
		racks_float_btn.text = "Raflar"
		var badge_cnt := ready_cnt if ready_cnt > 0 else to_open
		if _racks_badge != null:
			_racks_badge.visible = badge_cnt > 0
			_racks_badge_label.text = str(badge_cnt)
		if ready_cnt > 0:
			racks_float_btn.tooltip_text = "Raflar • %d hasat hazır" % ready_cnt
		elif to_open > 0:
			racks_float_btn.tooltip_text = "Raflar • %d poşet şoklamaya hazır" % to_open
		else:
			racks_float_btn.tooltip_text = "Raflar"
		racks_float_btn.theme_type_variation = &"GreenButton" if badge_cnt > 0 else &"WoodButton"
	if _active_room_id != "fruiting_room":
		rooms_float_btn.text = "<- Üretime Dön"
		rooms_float_btn.theme_type_variation = &"GreenButton"
		rooms_float_btn.icon = TEX_HOME
	elif not _is_map_view and GameState.facility_level == 2 and _active_room_id == "fruiting_room" and (not GameState.progression.flags.has("room_compost_room") or not GameState.progression.flags.has("room_packing_cold_room")):
		rooms_float_btn.text = "Odalar • Tanı"
		rooms_float_btn.theme_type_variation = &"GreenButton"
		rooms_float_btn.icon = TEX_HOME
	else:
		rooms_float_btn.text = "Odalar"
		rooms_float_btn.theme_type_variation = &"WoodButton"
		rooms_float_btn.icon = TEX_HOME
	map_float_btn.visible = _is_map_view or GameState.progression.allows("map")
	map_float_btn.custom_minimum_size.x = 174
	depot_float_btn.visible = not _is_map_view and GameState.progression.allows("depot")
	if depot_float_btn.visible:
		var used := GameState.supplies.used()
		var capacity := GameState.supplies.capacity()
		depot_float_btn.text = ("Depo   •   %.1f kg" % used).replace(".",",") if used < capacity else "Depo dolu"
		depot_float_btn.theme_type_variation = &"ActiveTabButton" if used >= capacity*0.85 else &"WoodButton"
		depot_float_btn.focus_neighbor_left = (rooms_float_btn if rooms_float_btn.visible else racks_float_btn).get_path()
		depot_float_btn.focus_neighbor_bottom = (map_float_btn if map_float_btn.visible else bottom_dock.btn_market).get_path()
	rooms_float_btn.focus_neighbor_right = depot_float_btn.get_path() if depot_float_btn.visible else NodePath()
	map_float_btn.focus_neighbor_top = depot_float_btn.get_path() if depot_float_btn.visible else NodePath()
	map_float_btn.focus_neighbor_left = racks_float_btn.get_path() if show_racks_btn else NodePath()
	racks_float_btn.focus_neighbor_right = map_float_btn.get_path() if map_float_btn.visible else (depot_float_btn.get_path() if depot_float_btn.visible else NodePath())
	for item in bottom_dock.hbox.get_children():
		if item is Button and item.visible:
			var target := map_float_btn if _is_map_view or (map_float_btn.visible and item in [bottom_dock.btn_market,bottom_dock.btn_codex]) else racks_float_btn
			if not map_float_btn.visible and depot_float_btn.visible and item == bottom_dock.btn_market:
				target = depot_float_btn
			item.focus_neighbor_top = target.get_path()
			target.focus_neighbor_bottom = item.get_path()
	if _is_map_view:
		rooms_float_btn.text = "Sude arıyor" if calling or GameState.shop_plan.is_empty() else "Siparişi aç"
		rooms_float_btn.theme_type_variation = &"ActiveTabButton"
		rooms_float_btn.icon = TEX_MARKET
		if not _pending_workshop_crisis.is_empty() and GameState.active_crisis.is_empty():
			_pending_workshop_crisis.clear()
		map_float_btn.text = "Atölyeye Dön • Olay!" if not _pending_workshop_crisis.is_empty() else "Atölyeye Dön"
		map_float_btn.icon = TEX_HOME
		map_float_btn.theme_type_variation = &"GreenButton"
	else:
		map_float_btn.text = "Harita" if GameState.partner_is_inside("sude") else "Sude’yi izle"
		map_float_btn.icon = TEX_MAP
		map_float_btn.theme_type_variation = &"WoodButton"

func _on_rooms_float_pressed() -> void:
	if _is_map_view:
		if GameState.story.state.deal_call and GameState.story.can_delegate():
			open_drawer("market")
			_drawers.market._select("market")
			GameState.story.answer_deals()
			TouchScrollHelper.attach(_drawers.market.get_node("VBox/Scroll")).reveal.call_deferred(_drawers.market.phone)
		elif GameState.shop_call>0:
			EventBus.story_requested.emit(GameState.shop_call)
			if GameState.shop_plan.is_empty(): AudioManager.play_voice("call_sude")
		return
	if crisis_modal.visible:
		return
	if _active_room_id != "fruiting_room":
		_switch_to_fruiting_room()
		return
	open_rooms_modal()

func _on_map_float_pressed() -> void:
	if crisis_modal.visible:
		return
	var key := "return" if _is_map_view else "map"
	var before := int(GameState.progression.practice.get(key, 0))
	GameState.progression.practiced(key)
	if int(GameState.progression.practice.get(key, 0)) > before:
		GameState.save_game.call_deferred()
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
	title.clip_text = true
	title.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hdr.add_child(title)

	var close_b := Button.new()
	close_b.name = "CloseBtn"
	close_b.custom_minimum_size = Vector2(92, 48)
	close_b.theme_type_variation = &"WoodButton"
	close_b.text = "Kapat"
	close_b.icon = TEX_CLOSE
	close_b.tooltip_text = "Kapat (Esc)"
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

func _instant_transitions() -> bool:
	return DisplayServer.get_name() == "headless" or ("--isolated-test" in OS.get_cmdline_user_args()) or ("--isolated-test" in OS.get_cmdline_args())

func _build_racks_badge() -> void:
	if _racks_badge != null or not is_instance_valid(racks_float_btn):
		return
	_racks_badge = PanelContainer.new()
	_racks_badge.name = "RacksBadge"
	_racks_badge.theme_type_variation = &"BrassPill"
	_racks_badge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_racks_badge.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_racks_badge.custom_minimum_size = Vector2(26, 26)
	_racks_badge.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	_racks_badge.offset_left = -22
	_racks_badge.offset_top = -12
	_racks_badge.offset_right = 8
	_racks_badge.offset_bottom = 16
	_racks_badge.visible = false
	_racks_badge_label = Label.new()
	_racks_badge_label.theme_type_variation = &"Label"
	_racks_badge_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_racks_badge_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_racks_badge_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_racks_badge_label.text = "0"
	_racks_badge.add_child(_racks_badge_label)
	racks_float_btn.add_child(_racks_badge)

func _cancel_modal_tweens() -> void:
	if _modal_tween and _modal_tween.is_valid():
		_modal_tween.kill()
	_modal_tween = null
	if _backdrop_tween and _backdrop_tween.is_valid():
		_backdrop_tween.kill()
	_backdrop_tween = null
	if is_instance_valid(_animated_panel):
		_animated_panel.modulate.a = 1.0
		_animated_panel.position.y = roundf(_modal_target_y)
	_animated_panel = null

func _animate_modal_open(panel: Control) -> void:
	_cancel_modal_tweens()
	if not is_instance_valid(panel):
		return
	panel.modulate.a = 1.0
	if _instant_transitions():
		return
	var target_alpha := 0.28 if seed_wheel.visible else 0.48
	backdrop_dim.color = Color(0.07, 0.03, 0.015, 0.0)
	_backdrop_tween = create_tween()
	_backdrop_tween.tween_property(backdrop_dim, "color:a", target_alpha, 0.16).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_animated_panel = panel
	_modal_target_y = roundf(panel.position.y)
	panel.modulate.a = 0.0
	panel.position.y = _modal_target_y + 12.0
	_modal_tween = create_tween()
	_modal_tween.set_parallel(true)
	_modal_tween.tween_property(panel, "modulate:a", 1.0, 0.16).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_modal_tween.tween_property(panel, "position:y", _modal_target_y, 0.16).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_modal_tween.chain().tween_callback(func():
		if is_instance_valid(panel):
			panel.position.y = roundf(_modal_target_y)
			panel.modulate.a = 1.0
		_animated_panel = null)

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
	_animate_modal_open(_rooms_modal)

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

		var desc := Label.new()
		desc.theme_type_variation = &"InkMutedLabel"
		desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		desc.text = String(ROOM_USAGE_DESCS.get(rid, ""))
		info.add_child(desc)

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

func _close_cloud_nudge() -> void:
	var p := get_parent()
	var nudge := p.get_node_or_null("CloudBackupNudgeModal") if p != null else null
	if nudge != null and nudge.has_method("close_nudge"):
		nudge.close_nudge()

func _on_cloud_save_loaded(_source: String) -> void:
	_pending_workshop_crisis.clear()
	if crisis_modal.visible:
		crisis_modal.visible = false
		GameState.set_game_speed(_speed_before_crisis)
	_sync_backdrop_state()

func open_crisis(payload: Dictionary, force_defer_in_test: bool = false) -> void:
	var cr: Dictionary = payload.get("crisis", {})
	if cr.is_empty() or cr.get("choices", []).is_empty():
		GameState.active_crisis.clear()
		_pending_workshop_crisis.clear()
		push_warning("Empty crisis payload ignored")
		_refresh_thumb_buttons()
		return
	var is_workshop_crisis := String(cr.get("id", "")) != "baron_rifki_dumping"
	if _is_map_view and is_workshop_crisis and (force_defer_in_test or not _instant_transitions()):
		var same_pending := not _pending_workshop_crisis.is_empty() and String(_pending_workshop_crisis.get("crisis", {}).get("id", "")) == String(cr.get("id", ""))
		_pending_workshop_crisis = payload.duplicate(true)
		if not same_pending:
			EventBus.toast_requested.emit("Atölyede olay var! İncelemek için Atölyeye Dön.", "warning")
		_refresh_thumb_buttons()
		return
	_pending_workshop_crisis.clear()
	if not crisis_modal.visible:
		_speed_before_crisis = GameState.game_speed
	GameState.set_game_speed(0.0)
	_close_cloud_nudge()
	close_all_modals()
	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	crisis_modal.apply_responsive(vp_size)
	crisis_modal.populate(payload)
	crisis_modal.visible = true
	lessons.start("crisis",crisis_modal)
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()
	_animate_modal_open(crisis_modal)

func flush_pending_workshop_crisis() -> void:
	if _is_map_view or _pending_workshop_crisis.is_empty():
		return
	if GameState.active_crisis.is_empty():
		_pending_workshop_crisis.clear()
		_refresh_thumb_buttons()
		return
	var saved := _pending_workshop_crisis.duplicate(true)
	_pending_workshop_crisis.clear()
	_refresh_thumb_buttons()
	open_crisis(saved)

func _on_crisis_resolved() -> void:
	crisis_modal.visible = false
	GameState.set_game_speed(_speed_before_crisis)
	_sync_backdrop_state()

var return_job := ""
var return_scroll := 0
var return_page := -10
var return_group := ""

func _open_job(route: String) -> void:
	if crisis_modal.visible: return
	var scroll := int(codex_drawer.get_node("VBox/Scroll").scroll_vertical)
	return_page = codex_drawer._story_id
	return_group = codex_drawer.expanded_group
	var key := route.get_slice(":",0)
	var id := route.get_slice(":",1)
	match key:
		"racks": open_racks_modal()
		"rooms": open_rooms_modal()
		"climate": open_climate_modal()
		"district": open_district_modal(id)
		"batch","pack": station.open(key,"task")
		"contract": EventBus.contract_requested.emit(id)
		"market","orders","contracts":
			open_drawer("market")
			market_drawer._select(key)
		"grow":
			if not GameState.is_mushroom_unlocked(id):
				EventBus.workshop_tab_requested.emit("mushrooms")
				workshop_drawer._reveal_species(id)
			elif GameState.racks.any(func(slot):return slot.mushroom_id==id):
				open_racks_modal()
			else:
				_on_seed_wheel_requested(0,Vector2.ZERO)
				seed_wheel._choose(id)
		"auto":
			EventBus.workshop_tab_requested.emit("automation")
			workshop_drawer.worker_panel.show_lesson()
		"equip","equipment":
			EventBus.workshop_tab_requested.emit("equipment")
			workshop_drawer._selected_category = GameData.equipment_by_id[id].category if id!="" else "all"
			workshop_drawer.refresh()
			for card in workshop_drawer.items_grid.get_children():
				if id!="" and card.get_meta("equipment","")==id:
					TouchScrollHelper.attach(workshop_drawer.get_node("VBox/Scroll")).reveal.call_deferred(card)
		_: EventBus.workshop_tab_requested.emit("facility")
	return_job = route
	return_scroll = scroll

func _back() -> void:
	if station.visible and station.mode=="adeks":
		if station.cafe.back(): return
		var source := station.subject
		close_all_modals()
		if source=="team": open_drawer("team")
		elif source=="book": EventBus.story_requested.emit(-7)
		elif source=="map" and InputHelper.is_gamepad(): get_tree().current_scene.atlas.cafe.grab_focus()
		return
	if workshop_drawer.visible and not workshop_drawer.move_offer.is_empty():
		workshop_drawer.cancel_preview()
		return
	if return_job!="":
		var route := return_job
		var scroll := return_scroll
		close_all_modals()
		EventBus.story_requested.emit(return_page)
		codex_drawer.expanded_group = return_group
		codex_drawer.refresh()
		codex_drawer.get_node("VBox/Scroll").set_deferred("scroll_vertical",scroll)
		if InputHelper.is_gamepad():
			for job in GameState.progression.JOBS:
				if job[2]!=route: continue
				for b in codex_drawer.find_children("*","Button",true,false):
					if b.text.begins_with(job[1]): b.grab_focus.call_deferred()
		return
	if codex_drawer.visible and codex_drawer._story_id in [-10,-4,-3]:
		codex_drawer.open_story(-1)
		return
	close_all_modals()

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
	PlatformService.fit_touch_targets.call_deferred()
	lessons.start(target.lesson_topic() if target.has_method("lesson_topic") else tab_id,target)
	if tab_id == "workshop": EventBus.lesson_action.emit("workshop_opened")
	bottom_dock.set_active_tab(tab_id)
	analytics.track_drawer_open(tab_id)
	_layout_modals()
	call_deferred("_layout_modals")
	_sync_backdrop_state()
	_animate_modal_open(target)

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
	_animate_modal_open(racks_modal)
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
	_animate_modal_open(settings_modal)
	if InputHelper.is_gamepad() and settings_modal.master_slider.is_visible_in_tree():
		settings_modal.master_slider.grab_focus()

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
	_animate_modal_open(climate_modal)
	if InputHelper.is_gamepad() and climate_modal.auto_climate_btn.is_visible_in_tree():
		climate_modal.auto_climate_btn.grab_focus()
	elif InputHelper.is_gamepad() and is_instance_valid(climate_modal.cool_btn) and climate_modal.cool_btn.is_visible_in_tree():
		climate_modal.cool_btn.grab_focus()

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
	_animate_modal_open(district_modal)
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
	speaker_id = char_id
	partner_task.set_meta("day",GameState.day)
	partner_task.text = GameState.shift_caption(speaker_id)
	partner_task.visible = GameState.first_harvest_done and not partner_task.text.is_empty()
	partner_task.disabled = GameState.shifts.get(speaker_id,-1)==GameState.day or not GameState.partner_is_inside(speaker_id)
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
	_cancel_modal_tweens()
	return_job = ""
	lessons.stop()
	hide_partner_bubble()
	_active_drawer = ""
	for d in _drawers.values():
		d.visible = false
		var cb := d.find_child("CloseBtn", true, false) as Button
		if cb != null:
			cb.theme_type_variation = &"WoodButton"
			cb.tooltip_text = "Kapat (Esc)"
	for m in [settings_modal, climate_modal, district_modal, cashbook, station, racks_modal, _rooms_modal]:
		if m != null:
			var cb := m.find_child("CloseBtn", true, false) as Button
			if cb != null:
				cb.theme_type_variation = &"WoodButton"
				cb.tooltip_text = "Kapat (Esc)"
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
	_close_cloud_nudge()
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
	var any_modal: bool = has_active_modal()
	backdrop_dim.visible = any_modal
	GameState.modal_open = any_modal
	var toast_host := toast_banner.get_parent() as Control
	if has_active_modal():
		if toast_banner.visible and toast_label.theme_type_variation == &"DangerLabel":
			_pending_warning = toast_label.text
		toast_banner.hide()
		if is_instance_valid(toast_host):
			toast_host.visible = false
	else:
		if is_instance_valid(toast_host):
			toast_host.visible = true
		if not _pending_warning.is_empty():
			_flush_warning.call_deferred()
	backdrop_dim.color = Color(0.07, 0.03, 0.015, 0.28 if seed_wheel.visible else 0.48)
	_refresh_thumb_buttons()

func _exit_tree() -> void:
	GameState.adeks.visiting = false
	GameState.modal_open = false

func _on_viewport_size_changed() -> void:
	PlatformService.sync_responsive_viewport_scale(get_window())
	var vp_size: Vector2 = get_viewport().get_visible_rect().size
	PlatformService.apply_safe_area_margins(safe_area_root, 10)
	top_bar.apply_responsive(vp_size)
	refresh_room_bar()
	bottom_dock.apply_responsive(vp_size)
	PlatformService.fit_touch_targets.call_deferred()
	crisis_modal.apply_responsive(vp_size)
	for d in _drawers.values():
		if d.has_method("apply_responsive"):
			d.apply_responsive(vp_size)
	call_deferred("_layout_modals")

var _fit_pending := {}

func _process(_delta: float) -> void:
	# Read final dimensions once per frame, outside the container sort pass.
	if _fit_pending.is_empty(): return
	var pending := _fit_pending
	_fit_pending = {}
	for panel in pending:
		_fit_content(panel,pending[panel])

func _fit_content(panel: Control, sc: ScrollContainer) -> void:
	if not panel.is_visible_in_tree() or not sc.is_visible_in_tree(): return
	if not PlatformService.mobile_ui and not PlatformService.is_portrait(get_viewport().get_visible_rect().size): return
	if center_stage.size.y<100 or sc.size.x<1: return
	var content_height := 0.0
	for item in sc.get_children():
		if item is Control and item.visible:
			content_height = maxf(content_height,item.get_combined_minimum_size().y)
	if content_height<=0: return
	var chrome := panel.get_minimum_size().y-sc.get_combined_minimum_size().y
	var height := minf(center_stage.size.y-12,ceilf(chrome+content_height+2))
	if absf(panel.size.y-height)>0.5: panel.size.y=height
	panel.position.y = maxf(0,roundf((center_stage.size.y-panel.size.y)*0.5))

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
	if is_instance_valid(toast_host):
		toast_host.visible = not has_active_modal()
	var thumb_h := 0.0
	if is_instance_valid(thumb_zone_bar) and thumb_zone_bar.visible:
		thumb_h = maxf(thumb_zone_bar.size.y, thumb_zone_bar.get_combined_minimum_size().y)
	var clearance := (roundi(thumb_h) + 14) if thumb_h > 0.0 else 14
	var toast_h := maxf(52.0, toast_banner.get_combined_minimum_size().y if toast_banner.visible else 52.0)
	var move_top := (not _is_map_view and _active_room_id == "fruiting_room" and (GameState.guide_dismissed or GameState.guide_step >= 8) and GameState.is_worker_hired("harvest_worker"))
	if move_top:
		var top_y := 8.0
		var guide := get_node_or_null("OnboardingGuide")
		if guide != null:
			var gp := guide.get_node_or_null("GoalPill") as Control
			if gp != null and gp.is_visible_in_tree():
				var gp_rect := gp.get_global_rect()
				var stage_top := center_stage.get_global_rect().position.y
				top_y = maxf(top_y, gp_rect.end.y - stage_top + 8.0)
		toast_host.offset_top = -(roundf(stage_size.y) - top_y)
		toast_host.offset_bottom = toast_host.offset_top + roundf(toast_h)
	else:
		toast_host.offset_bottom = -clearance
		toast_host.offset_top = -clearance - roundf(toast_h)
	for d in _drawers.values():
		d.set_anchors_preset(Control.PRESET_TOP_LEFT)
		var max_w: float = 1180.0 if wide_pc else 920.0
		var max_h: float = stage_size.y - 12.0 if PlatformService.mobile_ui else (560.0 if wide_pc else 500.0)
		var pad_x: float = 20.0 if wide_pc else 16.0
		var w: float = roundf(minf(stage_size.x - pad_x, max_w) if not portrait else (stage_size.x - 8.0))
		d.size.x = w
		var h: float = roundf(minf(stage_size.y - 12.0, max_h) if not portrait else clampf(stage_size.y - 12.0, 320.0, stage_size.y - 12.0))
		var px: float = roundf(maxf(0.0, (stage_size.x - w) * 0.5))
		var py: float = roundf((stage_size.y - h) if portrait else maxf(0.0, (stage_size.y - h) * 0.5))
		d.position = Vector2(px, py)
		d.size = Vector2(w, h)
		if d.visible: _fit_content(d,d.get_node("VBox/Scroll"))

	settings_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	var sw: float = roundf(minf(stage_size.x - 16.0, 480.0))
	settings_modal.size.x = sw
	var sh: float = roundf(minf(stage_size.y - 12.0, 790.0 if PlatformService.touch_minimum()>48 else 540.0))
	settings_modal.position = Vector2(roundf(maxf(0.0, (stage_size.x - sw) * 0.5)), roundf(maxf(0.0, (stage_size.y - sh) * 0.5)))
	settings_modal.size = Vector2(sw, sh)

	crisis_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	var cw: float = roundf(minf(stage_size.x - 16.0, 660.0 if wide_pc else 620.0))
	crisis_modal.size.x = cw
	var ch: float = roundf(minf(stage_size.y - 16.0, 440.0) if not portrait else minf(stage_size.y - 16.0, 460.0))
	crisis_modal.position = Vector2(roundf(maxf(0.0, (stage_size.x - cw) * 0.5)), roundf(maxf(0.0, (stage_size.y - ch) * 0.5)))
	crisis_modal.size = Vector2(cw, ch)

	climate_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	var clw: float = roundf(minf(stage_size.x - 16.0, 1040.0 if wide_pc else 560.0))
	climate_modal.apply_layout(clw,stage_size.y)
	climate_modal.size.x = clw
	var clh: float = roundf(minf(stage_size.y - 12.0, 535.0) if not portrait else minf(stage_size.y - 12.0, 620.0))
	climate_modal.position = Vector2(roundf(maxf(0.0, (stage_size.x - clw) * 0.5)), roundf(maxf(0.0, (stage_size.y - clh) * 0.5)))
	climate_modal.size = Vector2(clw, clh)

	district_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	var dw: float = roundf(minf(stage_size.x - 16.0, 580.0))
	district_modal.size.x = dw
	var dh: float = roundf(minf(stage_size.y - 12.0, 560.0) if not portrait else minf(stage_size.y - 12.0, 620.0))
	district_modal.position = Vector2(roundf(maxf(0.0, (stage_size.x - dw) * 0.5)), roundf(maxf(0.0, (stage_size.y - dh) * 0.5)))
	district_modal.size = Vector2(dw, dh)

	racks_modal.set_anchors_preset(Control.PRESET_TOP_LEFT)
	var rkw: float = roundf(minf(stage_size.x - 16.0, 920.0 if wide_pc else 760.0))
	var rkh: float = roundf(minf(stage_size.y - 12.0, 620.0 if wide_pc else 560.0) if not portrait else clampf(stage_size.y - 12.0, 360.0, stage_size.y - 12.0))
	var depot: bool = racks_modal._zone_filter == "depot"
	var count: int = racks_modal.grid.get_child_count()
	var rows := ceili(count / (1.0 if rkw < 760 else 2.0))
	var has_filter: bool = racks_modal.filter_row.visible
	var has_batch: bool = not depot and GameState.progression.allows("batch")
	var card_h := 152 if (not depot and GameState.progression.allows("automation")) else 108
	var content_h := 104 + (56 if has_batch else 0) + (56 if has_filter else 0) + rows * card_h
	if not depot:
		# Header, lesson and first row must stay inside the scroll clip on small landscape displays.
		content_h += (PlatformService.touch_minimum()-48)*3
		if lessons.panel == racks_modal: content_h += 68
		var actual_grid_h := ceili(racks_modal.grid.get_combined_minimum_size().y)
		if actual_grid_h > 0:
			var chrome_h := 72 + (56 if has_batch else 0) + (56 if has_filter else 0) + (68 if lessons.panel == racks_modal else 0)
			content_h = mini(content_h, chrome_h + actual_grid_h + 24)
	if depot:
		racks_modal.apply_responsive(Vector2(rkw,vp_size.y))
		content_h = maxi(content_h, 94 + ceili(racks_modal.grid.get_combined_minimum_size().y))
		if lessons.panel == racks_modal: content_h += 68
	if racks_modal.exit_btn.visible: content_h += 56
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

func _flush_warning() -> void:
	if has_active_modal() or _pending_warning.is_empty(): return
	var warning := _pending_warning
	_pending_warning = ""
	_show_toast(warning, "warning")

var _recent_warnings := {}

func _show_toast(msg: String, kind: String) -> void:
	if kind=="warning" and _recent_warnings.has(msg) and Time.get_ticks_msec()-int(_recent_warnings[msg])<30000: return
	if has_active_modal():
		if kind == "warning": _pending_warning = msg
		return
	if toast_banner.visible and toast_label.theme_type_variation == &"DangerLabel" and kind != "warning":
		return
	if kind=="warning":
		if _recent_warnings.size()>=32: _recent_warnings.erase(_recent_warnings.keys()[0])
		_recent_warnings[msg]=Time.get_ticks_msec()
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
	var toast_sec := 4.0 if kind == "warning" else 2.2
	_toast_tween = create_tween()
	_toast_tween.tween_interval(toast_sec)
	_toast_tween.tween_property(toast_banner, "modulate:a", 0.0, 0.5)
	_toast_tween.tween_callback(func():
		toast_banner.visible = false
		_layout_modals.call_deferred())

func _unhandled_input(event: InputEvent) -> void:
	if crisis_modal.visible:
		if event.is_action_pressed("ui_close_modal") and is_instance_valid(crisis_modal.choices_list):
			for btn_name in ["OutcomeOkBtn", "FallbackCloseBtn"]:
				var ok_b := crisis_modal.choices_list.get_node_or_null(btn_name) as Button
				if ok_b != null and ok_b.visible and not ok_b.disabled:
					ok_b.pressed.emit()
					get_viewport().set_input_as_handled()
					return
		return
	if event is InputEventKey and event.pressed and not event.echo and not event.get_modifiers_mask() and event.keycode == KEY_D and depot_float_btn.is_visible_in_tree():
		open_racks_modal("depot")
		get_viewport().set_input_as_handled()
		return
	if event.is_action_pressed("ui_close_modal"):
		if has_active_modal():
			_back()
			get_viewport().set_input_as_handled()
			return
		if _is_map_view:
			_on_map_float_pressed()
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
		_on_map_float_pressed()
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
		close_dbg.custom_minimum_size = Vector2(88, 48)
		close_dbg.theme_type_variation = &"WoodButton"
		close_dbg.text = "Kapat"
		close_dbg.icon = TEX_CLOSE
		close_dbg.tooltip_text = "Kapat (F12)"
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
