extends Control

signal seed_wheel_requested(rack_id: int, screen_pos: Vector2)

@onready var title_label: Label = $HeaderPill/HBox/TitleLabel
@onready var close_btn: Button = $HeaderPill/HBox/CloseBtn
@onready var plant_btn: Button = $ArcContainer/PlantBtn
@onready var spray_btn: Button = $ArcContainer/SprayBtn
@onready var harvest_btn: Button = $ArcContainer/HarvestBtn
@onready var quarantine_btn: Button = $ArcContainer/QuarantineBtn

var current_rack_id: int = 1
var _tween: Tween = null
var _stage_id: String = "empty"

func _ready() -> void:
	close_btn.pressed.connect(close_menu)
	plant_btn.pressed.connect(_on_plant_pressed)
	spray_btn.pressed.connect(_on_climate_pressed)
	harvest_btn.pressed.connect(_on_harvest_or_fruit_pressed)
	quarantine_btn.pressed.connect(_on_quarantine_pressed)

	# Eksiksiz Gamepad / Steam Deck focus zinciri
	plant_btn.focus_neighbor_top = close_btn.get_path()
	plant_btn.focus_neighbor_right = spray_btn.get_path()
	plant_btn.focus_neighbor_bottom = quarantine_btn.get_path()
	spray_btn.focus_neighbor_top = close_btn.get_path()
	spray_btn.focus_neighbor_left = plant_btn.get_path()
	spray_btn.focus_neighbor_right = harvest_btn.get_path()
	spray_btn.focus_neighbor_bottom = quarantine_btn.get_path()
	harvest_btn.focus_neighbor_top = close_btn.get_path()
	harvest_btn.focus_neighbor_left = spray_btn.get_path()
	harvest_btn.focus_neighbor_bottom = quarantine_btn.get_path()
	quarantine_btn.focus_neighbor_top = spray_btn.get_path()
	quarantine_btn.focus_neighbor_left = plant_btn.get_path()
	quarantine_btn.focus_neighbor_right = harvest_btn.get_path()
	close_btn.focus_neighbor_bottom = spray_btn.get_path()

func open_for_rack(rack_id: int, screen_pos: Vector2) -> void:
	current_rack_id = rack_id
	_refresh_buttons()

	var vp_size: Vector2 = get_viewport_rect().size
	var target_pos: Vector2 = screen_pos - Vector2(size.x * 0.5, size.y + 18.0)
	target_pos.x = clampf(target_pos.x, 12.0, maxf(12.0, vp_size.x - size.x - 12.0))
	target_pos.y = clampf(target_pos.y, 64.0, maxf(64.0, vp_size.y - size.y - 76.0))
	position = target_pos
	pivot_offset = Vector2(size.x * 0.5, size.y)
	visible = true

	if _tween and _tween.is_valid():
		_tween.kill()
	scale = Vector2(0.25, 0.25)
	_tween = create_tween()
	_tween.set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tween.tween_property(self, "scale", Vector2.ONE, 0.22)

	if InputHelper.is_gamepad():
		if not harvest_btn.disabled:
			harvest_btn.grab_focus()
		else:
			plant_btn.grab_focus()

func close_menu() -> void:
	visible = false

func _refresh_buttons() -> void:
	var idx: int = current_rack_id - 1
	if idx < 0 or idx >= GameState.racks.size():
		return
	var r: Dictionary = GameState.racks[idx]
	var mid: String = String(r.get("mushroom_id", ""))
	var prog: float = float(r.get("progress", 0.0))
	var has_mold: bool = String(r.get("mold_id", "")) != ""
	var st: Dictionary = SimTranslator.get_rack_stage(r)
	_stage_id = String(st.get("id", "empty"))

	if has_mold:
		title_label.text = "Raf #" + str(current_rack_id) + " • Küf Uyarısı!"
	elif _stage_id == "empty":
		title_label.text = "Raf #" + str(current_rack_id) + " • Boş (Misel Aşıla)"
	elif _stage_id == "ready_to_fruit":
		var mname_rf: String = String(GameData.mushroom_by_id.get(mid, {}).get("ui", {}).get("name", mid))
		title_label.text = "Raf #" + str(current_rack_id) + " • " + mname_rf + " — Şoklamaya Hazır!"
	elif _stage_id == "harvest_ready":
		var mname_hr: String = String(GameData.mushroom_by_id.get(mid, {}).get("ui", {}).get("name", mid))
		title_label.text = "Raf #" + str(current_rack_id) + " • " + mname_hr + " Hazır!"
	else:
		var mname2: String = String(GameData.mushroom_by_id.get(mid, {}).get("ui", {}).get("name", mid))
		title_label.text = "Raf #" + str(current_rack_id) + " • " + String(st.get("short", "Kuluçka")) + " (%" + str(int(prog)) + ")"
		title_label.tooltip_text = mname2 + ": " + String(st.get("hint", ""))

	plant_btn.text = "Misel Aşıla" if _stage_id == "empty" else "Yeni Aşı"
	plant_btn.disabled = has_mold

	spray_btn.disabled = false
	spray_btn.text = "İklim"

	if has_mold:
		harvest_btn.text = "Hasat Et"
		harvest_btn.disabled = true
	elif _stage_id == "ready_to_fruit":
		harvest_btn.text = "Şokla (Çiz)"
		harvest_btn.theme_type_variation = &"GreenButton"
		harvest_btn.disabled = false
	elif _stage_id == "harvest_ready":
		harvest_btn.text = "Hasat Et"
		harvest_btn.theme_type_variation = &"GreenButton"
		harvest_btn.disabled = false
	else:
		harvest_btn.text = "Hasat Et"
		harvest_btn.disabled = true

	quarantine_btn.text = "Karantina!" if has_mold else "Evre Bilgisi"

func _on_plant_pressed() -> void:
	var anchor := global_position + Vector2(size.x * 0.5, size.y * 0.5)
	close_menu()
	seed_wheel_requested.emit(current_rack_id, anchor)

func _on_climate_pressed() -> void:
	close_menu()
	EventBus.climate_popup_requested.emit()

func _on_harvest_or_fruit_pressed() -> void:
	if _stage_id == "ready_to_fruit":
		GameState.open_rack_for_fruiting(current_rack_id)
		close_menu()
	else:
		GameState.harvest_rack(current_rack_id)
		close_menu()

func _on_quarantine_pressed() -> void:
	GameState.quarantine_rack(current_rack_id)
	_refresh_buttons()
