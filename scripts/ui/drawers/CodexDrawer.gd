extends PanelContainer

signal close_requested

const STAR_BAR_SCENE := preload("res://scenes/ui/components/PixelStarBar.tscn")
const TEX_CHECK := preload("res://assets/ui/icons/icon_check_installed.png")
const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const TEX_HEART := preload("res://assets/ui/icons/icon_heart_raisa.png")
const TEX_RD := preload("res://assets/ui/icons/icon_rd_flask.png")
const TEX_RAISA_STARDEW := preload("res://assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg")

const SUBTABS := [
	{"id": "raisa", "label": "Raisa'nın Panosu"},
	{"id": "mushrooms", "label": "Mantarlar (10)"},
	{"id": "substrates", "label": "Harçlar (7)"},
	{"id": "crises", "label": "Küfler & Tuzaklar (10)"}
]

@onready var rd_val: Label = $VBox/Header/RdPill/HBox/Val
@onready var heart_val: Label = $VBox/Header/HeartPill/HBox/Val
@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var sub_tabs: HFlowContainer = $VBox/SubTabs
@onready var content: VBoxContainer = $VBox/Scroll/Content

var _active_subtab: String = "raisa"
var _tab_buttons: Dictionary = {}
var _compact: bool = false
var _wide: bool = false

func _ready() -> void:
	TouchScrollHelper.attach($VBox/Scroll)
	close_btn.pressed.connect(func(): close_requested.emit())
	EventBus.rd_points_changed.connect(func(_v): if visible: refresh())
	EventBus.raisa_score_changed.connect(func(_v): if visible: refresh())
	EventBus.quest_completed.connect(func(_q): if visible: refresh())
	EventBus.codex_entry_read.connect(func(_e, _r): if visible: refresh())
	EventBus.inventory_changed.connect(func(): if visible: refresh())
	_build_subtabs()
	refresh()

func set_subtab(tab_id: String) -> void:
	_active_subtab = tab_id
	refresh()

func apply_responsive(viewport_size: Vector2) -> void:
	_compact = PlatformService.is_compact_width(viewport_size)
	_wide = (not _compact) and viewport_size.x >= 960.0
	if not is_node_ready():
		return
	var tab_h: float = 40.0 if _wide else 48.0
	for b in _tab_buttons.values():
		b.custom_minimum_size = Vector2(0, tab_h)
	content.add_theme_constant_override("separation", 6 if _wide else 10)
	if visible:
		refresh()

func _build_subtabs() -> void:
	for c in sub_tabs.get_children():
		c.queue_free()
	_tab_buttons.clear()

	var btns: Array[Button] = []
	for t in SUBTABS:
		var tid: String = String(t["id"])
		var b := Button.new()
		b.custom_minimum_size = Vector2(0, 48)
		b.text = String(t["label"])
		b.pressed.connect(func():
			_active_subtab = tid
			refresh()
		)
		sub_tabs.add_child(b)
		_tab_buttons[tid] = b
		btns.append(b)

	for i in range(btns.size()):
		btns[i].focus_neighbor_left = btns[(i - 1 + btns.size()) % btns.size()].get_path()
		btns[i].focus_neighbor_right = btns[(i + 1) % btns.size()].get_path()

func refresh() -> void:
	rd_val.text = str(GameState.rd_points) + " Ar-Ge"
	heart_val.text = str(GameState.raisa_score)

	for tid in _tab_buttons.keys():
		var b: Button = _tab_buttons[tid]
		b.theme_type_variation = &"ActiveTabButton" if tid == _active_subtab else &"WoodButton"

	for c in content.get_children():
		c.queue_free()

	match _active_subtab:
		"raisa":
			_build_raisa_board()
		"mushrooms":
			_build_mushrooms_codex()
		"substrates":
			_build_substrates_codex()
		"crises":
			_build_crises_codex()

func _build_raisa_board() -> void:
	var raisa_def: Dictionary = GameData.character_by_id.get("raisa_hoca", {})
	var tier_d: Dictionary = GameState.get_raisa_tier()
	var quotes: Array = raisa_def.get("ui", {}).get("cozy_quotes", [])

	var intro_card := PanelContainer.new()
	intro_card.theme_type_variation = &"ParchmentCard"
	content.add_child(intro_card)

	var intro_box := BoxContainer.new()
	intro_box.vertical = _compact
	intro_box.add_theme_constant_override("separation", 12)
	intro_card.add_child(intro_box)

	var portrait := TextureRect.new()
	portrait.texture = TEX_RAISA_STARDEW
	portrait.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	portrait.custom_minimum_size = Vector2(82, 82) if _wide else Vector2(116, 116)
	portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	intro_box.add_child(portrait)

	var info := VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info.add_theme_constant_override("separation", 2 if _wide else 4)
	intro_box.add_child(info)

	var name_lbl := Label.new()
	name_lbl.theme_type_variation = &"InkTitleLabel"
	name_lbl.text = "Raisa Hoca — " + String(tier_d.get("title", "Yeni Kursiyer"))
	name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	info.add_child(name_lbl)

	var tier_perk := Label.new()
	tier_perk.theme_type_variation = &"SuccessLabel"
	tier_perk.text = String(tier_d.get("perk_ui", ""))
	tier_perk.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	info.add_child(tier_perk)

	if not quotes.is_empty():
		var q_lbl := Label.new()
		q_lbl.theme_type_variation = &"InkMutedLabel"
		q_lbl.text = "\"" + String(quotes[0]) + "\""
		q_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		info.add_child(q_lbl)

	var q_header := Label.new()
	q_header.text = "Abbasağa Serası Görev Panosu (4 Görev)"
	content.add_child(q_header)

	var grid := GridContainer.new()
	grid.columns = 1 if _compact else 2
	grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grid.add_theme_constant_override("h_separation", 6 if _wide else 8)
	grid.add_theme_constant_override("v_separation", 6 if _wide else 8)
	content.add_child(grid)

	var quest_btns: Array[Button] = []
	var btn_h: float = 38.0 if _wide else 48.0
	for q in GameData.besiktas_db.get("raisa_quests", []):
		var qid: String = String(q.get("id", ""))
		var done: bool = GameState.completed_quests.get(qid, false)
		var can_do: bool = GameState.can_complete_raisa_quest(qid)

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var vbox := VBoxContainer.new()
		vbox.add_theme_constant_override("separation", 3 if _wide else 6)
		card.add_child(vbox)

		var title_lbl := Label.new()
		title_lbl.theme_type_variation = &"InkBoldLabel"
		title_lbl.text = String(q.get("title", qid))
		title_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vbox.add_child(title_lbl)

		var desc_lbl := Label.new()
		desc_lbl.theme_type_variation = &"InkLabel"
		desc_lbl.text = String(q.get("desc_ui", ""))
		desc_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vbox.add_child(desc_lbl)

		var rew_row := HBoxContainer.new()
		rew_row.add_theme_constant_override("separation", 6)
		vbox.add_child(rew_row)

		_add_small_icon(rew_row, TEX_HEART)
		var h_lbl := Label.new()
		h_lbl.theme_type_variation = &"InkBoldLabel"
		h_lbl.text = "+" + str(int(q.get("reward_heart", 10))) + " Gönül"
		rew_row.add_child(h_lbl)

		_add_small_icon(rew_row, TEX_RD)
		var r_lbl := Label.new()
		r_lbl.theme_type_variation = &"SuccessLabel"
		r_lbl.text = "+" + str(int(q.get("reward_rd", 15))) + " Ar-Ge"
		rew_row.add_child(r_lbl)

		var act_btn := Button.new()
		act_btn.custom_minimum_size = Vector2(0, btn_h)
		if done:
			act_btn.icon = TEX_CHECK
			act_btn.text = "Tamamlandı"
			act_btn.disabled = true
		elif can_do:
			act_btn.theme_type_variation = &"GreenButton"
			act_btn.text = "Görevi Teslim Et"
			act_btn.pressed.connect(func():
				if GameState.complete_raisa_quest(qid):
					refresh()
			)
		else:
			act_btn.text = "Şartlar Bekleniyor"
			act_btn.disabled = true
		vbox.add_child(act_btn)
		quest_btns.append(act_btn)
		grid.add_child(card)

	_wire_vertical_focus(quest_btns)

func _build_mushrooms_codex() -> void:
	var grid := _create_codex_grid()
	var btns: Array[Button] = []

	for m in GameData.mushrooms_db.get("list", []):
		var mid: String = String(m.get("id", ""))
		var ui_d: Dictionary = m.get("ui", {})
		var stars: Dictionary = ui_d.get("stars", {})
		var unlocked: bool = GameState.is_mushroom_unlocked(mid)
		var entry_key := "m_" + mid
		var is_read: bool = GameState.read_codex_entries.get(entry_key, false)

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var vbox := VBoxContainer.new()
		vbox.add_theme_constant_override("separation", 3 if _wide else 6)
		card.add_child(vbox)

		var top_row := HBoxContainer.new()
		top_row.add_theme_constant_override("separation", 8)
		vbox.add_child(top_row)

		var ico := TextureRect.new()
		var ico_path := "res://assets/ui/mushrooms/" + mid + ".png"
		if ResourceLoader.exists(ico_path):
			ico.texture = load(ico_path)
		ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		ico.custom_minimum_size = Vector2(36, 36)
		ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		top_row.add_child(ico)

		var title_col := VBoxContainer.new()
		title_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		title_col.add_theme_constant_override("separation", 2)
		top_row.add_child(title_col)

		var name_lbl := Label.new()
		name_lbl.theme_type_variation = &"InkBoldLabel"
		name_lbl.text = String(ui_d.get("name", mid))
		name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		title_col.add_child(name_lbl)

		var req_lbl := Label.new()
		req_lbl.theme_type_variation = &"SuccessLabel" if unlocked else &"InkMutedLabel"
		req_lbl.text = String(ui_d.get("unlock_req_ui", ""))
		req_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		title_col.add_child(req_lbl)

		_add_small_icon(top_row, TEX_CHECK if unlocked else TEX_LOCK)

		var tag_lbl := Label.new()
		tag_lbl.theme_type_variation = &"InkLabel"
		tag_lbl.text = String(ui_d.get("tagline", ""))
		tag_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vbox.add_child(tag_lbl)

		_add_star_row(vbox, "Kâr:", int(stars.get("profit", 2)))
		_add_star_row(vbox, "Hız:", int(stars.get("speed", 2)))
		_add_star_row(vbox, "Kolaylık:", int(stars.get("ease", 2)))

		if is_read:
			var note_lbl := Label.new()
			note_lbl.theme_type_variation = &"InkMutedLabel"
			note_lbl.text = "Bilim Notu: " + String(ui_d.get("codex_note", ui_d.get("tagline", "")))
			note_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			vbox.add_child(note_lbl)

			var ok_lbl := Label.new()
			ok_lbl.theme_type_variation = &"SuccessLabel"
			ok_lbl.text = "Okundu (+5 Ar-Ge Alındı)"
			vbox.add_child(ok_lbl)
		else:
			var read_btn := Button.new()
			read_btn.custom_minimum_size = Vector2(0, 38 if _wide else 48)
			read_btn.theme_type_variation = &"GreenButton"
			read_btn.text = "Bilim Notunu Oku (+5 Ar-Ge)"
			read_btn.pressed.connect(func():
				GameState.mark_codex_read(entry_key)
				refresh()
			)
			vbox.add_child(read_btn)
			btns.append(read_btn)

		grid.add_child(card)

	_wire_vertical_focus(btns)

func _build_substrates_codex() -> void:
	var grid := _create_codex_grid()
	var btns: Array[Button] = []

	for s in GameData.substrates_db.get("list", []):
		var sid: String = String(s.get("id", ""))
		var ui_d: Dictionary = s.get("ui", {})
		var stars: Dictionary = ui_d.get("stars", {})
		var is_active: bool = GameState.active_substrate == sid
		var entry_key := "s_" + sid
		var is_read: bool = GameState.read_codex_entries.get(entry_key, false)

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var vbox := VBoxContainer.new()
		vbox.add_theme_constant_override("separation", 3 if _wide else 6)
		card.add_child(vbox)

		var top_row := HBoxContainer.new()
		top_row.add_theme_constant_override("separation", 8)
		vbox.add_child(top_row)

		var ico := TextureRect.new()
		var ico_path := "res://assets/ui/substrates/" + sid + ".png"
		if ResourceLoader.exists(ico_path):
			ico.texture = load(ico_path)
		ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		ico.custom_minimum_size = Vector2(36, 36)
		ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		top_row.add_child(ico)

		var title_col := VBoxContainer.new()
		title_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		title_col.add_theme_constant_override("separation", 2)
		top_row.add_child(title_col)

		var name_lbl := Label.new()
		name_lbl.theme_type_variation = &"InkBoldLabel"
		name_lbl.text = String(ui_d.get("name", sid))
		name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		title_col.add_child(name_lbl)

		var cost_lbl := Label.new()
		cost_lbl.theme_type_variation = &"InkMutedLabel"
		cost_lbl.text = str(GameState.get_bag_cost_tl(sid)) + " TL / Poşet"
		title_col.add_child(cost_lbl)

		var tag_lbl := Label.new()
		tag_lbl.theme_type_variation = &"InkLabel"
		tag_lbl.text = String(ui_d.get("tagline", ""))
		tag_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vbox.add_child(tag_lbl)

		_add_star_row(vbox, "Ekonomi:", int(stars.get("cheapness", 3)))
		_add_star_row(vbox, "Verim:", int(stars.get("yield", 3)))
		_add_star_row(vbox, "Temizlik:", int(stars.get("cleanliness", 3)))

		var use_btn := Button.new()
		use_btn.custom_minimum_size = Vector2(0, 38 if _wide else 48)
		if is_active:
			use_btn.theme_type_variation = &"ActiveTabButton"
			use_btn.icon = TEX_CHECK
			use_btn.text = "Aktif Harç"
			use_btn.disabled = true
		else:
			use_btn.text = "Aktif Harç Olarak Seç"
			use_btn.pressed.connect(func():
				GameState.set_active_substrate(sid)
				refresh()
			)
		vbox.add_child(use_btn)
		btns.append(use_btn)

		if is_read:
			var note_lbl := Label.new()
			note_lbl.theme_type_variation = &"InkMutedLabel"
			note_lbl.text = "Bilim Notu: " + String(ui_d.get("codex_note", ui_d.get("tagline", "")))
			note_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			vbox.add_child(note_lbl)
		else:
			var read_btn := Button.new()
			read_btn.custom_minimum_size = Vector2(0, 38 if _wide else 48)
			read_btn.theme_type_variation = &"GreenButton"
			read_btn.text = "Bilim Notunu Oku (+5 Ar-Ge)"
			read_btn.pressed.connect(func():
				GameState.mark_codex_read(entry_key)
				refresh()
			)
			vbox.add_child(read_btn)
			btns.append(read_btn)

		grid.add_child(card)

	_wire_vertical_focus(btns)

func _build_crises_codex() -> void:
	var grid := _create_codex_grid()
	var btns: Array[Button] = []

	for cr in GameData.crises_db.get("molds_pests_and_crises", []):
		var cr_id: String = String(cr.get("id", ""))
		var is_false: bool = bool(cr.get("is_false_alarm", false))
		var entry_key := "c_" + cr_id
		var is_read: bool = GameState.read_codex_entries.get(entry_key, false)

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var vbox := VBoxContainer.new()
		vbox.add_theme_constant_override("separation", 3 if _wide else 6)
		card.add_child(vbox)

		var badge_lbl := Label.new()
		badge_lbl.theme_type_variation = &"SuccessLabel" if is_false else &"DangerLabel"
		badge_lbl.text = "YANLIŞ ALARM (ZARARSIZ)" if is_false else "TEHLİKE / KRİZ"
		vbox.add_child(badge_lbl)

		var title_lbl := Label.new()
		title_lbl.theme_type_variation = &"InkBoldLabel"
		title_lbl.text = String(cr.get("ui_title", cr_id))
		title_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vbox.add_child(title_lbl)

		var dlg_lbl := Label.new()
		dlg_lbl.theme_type_variation = &"InkLabel"
		dlg_lbl.text = String(cr.get("ui_dialogue", ""))
		dlg_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vbox.add_child(dlg_lbl)

		if is_read:
			var science_txt: String = String(cr.get("codex_science", ""))
			if science_txt == "":
				var choices: Array = cr.get("choices", [])
				if not choices.is_empty():
					science_txt = "Saha Önlemi: " + String(choices[0].get("label", "")) + " (" + String(choices[0].get("effect", "")) + ")"
			var note_lbl := Label.new()
			note_lbl.theme_type_variation = &"InkMutedLabel"
			note_lbl.text = science_txt
			note_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			vbox.add_child(note_lbl)

			var ok_lbl := Label.new()
			ok_lbl.theme_type_variation = &"SuccessLabel"
			ok_lbl.text = "Okundu (+5 Ar-Ge Alındı)"
			vbox.add_child(ok_lbl)
		else:
			var read_btn := Button.new()
			read_btn.custom_minimum_size = Vector2(0, 38 if _wide else 48)
			read_btn.theme_type_variation = &"GreenButton"
			read_btn.text = "Teşhis Notunu Oku (+5 Ar-Ge)"
			read_btn.pressed.connect(func():
				GameState.mark_codex_read(entry_key)
				refresh()
			)
			vbox.add_child(read_btn)
			btns.append(read_btn)

		grid.add_child(card)

	_wire_vertical_focus(btns)

func _create_codex_grid() -> GridContainer:
	var grid := GridContainer.new()
	grid.columns = 1 if _compact else (3 if _wide else 2)
	grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grid.add_theme_constant_override("h_separation", 6 if _wide else 8)
	grid.add_theme_constant_override("v_separation", 6 if _wide else 8)
	content.add_child(grid)
	return grid

func _add_small_icon(parent: Control, tex: Texture2D) -> void:
	var ico := TextureRect.new()
	ico.texture = tex
	ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	ico.custom_minimum_size = Vector2(22, 22)
	ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	parent.add_child(ico)

func _add_star_row(parent: Control, label_text: String, filled: int) -> void:
	var sb := STAR_BAR_SCENE.instantiate() as PixelStarBar
	parent.add_child(sb)
	sb.setup(label_text, filled, 5)

func _wire_vertical_focus(btns: Array[Button]) -> void:
	var n := btns.size()
	for i in range(n):
		btns[i].focus_neighbor_top = btns[(i - 1 + n) % n].get_path()
		btns[i].focus_neighbor_bottom = btns[(i + 1) % n].get_path()
