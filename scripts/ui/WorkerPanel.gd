extends PanelContainer
## The same controls in Team and Workshop operate the same saved jobs.
const JOBS := ["harvest_worker","compost_master","lab_technician","incubation_keeper","packaging_clerk","sales_helper"]
const TITLES := ["Hasat","Kompost","Ekim","Poşet açma","Paketleme","Satış"]
const TASKS := [
	"Hasadı depoya taşır. Oto Aşıla açıksa boş rafları sırayla doldurur.",
	"Bir türün stoğu 4 poşetin altına düşünce yenisini hazırlar.",
	"Rafın türüne uygun poşeti kullanır. Alış iznine uyar.",
	"Hazır poşetleri açıp büyümeyi başlatır.",
	"Satış setleriyle hasadı paketler. Önce en ucuz seti kullanır.",
	"2 kg olunca yarısını alır. Mehmet -%10, Sude +%25."
]
const AUTO_STEPS := {"inoculate":"Oto Aşıla","shock":"Oto Şokla","harvest":"Oto Hasat","climate":"Oto İklim"}
signal choose_rack
var lesson_toggle := Button.new()
var lesson_line := Label.new()
var lesson_action := Button.new()
var lesson_target := ""
var lesson_open := false
var quick := GridContainer.new()
var switches := {}
var depot := Button.new()
var portrait := TextureRect.new()
var index := 0
var box := VBoxContainer.new()
var title := Label.new()
var help := Label.new()
var status := Label.new()
var detail := Label.new()
var controls := GridContainer.new()
var meter := ProgressBar.new()
var action := Button.new()
var fix := Button.new()
var destination := ""
var elapsed := 0.0
var previous := Button.new()
var next := Button.new()
var loop := Button.new()
var supply := Button.new()
var overview := Label.new()

func _ready() -> void:
	theme_type_variation = &"ParchmentCard"
	texture_filter = TEXTURE_FILTER_NEAREST
	size_flags_horizontal = SIZE_EXPAND_FILL
	add_child(box)
	box.add_theme_constant_override("separation",5)
	lesson_open = not GameState.guide_dismissed and not GameState.progression.seen.has("auto_setup")
	for b in [lesson_toggle,lesson_action]:
		b.custom_minimum_size.y = 48
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	lesson_toggle.theme_type_variation = &"WoodButton"
	lesson_line.theme_type_variation = &"InkBoldLabel"
	lesson_line.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	lesson_action.theme_type_variation = &"GreenButton"
	box.add_child(lesson_toggle)
	box.add_child(lesson_line)
	box.add_child(lesson_action)
	lesson_toggle.pressed.connect(func(): show_lesson(not lesson_open))
	lesson_action.pressed.connect(_guide_action)
	box.add_child(quick)
	for key in AUTO_STEPS:
		var b := Button.new()
		b.size_flags_horizontal = SIZE_EXPAND_FILL
		b.custom_minimum_size.y = 48
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.pressed.connect(_quick_action.bind(key))
		quick.add_child(b)
		switches[key] = b
	depot.pressed.connect(func(): EventBus.racks_modal_requested.emit("depot"))
	_fit_controls()
	overview.theme_type_variation=&"InkBoldLabel"
	overview.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	loop.pressed.connect(func():
		GameState.set_rack_cycle(GameState.cycle_count()!=3)
		refresh())
	supply.pressed.connect(func():
		GameState.toggle_bag_supply()
		refresh())
	var nav := HBoxContainer.new()
	box.add_child(nav)
	nav.add_child(previous)
	portrait.custom_minimum_size = Vector2(42,48)
	portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	portrait.mouse_filter = MOUSE_FILTER_IGNORE
	var group := HBoxContainer.new()
	group.size_flags_horizontal = SIZE_EXPAND_FILL
	group.alignment = BoxContainer.ALIGNMENT_CENTER
	nav.add_child(group)
	var listen := Button.new()
	listen.flat = true
	listen.tooltip_text = "İşçiyi dinle"
	listen.custom_minimum_size = Vector2(48,48)
	listen.pressed.connect(func(): AudioManager.worker_line(JOBS[index]))
	group.add_child(listen)
	listen.add_child(portrait)
	portrait.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	group.add_child(title)
	nav.add_child(next)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.size_flags_vertical = SIZE_SHRINK_CENTER
	for label in [title,status,help,detail]:
		label.theme_type_variation = &"InkBoldLabel" if label in [title,status] else &"InkLabel"
		label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		if label!=title: box.add_child(label)
	meter.theme_type_variation = &"GreenProgressBar"
	meter.show_percentage = false
	meter.max_value = 12
	meter.custom_minimum_size.y = 14
	box.add_child(meter)
	box.add_child(fix)
	box.add_child(action)
	box.add_child(overview)
	box.add_child(controls)
	for b in [loop,supply,depot]:
		b.size_flags_horizontal = SIZE_EXPAND_FILL
		controls.add_child(b)
	resized.connect(_fit_controls)
	for b in [previous,next,action,fix,loop,supply,depot]:
		b.theme_type_variation = &"WoodButton"
		b.custom_minimum_size = Vector2(56,48)
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	previous.text="<"
	next.text=">"
	previous.pressed.connect(_select.bind(-1))
	next.pressed.connect(_select.bind(1))
	previous.focus_neighbor_right = next.get_path()
	next.focus_neighbor_left = previous.get_path()
	action.pressed.connect(_change)
	fix.pressed.connect(_open)
	visibility_changed.connect(refresh)
	refresh()

func show_lesson(on := true) -> void:
	lesson_open = on
	if not on:
		GameState.progression.seen["auto_setup"] = true
		GameState.save_game()
	refresh()
	if InputHelper.is_gamepad(): lesson_toggle.grab_focus()

func _guide_step(line: String, button: String, target: String) -> void:
	lesson_line.text = line
	lesson_action.text = button
	lesson_target = target
	lesson_action.visible = target!=""
	lesson_toggle.focus_neighbor_bottom = lesson_action.get_path() if lesson_action.visible else switches.climate.get_path()
	lesson_action.focus_neighbor_top = lesson_toggle.get_path()
	lesson_action.focus_neighbor_bottom = switches.climate.get_path()

func _guide() -> void:
	lesson_toggle.text = "Otomasyon rehberi   •   Kapat" if lesson_open else "Otomasyon nasıl kurulur?"
	lesson_line.visible = lesson_open
	lesson_action.visible = false
	if not lesson_open: return
	var flags := GameState.progression.flags
	var n := GameState.cycle_count()
	if GameState.hired_workers.is_empty():
		var worker := GameState.get_worker_def("harvest_worker")
		if GameState.cash < worker.hire_cost_tl:
			_guide_step("1/5   İlk çalışan için %d TL daha biriktir. Hasatçı günde %d TL alır." % [worker.hire_cost_tl-GameState.cash,worker.daily_wage_tl],"Satış yap" if GameState.supplies.used()>0 else "Rafları aç","sale" if GameState.supplies.used()>0 else "all")
		else:
			_guide_step("1/5   Hasatçıyı seç. Ücreti ve yevmiyeyi kontrol edip İşe Al ve başlat düğmesine bas.","Hasatçıyı göster","hire")
	elif not flags.has("auto_type") and not GameState.racks.any(func(slot): return slot.auto_seed!=""):
		_guide_step("2/5   İlk rafa bir tür seç. Taşınma poşetleri Yaprak İstiridye için. Seçim sonraki ekimde geçerli.","Raf türünü seç","type")
	elif n<3:
		var steps := PackedStringArray()
		for key in GameState.RACK_STEPS:
			if not GameState.rack_step_active(key): steps.append(AUTO_STEPS[key])
		_guide_step("3/5   %s kapalı. Döngü, ekimden hasada kadar eksik adımları açar." % ", ".join(steps),"Döngüyü başlat","loop")
	elif GameState.ledger.closed():
		_guide_step("Üretim durdu. Önce ödenmemiş giderleri incele.","Kasayı aç","cash")
	elif GameState.harvest_space_needed()>0 or GameState.supplies.used()>=GameState.supplies.capacity():
		_guide_step("Depoda hasada yer yok. Stok sat veya depoyu büyüt.","Depoya git","depot")
	elif GameState.racks.slice(0,GameState.get_active_rack_count()).any(func(slot): return slot.mold_id!=""):
		_guide_step("Sorunlu rafı karantinaya al. Diğer raflar çalışmaya devam eder.","Raflara git","all")
	else:
		for i in GameState.get_active_rack_count():
			var mid := GameState.get_rack_auto_seed(i+1)
			if GameState.racks[i].mushroom_id=="" and not GameState.can_auto_sow(mid):
				var status := "İlk otomatik hasat depoya ulaştı." if flags.has("auto_harvest") else "4/5"
				_guide_step("%s   Raf %d için %s poşeti yok. Kendin hazırla veya Poşet düğmesinden alıma izin ver. Tanesi %d TL." % [status,i+1,GameData.mushroom_by_id[mid].ui.name,GameState.get_bag_cost_tl(GameState.base_for(mid))],"Poşet hazırla","batch")
				return
		if not flags.has("auto_supply_seen"):
			_guide_step("4/5   %s Poşet düğmesiyle değiştirebilirsin." % ("Stok bitince kasadan alınacak." if GameState.auto_buy_bags else "Yalnız stok kullanılır. Para harcanmaz."),"Bu ayarla devam et","supply")
		elif flags.has("auto_harvest"):
			_guide_step("Tamamlandı   •   Otomatik hasat depoya ulaştı. Satış için Mehmet’i seç, 2 kg stokta yola çıkar.","Satış işçisini göster","sales")
		elif GameState.game_speed<=0 or GameState.lesson_paused:
			_guide_step("5/5   Oyun duraklatıldı. Devam edince işçiler rafları kontrol eder.","Rafları gör","all")
		else:
			_guide_step("5/5   %s  %s" % ["Poşet açıldı." if flags.has("auto_open") else ("Ekim yapıldı." if flags.has("auto_sow") else "Döngü açık."),GameState.rack_cycle_status()],"Rafları izle","all")

func _guide_action() -> void:
	match lesson_target:
		"type": choose_rack.emit()
		"hire","sales":
			index = 0 if lesson_target=="hire" else JOBS.find("sales_helper")
			refresh()
			var sc := find_parent("Scroll") as ScrollContainer
			if sc: TouchScrollHelper.attach(sc).reveal.call_deferred(action if action.visible else status)
			if action.visible and not action.disabled: action.grab_focus()
		"loop": GameState.set_rack_cycle(true)
		"supply":
			GameState.progression.record("auto_supply_seen")
			GameState.save_game()
		"cash": EventBus.cashbook_requested.emit(false)
		_:
			destination = lesson_target
			_open()
	refresh()

func _fit_controls() -> void:
	quick.columns = 4 if size.x >= 840 else 2
	controls.columns = 3 if size.x >= 840 else 1

func _quick_action(key: String) -> void:
	var job := str(GameState.RACK_STEPS.get(key,""))
	if job != "" and GameState.is_worker_hired(job):
		index = JOBS.find(job)
	elif key == "climate" or not GameState.hired_workers.is_empty():
		GameState.toggle_auto_setting(key)
	refresh()

func _refresh_switches() -> void:
	var keys := AUTO_STEPS.keys()
	var cols := quick.columns
	for i in keys.size():
		var key: String = keys[i]
		var job := str(GameState.RACK_STEPS.get(key,""))
		var staffed := job != "" and GameState.is_worker_hired(job)
		var active := staffed or bool(GameState.auto_settings[key])
		var b: Button = switches[key]
		b.disabled = key != "climate" and GameState.hired_workers.is_empty()
		var state := "Açık" if active else "Kapalı"
		if staffed: state = GameState.get_worker_def(job).first_name
		elif key == "climate" and active: state = "Can"
		elif b.disabled: state = "Kilitli"
		b.text = AUTO_STEPS[key] + "  •  " + state
		b.theme_type_variation = &"GreenButton" if active else &"WoodButton"
		b.focus_neighbor_left = switches[keys[i-1]].get_path()
		b.focus_neighbor_right = switches[keys[(i+1)%keys.size()]].get_path()
		b.focus_neighbor_top = switches[keys[i-cols]].get_path() if i>=cols else NodePath()
		b.focus_neighbor_bottom = switches[keys[i+cols]].get_path() if i+cols<keys.size() else (previous if i%cols<cols/2 else next).get_path()
	previous.focus_neighbor_top = switches[keys[-cols]].get_path() if not GameState.hired_workers.is_empty() else switches.climate.get_path()
	next.focus_neighbor_top = switches.climate.get_path()

func _process(delta: float) -> void:
	if not is_visible_in_tree(): return
	elapsed+=delta
	if elapsed<0.25: return
	elapsed=0.0
	refresh()

func _select(step: int) -> void:
	index = wrapi(index+step,0,JOBS.size())
	refresh()

func _change() -> void:
	var id: String = JOBS[index]
	if id=="sales_helper" and GameState.is_worker_hired(id):
		GameState.toggle_auto_sales()
	else:
		GameState.hire_worker(id)
	refresh()

func _open() -> void:
	match destination:
		"depot","all": EventBus.racks_modal_requested.emit(destination)
		"batch","pack": EventBus.station_requested.emit(destination,"worker")
		"facility": EventBus.workshop_tab_requested.emit("facility")
		"sale": EventBus.drawer_requested.emit("market")
		"equipment": EventBus.workshop_tab_requested.emit("equipment")

func _need(message: String, link: String, text: String) -> String:
	destination = link
	fix.text = text
	return message

func _job_status(id: String) -> String:
	var s := GameState.supplies
	var racks := GameState.racks.slice(0,GameState.get_active_rack_count())
	match id:
		"sales_helper": return GameState.auto_sales_status()
		"harvest_worker":
			if GameState.harvest_space_needed() > 0: return "Hasat için depoda yer bekliyor."
			if s.used()>=s.capacity(): return "Depo dolu."
			var note := GameState.harvest_worker_status()
			if note=="Poşet bekliyor": return _need("Poşet bekliyor. Stok hazırla veya kasadan alımı aç.","batch","Poşet hazırla")
			if note in ["Boş rafa ek","Rafı şokla","Karantinaya bak"]: return _need(note,"all","Rafları aç")
			return note
		"compost_master":
			var mid := GameState.worker_batch_target()
			if mid=="": return "Raflar için yeterli poşet var."
			var q := GameState.batch_quote(0,mid,[],"",s.draft(mid))
			if q.rent>0: return _need("Kurulacaklar   •   "+", ".join(q.missing),"equipment","Ekipmana git")
			if s.liners[q.liner]<q.bags: return _need(s.LINERS[q.liner]+" bekliyor.","batch","Poşet al")
			if GameState.cash<q.cost: return _need("Malzeme parası bekliyor.","sale","Pazara git")
			return GameData.mushroom_by_id[mid].ui.name+" için hazırlayacak."
		"lab_technician":
			for i in racks.size():
				if racks[i].mushroom_id!="" or racks[i].mold_id!="": continue
				var mid := GameState.get_rack_auto_seed(i+1)
				if GameState.can_auto_sow(mid): return "Boş raflara ekim yapılacak."
			return "Boş raf veya uygun poşet bekliyor."
		"incubation_keeper":
			if racks.any(func(r):return r.stage=="ready_to_fruit" and r.mold_id==""): return "Poşet açılacak."
			return "Poşetlerin hazır olmasını bekliyor."
		"packaging_clerk":
			if GameState.storehouse.packable_kg()<=0: return "Yeni hasat bekliyor."
			if s.wipes<=0: return _need("Satış seti bekliyor.","pack","Satış seti al")
			return "Taze ürünler paketlenecek."
	return ""

func refresh() -> void:
	if not is_node_ready() or not is_visible_in_tree(): return
	_refresh_switches()
	_guide()
	var id: String = JOBS[index]
	var worker := GameState.get_worker_def(id)
	var hired := GameState.is_worker_hired(id)
	var on := GameState._is_worker_auto(id)
	var locked: bool = GameState.facility_level<worker.unlock_facility_lv
	var running := GameState.game_speed>0 and not GameState.lesson_paused and not GameState.ledger.closed()
	var count := GameState.cycle_count()
	var staffed := 0
	for job in GameState.RACK_STEPS.values():
		if GameState.is_worker_hired(job): staffed += 1
	supply.visible = not GameState.hired_workers.is_empty()
	controls.visible = supply.visible
	overview.visible = supply.visible
	loop.visible = supply.visible and staffed < 3
	if supply.visible:
		var shortage := GameState.harvest_space_needed()
		var blocked := shortage > 0 or GameState.supplies.used() >= GameState.supplies.capacity()
		depot.text = ("Depoyu aç  •  %.1f kg eksik" % shortage).replace(".",",") if shortage > 0 else "Depoyu aç"
		depot.theme_type_variation = &"ActiveTabButton" if blocked else &"WoodButton"
		overview.text = "Raf döngüsü   •   %d/3 açık   •   %s" % [count,GameState.rack_cycle_status()]
		loop.text = "İşçisiz adımları kapat" if count==3 else "Döngüyü başlat"
		loop.theme_type_variation=&"WoodButton" if count==3 else &"GreenButton"
		supply.text = "Poşet   •   Stok bitince kasadan al" if GameState.auto_buy_bags else "Poşet   •   Yalnız stok"
		loop.focus_neighbor_bottom = supply.get_path()
		loop.focus_neighbor_right = supply.get_path()
		supply.focus_neighbor_left = loop.get_path() if loop.visible else NodePath()
	portrait.texture = load("res://assets/workers/%s.png" % id)
	title.text = "%s  •  %s   (%d/%d)" % [worker.first_name,TITLES[index],index+1,JOBS.size()]
	title.autowrap_mode = TextServer.AUTOWRAP_OFF
	help.text = TASKS[index]
	detail.text = "Günlük ücret   •   %d TL" % worker.daily_wage_tl
	action.disabled = hired or locked or GameState.cash<worker.hire_cost_tl
	action.visible = not hired
	action.theme_type_variation = &"WoodButton" if on else &"GreenButton"
	action.text = "İşe Al ve başlat   •   %d TL" % worker.hire_cost_tl
	if id=="sales_helper" and hired:
		action.disabled = false
		action.visible = true
		action.text = "Oto satış  •  " + ("Açık" if GameState.auto_sales else "Kapalı")
		action.theme_type_variation = &"GreenButton" if GameState.auto_sales else &"WoodButton"
	destination = ""
	if not hired:
		status.text = "İşe alınınca otomatik çalışır."
		if locked: status.text = _need("Tesis %d gerekli." % worker.unlock_facility_lv,"facility","Tesise git")
		elif action.disabled: status.text = "%d TL eksik." % (worker.hire_cost_tl-GameState.cash)
	else:
		status.text = _job_status(id) if id=="sales_helper" else "Otomatik   •   "+_job_status(id)
		if id!="sales_helper": detail.text += "   •   %d sn sonra kontrol" % maxi(1,ceili((12.0-GameState._worker_auto_timer)/GameState.game_speed)) if running else "   •   Oyun durdu"
	meter.visible = on and id!="sales_helper"
	meter.value = GameState._worker_auto_timer
	fix.visible = destination!=""
	fix.theme_type_variation = &"GreenButton"
	var first := loop if loop.visible else supply
	var target := first.get_path() if supply.visible else NodePath()
	var last := previous.get_path()
	if fix.visible or not action.disabled:
		var primary := fix if fix.visible else action
		primary.focus_neighbor_top = previous.get_path()
		primary.focus_neighbor_bottom = target
		target = primary.get_path()
		last = target
	for b in [previous,next]:
		b.focus_neighbor_bottom = target
	loop.focus_neighbor_top = last
	supply.focus_neighbor_top = loop.get_path() if loop.visible and controls.columns == 1 else last
	supply.focus_neighbor_right = depot.get_path()
	supply.focus_neighbor_bottom = depot.get_path() if controls.columns == 1 else NodePath()
	depot.focus_neighbor_left = supply.get_path()
	depot.focus_neighbor_top = supply.get_path() if controls.columns == 1 else last
