extends PanelContainer

signal close_requested

const STAR_BAR_SCENE := preload("res://scenes/ui/components/PixelStarBar.tscn")
const TEX_CHECK := preload("res://assets/ui/icons/icon_check_installed.png")
const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const TEX_HOME := preload("res://assets/ui/icons/icon_workshop_home.png")
const TEX_MUSH := preload("res://assets/ui/icons/icon_act_seed.png")

@onready var main_vbox: VBoxContainer = $VBox
@onready var count_label: Label = $VBox/Header/CountLabel
@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var tab_equipment_btn: Button = $VBox/MainTabs/TabEquipment
@onready var tab_facility_btn: Button = $VBox/MainTabs/TabFacility
@onready var tab_mushrooms_btn: Button = $VBox/MainTabs/TabMushrooms
@onready var tab_automation_btn: Button = $VBox/MainTabs/TabAutomation
@onready var scroll_content: VBoxContainer = $VBox/Scroll/ScrollContent
@onready var equipment_strip: PanelContainer = $VBox/Scroll/ScrollContent/EquipmentStrip
@onready var equipment_strip_row: BoxContainer = $VBox/Scroll/ScrollContent/EquipmentStrip/Row
@onready var summary_label: Label = $VBox/Scroll/ScrollContent/EquipmentStrip/Row/SummaryLabel
@onready var quick_upgrade_btn: Button = $VBox/Scroll/ScrollContent/EquipmentStrip/Row/QuickUpgradeBtn
@onready var facility_card: PanelContainer = $VBox/Scroll/ScrollContent/FacilityCard
@onready var facility_vbox: VBoxContainer = $VBox/Scroll/ScrollContent/FacilityCard/VBox
@onready var facility_top_row: BoxContainer = $VBox/Scroll/ScrollContent/FacilityCard/VBox/TopRow
@onready var facility_title: Label = $VBox/Scroll/ScrollContent/FacilityCard/VBox/TopRow/InfoVBox/FacilityTitle
@onready var facility_desc: Label = $VBox/Scroll/ScrollContent/FacilityCard/VBox/TopRow/InfoVBox/FacilityDesc
@onready var company_btn: Button = $VBox/Scroll/ScrollContent/FacilityCard/VBox/TopRow/CompanyBtn
@onready var upgrade_btn: Button = $VBox/Scroll/ScrollContent/FacilityCard/VBox/TopRow/UpgradeBtn
@onready var req_flow: VBoxContainer = $VBox/Scroll/ScrollContent/FacilityCard/VBox/ReqFlow
@onready var roadmap_title: Label = $VBox/Scroll/ScrollContent/FacilityCard/VBox/RoadmapTitle
@onready var roadmap_grid: GridContainer = $VBox/Scroll/ScrollContent/FacilityCard/VBox/RoadmapGrid
@onready var automation_view: VBoxContainer = $VBox/Scroll/ScrollContent/AutomationView
@onready var batch_inoc_btn: Button = $VBox/Scroll/ScrollContent/AutomationView/BatchCard/VBox/BtnFlow/BatchInocBtn
@onready var batch_shock_btn: Button = $VBox/Scroll/ScrollContent/AutomationView/BatchCard/VBox/BtnFlow/BatchShockBtn
@onready var batch_harvest_btn: Button = $VBox/Scroll/ScrollContent/AutomationView/BatchCard/VBox/BtnFlow/BatchHarvestBtn
@onready var auto_header_row: BoxContainer = $VBox/Scroll/ScrollContent/AutomationView/AutoPanel/VBox/HeaderRow
@onready var auto_vbox: VBoxContainer = $VBox/Scroll/ScrollContent/AutomationView/AutoPanel/VBox
@onready var auto_inoc_btn: Button = $VBox/Scroll/ScrollContent/AutomationView/AutoPanel/VBox/BtnFlow/AutoInocBtn
@onready var auto_shock_btn: Button = $VBox/Scroll/ScrollContent/AutomationView/AutoPanel/VBox/BtnFlow/AutoShockBtn
@onready var auto_harvest_btn: Button = $VBox/Scroll/ScrollContent/AutomationView/AutoPanel/VBox/BtnFlow/AutoHarvestBtn
@onready var auto_climate_btn: Button = $VBox/Scroll/ScrollContent/AutomationView/AutoPanel/VBox/BtnFlow/AutoClimateBtn
@onready var ozone_row: BoxContainer = $VBox/Scroll/ScrollContent/AutomationView/EventsPanel/VBox/OzoneRow
@onready var ozone_btn: Button = $VBox/Scroll/ScrollContent/AutomationView/EventsPanel/VBox/OzoneRow/OzoneBtn
@onready var night_row: BoxContainer = $VBox/Scroll/ScrollContent/AutomationView/EventsPanel/VBox/NightRow
@onready var night_tariff_btn: Button = $VBox/Scroll/ScrollContent/AutomationView/EventsPanel/VBox/NightRow/NightTariffBtn
@onready var tasting_row: BoxContainer = $VBox/Scroll/ScrollContent/AutomationView/EventsPanel/VBox/TastingRow
@onready var tasting_btn: Button = $VBox/Scroll/ScrollContent/AutomationView/EventsPanel/VBox/TastingRow/TastingBtn
@onready var category_tabs: HFlowContainer = $VBox/CategoryTabs
@onready var items_grid: GridContainer = $VBox/Scroll/ScrollContent/ItemsGrid

var _main_tab: String = "equipment"
var _selected_category: String = "current_room"
var _tab_buttons: Array[Button] = []
var _tab_ids: Array[String] = []
var _compact: bool = false
var _wide: bool = false
var _rack_auto_flow: HFlowContainer = null
var _auto_rack := 1

var worker_panel := preload("res://scripts/ui/WorkerPanel.gd").new()
var extras := Button.new()

func _ready() -> void:
	automation_view.add_child(worker_panel)
	automation_view.move_child(worker_panel,0)
	extras.theme_type_variation = &"WoodButton"
	extras.custom_minimum_size.y = 48
	extras.toggle_mode = true
	extras.toggled.connect(_show_extras)
	_show_extras(false)
	automation_view.add_child(extras)
	automation_view.move_child(extras,1)
	automation_view.move_child(automation_view.get_node("AutoPanel"),2)
	auto_header_row.get_node("Title").text = "Hızlı ayarlar"
	TouchScrollHelper.attach($VBox/Scroll)
	close_btn.pressed.connect(func(): close_requested.emit())
	tab_equipment_btn.pressed.connect(func(): _set_main_tab("equipment"))
	tab_facility_btn.pressed.connect(func(): _set_main_tab("facility"))
	tab_mushrooms_btn.pressed.connect(func(): _set_main_tab("mushrooms"))
	tab_automation_btn.pressed.connect(func(): _set_main_tab("automation"))
	company_btn.pressed.connect(_on_found_company)
	upgrade_btn.pressed.connect(_on_upgrade_facility)
	quick_upgrade_btn.pressed.connect(_on_quick_upgrade_pressed)
	batch_inoc_btn.pressed.connect(func(): EventBus.bulk_seed_requested.emit())
	batch_shock_btn.pressed.connect(func(): _call_batch("batch_shock_all_ready"))
	batch_harvest_btn.pressed.connect(func(): _call_batch("batch_harvest_all_ready"))
	ozone_btn.pressed.connect(func():
		if GameState.has_method("run_ozone_sterilization"):
			GameState.call("run_ozone_sterilization")
		refresh()
	)
	night_tariff_btn.pressed.connect(func():
		if GameState.has_method("toggle_night_tariff_mode"):
			GameState.call("toggle_night_tariff_mode")
		refresh()
	)
	tasting_btn.pressed.connect(func():
		if GameState.has_method("host_gourmet_tasting_event"):
			GameState.call("host_gourmet_tasting_event")
		refresh()
	)
	EventBus.cash_changed.connect(func(_n, _d, _o): if visible: refresh())
	EventBus.market_updated.connect(func(): if visible and _main_tab == "equipment": refresh())
	EventBus.team_updated.connect(func(): if visible and _main_tab=="automation": _refresh_auto_panel())
	EventBus.facility_upgraded.connect(func(_lv): if visible: refresh())
	EventBus.company_founded_changed.connect(func(_f): if visible: refresh())
	if EventBus.has_signal("reputation_changed"):
		EventBus.connect("reputation_changed", func(_r): if visible: refresh())
	if EventBus.has_signal("district_unlocked"):
		EventBus.connect("district_unlocked", func(_d): if visible: refresh())
	if EventBus.has_signal("auto_settings_changed"):
		EventBus.connect("auto_settings_changed", func(_s): if visible: _refresh_auto_panel())
	if EventBus.has_signal("mastery_updated"):
		EventBus.connect("mastery_updated", func(_m, _lv): if visible: refresh())
	auto_inoc_btn.pressed.connect(func(): _toggle_auto("inoculate"))
	auto_shock_btn.pressed.connect(func(): _toggle_auto("shock"))
	auto_harvest_btn.pressed.connect(func(): _toggle_auto("harvest"))
	auto_climate_btn.pressed.connect(func(): _toggle_auto("climate"))
	_rack_auto_flow = HFlowContainer.new()
	_rack_auto_flow.add_theme_constant_override("h_separation", 6)
	_rack_auto_flow.add_theme_constant_override("v_separation", 6)
	_rack_auto_flow.visible = false
	auto_vbox.add_child(_rack_auto_flow)
	if EventBus.has_signal("room_changed"):
		EventBus.connect("room_changed", func(_r):
			if _selected_category == "current_room" and visible:
				refresh()
		)
	_build_category_tabs()
	refresh()

func lesson_topic() -> String:
	return _main_tab

func open_on_current_room() -> void:
	_main_tab = "equipment"
	_selected_category = "current_room"

func _set_main_tab(tab_id: String) -> void:
	_main_tab = tab_id
	$VBox/Scroll.scroll_vertical = 0
	refresh()
	EventBus.lesson_requested.emit(tab_id)

func apply_responsive(viewport_size: Vector2) -> void:
	_compact = PlatformService.is_compact_width(viewport_size)
	_wide = (not _compact) and viewport_size.x >= 960.0
	if not is_node_ready():
		return
	facility_top_row.vertical = _compact
	equipment_strip_row.vertical = _compact
	auto_header_row.vertical = _compact
	ozone_row.vertical = _compact
	night_row.vertical = _compact
	tasting_row.vertical = _compact
	roadmap_title.visible = not _wide
	var main_tab_h := 48.0
	for mb in [tab_equipment_btn, tab_facility_btn, tab_mushrooms_btn, tab_automation_btn]:
		mb.custom_minimum_size.y = main_tab_h
	if _wide:
		main_vbox.add_theme_constant_override("separation", 5)
		scroll_content.add_theme_constant_override("separation", 6)
		facility_vbox.add_theme_constant_override("separation", 4)
		roadmap_grid.columns = 6
		items_grid.columns = 3
		items_grid.add_theme_constant_override("h_separation", 6)
		items_grid.add_theme_constant_override("v_separation", 6)
		company_btn.custom_minimum_size = Vector2(148, 48)
		upgrade_btn.custom_minimum_size = Vector2(214, 48)
		for b in _tab_buttons:
			b.custom_minimum_size = Vector2(0, 48)
	elif _compact:
		main_vbox.add_theme_constant_override("separation", 8)
		scroll_content.add_theme_constant_override("separation", 10)
		facility_vbox.add_theme_constant_override("separation", 8)
		roadmap_grid.columns = 2
		items_grid.columns = 1
		items_grid.add_theme_constant_override("h_separation", 8)
		items_grid.add_theme_constant_override("v_separation", 8)
		company_btn.custom_minimum_size = Vector2(168, 48)
		upgrade_btn.custom_minimum_size = Vector2(168, 48)
		for b in _tab_buttons:
			b.custom_minimum_size = Vector2(0, 48)
	else:
		main_vbox.add_theme_constant_override("separation", 6)
		scroll_content.add_theme_constant_override("separation", 8)
		facility_vbox.add_theme_constant_override("separation", 6)
		roadmap_grid.columns = 3
		items_grid.columns = 2
		company_btn.custom_minimum_size = Vector2(148, 48)
		upgrade_btn.custom_minimum_size = Vector2(214, 48)
		for b in _tab_buttons:
			b.custom_minimum_size = Vector2(0, 48)
	if visible:
		refresh()

func _build_category_tabs() -> void:
	for id in ["current_room","storage"]:
		var b := Button.new()
		b.custom_minimum_size.y = 48
		b.text = "Bu oda" if id == "current_room" else "Depodakiler"
		b.pressed.connect(func():
			_selected_category = id
			refresh())
		category_tabs.add_child(b)
		_tab_buttons.append(b)
		_tab_ids.append(id)

func refresh() -> void:
	var items: Array = GameData.equipment_db.get("items", [])
	tab_equipment_btn.visible = GameState.progression.allows("equipment")
	tab_mushrooms_btn.visible = GameState.progression.allows("equipment")
	tab_automation_btn.visible = GameState.progression.allows("automation")
	if not tab_equipment_btn.visible or (_main_tab=="automation" and not tab_automation_btn.visible) or (_main_tab=="mushrooms" and not tab_mushrooms_btn.visible):
		_main_tab = "facility"
	$VBox/MainTabs.visible = tab_equipment_btn.visible
	company_btn.visible = GameState.facility_level>=3 and not GameState.company_founded
	roadmap_grid.hide()
	roadmap_title.hide()
	count_label.visible = _main_tab == "equipment"
	count_label.text = "%d kurulu" % GameState.machine_placements.size()
	tab_equipment_btn.theme_type_variation = &"ActiveTabButton" if _main_tab == "equipment" else &"WoodButton"
	tab_facility_btn.theme_type_variation = &"ActiveTabButton" if _main_tab == "facility" else &"WoodButton"
	tab_mushrooms_btn.theme_type_variation = &"ActiveTabButton" if _main_tab == "mushrooms" else &"WoodButton"
	tab_automation_btn.theme_type_variation = &"ActiveTabButton" if _main_tab == "automation" else &"WoodButton"

	category_tabs.visible = (_main_tab == "equipment")
	equipment_strip.hide()
	facility_card.visible = (_main_tab == "facility")
	automation_view.visible = (_main_tab == "automation")
	items_grid.visible = (_main_tab == "equipment" or _main_tab == "mushrooms")

	_refresh_facility_card()
	if _main_tab == "facility": return
	if _main_tab == "automation":
		_refresh_auto_panel()
		_refresh_events_panel()
	elif _main_tab == "mushrooms":
		_rebuild_mushroom_grid()
	else:
		_refresh_category_styles()
		_rebuild_equipment_grid(items)

func _refresh_facility_card() -> void:
	var cur: Dictionary = GameState.get_current_facility_tier()
	var nxt: Dictionary = GameState.get_next_facility_tier()
	facility_title.text = "Mekan Sv." + str(int(cur.get("lv", 1))) + ": " + String(cur.get("name", "")) + " (" + str(int(cur.get("racks", 2))) + " Raf)"
	for c in req_flow.get_children():
		req_flow.remove_child(c)
		c.queue_free()

	var cur_lv: int = int(cur.get("lv", 1))
	var cur_nm: String = _chip_tier_name(cur_lv, String(cur.get("name", "")))
	var cur_racks: int = int(cur.get("racks", 2))

	if nxt.is_empty():
		facility_desc.text = "Zirve tesis seviyesine ulaşıldı!"
		req_flow.visible = false
		upgrade_btn.text = "Tam Kapasite"
		upgrade_btn.disabled = true
		upgrade_btn.tooltip_text = ""
		summary_label.text = "Sv." + str(cur_lv) + " " + cur_nm + " (" + str(cur_racks) + " Raf) • Zirve Seviye"
		quick_upgrade_btn.text = "Zirve"
		quick_upgrade_btn.theme_type_variation = &"WoodButton"
		quick_upgrade_btn.disabled = true
		quick_upgrade_btn.tooltip_text = ""
	else:
		var nxt_lv: int = int(nxt.get("lv", GameState.facility_level + 1))
		var req: Dictionary = {}
		if GameState.has_method("get_facility_upgrade_requirements"):
			req = GameState.call("get_facility_upgrade_requirements", nxt_lv)
		else:
			var fc: int = int(nxt.get("cost", 0))
			req = {
				"lv": nxt_lv,
				"name": String(nxt.get("name", "")),
				"cost": fc,
				"all_met": GameState.cash >= fc,
				"unlocks_summary": String(nxt.get("ui_benefit", "")),
				"checks": [{"id": "cash", "label": "Nakit: " + _format_tl(GameState.cash) + " / " + _format_tl(fc), "met": GameState.cash >= fc}]
			}

		var nxt_cost: int = int(req.get("cost", nxt.get("cost", 0)))
		facility_title.text = "%s   •   %d raf" % [cur_nm,cur_racks]
		facility_desc.text = "Sırada %s var.\n%s" % [req.name,req.unlocks_summary]

		var unmet_list: Array[String] = []
		var checks: Array = req.get("checks", [])
		checks.sort_custom(func(a,b): return not a.met and b.met)
		for chk in checks:
			var met: bool = bool(chk.get("met", false))
			var lbl_txt: String = String(chk.get("label", ""))
			match chk.id:
				"cash":
					lbl_txt = "Para hazır" if met else _format_tl(nxt_cost-GameState.cash) + " daha gerekiyor"
				"rep":
					lbl_txt = "İtibar yeterli" if met else "%d itibar daha kazan" % (int(nxt.req_rep)-GameState.reputation)
				"company":
					lbl_txt = "Şirket kuruldu" if met else "Şirket kur"
				"prev_lv":
					if met: continue
				"district":
					lbl_txt = lbl_txt.trim_prefix("Bölge: ") + (" açık" if met else " bölgesini aç")
			var lbl := Label.new()
			lbl.theme_type_variation = &"SuccessLabel" if met else &"DangerLabel"
			lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			lbl.text = ("Tamam   •   " if met else "Eksik   •   ") + lbl_txt
			req_flow.add_child(lbl)
			if not met:
				unmet_list.append(lbl_txt)
		req_flow.visible = not checks.is_empty()

		upgrade_btn.text = _format_tl(nxt_cost) + " • Seviye Atlat"
		var all_met: bool = bool(req.get("all_met", false))
		upgrade_btn.disabled = not all_met
		upgrade_btn.theme_type_variation = &"GreenButton" if all_met else &"WoodButton"
		upgrade_btn.tooltip_text = "" if unmet_list.is_empty() else ("Eksik koşullar: " + ", ".join(unmet_list))

		summary_label.text = "Sv." + str(cur_lv) + " " + cur_nm + " (" + str(cur_racks) + " Raf) • Sonraki: " + _format_tl(nxt_cost)
		quick_upgrade_btn.text = "Seviye Atlat" if all_met else "Koşullar"
		quick_upgrade_btn.theme_type_variation = &"GreenButton" if all_met else &"WoodButton"
		quick_upgrade_btn.disabled = false
		quick_upgrade_btn.tooltip_text = "" if all_met else ("Eksik koşullar: " + ", ".join(unmet_list) + " (Detay için tıkla)")

	if GameState.company_founded:
		company_btn.theme_type_variation = &"ActiveTabButton"
		company_btn.text = "Şirket Aktif"
		company_btn.disabled = true
		company_btn.tooltip_text = "Resmi şirketimiz kurulu — market & şef kontratları açık!"
	elif GameState.facility_level >= 3:
		company_btn.theme_type_variation = &"GreenButton"
		company_btn.text = "Şirket Kur (6.500 TL)"
		company_btn.disabled = GameState.cash < GameState.COMPANY_FOUND_COST_TL
		company_btn.tooltip_text = "Resmi şirketi kur: şef kontratlarını açar, Kral Rıfkı rekabetini başlatır."
	else:
		company_btn.theme_type_variation = &"WoodButton"
		company_btn.text = "Şirket: Sv.3"
		company_btn.disabled = true
		company_btn.tooltip_text = "Sv.3 Kendi Mantar Çadırımız açıldığında şirket kurulabilir."

func _refresh_category_styles() -> void:
	for i in range(mini(_tab_buttons.size(), _tab_ids.size())):
		var tid: String = _tab_ids[i]
		if tid == "current_room":
			_tab_buttons[i].text = "Bu Oda (" + _short_room_label(GameState.active_room) + ")"
		_tab_buttons[i].theme_type_variation = &"ActiveTabButton" if tid == _selected_category else &"WoodButton"

func _rebuild_equipment_grid(items: Array) -> void:
	for c in items_grid.get_children():
		items_grid.remove_child(c)
		c.queue_free()
	items_grid.columns = 1 if _compact else 2
	var stored := 0
	for eq in items:
		var id: String = eq.id
		var owned: bool = GameState.owned_equipment.get(id,false)
		var active := GameState.is_equipment_active(id)
		if owned and not active: stored += 1
		if _selected_category == "storage":
			if not owned or active: continue
		elif eq.room_id != GameState.active_room or (not owned and eq.get("unlock_facility_lv",1)>GameState.facility_level):
			continue
		if id in GameState.Layout.PASSIVE and owned: continue
		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = SIZE_EXPAND_FILL
		items_grid.add_child(card)
		var box := VBoxContainer.new()
		card.add_child(box)
		var head := HBoxContainer.new()
		box.add_child(head)
		if id not in GameState.Layout.PASSIVE:
			var icon := TextureRect.new()
			icon.texture = preload("res://scripts/world/MachinePlacement.gd").icon_for(id)
			icon.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			icon.custom_minimum_size = Vector2(48,56)
			head.add_child(icon)
		var title := Label.new()
		title.size_flags_horizontal = SIZE_EXPAND_FILL
		title.theme_type_variation = &"InkBoldLabel"
		title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		title.text = eq.ui.name
		head.add_child(title)
		var hint := Label.new()
		hint.theme_type_variation = &"InkLabel"
		hint.text = GameState.equipment_help(id)
		hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		box.add_child(hint)
		var b := Button.new()
		b.custom_minimum_size.y = 48
		b.theme_type_variation = &"WoodButton" if active else &"GreenButton"
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		if owned:
			b.text = "Kurulu  •  Yönet" if active else "Depodan kur  •  " + _short_room_label(eq.room_id)
			b.pressed.connect(EventBus.placement_requested.emit.bind(id))
		elif GameState.buyer_for(id) != "":
			b.text = GameState.BUYERS[GameState.buyer_for(id)] + " getiriyor"
			b.pressed.connect(EventBus.station_requested.emit.bind("list",GameState.buyer_for(id)))
		else:
			var price := GameState.equipment_cost(id)
			b.text = ("Etkinleştir" if id in GameState.Layout.PASSIVE else "Alım seçenekleri") + "  •  " + _format_tl(price)
			b.disabled = GameState.cash < price
			if b.disabled: b.text = _format_tl(price) + "   •   " + _format_tl(price-GameState.cash) + " eksik"
			elif id in GameState.Layout.PASSIVE: b.pressed.connect(func(): GameState.buy_equipment(id,"",price))
			else: b.pressed.connect(EventBus.station_requested.emit.bind("buyer",id))
		box.add_child(b)
	_tab_buttons[1].text = "Depodakiler (%d)" % stored
	_tab_buttons[1].visible = stored>0 or _selected_category=="storage"
	if items_grid.get_child_count()==0:
		var tip := Label.new()
		tip.theme_type_variation = &"WoodTitleLabel"
		tip.text = "Depoda makine yok." if _selected_category=="storage" else "Bu odada yeni ekipman yok."
		items_grid.add_child(tip)

func _rebuild_mushroom_grid() -> void:
	for c in items_grid.get_children():
		c.queue_free()

	var m_list: Array = GameData.mushrooms_db.get("list", [])
	const btn_h := 48.0

	for m in m_list:
		var mid: String = String(m.get("id", ""))
		var ui_d: Dictionary = m.get("ui", {})
		var sim_d: Dictionary = m.get("sim", {})
		var req_d: Dictionary = GameState.get_mushroom_requirements(mid)
		var unlocked: bool = bool(req_d.get("unlocked", false))
		var req_lv: int = int(req_d.get("facility_lv", 1))
		if req_lv > GameState.facility_level: continue
		var eq_ids: Array = req_d.get("equipment_ids", [])

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var vbox := VBoxContainer.new()
		vbox.add_theme_constant_override("separation", 4 if _wide else 6)
		card.add_child(vbox)

		var top_row := HBoxContainer.new()
		top_row.add_theme_constant_override("separation", 6)
		vbox.add_child(top_row)

		var ico := TextureRect.new()
		var m_tex_path := GameData.mushroom_icon_path(mid)
		if ResourceLoader.exists(m_tex_path):
			ico.texture = load(m_tex_path)
		else:
			ico.texture = TEX_MUSH
		ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		ico.custom_minimum_size = Vector2(28, 28)
		ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		if not unlocked:
			ico.modulate = Color(0.62, 0.56, 0.50, 0.85)
		top_row.add_child(ico)

		var name_lbl := Label.new()
		name_lbl.theme_type_variation = &"InkBoldLabel"
		name_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		name_lbl.text = String(ui_d.get("name", mid))
		top_row.add_child(name_lbl)

		var st_ico := TextureRect.new()
		st_ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		st_ico.texture = TEX_CHECK if unlocked else TEX_LOCK
		st_ico.custom_minimum_size = Vector2(20, 20)
		st_ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		st_ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		top_row.add_child(st_ico)

		var req_lines: Array[String] = []
		var lv_ok: bool = GameState.facility_level >= req_lv
		req_lines.append("Tesis: Sv." + str(req_lv) + (" [Açık]" if lv_ok else " [Gerekli]"))
		if eq_ids.is_empty():
			req_lines.append("Makine: Hazır poşetle başlar")
		else:
			var eq_parts: Array[String] = []
			for eid in eq_ids:
				var eq_name: String = String(GameData.equipment_by_id.get(String(eid), {}).get("ui", {}).get("name", String(eid)))
				var has_eq: bool = GameState.is_equipment_active(String(eid))
				eq_parts.append(eq_name + (" [Var]" if has_eq else " [Eksik]"))
			req_lines.append("Gereken: " + ", ".join(eq_parts))

		var req_lbl := Label.new()
		req_lbl.theme_type_variation = &"SuccessLabel" if unlocked else &"InkLabel"
		req_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		req_lbl.text = "\n".join(req_lines)
		vbox.add_child(req_lbl)

		var inc_d: float = float(sim_d.get("incubation_days", 2.5))
		var fr_d: float = float(sim_d.get("fruiting_days", 1.5))
		var unit_p: int = GameState.get_mushroom_unit_price(mid, "b2b")
		var bio_lbl := Label.new()
		bio_lbl.theme_type_variation = &"InkMutedLabel"
		bio_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		bio_lbl.text = "Süre: " + str(inc_d) + "g Kuluçka + " + str(fr_d) + "g Şapka • ~" + str(unit_p) + " TL/kg\nHarç: " + String(req_d.get("substrate_hint", ""))
		vbox.add_child(bio_lbl)

		var m_info: Dictionary = {}
		if GameState.has_method("get_mushroom_mastery_info"):
			m_info = GameState.call("get_mushroom_mastery_info", mid)
		else:
			m_info = {"level": 1, "title": "Çırak", "xp": 0, "next_xp": 20, "progress_pct": 0.0, "safe_auto_lv": 2, "auto_safe": false, "difficulty": "Kolay"}
		var m_lv: int = int(m_info.get("level", 1))
		var m_title: String = String(m_info.get("title", "Çırak"))
		var m_diff: String = String(m_info.get("difficulty", "Kolay"))
		var m_safe_lv: int = int(m_info.get("safe_auto_lv", 2))
		var m_auto_safe: bool = bool(m_info.get("auto_safe", false))
		var m_pct: float = float(m_info.get("progress_pct", 0.0))

		var mast_row := HFlowContainer.new()
		mast_row.add_theme_constant_override("h_separation", 8)
		mast_row.add_theme_constant_override("v_separation", 2)
		vbox.add_child(mast_row)

		var mast_lbl := Label.new()
		mast_lbl.theme_type_variation = &"InkBoldLabel"
		mast_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		mast_lbl.text = "Ustalık Sv." + str(m_lv) + " " + m_title + " • " + m_diff
		mast_row.add_child(mast_lbl)

		var auto_lbl := Label.new()
		auto_lbl.theme_type_variation = &"SuccessLabel" if m_auto_safe else &"DangerLabel"
		auto_lbl.text = "Oto güvenli" if m_auto_safe else ("Oto riskli • Sv." + str(m_safe_lv))
		mast_row.add_child(auto_lbl)

		var xp_bar := ProgressBar.new()
		xp_bar.custom_minimum_size = Vector2(0, 12)
		xp_bar.max_value = 100.0
		xp_bar.value = clampf(m_pct, 0.0, 100.0)
		xp_bar.show_percentage = false
		vbox.add_child(xp_bar)

		var foot := HBoxContainer.new()
		foot.add_theme_constant_override("separation", 6)
		vbox.add_child(foot)

		var st_lbl := Label.new()
		st_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		st_lbl.theme_type_variation = &"SuccessLabel" if unlocked else &"DangerLabel"
		st_lbl.text = "Üretilebilir" if unlocked else "Kilitli (Sv." + str(req_lv) + ")"
		foot.add_child(st_lbl)

		var act_btn := Button.new()
		act_btn.custom_minimum_size = Vector2(126 if _wide else 144, btn_h)
		if unlocked:
			var is_sel: bool = GameState.selected_seed == mid
			act_btn.theme_type_variation = &"ActiveTabButton" if is_sel else &"GreenButton"
			act_btn.text = "Aktif Tür" if is_sel else "Tür Seç"
			act_btn.pressed.connect(func():
				GameState.selected_seed = mid
				EventBus.toast_requested.emit(String(ui_d.get("name", mid)) + " aktif tür seçildi — boş rafa tıklayıp aşıla!", "success")
				refresh()
			)
		else:
			act_btn.theme_type_variation = &"WoodButton"
			act_btn.text = "Makineye Git"
			var target_cat: String = String(req_d.get("missing_category", "compost_steril"))
			act_btn.pressed.connect(func():
				_selected_category = target_cat if target_cat != "" else "all"
				refresh()
			)
		foot.add_child(act_btn)
		items_grid.add_child(card)

func _pick_quote(ui_d: Dictionary) -> String:
	for k in ["quote_can", "quote_doga", "quote_dogac", "quote_sude", "quote_raisa"]:
		if ui_d.has(k):
			return String(ui_d[k])
	return ""

func _clean_layer2(txt: String) -> String:
	var out := txt.replace("15 PSI tam basınç!", "Tam basınçlı buhar gücü!")
	out = out.replace("(Master's Mix)", "")
	out = out.replace("(Laminar Kabin)", "")
	return out.strip_edges()

func _on_found_company() -> void:
	if GameState.found_company():
		refresh()

func _short_room_label(room_id: String) -> String:
	match room_id:
		"fruiting_room":
			return "Üretim"
		"compost_room":
			return "Kompost"
		"packing_cold_room":
			return "Paketleme"
		"spawn_lab_room":
			return "Misel Lab"
		"incubation_room":
			return "Kuluçka"
	return "Oda"

func _on_upgrade_facility() -> void:
	if GameState.upgrade_facility():
		refresh()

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

func _chip_tier_name(lv: int, full_name: String) -> String:
	match lv:
		1:
			return "Evimiz"
		2:
			return "Konteyner"
		3:
			return "Çadırımız"
		4:
			return "Ranzalı Sera"
		5:
			return "İzole Oda"
		6:
			return "Biyo Üs"
	return full_name

func _short_tl(val: int) -> String:
	if val == 0:
		return "Başlangıç"
	if val >= 1000000:
		var m: float = float(val) / 1000000.0
		return str(snappedf(m, 0.1)) + "M TL"
	if val >= 1000:
		var k: float = float(val) / 1000.0
		if absf(k - roundf(k)) < 0.05:
			return str(int(roundf(k))) + "K TL"
		return str(snappedf(k, 0.1)) + "K TL"
	return str(val) + " TL"

func _toggle_auto(key: String) -> void:
	if GameState.has_method("toggle_auto_setting"):
		GameState.call("toggle_auto_setting", key)
	_refresh_auto_panel()

func _show_extras(on: bool) -> void:
	extras.text = "Ayarları gizle" if on else "Raf ayarları ve bakım"
	for panel in ["BatchCard","EventsPanel","AutoPanel"]:
		automation_view.get_node(panel).visible = on

func _refresh_auto_panel() -> void:
	worker_panel.refresh()
	var raw = GameState.get("auto_settings")
	var d: Dictionary = raw if raw is Dictionary else {}
	var pairs := [
		[auto_inoc_btn, "inoculate", "Oto Aşıla"],
		[auto_shock_btn, "shock", "Oto Şokla"],
		[auto_harvest_btn, "harvest", "Oto Hasat"],
		[auto_climate_btn, "climate", "Oto İklim"],
	]
	for p in pairs:
		var b: Button = p[0]
		var worker_id := str({"inoculate":"lab_technician","shock":"incubation_keeper","harvest":"harvest_worker"}.get(p[1],""))
		b.visible = not GameState.hired_workers.is_empty() and not GameState.is_worker_hired(worker_id)
		var on: bool = bool(d.get(String(p[1]), false))
		b.text = String(p[2]) + (": Açık" if on else ": Kapalı")
		b.theme_type_variation = &"GreenButton" if on else &"WoodButton"
		b.custom_minimum_size.y = 48.0

	var info := PackedStringArray()
	for p in pairs:
		if not p[0].visible: continue
		if not d.get(p[1],false): continue
		match p[1]:
			"inoculate":
				info.append("Aşıla   •   "+("Stok bitince kasadan alır." if GameState.auto_buy_bags else "Yalnız stoktan eker."))
			"shock": info.append("Şokla   •   Hazır poşetleri açar.")
			"harvest": info.append("Hasat   •   Olgun ürünü depoya taşır.")
			"climate": info.append("İklim   •   Dolu raflara göre odayı dengeler.")
	if info.is_empty():
		info.append("İşçisi olmayan raf işlerini açabilirsin. Düşük ustalıkta kayıp olabilir." if not GameState.hired_workers.is_empty() else "Hızlı ayarlar ilk işe alımla açılır.")
	else:
		if d.get("inoculate",false): info.append("Türü değiştirmek için raf adına dokun.")
		info.append("Düşük ustalıkta ürün kaybı olabilir.")
	auto_header_row.get_node("Hint").text = "\n".join(info)
	for c in _rack_auto_flow.get_children():
		_rack_auto_flow.remove_child(c)
		c.queue_free()
	_rack_auto_flow.visible = bool(d.get("inoculate", false)) or GameState._is_worker_auto("lab_technician") or GameState._is_worker_auto("compost_master")
	if not _rack_auto_flow.visible: return
	var count := GameState.get_active_rack_count()
	_auto_rack = clampi(_auto_rack,1,count)
	var species := GameState.get_rack_auto_seed(_auto_rack)
	var focus: Array[Button] = []
	for step in [-1,0,1]:
		var pick := Button.new()
		pick.theme_type_variation = &"WoodButton"
		pick.custom_minimum_size = Vector2(48,48)
		pick.text = "Önceki" if step < 0 else "Sonraki"
		if step == 0: pick.text = "Raf %d   •   %s" % [_auto_rack,GameData.mushroom_by_id[species].ui.name]
		pick.pressed.connect(func():
			if step == 0: GameState.cycle_rack_auto_seed(_auto_rack)
			else:
				_auto_rack = wrapi(_auto_rack+step,1,count+1)
				_refresh_auto_panel()
			if InputHelper.is_gamepad(): _rack_auto_flow.get_child(step+1).grab_focus.call_deferred())
		_rack_auto_flow.add_child(pick)
		focus.append(pick)
	for i in focus.size():
		focus[i].focus_neighbor_left = focus[i-1].get_path()
		focus[i].focus_neighbor_right = focus[(i+1)%3].get_path()
		focus[i].focus_neighbor_top = auto_inoc_btn.get_path()
		focus[i].focus_neighbor_bottom = auto_harvest_btn.get_path()

func _on_quick_upgrade_pressed() -> void:
	var nxt: Dictionary = GameState.get_next_facility_tier()
	if nxt.is_empty():
		return
	var nxt_lv: int = int(nxt.get("lv", GameState.facility_level + 1))
	var req: Dictionary = GameState.call("get_facility_upgrade_requirements", nxt_lv) if GameState.has_method("get_facility_upgrade_requirements") else {"all_met": GameState.cash >= int(nxt.get("cost", 0))}
	if bool(req.get("all_met", false)):
		_on_upgrade_facility()
	else:
		_set_main_tab("facility")

func _call_batch(method_name: String) -> void:
	if GameState.has_method(method_name):
		GameState.call(method_name)
	refresh()

func _refresh_events_panel() -> void:
	var oz_raw = GameState.get("ozone_shield_days")
	var oz_days: float = float(oz_raw) if oz_raw != null else 0.0
	if oz_days > 0.01:
		ozone_btn.text = "Ozon Kalkanı Aktif (-%70)"
		ozone_btn.theme_type_variation = &"ActiveTabButton"
		ozone_btn.disabled = true
	else:
		ozone_btn.text = "Ozon Sterilizasyon (450 TL)"
		ozone_btn.theme_type_variation = &"GreenButton"
		ozone_btn.disabled = GameState.cash < 450

	var nt_on: bool = GameState.get("night_tariff_enabled") == true
	night_tariff_btn.text = "Gece Tarifesi: Açık (-%35)" if nt_on else "Gece Tarifesi: Kapalı"
	night_tariff_btn.theme_type_variation = &"GreenButton" if nt_on else &"WoodButton"

	var td_raw = GameState.get("tasting_bonus_days")
	var td_days: float = float(td_raw) if td_raw != null else 0.0
	if td_days > 0.01:
		tasting_btn.text = "Tadım Aktif (+%20 Satış)"
		tasting_btn.theme_type_variation = &"ActiveTabButton"
		tasting_btn.disabled = true
	else:
		tasting_btn.text = "Gurme Tadım Günü (600 TL)"
		tasting_btn.theme_type_variation = &"GreenButton"
		tasting_btn.disabled = GameState.cash < 600
