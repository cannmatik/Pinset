extends PanelContainer

signal close_requested

const ANGLE_SUFFIXES := [
	{"suffix": "1_on_profil_2k.png", "label": "Ön Profil"},
	{"suffix": "2_sag_yan_profil_2k.png", "label": "Sağ Yan"},
	{"suffix": "3_arka_profil_2k.png", "label": "Arka Profil"},
	{"suffix": "4_sol_yan_profil_2k.png", "label": "Sol Yan"},
	{"suffix": "__PORTRAIT__", "label": "2K Portre"}
]

const RIFKI_ANGLES := [
	{"key": "portrait_2k", "label": "Portre"},
	{"key": "truck_sprite", "label": "Eski Hal Kamyonu"}
]

@onready var main_vbox: VBoxContainer = $VBox
@onready var title_label: Label = $VBox/Header/Title
@onready var team_sec_btn: Button = $VBox/Header/SectionTabs/TeamSecBtn
@onready var workers_sec_btn: Button = $VBox/Header/SectionTabs/WorkersSecBtn
@onready var npc_sec_btn: Button = $VBox/Header/SectionTabs/NpcSecBtn
@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var char_tabs: HFlowContainer = $VBox/CharTabs
@onready var scroll: ScrollContainer = $VBox/Scroll
@onready var body_split: BoxContainer = $VBox/Scroll/ScrollRoot/BodySplit
@onready var showcase_card: PanelContainer = $VBox/Scroll/ScrollRoot/BodySplit/ShowcaseCard
@onready var model_preview: TextureRect = $VBox/Scroll/ScrollRoot/BodySplit/ShowcaseCard/VBox/ModelPreview
@onready var rot_left_btn: Button = $VBox/Scroll/ScrollRoot/BodySplit/ShowcaseCard/VBox/AngleControls/RotLeftBtn
@onready var angle_label: Label = $VBox/Scroll/ScrollRoot/BodySplit/ShowcaseCard/VBox/AngleControls/AngleLabel
@onready var rot_right_btn: Button = $VBox/Scroll/ScrollRoot/BodySplit/ShowcaseCard/VBox/AngleControls/RotRightBtn
@onready var detail_vbox: VBoxContainer = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox
@onready var name_label: Label = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/TopRow/NameLabel
@onready var role_label: Label = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/TopRow/RoleLabel
@onready var level_label: Label = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/TopRow/LevelLabel
@onready var backstory_label: Label = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/BackstoryLabel
@onready var perk_label: Label = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/PerkLabel
@onready var special_label: Label = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/SpecialLabel
@onready var quote_btn: Button = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/QuoteBtn
@onready var partner_section: VBoxContainer = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/PartnerSection
@onready var room_grid: HFlowContainer = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/PartnerSection/RoomGrid
@onready var upgrade_partner_btn: Button = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/PartnerSection/UpgradePartnerBtn
@onready var raisa_section: VBoxContainer = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/RaisaSection
@onready var heart_val: Label = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/RaisaSection/HeartRow/HeartVal
@onready var tiers_list: GridContainer = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/RaisaSection/TiersList
@onready var rifki_section: VBoxContainer = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/RifkiSection
@onready var dom_pct: Label = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/RifkiSection/DomRow/DomPct
@onready var dom_bar: ProgressBar = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/RifkiSection/DomBar
@onready var dom_hint: Label = $VBox/Scroll/ScrollRoot/BodySplit/DetailCard/VBox/RifkiSection/DomHint
@onready var workers_grid: GridContainer = $VBox/Scroll/ScrollRoot/WorkersGrid

var _active_section: String = "team" # "team" (4) | "workers" (5) | "npcs" (2)
var _selected_char: String = "can"
var _angle_idx: int = 0
var _quote_idx: int = 0
var _char_buttons: Dictionary = {}
var _compact: bool = false
var _tour_tick_acc: float = 0.0

func _ready() -> void:
	TouchScrollHelper.attach($VBox/Scroll)
	close_btn.pressed.connect(func(): close_requested.emit())
	team_sec_btn.pressed.connect(func(): set_section("team"))
	workers_sec_btn.pressed.connect(func(): set_section("workers"))
	npc_sec_btn.pressed.connect(func(): set_section("npcs"))
	rot_left_btn.pressed.connect(func(): _rotate_angle(-1))
	rot_right_btn.pressed.connect(func(): _rotate_angle(1))
	quote_btn.pressed.connect(_next_quote)
	upgrade_partner_btn.pressed.connect(_on_upgrade_partner)

	team_sec_btn.focus_neighbor_right = workers_sec_btn.get_path()
	workers_sec_btn.focus_neighbor_left = team_sec_btn.get_path()
	workers_sec_btn.focus_neighbor_right = npc_sec_btn.get_path()
	npc_sec_btn.focus_neighbor_left = workers_sec_btn.get_path()
	npc_sec_btn.focus_neighbor_right = close_btn.get_path()
	close_btn.focus_neighbor_left = npc_sec_btn.get_path()
	rot_left_btn.focus_neighbor_right = rot_right_btn.get_path()
	rot_right_btn.focus_neighbor_left = rot_left_btn.get_path()

	EventBus.team_updated.connect(func(): if visible: refresh())
	EventBus.worker_hired.connect(func(_w): if visible: refresh())
	EventBus.facility_upgraded.connect(func(_lv): if visible: refresh())
	EventBus.raisa_score_changed.connect(func(_v): if visible: refresh())
	EventBus.market_updated.connect(func(): if visible: refresh())
	EventBus.cash_changed.connect(func(_n, _d, _o): if visible: refresh())
	if EventBus.has_signal("sude_tour_started"):
		EventBus.connect("sude_tour_started", func(_kg, _tl): if visible: refresh())
	if EventBus.has_signal("sude_tour_progress"):
		EventBus.connect("sude_tour_progress", func(_d, _t, _p, _s): if visible: refresh())
	if EventBus.has_signal("sude_tour_finished"):
		EventBus.connect("sude_tour_finished", func(_tl): if visible: refresh())

	_build_char_tabs()
	refresh()

func apply_responsive(viewport_size: Vector2) -> void:
	_compact = PlatformService.is_compact_width(viewport_size)
	if not is_node_ready():
		return
	body_split.vertical = _compact
	tiers_list.columns = 1
	workers_grid.columns = 1 if _compact else 2
	title_label.text = "Ekip" if _compact else "Ekip, İşçiler & Karakterler"

	if _compact:
		main_vbox.add_theme_constant_override("separation", 8)
		detail_vbox.add_theme_constant_override("separation", 6)
		team_sec_btn.custom_minimum_size = Vector2(72, 48)
		workers_sec_btn.custom_minimum_size = Vector2(86, 48)
		npc_sec_btn.custom_minimum_size = Vector2(98, 48)
		team_sec_btn.text = "Ekip"
		workers_sec_btn.text = "İşçiler"
		npc_sec_btn.text = "Kişiler"
		showcase_card.custom_minimum_size = Vector2(220, 0)
		model_preview.custom_minimum_size = Vector2(180, 180)
		rot_left_btn.custom_minimum_size = Vector2(48, 48)
		rot_right_btn.custom_minimum_size = Vector2(48, 48)
		quote_btn.custom_minimum_size = Vector2(0, 48)
		upgrade_partner_btn.custom_minimum_size = Vector2(0, 48)
		for b in _char_buttons.values():
			b.custom_minimum_size = Vector2(0, 48)
	else:
		main_vbox.add_theme_constant_override("separation", 5)
		detail_vbox.add_theme_constant_override("separation", 4)
		team_sec_btn.custom_minimum_size = Vector2(88, 42)
		workers_sec_btn.custom_minimum_size = Vector2(104, 42)
		npc_sec_btn.custom_minimum_size = Vector2(132, 42)
		team_sec_btn.text = "Ekip (4)"
		workers_sec_btn.text = "İşçiler (5)"
		npc_sec_btn.text = "Karakterler (2)"
		showcase_card.custom_minimum_size = Vector2(220, 0)
		model_preview.custom_minimum_size = Vector2(180, 160)
		rot_left_btn.custom_minimum_size = Vector2(40, 40)
		rot_right_btn.custom_minimum_size = Vector2(40, 40)
		quote_btn.custom_minimum_size = Vector2(0, 36)
		upgrade_partner_btn.custom_minimum_size = Vector2(0, 40)
		for b in _char_buttons.values():
			b.custom_minimum_size = Vector2(0, 40)

	if visible:
		refresh()

func set_section(sec_id: String) -> void:
	if sec_id != "team" and sec_id != "workers" and sec_id != "npcs":
		return
	_active_section = sec_id
	if _active_section != "workers":
		var members: Array = _get_section_characters(_active_section)
		var keep_selected: bool = false
		for ch in members:
			if String(ch.get("id", "")) == _selected_char:
				keep_selected = true
				break
		if not keep_selected and not members.is_empty():
			_selected_char = String(members[0].get("id", "can"))
		_angle_idx = 0
		_quote_idx = 0
		_build_char_tabs()
	refresh()

func select_character(char_id: String) -> void:
	if not GameData.character_by_id.has(char_id):
		return
	var ch: Dictionary = GameData.character_by_id[char_id]
	var grp: String = _char_group(ch)
	if grp != _active_section:
		_active_section = grp
		_build_char_tabs()
	_selected_char = char_id
	_angle_idx = 0
	_quote_idx = 0
	refresh()

func _char_group(ch: Dictionary) -> String:
	var g: String = String(ch.get("group", ""))
	if g == "team" or g == "npcs":
		return g
	var cid: String = String(ch.get("id", ""))
	return "team" if cid in ["can", "doga", "dogac", "sude"] else "npcs"

func _get_section_characters(sec_id: String) -> Array:
	var out: Array = []
	for ch in GameData.besiktas_db.get("characters", []):
		if _char_group(ch) == sec_id:
			out.append(ch)
	return out

func _build_char_tabs() -> void:
	for c in char_tabs.get_children():
		c.queue_free()
	_char_buttons.clear()

	var list: Array = _get_section_characters(_active_section)
	var btn_arr: Array[Button] = []
	for ch in list:
		var cid: String = String(ch.get("id", ""))
		var b := Button.new()
		b.custom_minimum_size = Vector2(0, 48 if _compact else 40)
		b.text = String(ch.get("name", cid))
		var chibi_path: String = String(ch.get("assets", {}).get("chibi_sprite", ""))
		if chibi_path != "" and ResourceLoader.exists(chibi_path):
			b.icon = load(chibi_path)
			b.expand_icon = true
		b.pressed.connect(func():
			_selected_char = cid
			_angle_idx = 0
			_quote_idx = 0
			refresh()
		)
		char_tabs.add_child(b)
		_char_buttons[cid] = b
		btn_arr.append(b)

	for i in range(btn_arr.size()):
		btn_arr[i].focus_neighbor_left = btn_arr[(i - 1 + btn_arr.size()) % btn_arr.size()].get_path()
		btn_arr[i].focus_neighbor_right = btn_arr[(i + 1) % btn_arr.size()].get_path()
		btn_arr[i].focus_neighbor_top = team_sec_btn.get_path() if _active_section == "team" else npc_sec_btn.get_path()

func _rotate_angle(step: int) -> void:
	var count: int = RIFKI_ANGLES.size() if _selected_char == "kral_rifki" else ANGLE_SUFFIXES.size()
	_angle_idx = (_angle_idx + step + count) % count
	_refresh_showcase()

func _next_quote() -> void:
	var ch: Dictionary = GameData.character_by_id.get(_selected_char, {})
	var quotes: Array = ch.get("ui", {}).get("cozy_quotes", [])
	if quotes.is_empty():
		return
	_quote_idx = (_quote_idx + 1) % quotes.size()
	quote_btn.text = "\"" + String(quotes[_quote_idx]) + "\""

func _on_upgrade_partner() -> void:
	if GameState.upgrade_partner(_selected_char):
		refresh()

func refresh() -> void:
	team_sec_btn.theme_type_variation = &"ActiveTabButton" if _active_section == "team" else &"WoodButton"
	workers_sec_btn.theme_type_variation = &"ActiveTabButton" if _active_section == "workers" else &"WoodButton"
	npc_sec_btn.theme_type_variation = &"ActiveTabButton" if _active_section == "npcs" else &"WoodButton"

	var is_workers: bool = (_active_section == "workers")
	char_tabs.visible = not is_workers
	body_split.visible = not is_workers
	workers_grid.visible = is_workers

	if is_workers:
		_rebuild_workers_grid()
		return

	for cid in _char_buttons.keys():
		var b: Button = _char_buttons[cid]
		b.theme_type_variation = &"ActiveTabButton" if cid == _selected_char else &"WoodButton"

	var ch: Dictionary = GameData.character_by_id.get(_selected_char, {})
	if ch.is_empty():
		return

	_refresh_showcase()

	var ui_d: Dictionary = ch.get("ui", {})
	name_label.text = String(ch.get("name", _selected_char))
	role_label.text = "• " + String(ch.get("role_badge", ""))
	backstory_label.text = _sanitize_flavor(String(ch.get("backstory_flavor", "")))
	perk_label.text = ("Rol: " if _selected_char == "kral_rifki" else "Yetenek: ") + String(ui_d.get("perk_headline", ""))

	var spec: String = String(ui_d.get("special_headline", ""))
	if _selected_char == "sude" and GameState.get("sude_tour_active") == true:
		special_label.visible = true
		special_label.text = _format_sude_tour_badge()
		special_label.theme_type_variation = &"SuccessLabel"
	else:
		special_label.visible = spec != ""
		special_label.text = spec
		special_label.theme_type_variation = &"DangerLabel" if _selected_char == "kral_rifki" else &"SuccessLabel"

	var quotes: Array = ui_d.get("cozy_quotes", [])
	if not quotes.is_empty():
		quote_btn.text = "\"" + String(quotes[_quote_idx % quotes.size()]) + "\""

	if _selected_char == "raisa_hoca":
		level_label.text = "Mentor"
		level_label.theme_type_variation = &"SuccessLabel"
		perk_label.visible = false
		partner_section.visible = false
		raisa_section.visible = true
		rifki_section.visible = false
		_refresh_raisa_tiers()
	elif _selected_char == "kral_rifki":
		level_label.text = "Rakip"
		level_label.theme_type_variation = &"DangerLabel"
		perk_label.visible = true
		partner_section.visible = false
		raisa_section.visible = false
		rifki_section.visible = true
		_refresh_rifki_status()
	else:
		var st: Dictionary = GameState.team_state.get(_selected_char, {"level": 1, "room": "ev_odasi"})
		var lv: int = int(st.get("level", 1))
		level_label.text = "Sv." + str(lv) + " / 5"
		level_label.theme_type_variation = &"SuccessLabel"
		perk_label.visible = true
		partner_section.visible = true
		raisa_section.visible = false
		rifki_section.visible = false
		_refresh_room_buttons(String(st.get("room", "ev_odasi")))
		if lv >= 5:
			upgrade_partner_btn.text = "Maksimum Seviye (Sv.5)"
			upgrade_partner_btn.disabled = true
		else:
			var cost: int = GameState.get_partner_upgrade_cost(_selected_char)
			upgrade_partner_btn.text = "Seviye Yükselt (" + _format_tl(cost) + ")"
			upgrade_partner_btn.disabled = GameState.cash < cost

func _rebuild_workers_grid() -> void:
	for c in workers_grid.get_children():
		c.queue_free()

	workers_grid.columns = 1 if _compact else 2
	var btn_h: float = 48.0 if _compact else 38.0
	var workers: Array = GameData.besiktas_db.get("hireable_workers", [])
	for w in workers:
		var wid: String = String(w.get("id", ""))
		var w_name: String = String(w.get("name", wid))
		var room_id: String = String(w.get("room_id", "fruiting_room"))
		var room_nm: String = GameState.get_room_name_tr(room_id)
		var req_lv: int = int(w.get("unlock_facility_lv", 2))
		var hire_cost: int = int(w.get("hire_cost_tl", 3000))
		var daily_wage: int = int(w.get("daily_wage_tl", 140))
		var auto_desc: String = String(w.get("auto_desc", ""))

		var hired: bool = GameState.is_worker_hired(wid)
		var auto_on: bool = bool(GameState.hired_workers.get(wid, {}).get("auto", true))
		var locked: bool = (GameState.facility_level < req_lv) and (not hired)

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var vb := VBoxContainer.new()
		vb.add_theme_constant_override("separation", 3 if not _compact else 5)
		card.add_child(vb)

		var top_r := HBoxContainer.new()
		top_r.add_theme_constant_override("separation", 6)
		vb.add_child(top_r)

		var nm_lbl := Label.new()
		nm_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		nm_lbl.theme_type_variation = &"InkBoldLabel"
		nm_lbl.text = w_name
		nm_lbl.clip_text = not _compact
		top_r.add_child(nm_lbl)

		var rm_lbl := Label.new()
		rm_lbl.theme_type_variation = &"SuccessLabel" if hired else (&"DangerLabel" if locked else &"InkMutedLabel")
		rm_lbl.text = room_nm
		top_r.add_child(rm_lbl)

		var desc_lbl := Label.new()
		desc_lbl.theme_type_variation = &"InkLabel"
		desc_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		desc_lbl.text = auto_desc
		vb.add_child(desc_lbl)

		var foot := HBoxContainer.new()
		foot.add_theme_constant_override("separation", 6)
		vb.add_child(foot)

		var wage_lbl := Label.new()
		wage_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		wage_lbl.theme_type_variation = &"InkMutedLabel"
		wage_lbl.text = "Yevmiye: " + _format_tl(daily_wage) + "/gün"
		foot.add_child(wage_lbl)

		var act_btn := Button.new()
		act_btn.custom_minimum_size = Vector2(168, btn_h)
		if hired:
			act_btn.theme_type_variation = &"GreenButton" if auto_on else &"WoodButton"
			act_btn.text = "Otomasyon: Açık" if auto_on else "Otomasyon: Kapalı"
			act_btn.pressed.connect(func():
				GameState.toggle_worker_auto(wid)
				refresh()
			)
		elif locked:
			act_btn.text = "Mekan Sv." + str(req_lv) + " Gerekli"
			act_btn.disabled = true
		else:
			act_btn.theme_type_variation = &"GreenButton"
			act_btn.text = "İşe Al (" + _format_tl(hire_cost) + ")"
			act_btn.disabled = GameState.cash < hire_cost
			act_btn.pressed.connect(func():
				if GameState.hire_worker(wid):
					refresh()
			)
		foot.add_child(act_btn)

		workers_grid.add_child(card)

func _refresh_showcase() -> void:
	var ch: Dictionary = GameData.character_by_id.get(_selected_char, {})
	var assets_d: Dictionary = ch.get("assets", {})
	var tex_path: String = ""

	if _selected_char == "kral_rifki":
		var info: Dictionary = RIFKI_ANGLES[_angle_idx % RIFKI_ANGLES.size()]
		angle_label.text = String(info["label"])
		tex_path = String(assets_d.get(String(info["key"]), ""))
	else:
		var angle_info: Dictionary = ANGLE_SUFFIXES[_angle_idx % ANGLE_SUFFIXES.size()]
		angle_label.text = String(angle_info["label"])
		if String(angle_info["suffix"]) == "__PORTRAIT__":
			tex_path = String(assets_d.get("portrait_2k", ""))
		else:
			tex_path = String(assets_d.get("turnaround_dir", "")) + String(angle_info["suffix"])

	if tex_path != "" and ResourceLoader.exists(tex_path):
		model_preview.texture = load(tex_path)

func _refresh_rifki_status() -> void:
	var pct: float = clampf(GameState.baron_dominance_pct, 0.0, 100.0)
	dom_pct.text = "%" + str(int(round(pct)))
	dom_bar.value = pct
	if not GameState.company_founded:
		dom_hint.theme_type_variation = &"InkMutedLabel"
		dom_hint.text = "Küçük üretimi henüz ciddiye almıyor; Sv.3 Mantar Çadırı + Şirket Kuruluşu ile devreye girer!"
	elif pct < 20.0:
		dom_hint.theme_type_variation = &"SuccessLabel"
		dom_hint.text = "Tebrikler! Beşiktaş şefleri sizin yanınızda; Kral Rıfkı'nın Fulya Hal tekeli kırıldı!"
	else:
		dom_hint.theme_type_variation = &"InkMutedLabel"
		dom_hint.text = "Beşiktaş şeflerine doğrudan satış yaptıkça Kral Rıfkı'nın tekeli kırılır (%20 altı zafer!)."

func _refresh_room_buttons(active_room: String) -> void:
	for c in room_grid.get_children():
		c.queue_free()
	var btn_h: float = 48.0 if _compact else 38.0
	for r in GameState.ROOMS:
		var rid: String = String(r["id"])
		var b := Button.new()
		b.custom_minimum_size = Vector2(0, btn_h)
		b.text = String(r["name"])
		b.theme_type_variation = &"ActiveTabButton" if rid == active_room else &""
		b.pressed.connect(func():
			GameState.assign_partner_room(_selected_char, rid)
			refresh()
		)
		room_grid.add_child(b)

func _refresh_raisa_tiers() -> void:
	var tier_d: Dictionary = GameState.get_raisa_tier()
	heart_val.text = "Gönül Puanı: " + str(GameState.raisa_score) + " (" + String(tier_d.get("title", "")) + ")"
	tiers_list.columns = 1
	for c in tiers_list.get_children():
		c.queue_free()
	for t in GameData.besiktas_db.get("raisa_friendship_tiers", []):
		var min_s: int = int(t.get("min_score", 0))
		var reached: bool = GameState.raisa_score >= min_s
		var lbl := Label.new()
		lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		lbl.theme_type_variation = &"SuccessLabel" if reached else &"InkMutedLabel"
		lbl.text = "[" + str(min_s) + "+] " + String(t.get("title", "")) + ": " + String(t.get("perk_ui", ""))
		tiers_list.add_child(lbl)

func _sanitize_flavor(txt: String) -> String:
	return txt.replace("SAP danışmanı", "kurumsal yazılım danışmanı").replace("SAP", "kurumsal yazılım")

func _format_sude_tour_badge() -> String:
	var act_raw = GameState.get("sude_tour_activity")
	var act: String = String(act_raw) if (act_raw != null and String(act_raw) != "") else ""
	var rem_sec: int = int(GameState.call("get_sude_tour_remaining_sec")) if GameState.has_method("get_sude_tour_remaining_sec") else 15
	if act != "":
		return "Beşiktaş'ta Satışta: " + act + " (~" + str(rem_sec) + " sn)"
	return "Beşiktaş'ta Satışta (~" + str(rem_sec) + " sn)"

func _process(delta: float) -> void:
	if not visible or _selected_char != "sude" or GameState.get("sude_tour_active") != true:
		_tour_tick_acc = 0.0
		return
	_tour_tick_acc += delta
	if _tour_tick_acc < 1.0:
		return
	_tour_tick_acc = 0.0
	special_label.visible = true
	special_label.text = _format_sude_tour_badge()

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
