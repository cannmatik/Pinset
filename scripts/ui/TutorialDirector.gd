extends Node
## A lesson belongs to its own window. Closing it never proves an action.
const HINTS := {
	"racks":"Şokla (Çiz) ile ilk poşeti aç.",
	"seed":"Boş rafta Aşıla’ya dokun, sonra türü seç.",
	"sow":"Aşıla ile ekim yap. Önce depodaki poşet kullanılır.",
	"harvest":"Hazır rafta Hasat Et’e dokun. Ürün Depo’ya gider.",
	"batch":"Toplu işlemler tüm bölümleri kapsar. Sorunlu raflar atlanır.",
	"quarantine":"Karantina ile sorunlu rafı incele. Sağlıklı rafları ayrı hasat edebilirsin.",
	"depot":"Kalan süreyi kontrol et. Pazara git veya Raflar’a dön.",
	"climate":"Denge iyiyse ayarı koru. Uyarı varsa ilgili düğmeyi kullan.",
	"market":"Hızlı Satış hemen öder. Satış turunda Sude daha çok kazanır.",
	"orders":"Bir esnaf seç, istediği ürünü ve miktarı incele.",
	"trust":"Aynı esnafa teslimat yaptıkça güven ve satış fiyatı artar.",
	"contracts":"Ürün ve miktarı kontrol et. Stok yeterliyse Sude teslim edebilir.",
	"team":"Bir ortağa dokun ve görevini incele.",
	"npcs":"Tanıştığın kişilerin hikâyelerine buradan bakabilirsin.",
	"codex":"Üstteki görevden devam et. Diğer görevler Beşiktaş’ta.",
	"chapter":"Koşulu tamamlayınca bölüme dönüp ödülünü al.",
	"raisa":"Raisa’nın görevleri dostluğunuzu güçlendirir.",
	"supply":"Teslimat fişlerini karşılaştır. Şüpheli partileri Raisa’yla araştır.",
	"phone":"Konuşmaları daha sonra da dinleyebilirsin.",
	"facility":"Yeni tesise geçmeden önce eksik koşulları kontrol et.",
	"equipment":"Bu odanın makineleri burada. Yalnızca kurdukların çalışır.",
	"install":"Parlayan bir noktayı seç ve Kur’a dokun. Yalnız kurulu makineler çalışır.",
	"manage":"Taşı’yı seç veya makineyi depoya kaldır. Tekrar kurmak için Ekipman’a dön.",
	"move":"Yeni konumu seçip Kur’a dokun. İptal edersen eski yerinde kalır.",
	"mushrooms":"Bir tür seçmeden önce tesis koşullarına bak.",
	"rooms":"Bir alan seç. Atölye o alanın makinelerini gösterir.",
	"district":"Satış için bölgenin açılması gerekir. Kilitliyken gezebilirsin.",
	"expenses":"Her gün tesis gideri ve maaşlar kesilir. Ödenmeyen tutar birikir.",
	"arrears":"Giderler üç gün ödenmezse üretim durur. Satışla borcunu azaltabilirsin.",
	"bankruptcy":"Kayıt korunur. Mahalle desteğiyle yeniden açabilirsin.",
	"credit":"Veresiye isteğe bağlı. Teklifi kabul edersen satışlardan pay kesilir.",
	"crisis":"Sonuçları karşılaştır ve uygun bir çözüm seç. Kilitli seçenekler kullanılamaz."
}
const ACTIONS := ["racks","seed","sow","harvest","quarantine","depot","market","orders","team","codex","install","manage","move","rooms","crisis"]
# These panels already show the next action. Keep help available in the book.
const INLINE := ["codex","chapter","contracts","orders","trust","phone","supply","facility","equipment","mushrooms","market","raisa","npcs"]
var highlight := preload("res://scripts/ui/GuideFocus.gd").new()
var rack_action: Button
var topic := ""
var row: HBoxContainer
var panel: Control

var current_line := ""
var rack_topic := ""
var navigation := ""
var hint_time := 0.0
var _was_on_map := false
var _return_nudge_consumed := false
var _highlighted_close: Button = null

func _map_changed(on_map: bool) -> void:
	if on_map != _was_on_map:
		_was_on_map = on_map
		_return_nudge_consumed = false
		var key := "map" if on_map else "return"
		var before := int(GameState.progression.practice.get(key, 0))
		GameState.progression.practiced(key)
		if int(GameState.progression.practice.get(key, 0)) > before:
			_persist.call_deferred()
	navigation = ""
	hint_time = 0.0

func _clear_close_highlight() -> void:
	if is_instance_valid(_highlighted_close):
		_highlighted_close.theme_type_variation = &"WoodButton"
		_highlighted_close.tooltip_text = "Kapat (Esc)"
	_highlighted_close = null

func highlight_close_on(target: Control) -> void:
	_clear_close_highlight()
	if not is_instance_valid(target) or not target.is_visible_in_tree():
		return
	var btn := target.find_child("CloseBtn", true, false) as Button
	if btn == null or not btn.is_visible_in_tree():
		return
	btn.theme_type_variation = &"GreenButton"
	btn.tooltip_text = "Kapat ve Devam Et (Esc)"
	_highlighted_close = btn

func _navigation_target(hud,delta: float) -> Button:
	var progress = GameState.progression
	var guide = hud.get_node("OnboardingGuide")
	if hud.has_active_modal() or guide.card.is_visible_in_tree() or guide._is_parent_modal_open():
		return null
	var sude_active := bool(GameState.sude_tour_active) or not GameState.partner_is_inside("sude")
	if hud._is_map_view and not _return_nudge_consumed and (guide._pending_map_return or (GameState.guide_step == 7 and not sude_active)):
		if navigation != "return_event":
			navigation = "return_event"
			hint_time = 0.0
		hint_time += delta
		if hint_time >= 6.0:
			_return_nudge_consumed = true
			return null
		return hud.map_float_btn
	if GameState.guide_dismissed or (guide.goal_pill.is_visible_in_tree() and guide.goal_route not in ["facility", "return_workshop"]):
		return null
	var id := ""
	if hud._is_map_view and not sude_active and not _return_nudge_consumed and progress.needs_practice("return"):
		id = "return"
	elif not hud._is_map_view and GameState.guide_step >= 8:
		if GameState.cycle_count() == 0 and hud.racks_float_btn.theme_type_variation == &"GreenButton" and progress.needs_practice("rack"):
			id = "rack"
		elif hud.map_float_btn.is_visible_in_tree() and progress.needs_practice("map"):
			id = "map"
	if id != navigation:
		navigation = id
		hint_time = 0.0
	if id.is_empty(): return null
	if id == "return":
		hint_time += delta
		if hint_time >= 4.5:
			_return_nudge_consumed = true
			return null
		return hud.map_float_btn
	if hint_time >= 30.0: return null
	hint_time += delta
	if fmod(hint_time,10.0) > 4.5: return null
	return hud.racks_float_btn if id == "rack" else hud.map_float_btn

func _ready() -> void:
	highlight.z_index = 23
	get_parent().add_child.call_deferred(highlight)
	_was_on_map = bool(get_parent().get("_is_map_view"))
	EventBus.world_view_toggled.connect(_map_changed)
	EventBus.lesson_action.connect(complete)
	EventBus.rack_conditioned.connect(func(id):
		if GameState.racks[id-1].fruiting_opened: complete("racks")
		else: complete("sow"))
	EventBus.rack_harvested.connect(func(_id,_type,_kg): complete("harvest"))
	EventBus.sude_tour_started.connect(func(_kg,_tl): complete("market"))
	EventBus.machine_placed.connect(func(_room,_eq):
		if topic in ["install","move"]: complete(topic))
	EventBus.room_changed.connect(func(_id): complete("rooms"))
	AudioManager.voice_finished.connect(func(id):
		if id.begins_with("help_") and id==current_line:
			GameState.progression.seen[id]=true
			_persist.call_deferred())
	EventBus.crisis_resolved.connect(func(_id,_choice): complete("crisis"))
	EventBus.quest_completed.connect(func(_id): complete("raisa"))
	EventBus.district_unlocked.connect(func(_id): complete("district"))
	EventBus.story_requested.connect(func(id):
		if id >= 0: complete("orders"))
	EventBus.cloud_save_loaded.connect(func(_source): stop())

func _process(delta: float) -> void:
	var hud = get_parent()
	var buttons: Array[Button] = []
	var line := -1
	var keep := Rect2()
	var alpha := 0.36
	if not GameState.guide_dismissed and is_instance_valid(panel) and panel.is_visible_in_tree():
		if is_instance_valid(row): keep = row.get_global_rect()
		match topic:
			"racks","seed","harvest","quarantine":
				if is_instance_valid(rack_action):
					buttons.append(rack_action)
					line = {"racks":1,"seed":2,"harvest":5}.get(topic,-1)
			"depot":
				buttons.append(panel.get_node("VBox/Header/TitleLabel"))
				var market = panel.grid.find_child("OpenMarket",true,false)
				if market: buttons.append(market)
				alpha = 0.12
			"sow":
				if not panel.listing and is_instance_valid(panel.sow_action):
					buttons.append(panel.sow_action)
					keep = panel.sow_action.get_parent().get_global_rect()
					if not panel.mentor_active: line = 3
			"market":
				if GameState.guide_step == 5 and not GameState.sude_tour_active:
					buttons.assign([panel.sude_tour_btn,panel.sell_all_btn])
					keep = panel.baron_hint_label.get_global_rect()
					line = 6
					alpha = 0.22
			"install","move":
				var controls = panel.get_parent().row
				if controls.get_child_count() > 1 and not controls.get_child(0).disabled:
					buttons.append(controls.get_child(0))
					alpha = 0.0
	if not GameState.guide_dismissed and GameState.cycle_count() == 0 and hud.racks_modal.is_visible_in_tree() and GameState.climate_lesson_due() and topic == "" and hud.racks_modal._zone_filter != "depot":
		buttons.append(hud.racks_modal.climate)
		line = 4
	elif topic.is_empty() and hud.racks_modal.is_visible_in_tree() and hud.racks_modal._zone_filter != "depot" and is_instance_valid(rack_action) and GameState.progression.needs_practice(rack_topic):
		buttons.append(rack_action)
		alpha = 0.22
	var nav_button := _navigation_target(hud,delta)
	if nav_button:
		buttons.append(nav_button)
		if navigation in ["return", "return_event"]:
			alpha = 0.0
		else:
			alpha = 0.28 if hint_time < 4.5 else 0.12
	var rects: Array[Rect2] = []
	for b in buttons:
		if not is_instance_valid(b) or b.disabled or not b.is_visible_in_tree(): continue
		var rect := b.get_global_rect()
		if not rect.has_area() or not get_viewport().get_visible_rect().encloses(rect): continue
		var parent := b.get_parent()
		while parent is Control:
			if parent.clip_contents and not parent.get_global_rect().grow(1).encloses(rect):
				rect = Rect2()
				break
			parent = parent.get_parent()
		if rect.has_area(): rects.append(rect)
	highlight.show_targets(rects,keep,alpha)
	if rects.is_empty():
		line = -1
		var guide = hud.get_node("OnboardingGuide")
		if guide.card.is_visible_in_tree() and guide._frame_visible and GameState.guide_step == 0:
			line = 0
	highlight.point_at(nav_button)
	var cue := "help_"+str(line) if line >= 0 else ""
	if nav_button and not rects.is_empty(): cue = "help_"+navigation
	if topic=="climate" and GameState.climate_lesson_due(): cue = "help_4"
	if cue != current_line:
		if current_line != "" and AudioManager._current_voice == current_line:
			AudioManager.stop_voice()
		current_line = cue
	if cue != "" and not GameState.progression.seen.has(cue) and (AudioManager._current_voice == "" or not AudioManager._voice_player.playing):
		if not AudioManager._bg_muted and DisplayServer.get_name()!="headless" and GameState.settings.get("sfx_vol",1.0)>0 and GameState.settings.get("master_vol",1.0)>0:
			AudioManager.play_voice(cue)

func guide_racks(target, refreshing := false) -> void:
	if target._zone_filter == "depot":
		if GameState.first_harvest_done: GameState.progression.record("depot_seen")
		start("depot",target)
		return
	# Otomatik döngüde raflar sürekli değişir. Yeni bir ders açıp oyunu durdurma.
	if GameState.cycle_count() > 0:
		rack_action = null
		rack_topic = ""
		stop()
		return
	var stages := {}
	var buttons := {}
	for card in target.grid.get_children():
		var number := int(card.get_meta("rack_id",0))
		if number <= 0: continue
		var stage: String = SimTranslator.get_rack_stage(GameState.racks[number-1]).id
		if not stages.has(stage):
			stages[stage] = number
			buttons[stage] = card.get_meta("guide_action")
	var next := ""
	if stages.has("mold") and not GameState.progression.lessons.has("quarantine") and not GameState.progression.deferred_lessons.has("quarantine"):
		next = "quarantine"
	elif GameState.climate_lesson_due():
		rack_topic = ""
		rack_action = null
		stop()
		return
	elif GameState.guide_step==2 and stages.has("empty") and GameState.racks[1].mushroom_id=="":
		next = "seed"
		for card in target.grid.get_children():
			if card.get_meta("rack_id",0)==2:
				stages.empty = 2
				buttons.empty = card.get_meta("guide_action")
	elif stages.has("harvest_ready"): next = "harvest"
	elif stages.has("ready_to_fruit"): next = "racks"
	elif GameState.progression.allows("batch") and (topic == "batch" or not GameState.progression.seen.has("batch")): next = "batch"
	elif stages.has("empty"): next = "seed"
	var stage_id: String = {"quarantine":"mold","harvest":"harvest_ready","racks":"ready_to_fruit","seed":"empty"}.get(next,"")
	rack_action = buttons.get(stage_id)
	rack_topic = next
	if refreshing and topic.is_empty() and next not in ["quarantine","harvest"] and not (next == "seed" and GameState.guide_step == 2): return
	start(next,target)
	if topic in ["seed","racks","harvest"]:
		var verb: String = {"seed":"Aşıla","racks":"Şokla (Çiz)","harvest":"Hasat Et"}[topic]
		row.get_child(0).text = ("Duraklatıldı  •  " if GameState.lesson_paused else "") + "Raf #%d seç  >  %s" % [stages[stage_id],verb]
	if topic == "quarantine":
		row.get_child(0).text = ("Duraklatıldı  •  " if GameState.lesson_paused else "") + "Raf #%d sorunlu. Karantina’ya dokun." % stages.mold

func start(id: String, target: Control) -> void:
	if not is_instance_valid(target) or not target.is_visible_in_tree(): return
	if topic == id and panel == target: return
	stop()
	if id=="climate" and not GameState.climate_lesson_due() and (GameState.guide_step<3 or GameState.progression.allows("automation")): return
	if id == "sow" and GameState.rack_step_active("inoculate"): return
	var progress = GameState.progression
	if not HINTS.has(id) or GameState.guide_dismissed: return
	# A legacy save can have a read hint while still waiting at the climate checkpoint.
	if not (id=="climate" and GameState.climate_lesson_due()) and (progress.lessons.has(id) or progress.deferred_lessons.has(id)):
		return
	topic = id
	panel = target
	GameState.lesson_paused = id != "seed" and id not in INLINE and not progress.seen.has(id)
	progress.seen[id] = true
	target.visibility_changed.connect(_hidden)
	# Ekim kartı zaten tek hareketi ve maliyeti gösterir.
	if id == "sow" or id in INLINE: return
	row = HBoxContainer.new()
	var label := Label.new()
	label.theme_type_variation = &"InkLabel" if target.theme_type_variation == &"ParchmentCard" else &"Label"
	label.text = ("Duraklatıldı  •  " if GameState.lesson_paused else "") + HINTS[id]
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(label)
	var skip := Button.new()
	skip.custom_minimum_size = Vector2(64 if id in ACTIONS else 92,48)
	skip.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	skip.theme_type_variation = &"WoodButton"
	skip.text = "Geç" if id in ACTIONS else "Anladım"
	skip.pressed.connect(_dismiss.bind(id))
	row.add_child(skip)
	if id=="climate" and GameState.climate_lesson_due():
		var later := Button.new()
		later.text="Geç"
		later.theme_type_variation=&"WoodButton"
		later.pressed.connect(func():
			if topic!="climate": return
			GameState.progression.lessons.erase("climate")
			GameState.progression.deferred_lessons.climate=true
			stop()
			EventBus.lesson_action.emit("climate_skipped"))
		row.add_child(later)
	var box := target.get_child(0)
	box.add_child(row)
	box.move_child(row,1)
	# Reserve the pause line on narrow phones even after the first lesson.
	if id == "racks" and get_viewport().get_visible_rect().size.x < 700:
		label.custom_minimum_size.y = 2 * label.get_line_height() + label.get_theme_constant("line_spacing")
	_focus.call_deferred(skip.get_instance_id())

func _focus(instance_id: int) -> void:
	if not is_instance_id_valid(instance_id) or not is_instance_valid(panel): return
	var button := instance_from_id(instance_id) as Button
	if not button or button.get_parent() != row: return
	for b in panel.find_children("*","BaseButton",true,false):
		if b != button and b.is_visible_in_tree() and not b.disabled and b.focus_mode != Control.FOCUS_NONE:
			button.focus_neighbor_top = b.get_path()
			button.focus_neighbor_bottom = b.get_path()
			button.focus_neighbor_left = b.get_path()
			button.focus_neighbor_right = b.get_path()
			if InputHelper.is_gamepad():
				if is_instance_valid(rack_action) and panel == get_parent().racks_modal and rack_action.is_visible_in_tree():
					rack_action.grab_focus()
				else: b.grab_focus()
			break

func _hidden() -> void:
	if is_instance_valid(panel) and not panel.is_visible_in_tree():
		if topic == "climate" and GameState.climate_lesson_due():
			complete("climate")
		else:
			stop()

func _dismiss(id: String) -> void:
	if id != topic: return
	var target_panel := panel
	if id == "climate":
		GameState.progression.record("climate")
	if id in ACTIONS:
		GameState.progression.deferred_lessons[id] = true
		stop()
	else:
		complete(id)
	if not GameState.guide_dismissed and id in ["depot", "climate", "rooms", "expenses", "arrears"] and is_instance_valid(target_panel) and target_panel.is_visible_in_tree():
		highlight_close_on(target_panel)
		if target_panel.has_method("show_exit_cta"):
			target_panel.call("show_exit_cta", "Atölyeye Dön" if id == "climate" else "Kapat ve Devam Et")

func complete(id: String) -> void:
	if id == "" or topic != id: return
	var target_panel := panel
	if id == "climate":
		GameState.progression.record("climate")
	GameState.progression.deferred_lessons.erase(id)
	GameState.progression.lessons[id] = true
	stop()
	if id=="climate": EventBus.lesson_action.emit("climate_reviewed")
	if not GameState.guide_dismissed and id in ["depot", "climate", "harvest", "rooms"] and is_instance_valid(target_panel) and target_panel.is_visible_in_tree():
		highlight_close_on(target_panel)
		if target_panel.has_method("show_exit_cta"):
			target_panel.call("show_exit_cta", "Atölyeye Dön" if id in ["climate", "harvest"] else "Kapat ve Devam Et")

func stop() -> void:
	if topic.is_empty(): return
	GameState.lesson_paused = false
	topic = ""
	if is_instance_valid(panel) and panel.visibility_changed.is_connected(_hidden):
		panel.visibility_changed.disconnect(_hidden)
	panel = null
	_clear_close_highlight()
	if is_instance_valid(row):
		row.hide()
		row.queue_free()
	row = null
	if is_inside_tree(): _persist.call_deferred()

func _persist() -> void:
	if is_inside_tree(): GameState.save_game()

func _exit_tree() -> void:
	if topic != "": GameState.lesson_paused = false
