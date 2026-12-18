extends Node
## A lesson belongs to its own window. Closing it never proves an action.
const HINTS := {
	"racks":"Şokla (Çiz) ile hazır poşeti aç.",
	"seed":"Boş rafta Aşıla’ya dokun, ardından bir tür seç.",
	"sow":"Aşıla ile ekim yap. Önce depodaki poşet kullanılır.",
	"harvest":"Hazır rafta Hasat Et’e dokun. Ürün Depo’ya gider.",
	"batch":"Toplu işlemler tüm bölümleri kapsar. Sorunlu raflar atlanır.",
	"quarantine":"Karantina ile sorunlu rafı incele. Sağlıklı rafları ayrı hasat edebilirsin.",
	"depot":"Tür, kilo ve kalan ömrü karşılaştır. Raflar’a dön.",
	"climate":"Denge iyiyse ayarı koru. Uyarı varsa ilgili düğmeyi kullan.",
	"market":"Satış turuna dokun. Sude her durakta para getirir.",
	"orders":"Bir esnaf seç, istediği ürünü ve miktarı incele.",
	"trust":"Aynı esnafa teslimat yaptıkça güven ve satış fiyatı artar.",
	"contracts":"Ürün ve miktarı kontrol et. Stok yeterliyse Sude teslim edebilir.",
	"team":"Bir ortağa dokun ve görevini incele.",
	"npcs":"Tanıştığın kişilerin hikâyelerine buradan bakabilirsin.",
	"workers":"İşçi alırsan günlük ücretini Kasa’dan takip et.",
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
	"automation":"Açık işler kendiliğinden tekrarlanır. Durdurmak için aynı düğmeye bas.",
	"mushrooms":"Bir tür seçmeden önce tesis koşullarına bak.",
	"rooms":"Bir alan seç. Atölye o alanın makinelerini gösterir.",
	"district":"Satış için bölgenin açılması gerekir. Kilitliyken gezebilirsin.",
	"expenses":"Her gün tesis gideri ve maaşlar kesilir. Ödenmeyen tutar birikir.",
	"arrears":"Giderler üç gün ödenmezse üretim durur. Satışla borcunu azaltabilirsin.",
	"bankruptcy":"Kayıt korunur. Mahalle desteğiyle yeniden açabilirsin.",
	"credit":"Veresiye isteğe bağlı. Teklifi kabul edersen satışlardan pay kesilir.",
	"crisis":"Sonuçları karşılaştır ve uygun bir çözüm seç. Kilitli seçenekler kullanılamaz."
}
const ACTIONS := ["racks","seed","sow","harvest","quarantine","depot","market","orders","team","codex","install","manage","move","automation","rooms","crisis"]
# These panels already show the next action. Keep help available in the book.
const INLINE := ["codex","chapter","contracts","orders","trust","phone","supply","facility","equipment","mushrooms","automation","market","raisa","workers","npcs"]
var topic := ""
var row: HBoxContainer
var panel: Control

func _ready() -> void:
	EventBus.lesson_action.connect(complete)
	EventBus.rack_conditioned.connect(func(id):
		if GameState.racks[id-1].fruiting_opened: complete("racks")
		else: complete("sow"))
	EventBus.rack_harvested.connect(func(_id,_type,_kg): complete("harvest"))
	EventBus.sude_tour_started.connect(func(_kg,_tl): complete("market"))
	EventBus.machine_placed.connect(func(_room,_eq):
		if topic in ["install","move"]: complete(topic))
	EventBus.room_changed.connect(func(_id): complete("rooms"))
	EventBus.auto_settings_changed.connect(func(_config): complete("automation"))
	EventBus.climate_adjusted.connect(func(_t,_h,_air): complete("climate"))
	EventBus.crisis_resolved.connect(func(_id,_choice): complete("crisis"))
	EventBus.worker_hired.connect(func(_id): complete("workers"))
	EventBus.quest_completed.connect(func(_id): complete("raisa"))
	EventBus.district_unlocked.connect(func(_id): complete("district"))
	EventBus.story_requested.connect(func(id):
		if id >= 0: complete("orders"))
	EventBus.cloud_save_loaded.connect(func(_source): stop())

func guide_racks(target, refreshing := false) -> void:
	if target._zone_filter == "depot":
		start("depot",target)
		return
	var stages := {}
	for card in target.grid.get_children():
		var number := int(card.get_meta("rack_id",0))
		if number <= 0: continue
		var stage: String = SimTranslator.get_rack_stage(GameState.racks[number-1]).id
		if not stages.has(stage): stages[stage] = number
	var next := ""
	if stages.has("mold") and not GameState.progression.lessons.has("quarantine") and not GameState.progression.deferred_lessons.has("quarantine"):
		next = "quarantine"
	elif stages.has("harvest_ready"): next = "harvest"
	elif stages.has("ready_to_fruit"): next = "racks"
	elif GameState.progression.allows("batch") and (topic == "batch" or not GameState.progression.seen.has("batch")): next = "batch"
	elif stages.has("empty"): next = "seed"
	if refreshing and topic.is_empty() and next not in ["quarantine","harvest"]: return
	start(next,target)
	if topic == "quarantine":
		row.get_child(0).text = ("Duraklatıldı  •  " if GameState.lesson_paused else "") + "Raf #%d sorunlu. Karantina’ya dokun." % stages.mold

func start(id: String, target: Control) -> void:
	if not is_instance_valid(target) or not target.is_visible_in_tree(): return
	if topic == id and panel == target: return
	stop()
	var progress = GameState.progression
	if not HINTS.has(id) or GameState.guide_dismissed or progress.lessons.has(id) or progress.deferred_lessons.has(id):
		return
	topic = id
	panel = target
	GameState.lesson_paused = id not in INLINE and not progress.seen.has(id)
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
			if InputHelper.is_gamepad(): button.grab_focus()
			break

func _hidden() -> void:
	if is_instance_valid(panel) and not panel.is_visible_in_tree(): stop()

func _dismiss(id: String) -> void:
	if id != topic: return
	if id in ACTIONS:
		GameState.progression.deferred_lessons[id] = true
		stop()
	else:
		complete(id)

func complete(id: String) -> void:
	if id == "" or topic != id: return
	GameState.progression.lessons[id] = true
	stop()

func stop() -> void:
	if topic.is_empty(): return
	GameState.lesson_paused = false
	topic = ""
	if is_instance_valid(panel) and panel.visibility_changed.is_connected(_hidden):
		panel.visibility_changed.disconnect(_hidden)
	panel = null
	if is_instance_valid(row):
		row.hide()
		row.queue_free()
	row = null
	if is_inside_tree(): _persist.call_deferred()

func _persist() -> void:
	if is_inside_tree(): GameState.save_game()

func _exit_tree() -> void:
	if topic != "": GameState.lesson_paused = false
