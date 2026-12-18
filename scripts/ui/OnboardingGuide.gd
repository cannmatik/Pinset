extends Control

const TOTAL_STEPS := 8

const STEP_TEXTS := [
	"Hoş geldin! Balkondaki Raf #1 kuluçkasını tamamladı — üstüne tıkla ve menüyü aç!",
	"Harika! Şimdi yeşil 'Şokla (Çiz)' butonuna bas; poşete hava girince mantarlar pinlemeye başlar.",
	"Raf #1 büyürken boş durma! Boş Raf #2'ye tıkla ve 'Misel Aşıla' ile yeni poşet yerleştir (+150 TL ödül).",
	"Şimdi üstteki iklim ikonuna tıkla; sıcaklık, nem ve taze havayı dengede tut ki verim artsın!",
	"Raf #1 neredeyse hazır! 'HASAT!' çıkınca topla (+200 TL ve +1 İtibar).",
	"Alttan 'Pazar'ı aç ve 'Sude'yi Tura Gönder' ile ilk satışını (+%25 kârla) başlat (+250 TL, +2 İtibar)!",
	"Şimdi 'Beşiktaş Haritası'nı aç! Sude'nin dükkan dükkan satış turunu izle ve komşu bölgeleri gör.",
	"Son adım: 'Atölye' sekmesini aç ve Sv.2 Konteyner'e geçiş koşullarını incele (+400 TL, +2 İtibar)!",
]

const STAGE_TIPS := {
	2: "Sv.2 Konteyner açıldı! İkinci rafı da büyütüp iklimi dengede tut; yeni Beşiktaş durakları seni bekliyor.",
	3: "Sv.3 Küçük Dükkan'a geçtin! Özel mantar türleri artık daha kârlı; Sude'nin turunu sıklaştır.",
	4: "Sv.4 Bodrum Katı açıldı! Daha çok rafı aynı anda yönet, iklim dengesiyle hasat kaliteni zirveye taşı.",
	5: "Sv.5 Müstakil Ev Atölyesi! Yüksek itibarlı türlerle Beşiktaş'ın gözdesi olmaya hazırsın.",
	6: "Sv.6 Büyük Çiftlik! Tüm Beşiktaş'a taze mantar ulaştıran usta bir yetiştiricisin. Keyfini çıkar!",
}

@onready var card: PanelContainer = $Card
@onready var step_badge: Label = $Card/HBox/VBox/StepBadge
@onready var body_label: Label = $Card/HBox/VBox/BodyCard/BodyLabel
@onready var skip_btn: Button = $Card/HBox/SkipBtn
@onready var pointer_layer: Control = $PointerLayer
@onready var pointer_arrow: TextureRect = $PointerLayer/PointerArrow
@onready var goal_pill: PanelContainer = $GoalPill
@onready var goal_btn: Button = $GoalPill/HBox/GoalBtn
@onready var goal_hide_btn: Button = $GoalPill/HBox/GoalHideBtn

var _pulse_time: float = 0.0
var _target_rect: Rect2 = Rect2()
var _has_target: bool = false
var _frame_visible: bool = false
var _active_stage_tip_lv: int = 0
var _shown_stage_tips: Dictionary = {}
var _last_inventory_total: float = 0.0
var _is_world_map: bool = false
var _last_modal_open: bool = false

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	skip_btn.pressed.connect(_on_skip_pressed)
	goal_btn.pressed.connect(_on_goal_pressed)
	goal_hide_btn.pressed.connect(_on_goal_hide_pressed)

	_last_inventory_total = _get_inventory_total()
	_connect_signals()
	_sync_step_state()
	call_deferred("refresh")

func _connect_signals() -> void:
	if EventBus.has_signal("rack_clicked"):
		EventBus.rack_clicked.connect(_on_rack_clicked)
	if EventBus.has_signal("rack_state_updated"):
		EventBus.rack_state_updated.connect(_on_rack_state_updated)
	if EventBus.has_signal("climate_controls_requested"):
		EventBus.climate_controls_requested.connect(_on_climate_touched)
	if EventBus.has_signal("climate_adjusted"):
		EventBus.climate_adjusted.connect(_on_climate_adjusted)
	if EventBus.has_signal("rack_harvested"):
		EventBus.rack_harvested.connect(_on_rack_harvested)
	if EventBus.has_signal("sude_tour_started"):
		EventBus.sude_tour_started.connect(_on_sude_tour_started)
	if EventBus.has_signal("cash_changed"):
		EventBus.cash_changed.connect(_on_cash_changed)
	if EventBus.has_signal("world_view_toggled"):
		EventBus.world_view_toggled.connect(_on_world_view_toggled)
	if EventBus.has_signal("drawer_requested"):
		EventBus.drawer_requested.connect(_on_drawer_requested)
	if EventBus.has_signal("facility_upgraded"):
		EventBus.facility_upgraded.connect(_on_facility_upgraded)
	if EventBus.has_signal("reputation_changed"):
		EventBus.reputation_changed.connect(_on_state_changed_int)
	if EventBus.has_signal("guide_step_changed"):
		EventBus.guide_step_changed.connect(_on_guide_step_changed)

func _process(delta: float) -> void:
	_pulse_time += delta
	var modal_now := _is_parent_modal_open()
	if modal_now != _last_modal_open:
		_last_modal_open = modal_now
		refresh()
	_update_target_and_layout()
	if _frame_visible:
		pointer_layer.queue_redraw()

func _draw() -> void:
	pass

func refresh() -> void:
	var step := _get_step()
	var dismissed := bool(GameState.guide_dismissed)
	var modal_open := _is_parent_modal_open()
	_last_modal_open = modal_open

	if _active_stage_tip_lv > 0:
		card.visible = not modal_open
		step_badge.text = "Tebrikler! Sv.%d" % _active_stage_tip_lv
		body_label.text = str(STAGE_TIPS.get(_active_stage_tip_lv, "Yeni tesis seviyesi açıldı!"))
		goal_pill.visible = false
		_has_target = false
		_frame_visible = false
		pointer_arrow.visible = false
		visible = card.visible
		return

	if not dismissed and step < TOTAL_STEPS:
		card.visible = not modal_open and not _is_world_map
		step_badge.text = "Rehber %d/%d" % [step + 1, TOTAL_STEPS]
		body_label.text = STEP_TEXTS[clampi(step, 0, TOTAL_STEPS - 1)]
		goal_pill.visible = false
	else:
		card.visible = false
		_has_target = false
		_frame_visible = false
		pointer_arrow.visible = false
		_refresh_goal_pill(dismissed, modal_open)
	visible = card.visible or goal_pill.visible

func _refresh_goal_pill(dismissed: bool, modal_open: bool) -> void:
	var lv := int(GameState.facility_level)
	if dismissed or modal_open or _is_world_map or lv >= 6:
		goal_pill.visible = false
		return
	var next_lv := lv + 1
	var req_text := "Hedef Sv.%d" % next_lv
	if GameState.has_method("get_facility_upgrade_requirements"):
		var req: Dictionary = GameState.get_facility_upgrade_requirements(next_lv)
		var name_str := str(req.get("name", "Tesis"))
		var cost := int(req.get("cost", 0))
		var cash_now := int(GameState.cash)
		var rep_now := int(GameState.reputation)
		var rep_req := _extract_rep_req(req)
		if rep_req > 0:
			req_text = "Hedef Sv.%d %s • %s/%s TL • ★ %d/%d" % [
				next_lv, name_str, _fmt_num(cash_now), _fmt_num(cost), rep_now, rep_req
			]
		else:
			req_text = "Hedef Sv.%d %s • %s/%s TL" % [
				next_lv, name_str, _fmt_num(cash_now), _fmt_num(cost)
			]
	goal_btn.text = req_text
	goal_pill.visible = true
	_position_goal_pill(get_viewport_rect().size)

func _position_goal_pill(vp: Vector2) -> void:
	if not goal_pill.visible:
		return
	var top_y := 60.0 if vp.x < 820.0 else 64.0
	goal_pill.position = Vector2(12.0, top_y)
	var max_w := vp.x - 24.0
	if goal_pill.size.x > max_w:
		goal_pill.size.x = max_w

func _extract_rep_req(req: Dictionary) -> int:
	var checks: Array = req.get("checks", [])
	for ch in checks:
		if typeof(ch) == TYPE_DICTIONARY and str(ch.get("id", "")) == "reputation":
			var lbl := str(ch.get("label", ""))
			var digits := ""
			for i in range(lbl.length()):
				var c := lbl[i]
				if c >= "0" and c <= "9":
					digits += c
				elif digits != "":
					break
			if digits != "":
				return int(digits)
	return 0

func _fmt_num(val: int) -> String:
	var s := str(abs(val))
	var out := ""
	var cnt := 0
	for i in range(s.length() - 1, -1, -1):
		if cnt > 0 and cnt % 3 == 0:
			out = "." + out
		out = s[i] + out
		cnt += 1
	return ("-" + out) if val < 0 else out

func _sync_step_state() -> void:
	var step := _get_step()
	if step >= TOTAL_STEPS or bool(GameState.guide_dismissed):
		return
	var racks: Array = GameState.racks
	if step == 1 and racks.size() > 0 and bool(racks[0].get("fruiting_opened", false)):
		_advance_to(2)
	elif step == 2 and racks.size() > 1 and str(racks[1].get("mushroom_id", "")) != "":
		_advance_to(3, 150, 0, "Harika! İlk adımı attın: +150 TL ödül!")

func _get_step() -> int:
	return clampi(int(GameState.guide_step), 0, TOTAL_STEPS)

func _set_step(step: int) -> void:
	var clamped := clampi(step, 0, TOTAL_STEPS)
	if GameState.has_method("set_guide_step"):
		GameState.set_guide_step(clamped)
	else:
		GameState.guide_step = clamped
		if EventBus.has_signal("guide_step_changed"):
			EventBus.guide_step_changed.emit(clamped)

func _advance_to(next_step: int, bonus_cash: int = 0, bonus_rep: int = 0, toast_msg: String = "") -> void:
	var cur := _get_step()
	if next_step <= cur:
		return
	_set_step(next_step)
	if bonus_cash > 0:
		if GameState.has_method("add_money"):
			GameState.add_money(bonus_cash, "Rehber Ödülü")
		else:
			GameState.cash += bonus_cash
			if EventBus.has_signal("cash_changed"):
				EventBus.cash_changed.emit(GameState.cash, bonus_cash, Vector2.ZERO)
	if bonus_rep > 0:
		GameState.reputation += bonus_rep
		if EventBus.has_signal("reputation_changed"):
			EventBus.reputation_changed.emit(GameState.reputation)
	if toast_msg != "" and EventBus.has_signal("toast_requested"):
		EventBus.toast_requested.emit(toast_msg, "good")
	if GameState.has_method("save_game"):
		GameState.save_game()
	refresh()

func _on_rack_clicked(rack_id: int, _screen_pos: Vector2) -> void:
	if _get_step() == 0 and rack_id == 1:
		_advance_to(1)

func _on_rack_state_updated(_rack_id: int) -> void:
	var step := _get_step()
	var racks: Array = GameState.racks
	if step == 1 and racks.size() > 0 and bool(racks[0].get("fruiting_opened", false)):
		_advance_to(2)
	elif step == 2 and racks.size() > 1 and str(racks[1].get("mushroom_id", "")) != "":
		_advance_to(3, 150, 0, "Yeni misel aşılandı! +150 TL ödül kazandın.")
	var inv_now := _get_inventory_total()
	if step == 4 and inv_now > _last_inventory_total:
		_advance_to(5, 200, 1, "İlk hasat tamam! +200 TL ve +1 İtibar!")
	_last_inventory_total = inv_now
	refresh()

func _on_climate_touched() -> void:
	if _get_step() == 3:
		_advance_to(4)

func _on_climate_adjusted(_t: float, _r: float, _a: float) -> void:
	if _get_step() == 3:
		_advance_to(4)

func _on_rack_harvested(_rack_id: int, _m_id: String, _kg: float) -> void:
	_last_inventory_total = _get_inventory_total()
	if _get_step() == 4:
		_advance_to(5, 200, 1, "İlk hasat tamam! +200 TL ve +1 İtibar!")

func _on_sude_tour_started(_total_kg: float = 0.0, _expected_tl: int = 0) -> void:
	if _get_step() == 5:
		_advance_to(6, 250, 2, "Sude yola çıktı! +250 TL ve +2 İtibar!")

func _on_cash_changed(_new_amount: int, delta: int, _world_origin: Vector2) -> void:
	var inv_now := _get_inventory_total()
	if _get_step() == 5 and delta > 0 and inv_now < _last_inventory_total:
		_advance_to(6, 250, 2, "İlk satış gerçekleşti! +250 TL ve +2 İtibar!")
	_last_inventory_total = inv_now
	refresh()

func _on_state_changed_int(_val: int) -> void:
	refresh()

func _on_world_view_toggled(is_map: bool) -> void:
	_is_world_map = is_map
	if _get_step() == 6 and is_map:
		_advance_to(7)
	else:
		refresh()

func _on_drawer_requested(drawer_id: String) -> void:
	if _get_step() == 7 and drawer_id == "workshop":
		_advance_to(8, 400, 2, "Rehber tamamlandı! +400 TL ve +2 İtibar kazandın!")
	else:
		refresh()

func _on_facility_upgraded(new_lv: int) -> void:
	if new_lv >= 2 and STAGE_TIPS.has(new_lv) and not _shown_stage_tips.has(new_lv):
		_shown_stage_tips[new_lv] = true
		_active_stage_tip_lv = new_lv
	refresh()

func _on_guide_step_changed(_step: int) -> void:
	refresh()

func _on_skip_pressed() -> void:
	if _active_stage_tip_lv > 0:
		_active_stage_tip_lv = 0
		refresh()
		return
	GameState.guide_dismissed = true
	if GameState.has_method("save_game"):
		GameState.save_game()
	refresh()

func _on_goal_pressed() -> void:
	if EventBus.has_signal("drawer_requested"):
		EventBus.drawer_requested.emit("workshop")

func _on_goal_hide_pressed() -> void:
	GameState.guide_dismissed = true
	if GameState.has_method("save_game"):
		GameState.save_game()
	refresh()

func show_stage_tip(lv: int) -> void:
	if STAGE_TIPS.has(lv):
		_active_stage_tip_lv = lv
		refresh()

func _get_inventory_total() -> float:
	var total := 0.0
	if typeof(GameState.inventory_kg) == TYPE_DICTIONARY:
		for v in GameState.inventory_kg.values():
			total += float(v)
	return total

func _is_parent_modal_open() -> bool:
	var p := get_parent()
	if p != null and p.is_node_ready() and p.has_method("has_active_modal"):
		return bool(p.has_active_modal())
	return false

func _update_target_and_layout() -> void:
	var vp := get_viewport_rect().size
	var step := _get_step()
	var modal_open := _is_parent_modal_open()
	var hide_guide := _active_stage_tip_lv > 0 or bool(GameState.guide_dismissed) or step >= TOTAL_STEPS or modal_open or _is_world_map
	if hide_guide:
		_has_target = false
		_frame_visible = false
		pointer_arrow.visible = false
		_position_card_default(vp)
		_position_goal_pill(vp)
		return

	_target_rect = _resolve_step_target_rect(step)
	_has_target = _target_rect.size.x > 4.0 and _target_rect.size.y > 4.0
	_layout_pointer(vp)

func _resolve_step_target_rect(step: int) -> Rect2:
	var hud := get_parent()
	if hud == null:
		return Rect2()
	match step:
		0:
			return _get_rack_screen_rect(1)
		1:
			return Rect2()
		2:
			return _get_rack_screen_rect(2)
		3:
			return _get_control_rect(hud.find_child("ComfortPill", true, false))
		4:
			var harvest_id := _find_harvest_or_furthest_rack_id()
			return _get_rack_screen_rect(harvest_id)
		5:
			return _get_control_rect(_find_dock_btn(hud, "MarketBtn", "btn_market", "Pazar"))
		6:
			var map_btn := hud.find_child("MapFloatBtn", true, false)
			if map_btn is Control and map_btn.is_visible_in_tree():
				return _get_control_rect(map_btn)
			return _get_control_rect(hud.find_child("SceneSwitchBtn", true, false))
		7:
			return _get_control_rect(_find_dock_btn(hud, "WorkshopBtn", "btn_workshop", "Atölye"))
	return Rect2()

func _find_dock_btn(hud: Node, primary_name: String, alt_name: String, label_text: String) -> Node:
	var n := hud.find_child(primary_name, true, false)
	if n != null:
		return n
	n = hud.find_child(alt_name, true, false)
	if n != null:
		return n
	var dock := hud.find_child("BottomDock", true, false)
	if dock != null:
		for child in dock.find_children("*", "Button", true, false):
			if child is Button and label_text in child.text:
				return child
	return null

func _find_harvest_or_furthest_rack_id() -> int:
	var racks: Array = GameState.racks
	var best_id := 1
	var best_prog := -1.0
	for i in range(racks.size()):
		var r: Dictionary = racks[i]
		if str(r.get("mushroom_id", "")) == "":
			continue
		var prog := float(r.get("progress", 0.0))
		if prog >= 1.0:
			return i + 1
		if prog > best_prog:
			best_prog = prog
			best_id = i + 1
	return best_id

func _get_control_rect(node: Node) -> Rect2:
	if node is Control and node.is_visible_in_tree():
		return (node as Control).get_global_rect()
	return Rect2()

func _get_rack_screen_rect(rack_id: int) -> Rect2:
	var root := get_tree().current_scene
	if root == null:
		return Rect2()
	for node in root.find_children("*", "Node2D", true, false):
		if "rack_id" in node and int(node.get("rack_id")) == rack_id:
			var xform: Transform2D = node.get_viewport().get_canvas_transform()
			var screen_pos: Vector2 = xform * (node as Node2D).global_position
			return Rect2(screen_pos - Vector2(46.0, 56.0), Vector2(92.0, 96.0))
	return Rect2()

func _layout_pointer(vp: Vector2) -> void:
	var radial := get_parent().find_child("RadialRackMenu", true, false)
	if radial is Control and radial.visible:
		pointer_arrow.visible = false
		_frame_visible = false
		_position_card_default(vp)
		return

	if not _has_target:
		pointer_arrow.visible = false
		_frame_visible = false
		_position_card_default(vp)
		return

	_frame_visible = true
	pointer_arrow.visible = true
	var arrow_sz := pointer_arrow.size
	if arrow_sz.x <= 1.0:
		arrow_sz = Vector2(24.0, 24.0)
	pointer_arrow.pivot_offset = arrow_sz * 0.5
	var bounce_px := sin(_pulse_time * 5.0) * 5.0
	var r := _target_rect
	var below := r.position.y < 140.0 and (r.end.y + arrow_sz.y + 16.0) < vp.y
	if below:
		pointer_arrow.rotation_degrees = 180.0
		pointer_arrow.position = Vector2(
			clampf(r.get_center().x - arrow_sz.x * 0.5, 8.0, vp.x - arrow_sz.x - 8.0),
			r.end.y + 8.0 + bounce_px
		)
	else:
		pointer_arrow.rotation_degrees = 0.0
		pointer_arrow.position = Vector2(
			clampf(r.get_center().x - arrow_sz.x * 0.5, 8.0, vp.x - arrow_sz.x - 8.0),
			maxf(8.0, r.position.y - arrow_sz.y - 8.0 - bounce_px)
		)

	_position_card_default(vp, below)

func _position_card_default(vp: Vector2, arrow_below: bool = false) -> void:
	if not card.visible:
		return
	var cw := minf(480.0, vp.x - 24.0)
	card.custom_minimum_size.x = cw
	card.size.x = cw
	var base_y := 64.0 if vp.x < 820.0 else 72.0
	if vp.x < 820.0 and arrow_below and pointer_arrow.visible:
		base_y += 54.0
	card.position = Vector2(maxf(12.0, (vp.x - cw) * 0.5), base_y)
