extends Control

const TOTAL_STEPS := 8

const STEP_TEXTS := [
	"Balkonda ilk poşet hazır. Raflar’a dokun.",
	"İlk rafı aç ve Şokla (Çiz) seçeneğini kullan.",
	"İkinci rafta Aşıla’ya dokun ve bir tür seç.",
	"Raflar’daki İklim düğmesinden odayı kontrol et.",
	"Şapkalar büyüyünce Raflar’dan Hasat Et’i seç.",
	"Pazar’ı aç. Sude ilk sepeti satsın.",
	"İstediğin zaman atölyeye dön. Satışları görmek için Sude’yi izle.",
	"Atölye’yi açıp Kiralık Konteyner için gerekenlere bak.",
]

const STAGE_TIPS := {
	2: "Kiralık Konteyner’de dört rafın var. Raflar ile hepsini birlikte yönet.",
	3: "Atölye’den şirket kurunca Köyiçi’nde balıkçı ve meyhane kontratları açılır.",
	4: "Ranzalı Sera’da hazır rafları Raflar’dan birlikte hasat edebilirsin.",
	5: "İzole Odalar’da Raflar’ı açıp istediğin bölümü seç.",
	6: "Biyoteknoloji Üssü’nde biyoreaktörü laboratuvara kur.",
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
var _is_world_map: bool = false
var _last_modal_open: bool = false

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	skip_btn.pressed.connect(_on_skip_pressed)
	goal_btn.pressed.connect(_on_goal_pressed)
	goal_hide_btn.pressed.connect(_on_goal_hide_pressed)

	_connect_signals()
	_sync_step_state()
	call_deferred("refresh")

func _connect_signals() -> void:
	EventBus.sude_tour_progress.connect(func(_done, _total, _tl, _shop):
		if GameState.sude_research: return
		if _get_step() == 6:
			_advance_to(7)
	)
	EventBus.partner_place_changed.connect(func(_id,_place): refresh())
	EventBus.inventory_changed.connect(refresh)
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
	EventBus.lesson_action.connect(_on_action)
	if EventBus.has_signal("facility_upgraded"):
		EventBus.facility_upgraded.connect(_on_facility_upgraded)
	if EventBus.has_signal("reputation_changed"):
		EventBus.reputation_changed.connect(_on_state_changed_int)
	if EventBus.has_signal("guide_step_changed"):
		EventBus.guide_step_changed.connect(_on_guide_step_changed)
	if EventBus.has_signal("room_changed"):
		EventBus.room_changed.connect(_on_room_changed)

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
	if not is_inside_tree(): return
	var step := _get_step()
	var dismissed := bool(GameState.guide_dismissed)
	var modal_open := _is_parent_modal_open()
	_last_modal_open = modal_open

	if GameState.ledger.closed() or (GameState.ledger.low() and GameState.sales_ready()):
		card.visible = false
		pointer_arrow.hide()
		_refresh_goal_pill(dismissed, modal_open)
		visible = goal_pill.visible
		return

	if _active_stage_tip_lv > 0 and not dismissed:
		card.visible = not modal_open and not _is_world_map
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
		step_badge.text = ["İlk ekim","İlk hasat","İlk satış","Atölyeni büyüt"][0 if step < 3 else (1 if step < 5 else (2 if step < 7 else 3))]
		body_label.text = STEP_TEXTS[step]
		if step == 4:
			var rid := _find_harvest_or_furthest_rack_id()
			var rack: Dictionary = GameState.racks[rid - 1]
			if str(rack.get("mold_id","")) != "":
				body_label.text = "Raf #%d sorunlu. Raflar’dan Karantina’yı seç." % rid
			elif float(rack.progress) >= 100.0:
				body_label.text = "Raf #%d hazır. Raflar’dan Hasat Et’i seç." % rid
			elif str(rack.mushroom_id) == "":
				body_label.text = "Boş rafa misel aşılayarak yeni bir poşet başlat."
			elif not bool(rack.fruiting_opened) and float(rack.progress) >= 55:
				body_label.text = "Raf #%d büyümeye hazır. Şokla (Çiz) ile poşeti aç." % rid
		elif step == 5 and _get_inventory_total() < 0.05:
			body_label.text = "Depo boş. Raflar’dan yeni bir hasat topla."
		elif step == 6 and not _is_world_map:
			body_label.text = "Sude yolda. İlk ödeme dükkâna vardığında gelecek."
		elif step == 7 and _is_world_map:
			body_label.text = "İlk ödeme geldi. Atölye’ye dönüp yeni tesise göz at."
		goal_pill.visible = false
	else:
		card.visible = false
		_has_target = false
		_frame_visible = false
		pointer_arrow.visible = false
		_refresh_goal_pill(dismissed, modal_open)
	visible = card.visible or goal_pill.visible
	if card.visible:
		_position_card_default(get_viewport_rect().size)

func _refresh_goal_pill(dismissed: bool, modal_open: bool) -> void:
	goal_pill.visible = false
	if modal_open or _is_world_map:
		return
	var ledger := GameState.ledger
	if ledger.closed():
		goal_btn.text = "Üretim durdu • Kasayı aç"
	elif dismissed:
		return
	elif ledger.low():
		if GameState.sales_ready() and _get_inventory_total() > 0.05 and GameState.partner_is_inside("sude"):
			goal_btn.text = "Stok var • Satış yap"
		elif not GameState.partner_is_inside("sude"):
			goal_btn.text = "Sude yolda • İzle"
		elif ledger.loan == 0:
			goal_btn.text = "Kasa sıkıştı • Rıfkı’yı ara"
		else:
			goal_btn.text = "Kasayı kontrol et"
	elif GameState.story.needs_help():
		goal_btn.text = "Raisa’dan poşet iste"
	else:
		return
	goal_pill.visible = true
	goal_hide_btn.visible = not ledger.closed()
	_position_goal_pill(get_viewport_rect().size)

func _position_goal_pill(vp: Vector2) -> void:
	if not goal_pill.visible:
		return
	var top_y := 60.0 if vp.x < 820.0 else 64.0
	goal_pill.position = Vector2(12.0, top_y)
	var max_w := vp.x - 24.0
	if goal_pill.size.x > max_w:
		goal_pill.size.x = max_w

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
	if GameState.guide_dismissed or _get_step() >= TOTAL_STEPS:
		return
	if GameState.facility_level >= 2:
		_set_step(TOTAL_STEPS)
		return
	if GameState.progression.flags.has("sale"):
		_set_step(7)
	elif GameState.first_harvest_done:
		_set_step(6 if GameState.sude_tour_active else 5)
	else:
		_sync_racks()

func _sync_racks() -> void:
	var racks: Array = GameState.racks
	if racks.size() < 2:
		return
	if _get_step() <= 1 and bool(racks[0].fruiting_opened):
		_advance_to(2)
	if _get_step() == 2 and str(racks[1].mushroom_id) != "":
		_advance_to(3, 150, 0, "İkinci raf doldu! +150 TL")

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
	if GameState.guide_dismissed or next_step <= cur:
		return
	var eligible := next_step > GameState.guide_reward_step
	GameState.guide_reward_step = maxi(GameState.guide_reward_step, next_step)
	_set_step(next_step)
	if not eligible:
		refresh()
		return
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
		GameState.save_game.call_deferred()
	refresh()

func _on_rack_clicked(rack_id: int, _screen_pos: Vector2) -> void:
	if _get_step() == 0 and rack_id == 1:
		_advance_to(1)

func _on_rack_state_updated(_rack_id: int) -> void:
	if _get_step() <= 2:
		_sync_racks()
	if _get_step() <= 4:
		refresh()

func _on_climate_touched() -> void:
	if _get_step() == 3:
		_advance_to(4)

func _on_climate_adjusted(_t: float, _r: float, _a: float) -> void:
	if _get_step() == 3:
		_advance_to(4)

func _on_rack_harvested(_rack_id: int, _m_id: String, _kg: float) -> void:
	if _get_step() <= 4:
		_advance_to(5, 200, 1, "İlk hasat tamam! +200 TL ve +1 İtibar!")

func _on_sude_tour_started(_total_kg: float = 0.0, _expected_tl: int = 0) -> void:
	if GameState.sude_research: return
	if _get_step() == 5:
		_advance_to(6, 250, 2, "Sude yola çıktı! +250 TL ve +2 İtibar!")

func _on_cash_changed(_new_amount: int, delta: int, _world_origin: Vector2) -> void:
	refresh()

func _on_state_changed_int(_val: int) -> void:
	refresh()

func _on_world_view_toggled(is_map: bool) -> void:
	_is_world_map = is_map
	refresh()

func _on_action(id: String) -> void:
	if id == "sale" and _get_step() == 5:
		_advance_to(7, 250, 2, "İlk satış gerçekleşti! +250 TL ve +2 İtibar!")
	elif id == "sale" and _get_step() == 6:
		_advance_to(7)
	elif _get_step() == 7 and id == "workshop_opened":
		_advance_to(8, 400, 2, "Rehber tamamlandı! +400 TL ve +2 İtibar kazandın!")
	else:
		refresh()

func _on_facility_upgraded(new_lv: int) -> void:
	if new_lv >= 2:
		_set_step(TOTAL_STEPS)
	if not GameState.guide_dismissed and new_lv >= 2 and STAGE_TIPS.has(new_lv) and not _shown_stage_tips.has(new_lv):
		_shown_stage_tips[new_lv] = true
		_active_stage_tip_lv = new_lv
	refresh()

func _on_guide_step_changed(_step: int) -> void:
	refresh()

func _on_room_changed(_rid: String) -> void:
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
	if GameState.ledger.closed():
		EventBus.cashbook_requested.emit(false)
	elif GameState.ledger.low():
		if GameState.sales_ready() and _get_inventory_total() > 0.05 and GameState.partner_is_inside("sude"):
			EventBus.drawer_requested.emit("market")
		elif not GameState.partner_is_inside("sude"):
			EventBus.follow_sude_requested.emit()
		else:
			EventBus.cashbook_requested.emit(GameState.ledger.loan == 0)
	else:
		EventBus.cashbook_requested.emit(false)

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
	if p != null and p.is_node_ready():
		if p.has_method("has_active_modal") and bool(p.has_active_modal()):
			return true
		if "_active_room_id" in p and str(p.get("_active_room_id")) != "fruiting_room":
			return true
	var root := get_tree().current_scene
	if root != null:
		var nudge := root.find_child("CloudBackupNudgeModal", true, false)
		if nudge != null and "visible" in nudge and bool(nudge.get("visible")):
			return true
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
			return _get_rack_screen_rect(1)
		2:
			return _get_rack_screen_rect(2)
		3:
			return _get_rack_screen_rect(1)
		4:
			var harvest_id := _find_harvest_or_furthest_rack_id()
			return _get_rack_screen_rect(harvest_id)
		5:
			return _get_control_rect(_find_dock_btn(hud, "MarketBtn", "btn_market", "Pazar"))
		6:
			return Rect2()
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
	var issue := 0
	for i in range(mini(racks.size(),GameState.get_active_rack_count())):
		var r: Dictionary = racks[i]
		if str(r.get("mold_id","")) != "":
			if issue == 0: issue = i + 1
			continue
		if str(r.get("mushroom_id", "")) == "":
			continue
		var prog := float(r.get("progress", 0.0))
		if prog >= 100.0:
			return i + 1
		if prog > best_prog:
			best_prog = prog
			best_id = i + 1
	return issue if issue > 0 else best_id

func _get_control_rect(node: Node) -> Rect2:
	if node is Control and node.is_visible_in_tree():
		return (node as Control).get_global_rect()
	return Rect2()

func _get_rack_screen_rect(_rack_id: int) -> Rect2:
	return _get_control_rect(get_parent().find_child("RacksFloatBtn",true,false))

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
	var body_w := clampf(cw - 134.0, 180.0, 260.0)
	body_label.custom_minimum_size = Vector2(body_w, 0)
	card.custom_minimum_size = Vector2(cw, 0)
	card.size = Vector2(cw, 0)
	card.reset_size()
	card.size.y = clampf(card.get_combined_minimum_size().y, 76.0, 196.0)
	var base_y := 64.0 if vp.x < 820.0 else 68.0
	if vp.x < 820.0 and arrow_below and pointer_arrow.visible:
		base_y += 54.0
	var card_x := 14.0 if vp.x >= 820.0 else maxf(12.0, (vp.x - cw) * 0.5)
	card.position = Vector2(card_x, base_y)
