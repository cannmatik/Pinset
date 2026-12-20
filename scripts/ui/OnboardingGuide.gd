extends Control

const TOTAL_STEPS := 8

const TEX_CLOSE := preload("res://assets/ui/icons/icon_close_x.png")
const TEX_STAR := preload("res://assets/ui/icons/icon_star_rep.png")
const STEP_TEXTS := [
	"Balkondaki ilk poşet hazır. Raflar’a dokun.",
	"İlk poşeti çizip büyümeye aç.",
	"Şimdi ikinci rafı miselle aşıla.",
	"Odanın ısı ve nemini kontrol et.",
	"Mantarlar büyüyor. Hazır olunca topla.",
	"Pazar’dan ilk hasadını sat.",
	"Satışları görmek için Sude’yi izle.",
	"Atölye’de Kiralık Konteyner hedefine bak.",
]

@onready var card: PanelContainer = $Card
@onready var step_badge: Label = $Card/HBox/VBox/StepBadge
@onready var body_label: Label = $Card/HBox/VBox/BodyCard/BodyLabel
@onready var skip_btn: Button = $Card/HBox/SkipBtn
@onready var pointer_layer: Control = $PointerLayer
@onready var pointer_arrow: TextureRect = $PointerLayer/PointerArrow
@onready var goal_pill: PanelContainer = $GoalPill
@onready var goal_btn: Button = $GoalPill/HBox/GoalBtn
@onready var goal_hide_btn: Button = $GoalPill/HBox/GoalHideBtn

var highlight := preload("res://scripts/ui/GuideFocus.gd").new()
var _pulse_time: float = 0.0
var _target_rect: Rect2 = Rect2()
var _has_target: bool = false
var _frame_visible: bool = false
var _shown_day := 0
var _is_world_map: bool = false
var _last_modal_open: bool = false
var _goal_collapsed: bool = false
var _pending_map_return: bool = false
var _pending_map_return_tl: int = 0
var _pending_map_return_research: bool = false
var _was_sude_tour_active: bool = false

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(highlight)
	move_child(highlight,0)
	_was_sude_tour_active = bool(GameState.sude_tour_active)
	skip_btn.pressed.connect(_on_skip_pressed)
	goal_btn.pressed.connect(_on_goal_pressed)
	goal_hide_btn.pressed.connect(func():
		_goal_collapsed = not _goal_collapsed
		refresh())
	goal_btn.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	goal_btn.custom_minimum_size = Vector2(0,52)
	goal_meter.theme_type_variation = &"GreenProgressBar"
	goal_meter.show_percentage = false
	goal_meter.mouse_filter = Control.MOUSE_FILTER_IGNORE
	goal_btn.add_child(goal_meter)
	goal_meter.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	goal_meter.offset_top = -6
	EventBus.district_unlocked.connect(func(_id): refresh())
	EventBus.company_founded_changed.connect(func(_yes): refresh())
	EventBus.progression_changed.connect(refresh)
	EventBus.day_progressed.connect(func(day,_season,_ratio):
		if day!=_shown_day:
			_shown_day = day
			refresh())

	_connect_signals()
	_sync_step_state()
	call_deferred("refresh")

func _connect_signals() -> void:
	EventBus.partner_place_changed.connect(func(id,_place):
		if id == "sude": _check_sude_return()
		refresh())
	EventBus.inventory_changed.connect(refresh)
	if EventBus.has_signal("sude_tour_progress"):
		EventBus.sude_tour_progress.connect(func(_d,_t,_tl,_s):
			if _is_world_map: refresh())
	if EventBus.has_signal("sude_tour_finished"):
		EventBus.sude_tour_finished.connect(_on_sude_tour_finished)
	if EventBus.has_signal("rack_clicked"):
		EventBus.rack_clicked.connect(_on_rack_clicked)
	if EventBus.has_signal("rack_state_updated"):
		EventBus.rack_state_updated.connect(_on_rack_state_updated)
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
	_check_sude_return()
	var modal_now := _is_parent_modal_open()
	if modal_now != _last_modal_open:
		_last_modal_open = modal_now
		refresh()
	_update_target_and_layout()
	if _frame_visible and card.visible:
		highlight.show_targets([_target_rect],card.get_global_rect(),0.43)
	else:
		highlight.show_targets([],Rect2(),0.0)

func refresh() -> void:
	if not is_inside_tree(): return
	var step := _get_step()
	var dismissed := bool(GameState.guide_dismissed)
	var modal_open := _is_parent_modal_open()
	_last_modal_open = modal_open

	if GameState.ledger.closed() or (not GameState.climate_lesson_due() and GameState.ledger.low() and GameState.sales_ready()):
		card.visible = false
		pointer_arrow.hide()
		_refresh_goal_pill(dismissed, modal_open)
		visible = goal_pill.visible
		return

	if _is_world_map:
		card.visible = false
		_has_target = false
		_frame_visible = false
		pointer_arrow.visible = false
		_refresh_goal_pill(dismissed, modal_open)
		visible = goal_pill.visible
		return

	if not dismissed and step < 7:
		card.visible = not modal_open and not _is_world_map
		step_badge.text = ["İlk ekim","İlk hasat","İlk satış","Atölyeni büyüt"][0 if step < 3 else (1 if step < 5 else (2 if step < 7 else 3))]
		body_label.text = STEP_TEXTS[step]
		if step == 3:
			step_badge.text = "İklim"
			body_label.text = "Süre durdu. Raflar’dan İklim’i aç. Isı, nem ve havaya birlikte bakalım."
		elif _needs_depot():
			body_label.text = "Hasat depoda. Depo’ya dokun, ne kadar ürünün var bakalım."
		elif step == 4:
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
			elif GameState.game_speed > 0.0 and GameState.game_speed < 1.5:
				body_label.text = "Mantarlar büyüyor. Hızlandırmak için 2x/3x’e dokun."
		elif step == 5 and _get_inventory_total() < 0.05:
			body_label.text = "Depo boş. Raflar’dan yeni bir hasat topla."
		elif step == 6 and not _is_world_map:
			body_label.text = "Sude yolda. İlk ödeme dükkâna vardığında gelecek." if GameState.sude_tour_active else "Pazar’ı aç ve ilk hasadını satmak için Sude’yi gönder."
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

var goal_route := ""
var goal_meter := ProgressBar.new()

func _refresh_goal_pill(_dismissed: bool, modal_open: bool) -> void:
	goal_pill.hide()
	goal_hide_btn.hide()
	if modal_open: return
	if _is_world_map:
		goal_route = ""
		goal_meter.visible = false
		goal_btn.theme_type_variation = &"WoodButton"
		var urgent_return := false
		if _pending_map_return:
			goal_route = "return_workshop"
			goal_btn.theme_type_variation = &"GreenButton"
			urgent_return = true
			if _pending_map_return_research:
				goal_btn.text = "Teklifler hazır! • Atölyeye Dön"
			elif _get_step() == 7 and GameState.facility_level == 1:
				goal_btn.text = "Tebrikler, ilk paranı kazandın! • Atölyeye Dön"
			elif _pending_map_return_tl > 0:
				goal_btn.text = "Sude döndü! (+%s TL) • Atölyeye Dön" % _fmt_num(_pending_map_return_tl)
			else:
				goal_btn.text = "Sude atölyeye döndü! • Atölyeye Dön"
		elif _get_step() == 7:
			goal_route = "return_workshop"
			goal_btn.theme_type_variation = &"GreenButton"
			urgent_return = true
			goal_btn.text = "Tebrikler, ilk paranı kazandın! • Atölyeye Dön"
		elif GameState.sude_tour_active:
			goal_route = "return_workshop"
			var done := int(GameState.sude_tour_stops_done)
			var total := maxi(1, int(GameState.sude_tour_stops_total))
			if GameState.sude_research:
				goal_btn.text = "Sude araştırmada (%d/%d) • Atölyeye Dön" % [done, total]
			else:
				goal_btn.text = "Sude satışta (%d/%d) • İstediğinde Atölyeye Dön" % [done, total]
		elif _workshop_has_pending_rack():
			goal_route = "return_workshop"
			goal_btn.theme_type_variation = &"GreenButton"
			goal_btn.text = "Atölyede raf bekliyor • Atölyeye Dön"
		else:
			return
		if urgent_return:
			_goal_collapsed = false
		goal_pill.show()
		goal_btn.visible = not _goal_collapsed
		goal_hide_btn.visible = not urgent_return
		if _goal_collapsed:
			var min_ct := float(PlatformService.touch_minimum())
			goal_hide_btn.icon = TEX_STAR
			goal_hide_btn.text = "Hedef"
			goal_hide_btn.custom_minimum_size = Vector2(maxf(min_ct, 92.0), min_ct)
			goal_hide_btn.tooltip_text = "Durum çubuğunu göster"
		elif goal_hide_btn.visible:
			var min_et := float(PlatformService.touch_minimum())
			goal_hide_btn.icon = TEX_CLOSE
			goal_hide_btn.text = ""
			goal_hide_btn.custom_minimum_size = Vector2(min_et, min_et)
			goal_hide_btn.tooltip_text = "Hedefi daralt"
		_position_goal_pill(get_viewport_rect().size)
		return
	var ledger := GameState.ledger
	var quote := GameState.facility_quote()
	var next_name := ""
	if not quote.is_empty() and GameState.progression.allows("workshop"):
		next_name = ["","Balkon","Konteyner","Çadır","Sera","İzole Odalar","Biyoteknoloji"][int(quote.level)]
	goal_route = ""
	goal_meter.visible = false
	goal_btn.theme_type_variation = &"WoodButton"
	if ledger.closed():
		goal_route = "cash"
		goal_btn.text = "Üretim durdu • Kasayı aç"
	elif ledger.low() or GameState.story.needs_help():
		var slots := GameState.racks.slice(0,GameState.get_active_rack_count())
		if GameState.sales_ready() and _get_inventory_total()>0.05:
			goal_btn.text = "Stok var • Hızlı satış"
			goal_route = "market"
		elif slots.any(func(slot): return slot.mold_id=="" and slot.progress>=100):
			goal_btn.text = "Hasat hazır • Raflara git"
			goal_route = "racks"
		elif (ledger.move_bags>0 or GameState.prepared_bags>0) and slots.any(func(slot):return slot.mushroom_id=="" and slot.mold_id==""):
			goal_btn.text = "Hazır poşet var • Ekim yap"
			goal_route = "bags"
		elif slots.any(func(slot):return slot.mushroom_id!="" and slot.mold_id==""):
			goal_btn.text = "Ürün büyüyor • Rafları kontrol et"
			goal_route = "racks"
		elif not GameState.partner_is_inside("sude"):
			goal_btn.text = "Sude yolda • İzle"
			goal_route = "follow"
		elif GameState.story.needs_help():
			goal_btn.text = "Raisa’dan ücretsiz poşet iste"
			goal_route = "cash"
		else:
			goal_btn.text = "Giderleri incele • Kasa"
			goal_route = "cash"
	elif not _dismissed and GameState.facility_level == 2 and GameState.progression.allows("workshop"):
		var visited_compost: bool = GameState.progression.flags.has("room_compost_room")
		var visited_packing: bool = GameState.progression.flags.has("room_packing_cold_room")
		var has_eq: bool = GameState.progression.flags.has("installed") or GameState.machine_placements.keys().any(func(id): return id != "hand_sprayer")
		var has_batch: bool = GameState.progression.flags.has("batch") or int(GameState.story.state.own) > 0
		var has_worker: bool = GameState.hired_workers.size() > 0
		var has_koyici: bool = GameState.is_district_unlocked("koyici")
		var done_cnt := int(has_eq) + int(has_batch) + int(has_worker) + int(has_koyici)
		goal_meter.visible = true
		if not visited_compost:
			goal_route = "sv2_rooms"
			goal_btn.text = "Sv.2 Adım 1/6 • Odalar’dan Kompost Odasını incele"
			goal_meter.value = 8.0
		elif not visited_packing:
			goal_route = "sv2_rooms"
			goal_btn.text = "Sv.2 Adım 2/6 • Odalar’dan Soğuk Depo’yu incele"
			goal_meter.value = 18.0
		elif not has_eq:
			goal_route = "sv2_equipment"
			goal_btn.text = "Sv.2 Adım 3/6 • İlk ekipmanı kur"
			goal_meter.value = 32.0
		elif not has_batch:
			goal_route = "sv2_batch"
			goal_btn.text = "Sv.2 Adım 4/6 • İlk kompost partisini hazırla"
			goal_meter.value = 50.0
		elif not has_worker:
			goal_route = "sv2_automation"
			goal_btn.text = "Sv.2 Adım 5/6 • İlk işçiyi al, otomasyonu aç"
			goal_meter.value = 68.0
		elif not has_koyici:
			goal_route = "sv2_koyici"
			goal_btn.text = "Sv.2 Adım 6/6 • Köyiçi’ni aç"
			goal_meter.value = 84.0
		else:
			goal_route = "facility"
			goal_btn.text = "Sv.2 Tamamlandı • Çadır hazır • Taşınmayı incele" if (not quote.is_empty() and quote.ready) else ("Sv.2 • Çadır (Sv.3): %s / %s TL" % [_fmt_num(GameState.cash), _fmt_num(quote.total if not quote.is_empty() else 25000)])
			if not quote.is_empty() and quote.ready:
				goal_btn.theme_type_variation = &"GreenButton"
			goal_meter.value = minf(100.0, 100.0 * GameState.cash / float(maxi(1, quote.total if not quote.is_empty() else 25000)))
		if done_cnt == 4 and not quote.is_empty() and quote.ready:
			var key2 := "announced_3"
			if not GameState.progression.flags.has(key2):
				GameState.progression.record(key2)
				AudioManager.play_sfx("reward")
				GameState.save_game.call_deferred()
	elif GameState.facility_level == 1 and GameState.progression.flags.has("sale") and not quote.is_empty() and not quote.ready:
		var slots1 := GameState.racks.slice(0, GameState.get_active_rack_count())
		var target_label := next_name if next_name != "" else "Konteyner"
		goal_meter.visible = true
		goal_meter.value = minf(100.0, 100.0 * GameState.cash / float(maxi(1, quote.total)))
		if slots1.any(func(slot): return float(slot.progress) >= 100.0 and str(slot.mold_id) == ""):
			goal_route = "racks"
			goal_btn.text = "2. tesis hedefi • Hasat hazır, topla ve sat (%s / %s TL)" % [_fmt_num(GameState.cash), _fmt_num(quote.total)]
		elif slots1.any(func(slot): return not bool(slot.fruiting_opened) and float(slot.progress) >= 55.0 and str(slot.mold_id) == ""):
			goal_route = "racks"
			goal_btn.text = "2. tesis hedefi • Poşeti şokla (çiz), büyüt ve sat"
		elif _get_inventory_total() >= 0.05 and GameState.sales_ready() and GameState.partner_is_inside("sude"):
			goal_route = "market"
			goal_btn.text = "2. tesis hedefi • Şimdi tekrar satış yap (%s / %s TL)" % [_fmt_num(GameState.cash), _fmt_num(quote.total)]
		elif slots1.any(func(slot): return str(slot.mushroom_id) == "" and str(slot.mold_id) == ""):
			goal_route = "racks"
			goal_btn.text = "İlk paranı kazandın! • Bir daha aşıla, hasat et ve sat"
		else:
			goal_route = "facility"
			goal_btn.text = "%s • %s / %s TL • %d/%d itibar" % [target_label, _fmt_num(GameState.cash), _fmt_num(quote.total), GameState.reputation, quote.rep]
			if quote.region > 0 and GameState.cash >= quote.region:
				goal_btn.text = "%s • %s aç • %s TL" % [target_label, GameState.story.NAMES[quote.district], _fmt_num(quote.region)]
			elif quote.company > 0 and GameState.cash >= quote.company:
				goal_btn.text = "Sera • Şirket kur • 6.500 TL"
	elif GameState.progression.allows("workshop") and not quote.is_empty():
		goal_route = "facility"
		var name_short := next_name
		goal_btn.text = "%s • %s / %s TL • %d/%d itibar" % [name_short,_fmt_num(GameState.cash),_fmt_num(quote.total),GameState.reputation,quote.rep]
		if quote.ready:
			goal_btn.text = name_short+" hazır • Taşınmayı incele"
			goal_btn.theme_type_variation = &"GreenButton"
			var key := "announced_"+str(quote.level)
			if not GameState.progression.flags.has(key):
				GameState.progression.record(key)
				AudioManager.play_sfx("reward")
				goal_btn.modulate = Color(1.6,1.5,1.1)
				create_tween().tween_property(goal_btn,"modulate",Color.WHITE,0.7)
				GameState.save_game.call_deferred()
		elif quote.region>0 and GameState.cash>=quote.region:
			goal_btn.text = "%s • %s aç • %s TL" % [name_short,GameState.story.NAMES[quote.district],_fmt_num(quote.region)]
		elif quote.company>0 and GameState.cash>=quote.company:
			goal_btn.text = "Sera • Şirket kur • 6.500 TL"
		goal_meter.visible = true
		goal_meter.value = minf(100,100.0*GameState.cash/quote.total)
	elif GameState.facility_level==6:
		var task := GameState.progression.next_job()
		if task.is_empty() and GameState.story.progress()>=100: return
		goal_route = "tasks"
		goal_btn.text = "Defter • "+(str(task[1]) if not task.is_empty() else "Beşiktaş görevleri")
	else: return
	if next_name!="" and goal_route!="facility" and not goal_btn.text.begins_with("2. tesis hedefi") and not goal_btn.text.begins_with("İlk paranı kazandın!"): goal_btn.text = next_name + " hedefi • " + goal_btn.text
	goal_pill.show()
	if ledger.closed():
		_goal_collapsed = false
	goal_btn.visible = not _goal_collapsed
	goal_hide_btn.visible = true
	var min_t := float(PlatformService.touch_minimum())
	if _goal_collapsed:
		goal_hide_btn.icon = TEX_STAR
		goal_hide_btn.text = "Hedef"
		goal_hide_btn.custom_minimum_size = Vector2(maxf(min_t, 92.0), min_t)
		goal_hide_btn.tooltip_text = "Hedef çubuğunu göster"
	else:
		goal_hide_btn.icon = TEX_CLOSE
		goal_hide_btn.text = ""
		goal_hide_btn.custom_minimum_size = Vector2(min_t, min_t)
		goal_hide_btn.tooltip_text = "Hedefi daralt"
	_position_goal_pill(get_viewport_rect().size)

func _position_goal_pill(vp: Vector2) -> void:
	if not goal_pill.visible: return
	var bar: Control = get_parent().top_bar
	var edge := bar.get_global_rect()
	if _goal_collapsed:
		goal_pill.position = Vector2(edge.position.x, edge.end.y + 8.0)
		goal_pill.size = Vector2(0, 0)
		goal_pill.reset_size()
	else:
		var max_w := maxf(140.0, minf(520.0, minf(edge.size.x, vp.x - 24.0)))
		goal_pill.size = Vector2(max_w, 0.0)
		var min_h := goal_pill.get_combined_minimum_size().y
		var px := clampf(edge.position.x, 8.0, maxf(8.0, vp.x - max_w - 8.0))
		var py := edge.end.y + 8.0
		var thumb: Control = get_parent().thumb_zone_bar
		if is_instance_valid(thumb) and thumb.is_visible_in_tree():
			var max_bot := thumb.get_global_rect().position.y - 8.0
			if py + min_h > max_bot:
				py = maxf(edge.end.y + 8.0, max_bot - min_h)
		goal_pill.position = Vector2(roundf(px), roundf(py))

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
	if GameState.climate_lesson_due(): return
	if GameState.progression.flags.has("early_harvest") and _get_step()<4:
		_sync_racks()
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
	if _get_step() == 2 and (str(racks[1].mushroom_id) != "" or GameState.progression.flags.has("second")):
		_advance_to(3, 150, 0, "İkinci raf doldu! +150 TL")
		if GameState.progression.lessons.has("climate") or GameState.progression.deferred_lessons.has("climate"):
			_finish_climate()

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
	if _get_step() <= 4 or GameState.ledger.low():
		refresh()

func _needs_depot() -> bool:
	return _get_step()==5 and not GameState.progression.flags.has("depot_seen") and _get_inventory_total()>=0.05

func _finish_climate() -> void:
	if not GameState.climate_lesson_due(): return
	GameState.progression.record("climate")
	_advance_to(4)
	if GameState.first_harvest_done:
		_credit_harvest()

func _credit_harvest() -> void:
	GameState.progression.flags.erase("early_harvest")
	_advance_to(5, 200, 1, "İlk hasat tamam! +200 TL ve +1 İtibar!")
	if GameState.progression.flags.has("sale"): _on_action("sale")
	elif GameState.sude_tour_active and not GameState.sude_research: _on_sude_tour_started()

func _on_rack_harvested(_rack_id: int, _m_id: String, _kg: float) -> void:
	if GameState.guide_dismissed or _get_step()>4: return
	if _get_step()<4:
		GameState.progression.record("early_harvest")
		if _get_step()<2: _advance_to(2)
		_sync_racks()
		return
	_credit_harvest()

func _on_sude_tour_started(_total_kg: float = 0.0, _expected_tl: int = 0) -> void:
	_was_sude_tour_active = true
	if GameState.sude_research: return
	if _get_step() == 5:
		_advance_to(6, 250, 2, "Sude yola çıktı! +250 TL ve +2 İtibar!")

func _on_sude_tour_finished(total_earned_tl: int) -> void:
	_was_sude_tour_active = false
	if _is_world_map:
		_pending_map_return = true
		_pending_map_return_tl = maxi(0, total_earned_tl)
		_pending_map_return_research = false
	refresh()
	if get_parent() != null and get_parent().has_method("_refresh_thumb_buttons"):
		get_parent()._refresh_thumb_buttons()

func _check_sude_return() -> void:
	var active := bool(GameState.sude_tour_active)
	if _was_sude_tour_active and not active:
		if _is_world_map and not _pending_map_return:
			_pending_map_return = true
			_pending_map_return_research = bool(GameState.sude_research)
		refresh()
		if get_parent() != null and get_parent().has_method("_refresh_thumb_buttons"):
			get_parent()._refresh_thumb_buttons()
	_was_sude_tour_active = active

func _workshop_has_pending_rack() -> bool:
	var count := mini(GameState.get_active_rack_count(), GameState.racks.size())
	for i in range(count):
		var st := String(SimTranslator.get_rack_stage(GameState.racks[i]).get("id", ""))
		if st in ["harvest_ready", "ready_to_fruit", "mold"]:
			return true
	return false

func _on_cash_changed(_new_amount: int, delta: int, _world_origin: Vector2) -> void:
	refresh()

func _on_state_changed_int(_val: int) -> void:
	refresh()

func _on_world_view_toggled(is_map: bool) -> void:
	_is_world_map = is_map
	if not is_map:
		_pending_map_return = false
		_pending_map_return_tl = 0
		_pending_map_return_research = false
		if GameState.facility_level == 1 and GameState.progression.flags.has("sale") and not GameState.progression.flags.has("first_sale_congrats_shown"):
			GameState.progression.record("first_sale_congrats_shown")
			EventBus.toast_requested.emit("Tebrikler, ilk paranı kazandın! Şimdi bir daha aşıla, hasat et ve satış yap; sonra 2. tesise geç.", "success")
			GameState.save_game.call_deferred()
	else:
		_was_sude_tour_active = bool(GameState.sude_tour_active)
	refresh()

func _on_action(id: String) -> void:
	if id in ["climate_reviewed","climate_skipped"]:
		_finish_climate()
	elif id == "sale" and _get_step() == 5:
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
	refresh()

func _on_guide_step_changed(_step: int) -> void:
	refresh()

func _on_room_changed(_rid: String) -> void:
	refresh()

func _on_skip_pressed() -> void:
	GameState.guide_dismissed = true
	if GameState.has_method("save_game"):
		GameState.save_game()
	refresh()

func _on_goal_pressed() -> void:
	match goal_route:
		"return_workshop": EventBus.world_view_toggled.emit(false)
		"sv2_rooms": EventBus.drawer_requested.emit("rooms")
		"sv2_equipment": EventBus.workshop_tab_requested.emit("equipment")
		"sv2_batch": EventBus.station_requested.emit("batch", "task")
		"sv2_automation": EventBus.workshop_tab_requested.emit("automation")
		"sv2_koyici": EventBus.district_selected.emit("koyici")
		"cash": EventBus.cashbook_requested.emit(false)
		"racks": EventBus.racks_modal_requested.emit("all")
		"bags": EventBus.bulk_seed_requested.emit()
		"follow": EventBus.follow_sude_requested.emit()
		"market":
			EventBus.drawer_requested.emit("market")
			get_parent().market_drawer._select("market")
		"facility": EventBus.workshop_tab_requested.emit("facility")
		"tasks": EventBus.story_requested.emit(-1)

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
		if not GameState.sales_ready() and "_active_room_id" in p and not p._is_map_view and str(p.get("_active_room_id")) != "fruiting_room":
			return true
	var root := get_tree().current_scene
	if root != null:
		if "machines" in root and is_instance_valid(root.machines) and root.machines.machine!="":
			return true
		var nudge := root.find_child("CloudBackupNudgeModal", true, false)
		if nudge != null and "visible" in nudge and bool(nudge.get("visible")):
			return true
	return false

func _update_target_and_layout() -> void:
	var vp := get_viewport_rect().size
	var step := _get_step()
	var modal_open := _is_parent_modal_open()
	var hide_guide := bool(GameState.guide_dismissed) or step >= 7 or modal_open or _is_world_map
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
			var rack: Dictionary = GameState.racks[harvest_id-1]
			var stage_id := String(SimTranslator.get_rack_stage(rack).get("id", ""))
			if stage_id in ["empty","mold","ready_to_fruit","harvest_ready"]:
				return _get_rack_screen_rect(harvest_id)
			if GameState.game_speed > 0.0 and GameState.game_speed < 1.5 and hud.top_bar != null and is_instance_valid(hud.top_bar.speed_btn):
				return _get_control_rect(hud.top_bar.speed_btn)
			return Rect2()
		5:
			if _needs_depot(): return _get_control_rect(hud.depot_float_btn)
			if _get_inventory_total() < 0.05: return _get_rack_screen_rect(1)
			return _get_control_rect(_find_dock_btn(hud, "BtnMarket", "btn_market", "Pazar"))
		6:
			return Rect2()
		7:
			return _get_control_rect(_find_dock_btn(hud, "BtnWorkshop", "btn_workshop", "Atölye"))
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
	var top_bar_node := get_parent().get_node_or_null("SafeAreaRoot/LayoutVBox/TopResourceBar") as Control
	var top_end := top_bar_node.get_global_rect().end.y if (top_bar_node != null and top_bar_node.is_visible_in_tree()) else 60.0
	var base_y := top_end + 8.0
	if vp.x < 820.0 and arrow_below and pointer_arrow.visible:
		base_y += 54.0
	var card_x := 14.0 if vp.x >= 820.0 else maxf(12.0, (vp.x - cw) * 0.5)
	card.position = Vector2(card_x, base_y)
