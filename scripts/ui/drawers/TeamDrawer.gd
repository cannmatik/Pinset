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
@onready var team_sec_btn: Button = $VBox/SectionTabs/TeamSecBtn
@onready var workers_sec_btn: Button = $VBox/SectionTabs/WorkersSecBtn
@onready var npc_sec_btn: Button = $VBox/SectionTabs/NpcSecBtn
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
var _spoken_quote := ""
var _char_buttons: Dictionary = {}
var _compact: bool = false
var _tour_tick_acc: float = 0.0

var partner_task := Button.new()
var cafe := Button.new()

func _ready() -> void:
	partner_section.add_child(cafe)
	cafe.theme_type_variation = &"WoodButton"
	cafe.custom_minimum_size.y = 48
	cafe.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	cafe.pressed.connect(EventBus.station_requested.emit.bind("adeks","team"))
	partner_section.move_child(cafe,0)
	partner_section.add_child(partner_task)
	partner_task.custom_minimum_size.y = 48
	partner_task.theme_type_variation = &"GreenButton"
	partner_task.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	partner_task.pressed.connect(func():
		if GameState.start_shift(_selected_char): refresh())
	partner_section.move_child(partner_task,0)
	partner_task.focus_neighbor_top = quote_btn.get_path()
	partner_task.focus_neighbor_bottom = cafe.get_path()
	cafe.focus_neighbor_top = partner_task.get_path()
	cafe.focus_neighbor_bottom = upgrade_partner_btn.get_path()
	EventBus.day_progressed.connect(func(today,_season,_progress):
		if visible and partner_task.get_meta("day",0)!=today: refresh())
	var board := Button.new()
	board.text = "Raisa’nın Panosu"
	board.custom_minimum_size.y = 48
	board.theme_type_variation = &"GreenButton"
	board.pressed.connect(EventBus.raisa_board_requested.emit)
	raisa_section.add_child(board)
	raisa_section.move_child(board,0)
	var contact := Button.new()
	contact.text = "Rıfkı’yı ara"
	contact.custom_minimum_size.y = 48
	contact.theme_type_variation = &"WoodButton"
	contact.pressed.connect(func(): EventBus.cashbook_requested.emit(true))
	rifki_section.add_child(contact)
	TouchScrollHelper.attach($VBox/Scroll)
	close_btn.pressed.connect(func(): close_requested.emit())
	team_sec_btn.pressed.connect(func(): set_section("team"))
	workers_sec_btn.pressed.connect(func(): set_section("workers"))
	npc_sec_btn.pressed.connect(func(): set_section("npcs"))
	rot_left_btn.pressed.connect(func(): _rotate_angle(-1))
	rot_right_btn.pressed.connect(func(): _rotate_angle(1))
	quote_btn.pressed.connect(_next_quote)
	model_preview.gui_input.connect(func(event: InputEvent):
		if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
			_next_quote()
			model_preview.accept_event()
	)
	visibility_changed.connect(func():
		if not visible:
			_stop_quote()
	)
	upgrade_partner_btn.pressed.connect(_on_upgrade_partner)

	team_sec_btn.focus_neighbor_right = workers_sec_btn.get_path()
	workers_sec_btn.focus_neighbor_left = team_sec_btn.get_path()
	workers_sec_btn.focus_neighbor_right = npc_sec_btn.get_path()
	npc_sec_btn.focus_neighbor_left = workers_sec_btn.get_path()
	npc_sec_btn.focus_neighbor_right = close_btn.get_path()
	close_btn.focus_neighbor_left = npc_sec_btn.get_path()
	rot_left_btn.focus_neighbor_right = rot_right_btn.get_path()
	rot_right_btn.focus_neighbor_left = rot_left_btn.get_path()

	EventBus.partner_place_changed.connect(func(cid, _place):
		if visible and _selected_char == cid:
			refresh()
	)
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
	title_label.text = "Ekip"

	if _compact:
		main_vbox.add_theme_constant_override("separation", 8)
		detail_vbox.add_theme_constant_override("separation", 6)
		team_sec_btn.custom_minimum_size = Vector2(72, 48)
		workers_sec_btn.custom_minimum_size = Vector2(86, 48)
		npc_sec_btn.custom_minimum_size = Vector2(98, 48)
		team_sec_btn.text = "Ortaklar"
		workers_sec_btn.text = "İşçiler"
		npc_sec_btn.text = "Raisa"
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
		team_sec_btn.custom_minimum_size = Vector2(88, 48)
		workers_sec_btn.custom_minimum_size = Vector2(104, 48)
		npc_sec_btn.custom_minimum_size = Vector2(132, 48)
		team_sec_btn.text = "Ortaklar"
		workers_sec_btn.text = "İşçiler"
		npc_sec_btn.text = "Raisa Hoca"
		showcase_card.custom_minimum_size = Vector2(220, 0)
		model_preview.custom_minimum_size = Vector2(180, 226)
		rot_left_btn.custom_minimum_size = Vector2(48, 48)
		rot_right_btn.custom_minimum_size = Vector2(48, 48)
		quote_btn.custom_minimum_size = Vector2(0, 48)
		upgrade_partner_btn.custom_minimum_size = Vector2(0, 48)
		for b in _char_buttons.values():
			b.custom_minimum_size = Vector2(0, 48)

	if visible:
		refresh()

func lesson_topic() -> String:
	return _active_section

func set_section(sec_id: String) -> void:
	if sec_id == "workers" and not GameState.progression.allows("workers"): return
	if sec_id == "npcs" and not _met_rifki(): _selected_char = "raisa_hoca"
	if sec_id != "team" and sec_id != "workers" and sec_id != "npcs":
		return
	_stop_quote()
	TouchScrollHelper.attach($VBox/Scroll).reset()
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
	if visible: EventBus.lesson_requested.emit(lesson_topic())

func select_character(char_id: String) -> void:
	if not GameData.character_by_id.has(char_id):
		return
	_stop_quote()
	TouchScrollHelper.attach($VBox/Scroll).reset()
	var ch: Dictionary = GameData.character_by_id[char_id]
	var grp: String = _char_group(ch)
	if grp != _active_section:
		_active_section = grp
		_build_char_tabs()
	if visible and grp == "team": EventBus.lesson_action.emit("team")
	if visible and grp == "npcs": EventBus.lesson_action.emit("npcs")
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

func _met_rifki() -> bool:
	return GameState.ledger.met or GameState.company_founded

func _get_section_characters(sec_id: String) -> Array:
	var out: Array = []
	for ch in GameData.besiktas_db.get("characters", []):
		if ch.id == "kral_rifki" and not _met_rifki(): continue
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
			select_character(cid)
			if cid == "kral_rifki":
				_next_quote()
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

func _stop_quote() -> void:
	if _spoken_quote != "" and AudioManager._current_voice == _spoken_quote:
		AudioManager.stop_voice()
	_spoken_quote = ""

func _next_quote() -> void:
	var ch: Dictionary = GameData.character_by_id.get(_selected_char, {})
	var quotes: Array = ch.get("ui", {}).get("cozy_quotes", [])
	if quotes.is_empty():
		return
	if _selected_char == "kral_rifki":
		_quote_idx = AudioManager.play_rifki_quote()
		_spoken_quote = AudioManager._current_voice
	else:
		var voices: Array = ch.ui.get("quote_voices",[])
		if not _spoken_quote.is_empty():
			_quote_idx = (_quote_idx + 1) % quotes.size()
		_spoken_quote = voices[_quote_idx] if not voices.is_empty() else _selected_char+"_"+str(_quote_idx)
		AudioManager.play_voice(_spoken_quote)
	quote_btn.text = "\"" + String(quotes[_quote_idx]) + "\""

func _on_upgrade_partner() -> void:
	if GameState.upgrade_partner(_selected_char):
		refresh()

func refresh() -> void:
	cafe.text = GameState.adeks.mood()+"   •   Adeks’e git"
	partner_task.set_meta("day",GameState.day)
	partner_task.text = GameState.shift_caption(_selected_char)
	partner_task.visible = GameState.first_harvest_done and not partner_task.text.is_empty()
	partner_task.disabled = GameState.shifts.get(_selected_char,-1)==GameState.day or not GameState.partner_is_inside(_selected_char)
	workers_sec_btn.visible = GameState.progression.allows("workers")
	npc_sec_btn.visible = true
	npc_sec_btn.text = ("Dostlar" if _compact else "Raisa & Rıfkı") if _met_rifki() else ("Raisa" if _compact else "Raisa Hoca")
	team_sec_btn.focus_neighbor_right = workers_sec_btn.get_path() if workers_sec_btn.visible else npc_sec_btn.get_path()
	npc_sec_btn.focus_neighbor_left = workers_sec_btn.get_path() if workers_sec_btn.visible else team_sec_btn.get_path()
	$VBox/SectionTabs.visible = workers_sec_btn.visible or npc_sec_btn.visible
	workers_sec_btn.focus_neighbor_right = npc_sec_btn.get_path() if npc_sec_btn.visible else close_btn.get_path()
	team_sec_btn.theme_type_variation = &"ActiveTabButton" if _active_section == "team" else &"WoodButton"
	workers_sec_btn.theme_type_variation = &"ActiveTabButton" if _active_section == "workers" else &"WoodButton"
	npc_sec_btn.theme_type_variation = &"ActiveTabButton" if _active_section == "npcs" else &"WoodButton"

	var is_workers: bool = (_active_section == "workers")
	char_tabs.visible = not is_workers
	body_split.visible = not is_workers
	workers_grid.visible = is_workers

	if _active_section == "npcs" and _met_rifki() != _char_buttons.has("kral_rifki"):
		_build_char_tabs()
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
	backstory_label.visible = _active_section != "team"
	if _active_section=="team": model_preview.tooltip_text=backstory_label.text
	perk_label.text = ("Rol: " if _selected_char == "kral_rifki" else "Yetenek: ") + String(ui_d.get("perk_headline", ""))

	var spec: String = String(ui_d.get("special_headline", ""))
	if GameState.errands.has(_selected_char):
		special_label.visible = true
		var job: Dictionary = GameState.errands[_selected_char]
		special_label.text = ("Dönüyor   •   " if job.returning else "Almaya gitti   •   ") + GameState.errand_title(job)
		special_label.theme_type_variation = &"SuccessLabel"
	elif _selected_char == "sude" and GameState.get("sude_tour_active") == true:
		special_label.visible = true
		special_label.text = _format_sude_tour_badge()
		special_label.theme_type_variation = &"SuccessLabel"
	elif _selected_char in ["can", "doga", "dogac", "sude"] and GameState.has_method("get_partner_room_bonus_text"):
		var bonus_txt: String = String(GameState.call("get_partner_room_bonus_text", _selected_char))
		special_label.visible = bonus_txt != ""
		special_label.text = "Oda Bonusu: " + bonus_txt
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
		_refresh_room_buttons(GameState.partner_room(_selected_char))
		if lv >= 5:
			upgrade_partner_btn.text = "Maksimum Seviye (Sv.5)"
			upgrade_partner_btn.disabled = true
		else:
			var cost: int = GameState.get_partner_upgrade_cost(_selected_char)
			upgrade_partner_btn.text = "Seviye Yükselt (" + _format_tl(cost) + ")"
			upgrade_partner_btn.disabled = GameState.cash < cost

func _rebuild_workers_grid() -> void:
	workers_grid.columns = 1
	if workers_grid.get_child_count()==0:
		workers_grid.add_child(preload("res://scripts/ui/WorkerPanel.gd").new())
	workers_grid.get_child(0).refresh()

func _refresh_showcase() -> void:
	var ch: Dictionary = GameData.character_by_id.get(_selected_char, {})
	var assets_d: Dictionary = ch.get("assets", {})
	var tex_path: String = ""
	var voiced: bool = not ch.get("ui",{}).get("cozy_quotes",[]).is_empty()
	model_preview.mouse_filter = Control.MOUSE_FILTER_STOP if voiced else Control.MOUSE_FILTER_IGNORE
	model_preview.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if voiced else Control.CURSOR_ARROW
	model_preview.tooltip_text = "Repliği dinle" if voiced else ""
	quote_btn.tooltip_text = model_preview.tooltip_text

	if _selected_char == "kral_rifki":
		var info: Dictionary = RIFKI_ANGLES[_angle_idx % RIFKI_ANGLES.size()]
		angle_label.text = String(info["label"])
		tex_path = String(assets_d.get(String(info["key"]), ""))
	elif _selected_char == "raisa_hoca" and _angle_idx == 0:
		tex_path = String(assets_d.get("stardew_portrait", ""))
		angle_label.text = "Portre"
	else:
		var index := _angle_idx - 1 if _selected_char == "raisa_hoca" else _angle_idx
		var angle_info: Dictionary = ANGLE_SUFFIXES[index % ANGLE_SUFFIXES.size()]
		angle_label.text = String(angle_info["label"])
		if String(angle_info["suffix"]) == "__PORTRAIT__":
			tex_path = String(assets_d.get("portrait_2k", ""))
		else:
			tex_path = String(assets_d.get("turnaround_dir", "")) + String(angle_info["suffix"])

	for path in [tex_path, assets_d.get("stardew_portrait",""), assets_d.get("portrait_2k",""), assets_d.get("chibi_sprite","")]:
		if path != "" and ResourceLoader.exists(path):
			var tex := load(path) as Texture2D
			if tex:
				model_preview.texture = tex
				if path != tex_path: angle_label.text = "Portre"
				return
	model_preview.texture = null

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
		dom_hint.text = "Beşiktaş şeflerine doğrudan satış yaptıkça Kral Rıfkı'nın tekeli kırılır (%20 altı rekabet rozeti)."

const FACILITY_ROOMS := [
	{"id": "fruiting_room", "name": "Üretim"},
	{"id": "compost_room", "name": "Kompost"},
	{"id": "packing_cold_room", "name": "Paketleme"},
	{"id": "spawn_lab_room", "name": "Misel Lab"},
	{"id": "incubation_room", "name": "Kuluçka"},
]

func _normalize_room_id(rid: String) -> String:
	match rid:
		"ev_odasi":
			return "fruiting_room"
		"lab_odasi":
			return "spawn_lab_room"
		"pazar_satis", "soguk_depo":
			return "packing_cold_room"
	return rid

func _refresh_room_buttons(active_room: String) -> void:
	for c in room_grid.get_children():
		room_grid.remove_child(c)
		c.queue_free()
	var norm_active := _normalize_room_id(active_room)
	const btn_h := 48.0
	for r in FACILITY_ROOMS:
		var rid: String = String(r["id"])
		var rname: String = String(r["name"])
		var unlocked: bool = GameState.is_room_unlocked(rid) if GameState.has_method("is_room_unlocked") else (rid == "fruiting_room")
		if not unlocked or not GameState.progression.allows("rooms"): continue
		var b := Button.new()
		b.custom_minimum_size = Vector2(0, btn_h)
		b.text = rname
		b.disabled = GameState.errands.has(_selected_char)
		b.theme_type_variation = &"ActiveTabButton" if rid == norm_active else &"WoodButton"
		b.pressed.connect(func():
			GameState.assign_partner_room(_selected_char, rid)
			refresh())
		room_grid.add_child(b)

	var trip := Button.new()
	trip.custom_minimum_size = Vector2(0, 48)
	trip.theme_type_variation = &"GreenButton"
	var place: String = GameState.partner_places.get(_selected_char, "workshop")
	if _selected_char == "sude":
		trip.text = "Pazara Git" if place == "workshop" else "Haritada İzle"
		trip.pressed.connect(func():
			if GameState.partner_is_inside("sude"):
				EventBus.drawer_requested.emit("market")
			else:
				EventBus.follow_sude_requested.emit()
		)
	else:
		trip.text = "Alım görevi" if place == "workshop" else "Görevi izle"
		trip.disabled = not GameState.progression.allows("equipment")
		trip.pressed.connect(func():
			EventBus.station_requested.emit("list",_selected_char)
		)
	room_grid.add_child(trip)
	trip.focus_neighbor_bottom = upgrade_partner_btn.get_path()
	trip.focus_neighbor_top = quote_btn.get_path()
	upgrade_partner_btn.focus_neighbor_top = trip.get_path()

func _refresh_raisa_tiers() -> void:
	var tier_d: Dictionary = GameState.get_raisa_tier()
	heart_val.text = "Gönül Puanı: " + str(GameState.raisa_score) + " (" + String(tier_d.get("title", "")) + ")"
	tiers_list.columns = 1
	for c in tiers_list.get_children():
		tiers_list.remove_child(c)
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
	if GameState.sude_research: return "Pazar araştırması   •   %d/3" % GameState.sude_tour_stops_done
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
