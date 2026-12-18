extends Node2D
class_name RackVisual

const TEX_BAG_1 := preload("res://assets/ui/fx/bag_stage_1.png")
const TEX_BAG_2 := preload("res://assets/ui/fx/bag_stage_2.png")
const TEX_SPORE_GREEN := preload("res://assets/ui/fx/px_spore_green.png")
const TEX_SPORE_AMBER := preload("res://assets/ui/fx/px_spore_amber.png")
const TEX_ALERT := preload("res://assets/ui/icons/icon_alert_crisis.png")
const TEX_QUESTION := preload("res://assets/ui/icons/icon_question_amber.png")
const TEX_SPARKLE := preload("res://assets/ui/fx/px_sparkle_gold.png")

@onready var shelf_sprite: Sprite2D = $ShelfSprite
@onready var bag_sprite: Sprite2D = $BagSprite
@onready var crop_sprite: Sprite2D = $CropSprite
@onready var status_badge: Sprite2D = $StatusBadge
@onready var spray_particles: CPUParticles2D = $SprayParticles
@onready var harvest_particles: CPUParticles2D = $HarvestParticles
@onready var mold_particles: CPUParticles2D = $MoldParticles
@onready var float_label: Label = $FloatLabel
@onready var hit_button: Button = $HitButton

var rack_id: int = 1
var _drag_guard: Callable = Callable()
var _float_tween: Tween = null
var _ui_parent: Control = null
var _reparented: bool = false
var _float_y_off: float = -58.0

func _ready() -> void:
	hit_button.pressed.connect(_on_hit_pressed)
	hit_button.add_to_group("rack_label_" + str(rack_id))
	if _ui_parent != null:
		_attach_ui_to_overlay()
	refresh_from_state()

func _exit_tree() -> void:
	if _reparented:
		if is_instance_valid(hit_button):
			hit_button.queue_free()
		if is_instance_valid(float_label):
			float_label.queue_free()

func setup(rid: int, drag_guard_cb: Callable = Callable(), ui_parent: Control = null) -> void:
	rack_id = rid
	if is_node_ready():
		# Rehber oku ve diğer sistemler için raf etiketi grubu
		for g in hit_button.get_groups():
			if String(g).begins_with("rack_label_"):
				hit_button.remove_from_group(g)
		hit_button.add_to_group("rack_label_" + str(rid))
	_drag_guard = drag_guard_cb
	_ui_parent = ui_parent
	if is_node_ready():
		if _ui_parent != null:
			_attach_ui_to_overlay()
		refresh_from_state()

func _attach_ui_to_overlay() -> void:
	if _reparented or _ui_parent == null:
		return
	_reparented = true
	remove_child(hit_button)
	_ui_parent.add_child(hit_button)
	hit_button.size = Vector2(210.0, 48.0)
	hit_button.custom_minimum_size = Vector2(180.0, 48.0)

	remove_child(float_label)
	_ui_parent.add_child(float_label)
	float_label.size = Vector2(180.0, 44.0)
	float_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_sync_screen_ui()

func _process(_delta: float) -> void:
	if _reparented:
		_sync_screen_ui()

func _sync_screen_ui() -> void:
	var vis: bool = is_visible_in_tree()
	if is_instance_valid(hit_button):
		hit_button.visible = vis
	if not vis:
		if is_instance_valid(float_label):
			float_label.visible = false
		return
	var screen_pos: Vector2 = get_viewport().get_canvas_transform() * global_position
	var vp_size: Vector2 = get_viewport_rect().size
	if is_instance_valid(hit_button):
		var bw: float = maxf(hit_button.size.x, hit_button.get_combined_minimum_size().x)
		var bh: float = maxf(hit_button.size.y, 48.0)
		var on_screen: bool = screen_pos.x >= -bw * 0.4 and screen_pos.x <= vp_size.x + bw * 0.4 and screen_pos.y >= 36.0 and screen_pos.y <= vp_size.y - 40.0
		hit_button.visible = on_screen
		if on_screen:
			var px: float = clampf(screen_pos.x - bw * 0.5, 8.0, maxf(8.0, vp_size.x - bw - 8.0))
			var py: float = clampf(screen_pos.y + 30.0, 60.0, maxf(60.0, vp_size.y - bh - 74.0))
			hit_button.position = Vector2(roundf(px), roundf(py))
	if is_instance_valid(float_label) and float_label.visible:
		var fx: float = screen_pos.x - float_label.size.x * 0.5
		var fy: float = screen_pos.y + _float_y_off
		float_label.position = Vector2(roundf(fx), roundf(fy))

func get_focus_button() -> Button:
	return hit_button

func get_screen_avoid_rect() -> Rect2:
	if not is_visible_in_tree():
		return Rect2()
	var screen_pos: Vector2 = get_viewport().get_canvas_transform() * global_position
	var shelf_rect := Rect2(screen_pos + Vector2(-78.0, -56.0), Vector2(156.0, 94.0))
	if is_instance_valid(hit_button) and hit_button.visible:
		var btn_rect := Rect2(hit_button.position, hit_button.size)
		return shelf_rect.merge(btn_rect).grow(6.0)
	return shelf_rect.grow(6.0)

func refresh_from_state() -> void:
	var idx: int = rack_id - 1
	if idx < 0 or idx >= GameState.racks.size():
		return
	var r: Dictionary = GameState.racks[idx]
	var mid: String = String(r.get("mushroom_id", ""))
	var sub_id: String = String(r.get("substrate_id", "wheat_straw"))
	var mold_id: String = String(r.get("mold_id", ""))
	var prog: float = float(r.get("progress", 0.0))
	var fruiting_opened: bool = bool(r.get("fruiting_opened", false))

	var st: Dictionary = {}
	if mid != "":
		if SimTranslator.has_method("get_rack_stage"):
			st = SimTranslator.call("get_rack_stage", r)
		else:
			st = SimTranslator.get_growth_stage(prog)
	var st_id: String = String(r.get("stage", st.get("id", "")))
	if mid != "" and st_id == "":
		st_id = String(st.get("id", "compost"))

	var prefix := "Raf #"
	if mold_id != "":
		var is_false: bool = _is_false_alarm_id(mold_id)
		hit_button.text = prefix + str(rack_id) + (" [Şüpheli!]" if is_false else " [KÜF!]")
		hit_button.theme_type_variation = &"ActiveTabButton" if is_false else &"WoodButton"
	elif mid == "" or st_id == "empty":
		hit_button.text = prefix + str(rack_id) + " [Boş • Aşıla]"
		hit_button.theme_type_variation = &"WoodButton"
	elif st_id == "harvest_ready" or st_id == "ready" or prog >= 100.0:
		hit_button.text = prefix + str(rack_id) + " [HASAT!]"
		hit_button.theme_type_variation = &"GreenButton"
	elif st_id == "ready_to_fruit":
		hit_button.text = prefix + str(rack_id) + " [Şokla!]"
		hit_button.theme_type_variation = &"GreenButton"
	else:
		var short_lbl: String = String(st.get("short", "Kuluçka"))
		if short_lbl == "Meyveleme":
			short_lbl = "Şapka Büyüyor"
		hit_button.text = prefix + str(rack_id) + " [" + short_lbl + " %" + str(int(prog)) + "]"
		hit_button.theme_type_variation = &"ActiveTabButton"
	hit_button.reset_size()

	# 2.5D Kompost -> Kuluçka -> Şokla! -> Pinleme / Şapka Büyüyor -> HASAT! görsel evreleri
	if mid == "" or st_id == "empty":
		bag_sprite.visible = false
		crop_sprite.visible = false
		status_badge.visible = false
		mold_particles.emitting = false
		return

	bag_sprite.visible = true
	bag_sprite.texture = TEX_BAG_1 if (st_id == "compost" or prog < 20.0) else TEX_BAG_2
	if st_id == "ready_to_fruit":
		bag_sprite.modulate = Color(1.0, 1.0, 0.96)
	elif st_id == "incubation" or (prog >= 20.0 and prog < 55.0):
		# Kuluçka: misel sarımıyla poşet giderek beyazlaşır
		var white_t: float = clampf((prog - 20.0) / 35.0, 0.0, 1.0)
		bag_sprite.modulate = _substrate_tint(sub_id).lerp(Color(1.0, 1.0, 0.98), white_t * 0.78)
	else:
		bag_sprite.modulate = _substrate_tint(sub_id)
	var bag_sc: float = lerpf(1.15, 1.42, clampf(prog / 100.0, 0.0, 1.0))
	bag_sprite.scale = Vector2(bag_sc, bag_sc)

	var m_tex_path := "res://assets/ui/mushrooms/" + mid + ".png"
	var show_crop: bool = (st_id == "fruiting" or st_id == "harvest_ready" or st_id == "ready" or (prog >= 55.0 and fruiting_opened))
	if show_crop and ResourceLoader.exists(m_tex_path):
		crop_sprite.visible = true
		crop_sprite.texture = load(m_tex_path)
		var crop_sc: float = lerpf(0.72, 1.75, clampf((prog - 55.0) / 45.0, 0.0, 1.0))
		crop_sprite.scale = Vector2(crop_sc, crop_sc)
		crop_sprite.modulate = Color.WHITE
	else:
		crop_sprite.visible = false

	if mold_id != "":
		var is_false: bool = _is_false_alarm_id(mold_id)
		status_badge.visible = true
		status_badge.texture = TEX_QUESTION if is_false else TEX_ALERT
		mold_particles.texture = TEX_SPORE_AMBER if (is_false or mold_id == "bacillus_sour_rot" or mold_id == "pseudomonas_blotch") else TEX_SPORE_GREEN
		mold_particles.emitting = true
	elif st_id == "harvest_ready" or st_id == "ready" or prog >= 100.0 or st_id == "ready_to_fruit":
		status_badge.visible = true
		status_badge.texture = TEX_SPARKLE
		mold_particles.emitting = false
	else:
		status_badge.visible = false
		mold_particles.emitting = false

func play_conditioned_fx() -> void:
	spray_particles.restart()
	spray_particles.emitting = true
	_show_float_text("Aşılandı!", Color(0.75, 0.96, 0.72))

func play_harvest_fx(kg: float) -> void:
	harvest_particles.restart()
	harvest_particles.emitting = true
	_show_float_text("+" + str(kg) + " kg!", Color(1.0, 0.88, 0.45))

func _show_float_text(txt: String, col: Color) -> void:
	float_label.text = txt
	float_label.modulate = Color(col.r, col.g, col.b, 1.0)
	_float_y_off = -58.0
	float_label.visible = true
	if _reparented:
		_sync_screen_ui()
	else:
		float_label.position = Vector2(-75.0, _float_y_off)
	if _float_tween and _float_tween.is_valid():
		_float_tween.kill()
	_float_tween = create_tween()
	_float_tween.set_parallel(true)
	_float_tween.tween_property(self, "_float_y_off", -102.0, 0.95).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	_float_tween.tween_property(float_label, "modulate:a", 0.0, 0.95).set_delay(0.25)
	_float_tween.chain().tween_callback(func(): float_label.visible = false)

func _on_hit_pressed() -> void:
	if _drag_guard.is_valid() and bool(_drag_guard.call()):
		return
	var idx: int = rack_id - 1
	if idx >= 0 and idx < GameState.racks.size():
		var mold_id: String = String(GameState.racks[idx].get("mold_id", ""))
		if mold_id != "" and int(GameState.active_crisis.get("rack_id", -1)) == rack_id:
			EventBus.crisis_card_triggered.emit(GameState.active_crisis)
			return
	var screen_pos: Vector2 = get_viewport().get_canvas_transform() * global_position
	EventBus.rack_clicked.emit(rack_id, screen_pos)

func _substrate_tint(sub_id: String) -> Color:
	match sub_id:
		"cotton_waste":
			return Color(0.92, 0.88, 0.84)
		"oak_sawdust_bran", "masters_mix":
			return Color(0.95, 0.86, 0.72)
		"phase3_compost_casing":
			return Color(0.75, 0.7, 0.65)
		"brown_rice_liquid_media":
			return Color(1.0, 0.95, 0.76)
	return Color.WHITE

func _is_false_alarm_id(mold_id: String) -> bool:
	return mold_id.begins_with("false_alarm_")
