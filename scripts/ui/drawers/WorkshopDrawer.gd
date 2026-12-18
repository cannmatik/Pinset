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
@onready var scroll_content: VBoxContainer = $VBox/Scroll/ScrollContent
@onready var facility_vbox: VBoxContainer = $VBox/Scroll/ScrollContent/FacilityCard/VBox
@onready var facility_top_row: BoxContainer = $VBox/Scroll/ScrollContent/FacilityCard/VBox/TopRow
@onready var facility_title: Label = $VBox/Scroll/ScrollContent/FacilityCard/VBox/TopRow/InfoVBox/FacilityTitle
@onready var facility_desc: Label = $VBox/Scroll/ScrollContent/FacilityCard/VBox/TopRow/InfoVBox/FacilityDesc
@onready var company_btn: Button = $VBox/Scroll/ScrollContent/FacilityCard/VBox/TopRow/CompanyBtn
@onready var upgrade_btn: Button = $VBox/Scroll/ScrollContent/FacilityCard/VBox/TopRow/UpgradeBtn
@onready var req_flow: HFlowContainer = $VBox/Scroll/ScrollContent/FacilityCard/VBox/ReqFlow
@onready var roadmap_title: Label = $VBox/Scroll/ScrollContent/FacilityCard/VBox/RoadmapTitle
@onready var roadmap_grid: GridContainer = $VBox/Scroll/ScrollContent/FacilityCard/VBox/RoadmapGrid
@onready var category_tabs: HFlowContainer = $VBox/CategoryTabs
@onready var items_grid: GridContainer = $VBox/Scroll/ScrollContent/ItemsGrid

var _selected_category: String = "current_room"
var _tab_buttons: Array[Button] = []
var _tab_ids: Array[String] = []
var _compact: bool = false
var _wide: bool = false

func _ready() -> void:
	TouchScrollHelper.attach($VBox/Scroll)
	close_btn.pressed.connect(func(): close_requested.emit())
	company_btn.pressed.connect(_on_found_company)
	upgrade_btn.pressed.connect(_on_upgrade_facility)
	EventBus.cash_changed.connect(func(_n, _d, _o): if visible: refresh())
	EventBus.facility_upgraded.connect(func(_lv): if visible: refresh())
	EventBus.company_founded_changed.connect(func(_f): if visible: refresh())
	if EventBus.has_signal("reputation_changed"):
		EventBus.connect("reputation_changed", func(_r): if visible: refresh())
	if EventBus.has_signal("district_unlocked"):
		EventBus.connect("district_unlocked", func(_d): if visible: refresh())
	if EventBus.has_signal("room_changed"):
		EventBus.connect("room_changed", func(_r):
			if _selected_category == "current_room" and visible:
				refresh()
		)
	_build_category_tabs()
	refresh()

func open_on_current_room() -> void:
	_selected_category = "current_room"

func apply_responsive(viewport_size: Vector2) -> void:
	_compact = PlatformService.is_compact_width(viewport_size)
	_wide = (not _compact) and viewport_size.x >= 960.0
	if not is_node_ready():
		return
	facility_top_row.vertical = _compact
	roadmap_title.visible = not _wide
	if _wide:
		main_vbox.add_theme_constant_override("separation", 5)
		scroll_content.add_theme_constant_override("separation", 6)
		facility_vbox.add_theme_constant_override("separation", 4)
		roadmap_grid.columns = 6
		items_grid.columns = 3
		items_grid.add_theme_constant_override("h_separation", 6)
		items_grid.add_theme_constant_override("v_separation", 6)
		company_btn.custom_minimum_size = Vector2(158, 40)
		upgrade_btn.custom_minimum_size = Vector2(160, 40)
		for b in _tab_buttons:
			b.custom_minimum_size = Vector2(0, 40)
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
		company_btn.custom_minimum_size = Vector2(158, 44)
		upgrade_btn.custom_minimum_size = Vector2(160, 44)
		for b in _tab_buttons:
			b.custom_minimum_size = Vector2(0, 44)
	if visible:
		refresh()

func _build_category_tabs() -> void:
	for c in category_tabs.get_children():
		c.queue_free()
	_tab_buttons.clear()
	_tab_ids.clear()

	var total_items: int = GameData.equipment_db.get("items", []).size()
	var total_mush: int = GameData.mushrooms_db.get("list", []).size()
	var cats: Array = [
		{"id": "current_room", "name_ui": "Bu Oda (" + _short_room_label(GameState.active_room) + ")", "icon": "res://assets/ui/icons/icon_workshop_home.png"},
		{"id": "mushrooms", "name_ui": "Mantarlar (" + str(total_mush) + ")", "icon": "res://assets/ui/icons/icon_act_seed.png"}
	]
	for cat in GameData.equipment_db.get("meta", {}).get("categories", []):
		cats.append(cat)
	cats.append({"id": "all", "name_ui": "Tümü (" + str(total_items) + ")", "icon": "res://assets/ui/icons/icon_dock_workshop.png"})

	var tab_h: float = 40.0 if _wide else 48.0
	for cat in cats:
		var cid: String = String(cat.get("id", "all"))
		var b := Button.new()
		b.custom_minimum_size = Vector2(0, tab_h)
		b.text = _short_cat_label(cid, String(cat.get("name_ui", cid)), total_items)
		var ico_path: String = String(cat.get("icon", ""))
		if ico_path != "" and ResourceLoader.exists(ico_path):
			b.icon = load(ico_path)
		b.pressed.connect(func():
			_selected_category = cid
			refresh()
		)
		category_tabs.add_child(b)
		_tab_buttons.append(b)
		_tab_ids.append(cid)

	for i in range(_tab_buttons.size()):
		_tab_buttons[i].focus_neighbor_left = _tab_buttons[(i - 1 + _tab_buttons.size()) % _tab_buttons.size()].get_path()
		_tab_buttons[i].focus_neighbor_right = _tab_buttons[(i + 1) % _tab_buttons.size()].get_path()
		_tab_buttons[i].focus_neighbor_bottom = upgrade_btn.get_path()
		_tab_buttons[i].focus_neighbor_top = close_btn.get_path()

func _short_cat_label(cid: String, full_name: String, total_items: int) -> String:
	match cid:
		"current_room":
			return "Bu Oda (" + _short_room_label(GameState.active_room) + ")"
		"mushrooms":
			return "Mantarlar (" + str(GameData.mushrooms_db.get("list", []).size()) + ")"
		"all":
			return "Tümü (" + str(total_items) + ")"
		"climate_energy":
			return "İklim"
		"compost_steril":
			return "Harç & Kazan"
		"mycology_lab":
			return "Kültür & Lab"
		"biosecurity":
			return "Koruma"
		"cold_chain_processing":
			return "Soğuk & İşleme"
	return full_name

func refresh() -> void:
	var items: Array = GameData.equipment_db.get("items", [])
	var owned_count: int = 0
	for eq in items:
		if GameState.owned_equipment.get(String(eq.get("id", "")), false):
			owned_count += 1
	count_label.text = str(owned_count) + " / " + str(items.size()) + " Kurulu"

	_refresh_facility_card()
	_rebuild_facility_roadmap()
	_refresh_category_styles()
	if _selected_category == "mushrooms":
		_rebuild_mushroom_grid()
	else:
		_rebuild_equipment_grid(items)

func _refresh_facility_card() -> void:
	var cur: Dictionary = GameState.get_current_facility_tier()
	var nxt: Dictionary = GameState.get_next_facility_tier()
	facility_title.text = "Mekan Sv." + str(int(cur.get("lv", 1))) + ": " + String(cur.get("name", "")) + " (" + str(int(cur.get("racks", 2))) + " Raf)"
	for c in req_flow.get_children():
		c.queue_free()

	if nxt.is_empty():
		facility_desc.text = "Zirve tesis seviyesine ulaşıldı!"
		req_flow.visible = false
		upgrade_btn.text = "Tam Kapasite"
		upgrade_btn.disabled = true
		upgrade_btn.tooltip_text = ""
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
		var unlocks_txt: String = String(req.get("unlocks_summary", nxt.get("ui_benefit", "")))
		facility_desc.text = "Sonraki: Sv." + str(nxt_lv) + " " + String(req.get("name", nxt.get("name", ""))) + "\nAçılacaklar: " + unlocks_txt

		var unmet_list: Array[String] = []
		var checks: Array = req.get("checks", [])
		for chk in checks:
			var met: bool = bool(chk.get("met", false))
			var lbl_txt: String = String(chk.get("label", ""))
			var lbl := Label.new()
			lbl.theme_type_variation = &"SuccessLabel" if met else &"DangerLabel"
			lbl.text = ("[✓] " if met else "[ ] ") + lbl_txt
			req_flow.add_child(lbl)
			if not met:
				unmet_list.append(lbl_txt)
		req_flow.visible = not checks.is_empty()

		upgrade_btn.text = _format_tl(nxt_cost) + " Büyüt"
		upgrade_btn.disabled = not bool(req.get("all_met", false))
		upgrade_btn.tooltip_text = "" if unmet_list.is_empty() else ("Eksik koşullar: " + ", ".join(unmet_list))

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

func _rebuild_facility_roadmap() -> void:
	for c in roadmap_grid.get_children():
		c.queue_free()

	var tiers: Array = GameData.besiktas_db.get("facility_tiers", [])
	var cur_lv: int = GameState.facility_level
	for t in tiers:
		var lv: int = int(t.get("lv", 1))
		var full_nm: String = String(t.get("name", "Mekan"))
		var nm: String = _chip_tier_name(lv, full_nm) if _wide else full_nm
		var cost: int = int(t.get("cost", 0))
		var r_cnt: int = int(t.get("racks", 2))
		var ben: String = String(t.get("unlocks_summary", t.get("ui_benefit", "")))
		var req_parts: Array[String] = []
		if cost > 0:
			req_parts.append(_short_tl(cost))
		var req_rep: int = int(t.get("req_rep", 0))
		if req_rep > 0:
			req_parts.append("★" + str(req_rep))
		var req_dist: String = String(t.get("req_district", ""))
		if req_dist != "":
			req_parts.append(req_dist.capitalize())
		if bool(t.get("req_company", false)):
			req_parts.append("Şirket")
		var req_short := " • ".join(req_parts)

		var cell := PanelContainer.new()
		cell.theme_type_variation = &"ParchmentCard"
		cell.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		cell.tooltip_text = "Sv." + str(lv) + " " + full_nm + (" (" + req_short + ")" if req_short != "" else "") + ": " + ben
		cell.gui_input.connect(func(ev: InputEvent):
			if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
				EventBus.toast_requested.emit("Sv." + str(lv) + " " + full_nm + (" [" + req_short + "]" if req_short != "" else "") + " → " + ben, "info")
		)
		if lv == cur_lv:
			cell.modulate = Color(1.0, 0.98, 0.86, 1.0)
		elif lv > cur_lv + 1:
			cell.modulate = Color(0.88, 0.85, 0.80, 0.92)

		var vb := VBoxContainer.new()
		vb.add_theme_constant_override("separation", 1 if _wide else 3)
		cell.add_child(vb)

		var hdr := HBoxContainer.new()
		hdr.add_theme_constant_override("separation", 4)
		vb.add_child(hdr)

		var st_ico := TextureRect.new()
		st_ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		st_ico.custom_minimum_size = Vector2(16, 16) if _wide else Vector2(18, 18)
		st_ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		st_ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		if lv < cur_lv:
			st_ico.texture = TEX_CHECK
		elif lv == cur_lv:
			st_ico.texture = TEX_HOME
		else:
			st_ico.texture = TEX_LOCK
		hdr.add_child(st_ico)

		var lv_lbl := Label.new()
		lv_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		if _wide:
			lv_lbl.clip_text = true
		else:
			lv_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		lv_lbl.theme_type_variation = &"SuccessLabel" if lv <= cur_lv else (&"InkBoldLabel" if lv == cur_lv + 1 else &"InkMutedLabel")
		lv_lbl.text = "Sv." + str(lv) + " " + nm
		hdr.add_child(lv_lbl)

		var meta_lbl := Label.new()
		meta_lbl.theme_type_variation = &"InkBoldLabel" if lv == cur_lv or lv == cur_lv + 1 else &"InkMutedLabel"
		var status_str := ""
		if lv < cur_lv:
			status_str = "Açık • " + str(r_cnt) + " Raf"
		elif lv == cur_lv:
			status_str = "Şu An • " + str(r_cnt) + " Raf"
		elif lv == cur_lv + 1:
			status_str = "Sıra • " + str(r_cnt) + "R • " + req_short
		else:
			status_str = str(r_cnt) + " Raf" + (" • " + req_short if req_short != "" else "")
		meta_lbl.text = status_str
		if _wide:
			meta_lbl.clip_text = true
		else:
			meta_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vb.add_child(meta_lbl)

		if not _wide:
			var tip_lbl := Label.new()
			tip_lbl.theme_type_variation = &"InkMutedLabel"
			tip_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			tip_lbl.text = ben
			vb.add_child(tip_lbl)

		roadmap_grid.add_child(cell)

func _refresh_category_styles() -> void:
	for i in range(mini(_tab_buttons.size(), _tab_ids.size())):
		var tid: String = _tab_ids[i]
		if tid == "current_room":
			_tab_buttons[i].text = "Bu Oda (" + _short_room_label(GameState.active_room) + ")"
		_tab_buttons[i].theme_type_variation = &"ActiveTabButton" if tid == _selected_category else &"WoodButton"

func _rebuild_equipment_grid(items: Array) -> void:
	for c in items_grid.get_children():
		c.queue_free()

	var cat_icons: Dictionary = {}
	for cat in GameData.equipment_db.get("meta", {}).get("categories", []):
		cat_icons[String(cat.get("id", ""))] = String(cat.get("icon", ""))

	var hal_discount: bool = GameState.unlocked_districts.has("fulya_hal")
	var buy_h: float = 38.0 if _wide else 48.0

	for eq in items:
		var cid: String = String(eq.get("category", ""))
		var eq_room: String = String(eq.get("room_id", "fruiting_room"))
		if _selected_category == "current_room":
			if eq_room != GameState.active_room:
				continue
		elif _selected_category != "all" and cid != _selected_category:
			continue

		var eq_id: String = String(eq.get("id", ""))
		var ui_d: Dictionary = eq.get("ui", {})
		var req_lv: int = int(eq.get("unlock_facility_lv", 1))
		var owned: bool = GameState.owned_equipment.get(eq_id, false)
		var locked: bool = GameState.facility_level < req_lv and not owned
		var cost: int = int(eq.get("cost_tl", 0))
		if hal_discount:
			cost = int(round(cost * 0.85))

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var vbox := VBoxContainer.new()
		vbox.add_theme_constant_override("separation", 3 if _wide else 6)
		card.add_child(vbox)

		var top_row := HBoxContainer.new()
		top_row.add_theme_constant_override("separation", 6)
		vbox.add_child(top_row)

		var ico := TextureRect.new()
		var ico_path: String = String(cat_icons.get(cid, ""))
		if ico_path != "" and ResourceLoader.exists(ico_path):
			ico.texture = load(ico_path)
		ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		ico.custom_minimum_size = Vector2(20, 20) if _wide else Vector2(24, 24)
		ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		top_row.add_child(ico)

		var name_lbl := Label.new()
		name_lbl.theme_type_variation = &"InkBoldLabel"
		name_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		name_lbl.text = String(ui_d.get("name", eq_id))
		top_row.add_child(name_lbl)

		if owned:
			var chk := TextureRect.new()
			chk.texture = TEX_CHECK
			chk.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			chk.custom_minimum_size = Vector2(20, 20) if _wide else Vector2(24, 24)
			chk.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			chk.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			top_row.add_child(chk)
		elif locked:
			var lck := TextureRect.new()
			lck.texture = TEX_LOCK
			lck.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			lck.custom_minimum_size = Vector2(20, 20) if _wide else Vector2(24, 24)
			lck.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			lck.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			top_row.add_child(lck)

		var ben := Label.new()
		ben.theme_type_variation = &"InkLabel"
		ben.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		ben.text = _clean_layer2(String(ui_d.get("benefit", "")))
		vbox.add_child(ben)

		var stars: Dictionary = ui_d.get("stars", {})
		var stars_row := HFlowContainer.new()
		stars_row.add_theme_constant_override("h_separation", 8 if _wide else 12)
		stars_row.add_theme_constant_override("v_separation", 2 if _wide else 4)
		vbox.add_child(stars_row)

		var sb_eff := STAR_BAR_SCENE.instantiate()
		stars_row.add_child(sb_eff)
		sb_eff.setup("Verim", int(stars.get("efficiency", 3)))

		var sb_eng := STAR_BAR_SCENE.instantiate()
		stars_row.add_child(sb_eng)
		sb_eng.setup("Tasarruf", int(stars.get("energy_saving", 3)))

		var quote_txt: String = _pick_quote(ui_d)
		if quote_txt != "":
			if _wide:
				card.tooltip_text = "\"" + _clean_layer2(quote_txt) + "\""
			else:
				var q_lbl := Label.new()
				q_lbl.theme_type_variation = &"InkMutedLabel"
				q_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
				q_lbl.text = "\"" + _clean_layer2(quote_txt) + "\""
				vbox.add_child(q_lbl)

		var foot := HBoxContainer.new()
		foot.add_theme_constant_override("separation", 6)
		vbox.add_child(foot)

		var req_lbl := Label.new()
		req_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		req_lbl.theme_type_variation = &"SuccessLabel" if owned else (&"DangerLabel" if locked else &"InkMutedLabel")
		var eq_room_nm: String = _short_room_label(String(eq.get("room_id", "fruiting_room")))
		if owned:
			req_lbl.text = eq_room_nm + " • Kurulu"
		elif locked:
			req_lbl.text = eq_room_nm + " • Sv." + str(req_lv)
		else:
			req_lbl.text = eq_room_nm + " • Uygun"
		req_lbl.clip_text = _wide
		foot.add_child(req_lbl)

		var buy_btn := Button.new()
		buy_btn.custom_minimum_size = Vector2(118 if _wide else 138, buy_h)
		if owned:
			buy_btn.text = "Kurulu"
			buy_btn.disabled = true
		elif locked:
			buy_btn.text = "Sv." + str(req_lv) + " Kilitli"
			buy_btn.disabled = true
		else:
			buy_btn.theme_type_variation = &"GreenButton"
			buy_btn.text = "Ücretsiz" if cost == 0 else (_format_tl(cost) + " Kur")
			buy_btn.disabled = GameState.cash < cost
			buy_btn.pressed.connect(func():
				if GameState.buy_equipment(eq_id):
					refresh()
			)
		foot.add_child(buy_btn)

		items_grid.add_child(card)

func _rebuild_mushroom_grid() -> void:
	for c in items_grid.get_children():
		c.queue_free()

	var m_list: Array = GameData.mushrooms_db.get("list", [])
	var btn_h: float = 38.0 if _wide else 48.0

	for m in m_list:
		var mid: String = String(m.get("id", ""))
		var ui_d: Dictionary = m.get("ui", {})
		var sim_d: Dictionary = m.get("sim", {})
		var req_d: Dictionary = GameState.get_mushroom_requirements(mid)
		var unlocked: bool = bool(req_d.get("unlocked", false))
		var req_lv: int = int(req_d.get("facility_lv", 1))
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
		var m_tex_path: String = "res://assets/ui/mushrooms/" + mid + ".png"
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
				var has_eq: bool = bool(GameState.owned_equipment.get(String(eid), false))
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
