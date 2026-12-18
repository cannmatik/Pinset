extends PanelContainer
## The same controls in Team and Workshop operate the same saved jobs.
const JOBS := ["harvest_worker","compost_master","lab_technician","incubation_keeper","packaging_clerk"]
const TITLES := ["Hasat","Kompost","Ekim","Poşet açma","Paketleme"]
const TASKS := [
	"Olgun ürünleri toplar ve depoya taşır.",
	"Bir türün stoğu 4 poşetin altına düşünce yenisini hazırlar.",
	"Rafın türüne uygun poşeti kullanır. Alış iznine uyar.",
	"Hazır poşetleri açıp büyümeyi başlatır.",
	"Satış setleriyle hasadı paketler. Önce en ucuz seti kullanır."
]
var index := 0
var box := VBoxContainer.new()
var title := Label.new()
var help := Label.new()
var status := Label.new()
var detail := Label.new()
var summary := Label.new()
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
	box.add_theme_constant_override("separation",8)
	box.add_child(overview)
	overview.theme_type_variation=&"InkBoldLabel"
	overview.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	box.add_child(loop)
	box.add_child(supply)
	loop.pressed.connect(func():
		GameState.set_rack_cycle(GameState.cycle_count()!=3)
		refresh())
	supply.pressed.connect(func():
		GameState.toggle_bag_supply()
		refresh())
	var nav := HBoxContainer.new()
	box.add_child(nav)
	nav.add_child(previous)
	nav.add_child(title)
	nav.add_child(next)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.size_flags_horizontal = SIZE_EXPAND_FILL
	for label in [title,help,status,detail,summary]:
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
	for b in [previous,next,action,fix,loop,supply]:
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
	if GameState.is_worker_hired(id):
		GameState.toggle_worker_auto(id)
		AudioManager.play_sfx("switch")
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
		"harvest_worker":
			if s.used()>=s.capacity(): return _need("Depo dolu.","depot","Depoyu aç")
			for r in racks:
				if r.progress>=100 and r.mushroom_id!="" and r.mold_id=="":
					if GameState.harvest_amount(r)+s.used()>s.capacity()+0.001: return _need("Hasat depoya sığmıyor.","depot","Depoyu aç")
					return "Sıradaki kontrolde hasat edilecek."
			return "Ürünlerin olgunlaşmasını bekliyor."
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
	var id: String = JOBS[index]
	var worker := GameState.get_worker_def(id)
	var hired := GameState.is_worker_hired(id)
	var on := GameState._is_worker_auto(id)
	var locked: bool = GameState.facility_level<worker.unlock_facility_lv
	var running := GameState.game_speed>0 and not GameState.lesson_paused and not GameState.ledger.closed()
	var count := GameState.cycle_count()
	var missing := PackedStringArray()
	for key in GameState.RACK_STEPS:
		if not GameState.rack_step_active(key): missing.append({"inoculate":"Aşıla","shock":"Şokla","harvest":"Hasat"}[key])
	overview.text = "Aşıla  >  Şokla  >  Hasat  >  Yeniden ek"
	loop.visible = not GameState.hired_workers.is_empty()
	supply.visible = loop.visible
	if loop.visible:
		overview.text += "\n"+("Kapalı   •   "+", ".join(missing) if count<3 else "Raf döngüsü açık")
		overview.text += "\n"+GameState.rack_cycle_status()
		loop.text = "Döngüyü durdur" if count==3 else "Döngüyü başlat   •   %d/3 açık" % count
		loop.theme_type_variation=&"WoodButton" if count==3 else &"GreenButton"
		supply.text = "Poşet   •   Stok bitince kasadan al" if GameState.auto_buy_bags else "Poşet   •   Yalnız stok"
		loop.focus_neighbor_bottom=supply.get_path()
		supply.focus_neighbor_top=loop.get_path()
		supply.focus_neighbor_bottom=previous.get_path()
		for b in [previous,next]: b.focus_neighbor_top=supply.get_path()
	summary.text = "İlk işçiden sonra raf döngüsünü açabilirsin." if not loop.visible else "İşçisiz adımlarda düşük ustalık kayıp yaratabilir."
	title.text = "%d/5   •   %s" % [index+1,TITLES[index]]
	help.text = worker.name+"\n"+TASKS[index]
	detail.text = "Günlük ücret   •   %d TL" % worker.daily_wage_tl
	action.disabled = not hired and (locked or GameState.cash<worker.hire_cost_tl)
	action.theme_type_variation = &"WoodButton" if on else &"GreenButton"
	action.text = ("Durdur" if on else "Yeniden başlat") if hired else "İşe Al ve başlat   •   %d TL" % worker.hire_cost_tl
	destination = ""
	if not hired:
		status.text = "Yalnız hasat yapar." if index==0 else "İşçi bekliyor."
		if locked: status.text = _need("Tesis %d gerekli." % worker.unlock_facility_lv,"facility","Tesise git")
		elif action.disabled: status.text = "%d TL eksik." % (worker.hire_cost_tl-GameState.cash)
	elif not on:
		status.text = "İş durdu. Günlük ücret devam eder."
	else:
		status.text = "Açık   •   "+_job_status(id)
		detail.text += "   •   %d sn sonra kontrol" % maxi(1,ceili((12.0-GameState._worker_auto_timer)/GameState.game_speed)) if running else "   •   Oyun durdu"
	meter.visible = on
	meter.value = GameState._worker_auto_timer
	fix.visible = destination!=""
	fix.theme_type_variation = &"GreenButton"
	for b in [previous,next]:
		b.focus_neighbor_bottom = (fix if fix.visible else action if not action.disabled else next).get_path()
	fix.focus_neighbor_top = previous.get_path()
	fix.focus_neighbor_bottom = (action if not action.disabled else next).get_path()
	action.focus_neighbor_top = (fix if fix.visible else previous).get_path()
