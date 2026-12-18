extends Control

signal seed_wheel_requested(rack_id: int, screen_pos: Vector2)

@onready var main_vbox: VBoxContainer = $MainVBox
@onready var header_pill: PanelContainer = $MainVBox/HeaderPill
@onready var title_label: Label = $MainVBox/HeaderPill/HBox/TitleLabel
@onready var close_btn: Button = $MainVBox/HeaderPill/HBox/CloseBtn
@onready var plant_btn: Button = $MainVBox/ArcContainer/TopActions/PlantBtn
@onready var spray_btn: Button = $MainVBox/ArcContainer/TopActions/SprayBtn
@onready var harvest_btn: Button = $MainVBox/ArcContainer/TopActions/HarvestBtn
@onready var quarantine_btn: Button = $MainVBox/ArcContainer/BottomActions/QuarantineBtn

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

	visible = true
	_apply_layout_and_clamp(screen_pos)

	if _tween and _tween.is_valid():
		_tween.kill()
	scale = Vector2(0.25, 0.25)
	_tween = create_tween()
	_tween.set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tween.tween_property(self, "scale", Vector2.ONE, 0.22)

	call_deferred("_sync_layout_and_clamp", screen_pos)

	if InputHelper.is_gamepad():
		if not harvest_btn.disabled:
			harvest_btn.grab_focus()
		elif not plant_btn.disabled:
			plant_btn.grab_focus()
		else:
			spray_btn.grab_focus()

func _apply_layout_and_clamp(screen_pos: Vector2) -> void:
	var vp_size: Vector2 = get_viewport_rect().size
	var target_w: float = clampf(vp_size.x - 24.0, 320.0, 460.0)
	title_label.custom_minimum_size = Vector2(maxf(180.0, target_w - 96.0), 0.0)
	main_vbox.position = Vector2.ZERO
	main_vbox.size = Vector2(target_w, 0.0)
	var min_sz: Vector2 = main_vbox.get_combined_minimum_size()
	var menu_h: float = maxf(min_sz.y, 180.0)
	custom_minimum_size = Vector2(target_w, 0.0)
	size = Vector2(target_w, menu_h)
	main_vbox.size = Vector2(target_w, menu_h)

	var top_margin: float = 112.0 if vp_size.x < 820.0 else 72.0
	var bottom_margin: float = 92.0
	var target_pos: Vector2 = screen_pos - Vector2(size.x * 0.5, size.y + 18.0)
	target_pos.x = clampf(target_pos.x, 12.0, maxf(12.0, vp_size.x - size.x - 12.0))
	target_pos.y = clampf(target_pos.y, top_margin, maxf(top_margin, vp_size.y - size.y - bottom_margin))

	var guide := get_parent().get_node_or_null("OnboardingGuide") as Control
	if guide != null and guide.visible:
		var card := guide.get_node_or_null("Card") as Control
		if card != null and card.visible:
			var cr := card.get_global_rect()
			if Rect2(target_pos, size).intersects(cr):
				if vp_size.x < 820.0:
					target_pos.y = clampf(maxf(target_pos.y, cr.end.y + 8.0), top_margin, maxf(top_margin, vp_size.y - size.y - bottom_margin))
				else:
					target_pos.x = clampf(maxf(target_pos.x, cr.end.x + 10.0), 12.0, maxf(12.0, vp_size.x - size.x - 12.0))

	position = target_pos
	pivot_offset = Vector2(size.x * 0.5, size.y)

func _sync_layout_and_clamp(screen_pos: Vector2) -> void:
	if not visible:
		return
	_apply_layout_and_clamp(screen_pos)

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

	var is_empty: bool = (_stage_id == "empty") and (mid == "")
	plant_btn.text = "Misel Aşıla" if is_empty else "Dolu"
	plant_btn.disabled = has_mold or (not is_empty)
	plant_btn.tooltip_text = "" if (is_empty and not has_mold) else "Raf doluyken yeni aşı yapılamaz — önce hasat et"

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
