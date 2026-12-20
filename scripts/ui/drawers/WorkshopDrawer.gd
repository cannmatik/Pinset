extends PanelContainer

signal close_requested
signal return_to_racks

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
var _rack_auto_flow: GridContainer = null
var _auto_rack := 1
var _choosing_type := false
var _from_racks := false
var _from_lesson := false
var _picker_key := []

var move_offer := {}
var cancel_move := Button.new()
var filter_toggle := Button.new()
var filters_open := false
var worker_panel := preload("res://scripts/ui/WorkerPanel.gd").new()
var extras := Button.new()
var maintenance := Button.new()
var _required_for := ""
var _detail_species := ""
var _return_species := Button.new()
var _unlocks_box := VBoxContainer.new()

func _ready() -> void:
	cancel_move.text = "Vazgeç"
	cancel_move.theme_type_variation = &"WoodButton"
	cancel_move.custom_minimum_size.y = 48
	cancel_move.pressed.connect(cancel_preview)
	facility_vbox.add_child(cancel_move)
	_unlocks_box.name = "UnlocksBox"
	_unlocks_box.add_theme_constant_override("separation", 3)
	facility_vbox.add_child(_unlocks_box)
	facility_vbox.move_child(_unlocks_box, req_flow.get_index() + 1)
	visibility_changed.connect(func():
		if not visible: move_offer = {})
	filter_toggle.custom_minimum_size.y = 48
	filter_toggle.theme_type_variation = &"WoodButton"
	filter_toggle.pressed.connect(func():
		filters_open = not filters_open
		refresh())
	category_tabs.add_child(filter_toggle)
	automation_view.add_child(worker_panel)
	worker_panel.choose_rack.connect(func():
		_show_section("racks")
		_from_lesson = true
		_auto_rack = 1
		_change_rack(0))
	automation_view.move_child(worker_panel,0)
	var nav := HBoxContainer.new()
	automation_view.add_child(nav)
	automation_view.move_child(nav,1)
	automation_view.move_child(automation_view.get_node("AutoPanel"),2)
	for b in [extras,maintenance]:
		b.theme_type_variation = &"WoodButton"
		b.size_flags_horizontal = SIZE_EXPAND_FILL
		b.custom_minimum_size.y = 48
		nav.add_child(b)
	extras.pressed.connect(func(): _show_section("racks" if worker_panel.visible else "workers"))
	maintenance.pressed.connect(func(): _show_section("racks" if automation_view.get_node("EventsPanel").visible else "care"))
	extras.focus_neighbor_right = maintenance.get_path()
	maintenance.focus_neighbor_left = extras.get_path()
	TouchScrollHelper.attach($VBox/Scroll)
	_show_section("workers")
	auto_header_row.get_node("Title").text = "Raf türleri"
	_return_species.theme_type_variation = &"WoodButton"
	_return_species.custom_minimum_size.y = 48
	_return_species.text = "< Mantarlara dön"
	_return_species.pressed.connect(_return_to_species)
	category_tabs.add_child(_return_species)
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
	EventBus.cash_changed.connect(func(_n, _d, _o): if visible and _main_tab!="mushrooms": refresh())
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
	_rack_auto_flow = GridContainer.new()
	_rack_auto_flow.add_theme_constant_override("h_separation", 6)
	_rack_auto_flow.add_theme_constant_override("v_separation", 6)
	_rack_auto_flow.columns = 3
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
	_required_for = ""
	_main_tab = "equipment"
	_selected_category = "current_room"

func _set_main_tab(tab_id: String) -> void:
	move_offer = {}
	filters_open = false
	_required_for = ""
	_main_tab = tab_id
	if tab_id == "automation": _show_section("workers")
	TouchScrollHelper.attach($VBox/Scroll).reset()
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
	roadmap_title.visible = true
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
			b.custom_minimum_size = Vector2(54, 48)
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
			b.custom_minimum_size = Vector2(54, 48)
	else:
		main_vbox.add_theme_constant_override("separation", 6)
		scroll_content.add_theme_constant_override("separation", 8)
		facility_vbox.add_theme_constant_override("separation", 6)
		roadmap_grid.columns = 3
		items_grid.columns = 2
		company_btn.custom_minimum_size = Vector2(148, 48)
		upgrade_btn.custom_minimum_size = Vector2(214, 48)
		for b in _tab_buttons:
			b.custom_minimum_size = Vector2(54, 48)
	if visible:
		refresh()

func _build_category_tabs() -> void:
	var filters := {"current_room":"Bu oda","storage":"Depodakiler","all":"Tümü",
		"climate_energy":"İklim ve enerji","compost_steril":"Kompost",
		"mycology_lab":"Laboratuvar","biosecurity":"Koruma","cold_chain_processing":"Soğuk zincir"}
	for id in filters:
		var b := Button.new()
		b.custom_minimum_size = Vector2(54,48)
		b.text = filters[id]
		b.pressed.connect(func():
			_selected_category = id
			filters_open = false
			_required_for = ""
			TouchScrollHelper.attach($VBox/Scroll).reset()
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
	roadmap_grid.visible = (_main_tab == "facility")
	roadmap_title.visible = (_main_tab == "facility")
	count_label.visible = _main_tab == "equipment"
	count_label.text = "%d kurulu" % GameState.machine_placements.size()
	_return_species.visible = _required_for != ""
	if _required_for != "": count_label.text = GameData.mushroom_by_id[_required_for].ui.name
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
	var quote := GameState.facility_quote()
	if not move_offer.is_empty() and move_offer != quote: move_offer = {}
	cancel_move.visible = not move_offer.is_empty()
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
		_unlocks_box.visible = false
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
		facility_title.text = "%s • %d raf" % [cur_nm, cur_racks]
		var pkg_extra := ""
		if quote.region > 0 or quote.company > 0:
			pkg_extra = " (%s %s dahil)" % [_format_tl(quote.region + quote.company), "bölge" if quote.region > 0 else "şirket"]
		var lines := PackedStringArray()
		lines.append("Sırada: %s" % req.name)
		lines.append("1. Paket: %s%s" % [_format_tl(quote.total), pkg_extra])
		if quote.ready:
			lines.append("2. Kasa: %s > %s kalır" % [_format_tl(quote.cash), _format_tl(quote.after)])
		else:
			lines.append("2. Kasa: %s" % _format_tl(quote.cash))
		lines.append("3. Günlük gider: %s > %s (+%d poşet, 2 gün gider dahil)" % [_format_tl(GameState.daily_costs().facility), _format_tl(quote.bill), quote.bags])
		if quote.wages > 0:
			lines.append("Maaşlar: %s / gün%s" % [_format_tl(quote.wages), " (ilk maaş için satış gerekir)" if quote.ready and quote.after < quote.wages else ""])
		facility_desc.text = "\n".join(lines)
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
		if quote.region>0:
			var zone := Button.new()
			zone.text = "Bölgeyi incele   •   " + _format_tl(quote.region)
			zone.theme_type_variation = &"WoodButton"
			zone.custom_minimum_size.y = 48
			zone.pressed.connect(EventBus.district_selected.emit.bind(quote.district))
			req_flow.add_child(zone)
		req_flow.visible = not checks.is_empty() and move_offer.is_empty()
		_rebuild_unlocks_box(cur_lv, nxt_lv, cur_racks, int(nxt.get("racks", cur_racks)))

		upgrade_btn.text = "Taşın   •   " + _format_tl(nxt_cost) if cancel_move.visible else "İncele   •   " + _format_tl(nxt_cost)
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
	_rebuild_roadmap_grid(cur_lv)

func _rebuild_unlocks_box(cur_lv: int, nxt_lv: int, cur_racks: int, nxt_racks: int) -> void:
	for c in _unlocks_box.get_children():
		_unlocks_box.remove_child(c)
		c.queue_free()
	_unlocks_box.visible = true
	var hdr := Label.new()
	hdr.theme_type_variation = &"InkBoldLabel"
	hdr.text = "Taşınınca Neler Açılır?"
	_unlocks_box.add_child(hdr)
	var bullets := PackedStringArray()
	bullets.append("• Raflar: %d > %d raf" % [cur_racks, nxt_racks])
	var new_rooms := PackedStringArray()
	for rid in ["compost_room", "packing_cold_room", "spawn_lab_room", "incubation_room"]:
		var rlv := int(GameState.get_room_unlock_lv(rid))
		if rlv > cur_lv and rlv <= nxt_lv:
			new_rooms.append(GameState.get_room_name_tr(rid))
	if not new_rooms.is_empty():
		bullets.append("• Yeni odalar: " + ", ".join(new_rooms))
	var sys_notes := {
		2: "Ekipman kurma, işçi & otomasyon, kendi kompostun",
		3: "Şirket kurma, şef kontratları & tam lab üretimi",
		4: "Çift katlı ranzalı üretim & yüksek hacimli hatlar",
		5: "İzole oda iklim kontrolü & ileri ürün işleme",
		6: "Biyoteknoloji üssü & trüf izolatı üretimi",
	}
	if sys_notes.has(nxt_lv):
		bullets.append("• Sistemler: " + String(sys_notes[nxt_lv]))
	var new_mush := PackedStringArray()
	for m in GameData.mushrooms_db.get("list", []):
		var mid := String(m.get("id", ""))
		if int(GameState.get_mushroom_requirements(mid).get("facility_lv", 1)) == nxt_lv:
			new_mush.append(String(m.get("ui", {}).get("name", mid)))
	if not new_mush.is_empty():
		bullets.append("• Yeni mantarlar: " + ", ".join(new_mush))
	var body := Label.new()
	body.theme_type_variation = &"InkLabel"
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	body.text = "\n".join(bullets)
	_unlocks_box.add_child(body)

func _rebuild_roadmap_grid(cur_lv: int) -> void:
	for c in roadmap_grid.get_children():
		roadmap_grid.remove_child(c)
		c.queue_free()
	roadmap_grid.columns = 2 if _compact else 3
	var tiers: Array = GameData.besiktas_db.get("facility_tiers", [])
	for t in tiers:
		var lv := int(t.get("lv", 1))
		var card := PanelContainer.new()
		card.size_flags_horizontal = SIZE_EXPAND_FILL
		card.theme_type_variation = &"BrassPill" if lv == cur_lv else &"ParchmentCard"
		var vb := VBoxContainer.new()
		vb.add_theme_constant_override("separation", 2)
		card.add_child(vb)
		var top := Label.new()
		top.theme_type_variation = &"Label" if lv == cur_lv else &"InkBoldLabel"
		top.text = "Sv.%d • %s" % [lv, _chip_tier_name(lv, String(t.get("short_name", "")))]
		top.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		vb.add_child(top)
		var sub := Label.new()
		sub.theme_type_variation = &"WoodSuccessLabel" if lv == cur_lv else (&"SuccessLabel" if lv < cur_lv else &"InkMutedLabel")
		var cost_val := int(t.get("cost", 0))
		var state_txt := "Tamam" if lv < cur_lv else ("Buradasın" if lv == cur_lv else ("Sıradaki" if lv == cur_lv + 1 else _format_tl(cost_val)))
		sub.text = "%d raf • %s" % [int(t.get("racks", 2)), state_txt]
		sub.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		vb.add_child(sub)
		roadmap_grid.add_child(card)

func _refresh_category_styles() -> void:
	for i in range(mini(_tab_buttons.size(), _tab_ids.size())):
		var tid: String = _tab_ids[i]
		if tid == "current_room":
			_tab_buttons[i].text = "Bu Oda (" + _short_room_label(GameState.active_room) + ")"
		_tab_buttons[i].theme_type_variation = &"ActiveTabButton" if tid == _selected_category else &"WoodButton"

func _show_requirements(mid: String) -> void:
	_required_for = mid
	_selected_category = "current_room"
	_main_tab = "equipment"
	TouchScrollHelper.attach($VBox/Scroll).reset()
	refresh()
	EventBus.lesson_requested.emit("equipment")
	if InputHelper.is_gamepad(): _return_species.grab_focus.call_deferred()

func _return_to_species() -> void:
	var mid := _required_for
	_set_main_tab("mushrooms")
	await _reveal_species(mid)

func _reveal_species(mid: String) -> void:
	# Wait for wrapped labels to settle before restoring the selected card.
	for i in 5:
		await get_tree().process_frame
		if not is_visible_in_tree() or _main_tab != "mushrooms": return
	for b in items_grid.find_children("*","Button",true,false):
		if b.get_meta("species","") == mid:
			TouchScrollHelper.attach($VBox/Scroll).reveal(b)
			if InputHelper.is_gamepad(): b.grab_focus.call_deferred()
			break

func _unlocks_mushrooms_label(eq_id: String) -> String:
	var names := PackedStringArray()
	for m in GameData.mushrooms_db.get("list", []):
		var mid := String(m.get("id", ""))
		var req_d: Dictionary = GameState.get_mushroom_requirements(mid)
		if eq_id in req_d.get("equipment_ids", []):
			names.append(String(m.get("ui", {}).get("name", mid)))
	return ", ".join(names)

func _rebuild_equipment_grid(items: Array) -> void:
	for c in items_grid.get_children():
		items_grid.remove_child(c)
		c.queue_free()
	items_grid.columns = 1 if _compact else (3 if PlatformService.mobile_ui and _wide else 2)
	var stored := 0
	var required: Array = GameState.get_mushroom_requirements(_required_for).equipment_ids if _required_for != "" else []
	filter_toggle.visible = _compact and _required_for == ""
	filter_toggle.text = "Filtreleri kapat" if filters_open else "Filtre   •   " + _tab_buttons[_tab_ids.find(_selected_category)].text
	for tab in _tab_buttons: tab.visible = _required_for == "" and (not _compact or filters_open or tab == _tab_buttons[2])
	for eq in items:
		var id: String = eq.id
		var owned: bool = GameState.owned_equipment.get(id,false)
		var active := GameState.is_equipment_active(id)
		if owned and not active: stored += 1
		if _required_for != "":
			if id not in required or active: continue
		elif _selected_category == "storage":
			if not owned or active: continue
		elif _selected_category == "current_room":
			if eq.room_id != GameState.active_room or (not owned and eq.get("unlock_facility_lv",1)>GameState.facility_level): continue
		elif _selected_category != "all" and eq.category != _selected_category: continue
		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = SIZE_EXPAND_FILL
		card.set_meta("equipment",id)
		items_grid.add_child(card)
		var box := VBoxContainer.new()
		card.add_child(box)
		var head := HBoxContainer.new()
		box.add_child(head)
		var icon := TextureRect.new()
		icon.texture = preload("res://scripts/world/MachinePlacement.gd").icon_for(id)
		icon.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		icon.custom_minimum_size = Vector2(48,56)
		head.add_child(icon)
		var title := Label.new()
		title.size_flags_horizontal = SIZE_EXPAND_FILL
		title.theme_type_variation = &"InkBoldLabel"
		title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		title.text = eq.ui.name
		if _required_for != "" or _selected_category != "current_room": title.text += "   •   " + _short_room_label(eq.room_id)
		head.add_child(title)
		var level := maxi(GameState.get_room_unlock_lv(eq.room_id),int(eq.get("unlock_facility_lv",1)))
		var badge := Label.new()
		if level > GameState.facility_level:
			badge.text = "TESİS SV.%d" % level
			badge.theme_type_variation = &"InkMutedLabel"
		elif owned and id in GameState.Layout.PASSIVE:
			badge.text = "PASİF • YER KAPLAMAZ"
			badge.theme_type_variation = &"SuccessLabel"
		elif owned and active:
			badge.text = "KURULU • AKTİF"
			badge.theme_type_variation = &"SuccessLabel"
		elif owned:
			badge.text = "DEPODA • ÇALIŞMIYOR"
			badge.theme_type_variation = &"DangerLabel"
		elif GameState.buyer_for(id) != "":
			badge.text = "YOLDA"
			badge.theme_type_variation = &"InkBoldLabel"
		else:
			badge.text = "ALINABİLİR"
			badge.theme_type_variation = &"InkMutedLabel"
		box.add_child(badge)
		var hint := Label.new()
		hint.theme_type_variation = &"InkLabel"
		hint.text = GameState.equipment_help(id)
		hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		box.add_child(hint)
		var unlocks_txt := _unlocks_mushrooms_label(id)
		if unlocks_txt != "":
			var ulbl := Label.new()
			ulbl.theme_type_variation = &"SuccessLabel" if active else &"InkMutedLabel"
			ulbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			ulbl.text = "Açar: " + unlocks_txt
			box.add_child(ulbl)
		var b := Button.new()
		b.custom_minimum_size.y = 48
		b.theme_type_variation = &"WoodButton" if active else &"GreenButton"
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		if level > GameState.facility_level:
			b.theme_type_variation = &"WoodButton"
			b.text = "Tesis %d gerekli • Tesise git" % level
			b.pressed.connect(_set_main_tab.bind("facility"))
		elif owned and id in GameState.Layout.PASSIVE:
			b.text = "Etkin"
			b.disabled = true
		elif owned:
			b.text = "Kurulu • Yönet" if active else "Hemen Kur • " + _short_room_label(eq.room_id)
			b.pressed.connect(EventBus.placement_requested.emit.bind(id))
		elif GameState.buyer_for(id) != "":
			b.text = GameState.BUYERS[GameState.buyer_for(id)] + " getiriyor"
			b.pressed.connect(EventBus.station_requested.emit.bind("list",GameState.buyer_for(id)))
		else:
			var price := GameState.equipment_cost(id)
			b.text = ("Etkinleştir" if id in GameState.Layout.PASSIVE else "Alım seçenekleri") + " • " + _format_tl(price)
			b.disabled = GameState.cash < price
			if b.disabled: b.text = _format_tl(price) + " • " + _format_tl(price-GameState.cash) + " eksik"
			elif id in GameState.Layout.PASSIVE: b.pressed.connect(func(): GameState.buy_equipment(id,"",price))
			else: b.pressed.connect(EventBus.station_requested.emit.bind("buyer",id))
		box.add_child(b)
	_tab_buttons[1].text = "Depodakiler (%d)" % stored
	_tab_buttons[1].visible = _required_for == "" and (stored>0 or _selected_category=="storage")
	var visible_tabs := _tab_buttons.filter(func(tab): return tab.visible)
	for i in visible_tabs.size():
		var tab: Button = visible_tabs[i]
		tab.focus_neighbor_left = visible_tabs[i-1].get_path()
		tab.focus_neighbor_right = visible_tabs[(i+1)%visible_tabs.size()].get_path()
		tab.focus_neighbor_top = tab_equipment_btn.get_path()
		tab.focus_neighbor_bottom = NodePath()
	var cards := items_grid.find_children("*","Button",true,false).filter(func(b): return not b.disabled)
	if cards.size()>0 and not visible_tabs.is_empty():
		var current: Button = _tab_buttons[_tab_ids.find(_selected_category)]
		for tab in visible_tabs: tab.focus_neighbor_bottom = cards[0].get_path()
		for i in cards.size():
			cards[i].focus_neighbor_top = current.get_path() if i<items_grid.columns else cards[i-items_grid.columns].get_path()
			cards[i].focus_neighbor_bottom = cards[i+items_grid.columns].get_path() if i+items_grid.columns<cards.size() else current.get_path()
			cards[i].focus_neighbor_left = cards[i-1].get_path()
			cards[i].focus_neighbor_right = cards[(i+1)%cards.size()].get_path()
	if items_grid.get_child_count()==0:
		var tip := Label.new()
		tip.theme_type_variation = &"WoodTitleLabel"
		tip.text = "Depoda makine yok." if _selected_category=="storage" else "Bu odada yeni ekipman yok."
		if _required_for != "": tip.text = "Gereken tüm ekipman kurulu."
		items_grid.add_child(tip)

func _rebuild_mushroom_grid() -> void:
	for c in items_grid.get_children():
		items_grid.remove_child(c)
		c.queue_free()
	items_grid.columns = 1 if _compact else 2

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

		var price_label := Label.new()
		price_label.theme_type_variation = &"InkBoldLabel"
		price_label.text = "%d TL/kg" % GameState.get_mushroom_unit_price(mid,"b2b")
		top_row.add_child(price_label)
		var st_ico := TextureRect.new()
		st_ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		st_ico.texture = TEX_CHECK if unlocked else TEX_LOCK
		st_ico.custom_minimum_size = Vector2(20, 20)
		st_ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		st_ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		top_row.add_child(st_ico)

		var req_lines: Array[String] = []
		var missing := 0
		if eq_ids.is_empty():
			req_lines.append("Makine: Hazır poşetle başlar")
		else:
			var eq_parts: Array[String] = []
			for eid in eq_ids:
				var eq_name: String = String(GameData.equipment_by_id.get(String(eid), {}).get("ui", {}).get("name", String(eid)))
				var has_eq: bool = GameState.is_equipment_active(String(eid))
				if not has_eq: missing += 1
				eq_parts.append(eq_name + (" [Var]" if has_eq else " [Eksik]"))
			req_lines.append("Gereken: " + ", ".join(eq_parts))

		var req_lbl := Label.new()
		req_lbl.theme_type_variation = &"SuccessLabel" if unlocked else &"InkLabel"
		req_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		req_lbl.text = "\n".join(req_lines)
		vbox.add_child(req_lbl)

		var inc_d: float = float(sim_d.get("incubation_days", 2.5))
		var fr_d: float = float(sim_d.get("fruiting_days", 1.5))
		var bio_lbl := Label.new()
		bio_lbl.theme_type_variation = &"InkMutedLabel"
		bio_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		bio_lbl.text = ("Kuluçka %.1f gün   •   Gelişim %.1f gün" % [inc_d,fr_d]).replace(".",",") + "\nKompost   •   " + String(req_d.get("substrate_hint",""))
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
		for line in [req_lbl,bio_lbl,xp_bar]: line.visible = _detail_species == mid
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
		st_lbl.text = "Hazır" if unlocked else "%d eksik" % missing
		foot.add_child(st_lbl)
		var details := Button.new()
		details.custom_minimum_size = Vector2(100,48)
		details.text = "Daralt" if _detail_species == mid else "Ayrıntı"
		details.theme_type_variation = &"WoodButton"
		details.pressed.connect(_show_species_details.bind(mid))
		foot.add_child(details)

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
			act_btn.pressed.connect(_show_requirements.bind(mid))
		act_btn.set_meta("species",mid)
		foot.add_child(act_btn)
		items_grid.add_child(card)

func _show_species_details(mid: String) -> void:
	_detail_species = "" if _detail_species == mid else mid
	_rebuild_mushroom_grid()
	await _reveal_species(mid)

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
	if move_offer.is_empty():
		move_offer = GameState.facility_quote()
		refresh()
		TouchScrollHelper.attach($VBox/Scroll).reveal.call_deferred(cancel_move)
		if InputHelper.is_gamepad(): cancel_move.grab_focus()
		return
	var confirmed := move_offer
	move_offer = {}
	if GameState.upgrade_facility(confirmed):
		close_requested.emit()
	else: refresh()

func cancel_preview() -> void:
	move_offer = {}
	refresh()
	upgrade_btn.grab_focus()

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

func _show_section(section: String) -> void:
	_from_lesson = false
	_choosing_type = false
	_from_racks = false
	extras.focus_neighbor_bottom = NodePath()
	_picker_key = []
	worker_panel.visible = section == "workers"
	extras.text = "Raf ayarları" if worker_panel.visible else "< İşçilere dön"
	maintenance.text = "Raf ayarları" if section == "care" else "Bakım"
	automation_view.get_node("AutoPanel").visible = section == "racks"
	automation_view.get_node("BatchCard").visible = section == "racks"
	automation_view.get_node("EventsPanel").visible = section == "care"
	TouchScrollHelper.attach($VBox/Scroll).reset()
	if is_node_ready() and section == "racks": _refresh_auto_panel()

func _refresh_auto_panel() -> void:
	worker_panel.refresh()
	if not automation_view.get_node("AutoPanel").visible: return
	var count := GameState.get_active_rack_count()
	_auto_rack = clampi(_auto_rack,1,count)
	var rack: Dictionary = GameState.racks[_auto_rack-1]
	var current := str(rack.get("auto_seed",""))
	var species := GameState.get_rack_auto_seed(_auto_rack)
	var ids: Array[String] = [""]
	for item in GameData.mushrooms_db.list:
		if GameState.is_mushroom_unlocked(item.id): ids.append(item.id)
	var hint := "Raf adına dokun, türü seç."
	if _choosing_type:
		hint = "Dolu rafın ürünü korunur. Seçim sonraki ekim için." if rack.mushroom_id != "" else "Sıradaki otomatik ekim için tür seç."
	if not GameState.rack_step_active("inoculate"): hint += " Oto Aşıla kapalı."
	auto_header_row.get_node("Title").text = "Raf %d" % _auto_rack if _choosing_type else "Raf türleri"
	auto_header_row.get_node("Hint").text = hint
	automation_view.get_node("BatchCard").visible = not _choosing_type
	# Kasa ve ekip güncellemeleri dokunulan düğmeyi yenilemesin.
	var key := [_auto_rack, count, _compact, _choosing_type, current, species, ids]
	if key == _picker_key: return
	_picker_key = key
	for c in _rack_auto_flow.get_children():
		_rack_auto_flow.remove_child(c)
		c.queue_free()
	var cols := 1 if _choosing_type and _compact else 3
	_rack_auto_flow.columns = cols
	if _choosing_type:
		_picker_button("< Vazgeç",_end_picker)
		for mid in ids:
			var title := "Genel türü izle" if mid == "" else str(GameData.mushroom_by_id[mid].ui.name)
			var b := _picker_button(title,_choose_species.bind(mid))
			b.set_meta("species",mid)
			if mid == current: b.theme_type_variation = &"ActiveTabButton"
			if mid != "":
				var path := GameData.mushroom_icon_path(mid)
				b.icon = load(path) if ResourceLoader.exists(path) else TEX_MUSH
				b.add_theme_constant_override("icon_max_width",28)
	else:
		_picker_button("<",_change_rack.bind(-1),false)
		var title := "Raf %d  •  %s" % [_auto_rack,GameData.mushroom_by_id[species].ui.name]
		_picker_button(title,_change_rack.bind(0))
		_picker_button(">",_change_rack.bind(1),false)
	var buttons := _rack_auto_flow.get_children()
	for i in buttons.size():
		var b = buttons[i]
		b.focus_neighbor_left = buttons[i-1].get_path()
		b.focus_neighbor_right = buttons[(i+1)%buttons.size()].get_path()
		b.focus_neighbor_top = buttons[i-cols].get_path() if i>=cols else extras.get_path()
		b.focus_neighbor_bottom = buttons[i+cols].get_path() if i+cols<buttons.size() else (extras if _choosing_type else batch_inoc_btn).get_path()
	extras.focus_neighbor_bottom = buttons[1].get_path()

func _picker_button(title: String, action: Callable, expand := true) -> Button:
	var b := Button.new()
	b.theme_type_variation = &"WoodButton"
	b.custom_minimum_size = Vector2(48,48)
	if expand: b.size_flags_horizontal = SIZE_EXPAND_FILL
	b.text = title
	b.pressed.connect(action)
	_rack_auto_flow.add_child(b)
	return b

func edit_rack_type(id: int) -> void:
	_set_main_tab("automation")
	_show_section("racks")
	_auto_rack = id
	_from_racks = true
	_change_rack(0)

func _change_rack(step: int) -> void:
	_auto_rack = wrapi(_auto_rack+step,1,GameState.get_active_rack_count()+1)
	_choosing_type = step == 0
	_refresh_auto_panel()
	if InputHelper.is_gamepad(): _rack_auto_flow.get_child(step+1).grab_focus.call_deferred()

func _choose_species(mid: String) -> void:
	if GameState.set_rack_auto_seed(_auto_rack,mid): _end_picker()

func _end_picker() -> void:
	if _from_lesson:
		_show_section("workers")
		worker_panel.show_lesson()
		return
	_choosing_type = false
	if _from_racks:
		_from_racks = false
		return_to_racks.emit()
		return
	TouchScrollHelper.attach($VBox/Scroll).reset()
	_refresh_auto_panel()
	if InputHelper.is_gamepad(): _rack_auto_flow.get_child(1).grab_focus.call_deferred()

func _on_quick_upgrade_pressed() -> void:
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
