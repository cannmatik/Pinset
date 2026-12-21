extends PanelContainer

signal close_requested

const STAR_BAR_SCENE := preload("res://scenes/ui/components/PixelStarBar.tscn")
const TEX_CHECK := preload("res://assets/ui/icons/icon_check_installed.png")
const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const TEX_HEART := preload("res://assets/ui/icons/icon_heart_raisa.png")
const TEX_RD := preload("res://assets/ui/icons/icon_rd_flask.png")
const TEX_RAISA_STARDEW := preload("res://assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg")

var expanded_group := ""
var entry_key_filter := ""
var page_area := ""

@onready var rd_val: Label = $VBox/Header/RdPill/HBox/Val
@onready var heart_val: Label = $VBox/Header/HeartPill/HBox/Val
@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var sub_tabs: HFlowContainer = $VBox/SubTabs
@onready var content: VBoxContainer = $VBox/Scroll/Content

var _active_subtab: String = "story"
var _story_id := -1
var voice_index := 0
var history_page := -1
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
	EventBus.rack_state_updated.connect(func(id):
		if not visible or _story_id<0 or id<1 or id>GameState.racks.size(): return
		var r: Dictionary = GameState.racks[id-1]
		if r.stage in ["ready_to_fruit","harvest_ready","empty"]: call_deferred("refresh"))
	EventBus.partner_place_changed.connect(func(cid, _place):
		if visible and cid == "sude" and _active_subtab == "story":
			call_deferred("refresh")
	)
	var sections := {-1:"Görevler",-6:"Hikâyeler",-2:"Tedarik",-7:"Arşiv"}
	for page in sections:
		var tab := Button.new()
		tab.text = sections[page]
		tab.custom_minimum_size = Vector2(76,48)
		tab.set_meta("page",page)
		tab.pressed.connect(func():
			EventBus.lesson_action.emit("codex")
			expanded_group = ""
			open_story(page))
		sub_tabs.add_child(tab)
	visibility_changed.connect(func():
		if not visible:
			if AudioManager._current_voice.begins_with("seal_") or AudioManager._current_voice.begins_with("story_"):
				AudioManager.stop_voice()
			if content.has_node("VoiceStory"):
				var page := content.get_node("VoiceStory")
				content.remove_child(page)
				page.queue_free()
			_active_subtab = "story"
			_story_id = -1
			expanded_group = ""
			entry_key_filter = ""
			page_area = ""
			TouchScrollHelper.attach($VBox/Scroll).reset())
	refresh()

func open_story(id: int = -1) -> void:
	if _story_id != id:
		expanded_group = ""
		history_page = -1
	_story_id = id
	TouchScrollHelper.attach($VBox/Scroll).reset()
	set_subtab("story")

func lesson_topic() -> String:
	if _active_subtab != "story": return _active_subtab if _active_subtab == "raisa" else ""
	if _story_id >= 0: return "trust"
	return {-1:"codex",-2:"supply",-3:"trust",-4:"chapter",-5:"phone"}.get(_story_id,"")

func set_subtab(tab_id: String) -> void:
	_active_subtab = tab_id
	TouchScrollHelper.attach($VBox/Scroll).reset()
	refresh()
	if visible: EventBus.lesson_requested.emit(lesson_topic())

func apply_responsive(viewport_size: Vector2) -> void:
	_compact = PlatformService.is_compact_width(viewport_size)
	_wide = (not _compact) and viewport_size.x >= 960.0
	if not is_node_ready():
		return
	content.add_theme_constant_override("separation", 6 if _wide else 10)
	var tab_min_w := 76.0 if _compact else 108.0
	for tab: Button in sub_tabs.get_children():
		tab.custom_minimum_size = Vector2(tab_min_w, 48.0)
	if visible:
		refresh()

func open_entry(section: String,key: String) -> void:
	entry_key_filter = key
	set_subtab(section)

func _return_to_archive() -> void:
	var key := entry_key_filter
	expanded_group = _active_subtab
	entry_key_filter = ""
	set_subtab("story")
	for i in 3:
		await get_tree().process_frame
		if not is_inside_tree() or not visible or _active_subtab != "story" or _story_id != -7: return
	for link in content.find_children("*", "Button", true, false):
		if link.get_meta("archive_key","") == key:
			if InputHelper.is_gamepad(): link.grab_focus()
			TouchScrollHelper.attach($VBox/Scroll).reveal(link)
			break

func focus_recording(index: int) -> void:
	var b := content.find_child("Recording"+str(index),true,false) as Button
	if b and b.is_visible_in_tree(): b.grab_focus()

func history_turn(index: int) -> void:
	history_page = index
	TouchScrollHelper.attach($VBox/Scroll).reset()
	refresh()

func expand(group: String) -> void:
	history_page = -1
	if group.begins_with("story_") or group.begins_with("shops_"): TouchScrollHelper.attach($VBox/Scroll).reset()
	expanded_group = "" if expanded_group == group else group
	if expanded_group != "": EventBus.lesson_action.emit("codex")
	refresh()
	if expanded_group.begins_with("shops_"):
		for b in content.find_children("*","Button",true,false):
			if b.text.begins_with("-   "):
				TouchScrollHelper.attach($VBox/Scroll).reveal.call_deferred(b)
				break

func open_area(area: String) -> void:
	page_area = area
	open_story(-4)

func _tabs() -> void:
	var current := -1
	if _active_subtab in ["mushrooms","substrates","crises"] or _story_id == -7: current = -7
	elif _story_id in [-5,-6,-8,-9]: current = -6
	elif _story_id == -2: current = -2
	var shown: Array[Button] = []
	for tab: Button in sub_tabs.get_children():
		var id := int(tab.get_meta("page"))
		tab.visible = id != -2 or GameState.progression.allows("supply")
		tab.theme_type_variation = &"ActiveTabButton" if current == id else &"WoodButton"
		if tab.visible: shown.append(tab)
	for i in shown.size():
		shown[i].focus_neighbor_left = shown[i-1].get_path()
		shown[i].focus_neighbor_right = shown[(i+1)%shown.size()].get_path()
		shown[i].focus_neighbor_top = close_btn.get_path()
		if shown[i].theme_type_variation == &"ActiveTabButton": close_btn.focus_neighbor_bottom = shown[i].get_path()
	$VBox/Header/Title.text = "Beşiktaş  %%%d" % GameState.story.progress() if _active_subtab == "story" else "Defter"

func refresh() -> void:
	_tabs()
	# Satış ve ekip sinyalleri süren konuşmayı başa sarmasın.
	if _story_id == -9 and _active_subtab == "story" and content.has_node("VoiceStory"): return
	rd_val.text = str(GameState.rd_points) if _compact else (str(GameState.rd_points) + " Ar-Ge")
	$VBox/Header/RdPill.tooltip_text = "Ar-Ge puanı"
	heart_val.text = str(GameState.raisa_score)

	for c in content.get_children():
		content.remove_child(c)
		c.queue_free()

	$VBox/Header/RdPill.visible = _active_subtab != "story"
	$VBox/Header/HeartPill.visible = _active_subtab == "raisa"
	if _active_subtab != "story":
		var back := Button.new()
		back.theme_type_variation = &"WoodButton"
		back.text = "<  Deftere dön"
		back.custom_minimum_size.y = 48
		if _story_id == -7 and _active_subtab in ["mushrooms","substrates","crises"]:
			back.text = "<  Arşive dön"
			back.pressed.connect(_return_to_archive)
		else:
			back.pressed.connect(open_story.bind(-1))
		content.add_child(back)
	match _active_subtab:
		"story":
			var page = preload("res://scripts/ui/drawers/StoryBook.gd").new()
			if _story_id == -9: page.name = "VoiceStory"
			content.add_child(page)
			page.build(self, _story_id)
		"raisa":
			_build_raisa_board()
		"mushrooms":
			_build_mushrooms_codex()
		"substrates":
			_build_substrates_codex()
		"crises":
			_build_crises_codex()

func _build_raisa_board() -> void:
	var tier_d: Dictionary = GameState.get_raisa_tier()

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

	var bond_row := HBoxContainer.new()
	bond_row.add_theme_constant_override("separation", 8)
	info.add_child(bond_row)
	_add_small_icon(bond_row, TEX_HEART)
	var bond_bar := ProgressBar.new()
	bond_bar.theme_type_variation = &"GreenProgressBar"
	bond_bar.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bond_bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	bond_bar.custom_minimum_size.y = 14
	bond_bar.show_percentage = false
	bond_bar.max_value = 100
	bond_bar.value = clampi(GameState.raisa_score, 0, 100)
	bond_row.add_child(bond_bar)
	var bond_lbl := Label.new()
	bond_lbl.theme_type_variation = &"InkBoldLabel"
	bond_lbl.text = "%d/100" % clampi(GameState.raisa_score, 0, 100)
	bond_row.add_child(bond_lbl)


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
	const btn_h := 48.0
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
		if entry_key_filter != entry_key: continue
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
		var ico_path := GameData.mushroom_icon_path(mid)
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
			if ui_d.has("fruiting_voice"):
				var voice_btn := Button.new()
				voice_btn.custom_minimum_size = Vector2(0, 48)
				voice_btn.theme_type_variation = &"GreenButton"
				voice_btn.text = "Raisa Hoca'yı Dinle"
				var voice_id := String(ui_d["fruiting_voice"])
				voice_btn.pressed.connect(func(): AudioManager.play_voice(voice_id))
				vbox.add_child(voice_btn)
				btns.append(voice_btn)
			note_lbl.text = "Bilim Notu: " + String(ui_d.get("codex_note", ui_d.get("tagline", ""))) + (("\n\nKesik / delik: " + String(ui_d["fruiting_hint"])) if ui_d.has("fruiting_hint") else "")
			note_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			vbox.add_child(note_lbl)

			var ok_lbl := Label.new()
			ok_lbl.theme_type_variation = &"SuccessLabel"
			ok_lbl.text = "Okundu (+5 Ar-Ge Alındı)"
			vbox.add_child(ok_lbl)
		else:
			var read_btn := Button.new()
			read_btn.custom_minimum_size = Vector2(0, 48)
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
		if entry_key_filter != entry_key: continue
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
		use_btn.custom_minimum_size = Vector2(0, 48)
		if is_active:
			use_btn.theme_type_variation = &"ActiveTabButton"
			use_btn.icon = TEX_CHECK
			use_btn.text = "Aktif Kompost"
			use_btn.disabled = true
		else:
			use_btn.text = "Uygun türlerde kullan"
			use_btn.disabled = int(GameData.substrate_by_id[sid].min_compost_lv)>GameState.facility_level
			if use_btn.disabled: use_btn.text = "Tesis %d gerekli" % GameData.substrate_by_id[sid].min_compost_lv
			use_btn.pressed.connect(func():
				GameState.set_active_substrate(sid)
				refresh()
			)
		vbox.add_child(use_btn)
		btns.append(use_btn)

		if is_read:
			var note_lbl := Label.new()
			note_lbl.theme_type_variation = &"InkMutedLabel"
			if ui_d.has("fruiting_voice"):
				var voice_btn := Button.new()
				voice_btn.custom_minimum_size = Vector2(0, 48)
				voice_btn.theme_type_variation = &"GreenButton"
				voice_btn.text = "Raisa Hoca'yı Dinle"
				var voice_id := String(ui_d["fruiting_voice"])
				voice_btn.pressed.connect(func(): AudioManager.play_voice(voice_id))
				vbox.add_child(voice_btn)
				btns.append(voice_btn)
			note_lbl.text = "Bilim Notu: " + String(ui_d.get("codex_note", ui_d.get("tagline", ""))) + (("\n\nKesik / delik: " + String(ui_d["fruiting_hint"])) if ui_d.has("fruiting_hint") else "")
			note_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			vbox.add_child(note_lbl)
		else:
			var read_btn := Button.new()
			read_btn.custom_minimum_size = Vector2(0, 48)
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
		if entry_key_filter != entry_key: continue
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
			read_btn.custom_minimum_size = Vector2(0, 48)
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
	grid.columns = 1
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
