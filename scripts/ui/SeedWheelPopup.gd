extends PanelContainer

const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")

@onready var title_label: Label = $VBox/Header/Title
@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var prev_sub_btn: Button = $VBox/SubBar/HBox/PrevSubBtn
@onready var sub_icon: TextureRect = $VBox/SubBar/HBox/SubIcon
@onready var sub_label: Label = $VBox/SubBar/HBox/SubLabel
@onready var next_sub_btn: Button = $VBox/SubBar/HBox/NextSubBtn
@onready var wheel_grid: GridContainer = $VBox/Scroll/WheelGrid

var _rack_id: int = 1
var _tween: Tween = null

func _ready() -> void:
	close_btn.pressed.connect(close_popup)
	prev_sub_btn.pressed.connect(func(): _cycle_substrate(-1))
	next_sub_btn.pressed.connect(func(): _cycle_substrate(1))
	prev_sub_btn.focus_neighbor_right = next_sub_btn.get_path()
	prev_sub_btn.focus_neighbor_top = close_btn.get_path()
	next_sub_btn.focus_neighbor_left = prev_sub_btn.get_path()
	next_sub_btn.focus_neighbor_top = close_btn.get_path()
	close_btn.focus_neighbor_bottom = prev_sub_btn.get_path()

func open_for_rack(rack_id: int, center_pos: Vector2) -> void:
	_rack_id = rack_id
	title_label.text = "Misel & Kompost Seçimi — Raf #" + str(rack_id)
	_refresh_substrate_bar()
	_rebuild_grid()

	var vp_size: Vector2 = get_viewport_rect().size
	var w: float = minf(680.0, vp_size.x - 24.0)
	var h: float = minf(440.0, vp_size.y - 140.0)
	custom_minimum_size = Vector2(w, h)
	size = Vector2(w, h)
	wheel_grid.columns = 1 if w < 560.0 else 2

	var px: float = clampf((vp_size.x - w) * 0.5, 12.0, maxf(12.0, vp_size.x - w - 12.0))
	var py: float = clampf((vp_size.y - h) * 0.5, 64.0, maxf(64.0, vp_size.y - h - 76.0))
	position = Vector2(px, py)
	pivot_offset = Vector2(w * 0.5, h * 0.5)
	visible = true

	if _tween and _tween.is_valid():
		_tween.kill()
	scale = Vector2(0.3, 0.3)
	_tween = create_tween()
	_tween.set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tween.tween_property(self, "scale", Vector2.ONE, 0.22)

func close_popup() -> void:
	visible = false

func _cycle_substrate(step: int) -> void:
	var subs: Array = GameData.substrates_db.get("list", [])
	if subs.is_empty():
		return
	var idx: int = 0
	for i in range(subs.size()):
		if String(subs[i].get("id", "")) == GameState.active_substrate:
			idx = i
			break
	var next_idx: int = (idx + step + subs.size()) % subs.size()
	GameState.set_active_substrate(String(subs[next_idx].get("id", "wheat_straw")))
	_refresh_substrate_bar()
	_rebuild_grid()

func _refresh_substrate_bar() -> void:
	var sid: String = GameState.active_substrate
	var sdef: Dictionary = GameData.substrate_by_id.get(sid, {})
	var sname: String = String(sdef.get("ui", {}).get("name", sid))
	var stag: String = String(sdef.get("ui", {}).get("tagline", ""))
	var cost: int = GameState.get_bag_cost_tl(sid)
	sub_label.text = sname + " (" + str(cost) + " TL)"
	sub_label.tooltip_text = stag
	var ico_path: String = "res://assets/ui/substrates/" + sid + ".png"
	if ResourceLoader.exists(ico_path):
		sub_icon.texture = load(ico_path)

func _rebuild_grid() -> void:
	for c in wheel_grid.get_children():
		c.queue_free()

	var bag_cost: int = GameState.get_bag_cost_tl()
	var list: Array = GameData.mushrooms_db.get("list", [])
	var unlocked_btns: Array[Button] = []

	for m in list:
		var mid: String = String(m.get("id", ""))
		var ui_d: Dictionary = m.get("ui", {})
		var unlocked: bool = GameState.is_mushroom_unlocked(mid)

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 8)
		card.add_child(row)

		var ico := TextureRect.new()
		var m_tex_path: String = "res://assets/ui/mushrooms/" + mid + ".png"
		if ResourceLoader.exists(m_tex_path):
			ico.texture = load(m_tex_path)
		ico.custom_minimum_size = Vector2(32, 32)
		ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		if not unlocked:
			ico.modulate = Color(0.55, 0.5, 0.45, 0.75)
		row.add_child(ico)

		var info := VBoxContainer.new()
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		info.add_theme_constant_override("separation", 2)
		row.add_child(info)

		var name_lbl := Label.new()
		name_lbl.theme_type_variation = &"InkBoldLabel"
		name_lbl.text = String(ui_d.get("name", mid))
		name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		info.add_child(name_lbl)

		var sub_lbl := Label.new()
		sub_lbl.theme_type_variation = &"InkMutedLabel"
		sub_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		if unlocked:
			var stars: Dictionary = ui_d.get("stars", {})
			sub_lbl.text = "Hız " + str(int(stars.get("speed", 3))) + "/5 • Kâr " + str(int(stars.get("profit", 2))) + "/5"
		else:
			sub_lbl.text = String(ui_d.get("unlock_req_ui", "Kilitli"))
		info.add_child(sub_lbl)

		var act_btn := Button.new()
		act_btn.custom_minimum_size = Vector2(78, 48)
		if unlocked:
			act_btn.theme_type_variation = &"GreenButton"
			act_btn.text = str(bag_cost) + " TL"
			act_btn.pressed.connect(func():
				if GameState.inoculate_rack(_rack_id, mid):
					close_popup()
			)
			unlocked_btns.append(act_btn)
		else:
			act_btn.icon = TEX_LOCK
			act_btn.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
			act_btn.disabled = true
			act_btn.tooltip_text = String(ui_d.get("unlock_req_ui", "Kilitli"))
		row.add_child(act_btn)

		wheel_grid.add_child(card)

	for i in range(unlocked_btns.size()):
		unlocked_btns[i].focus_neighbor_top = prev_sub_btn.get_path() if i == 0 else unlocked_btns[i - 1].get_path()
		unlocked_btns[i].focus_neighbor_bottom = unlocked_btns[(i + 1) % unlocked_btns.size()].get_path()
	if not unlocked_btns.is_empty():
		prev_sub_btn.focus_neighbor_bottom = unlocked_btns[0].get_path()
		next_sub_btn.focus_neighbor_bottom = unlocked_btns[0].get_path()
		if InputHelper.is_gamepad():
			unlocked_btns[0].grab_focus()
