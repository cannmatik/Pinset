extends VBoxContainer
## Defter ile aynı çekmeceyi ve kaydırma alanını paylaşır.
var story = GameState.story
var book: Control
var buttons: Array[Button] = []

const TEX_CHECK := preload("res://assets/ui/icons/icon_check_installed.png")
const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const TEX_RD := preload("res://assets/ui/icons/icon_rd_flask.png")
const TEX_STAR_REP := preload("res://assets/ui/icons/icon_star_rep.png")
const TEX_MAP := preload("res://assets/ui/icons/icon_map_besiktas.png")

const PORTRAITS := {
	"Can": "res://assets/nano_banana_3/can_buyuk_model_2k.png",
	"Doğa": "res://assets/nano_banana_3/doga_buyuk_model_2k.png",
	"Doğaç": "res://assets/nano_banana_3/dogac_buyuk_model_2k.png",
	"Sude": "res://assets/nano_banana_3/sude_portre.png",
	"Kral Rıfkı": "res://assets/ui/kral_rifki_portre_pixel.png",
	"Rıfkı": "res://assets/ui/kral_rifki_portre_pixel.png",
	"Misel Muhittin": "res://assets/map/muhittin.png",
	"Muhittin": "res://assets/map/muhittin.png",
	"Selçuk": "res://assets/map/selcuk.png",
	"Nihat": "res://assets/map/nihat.png",
}

const DISTRICT_BACKDROPS := {
	"ihlamurdere": "res://assets/map/ihlamurdere.webp",
	"koyici": "res://assets/map/koyici.png",
	"akaretler": "res://assets/map/akaretler.webp",
	"meydan_iskele": "res://assets/map/meydan_iskele.webp",
	"fulya_hal": "res://assets/map/fulya_hal.webp",
	"ortakoy": "res://assets/map/ortakoy.png",
}

const TEX_RIFKI_TRUCK := preload("res://assets/ui/kral_rifki_truck_pixel.png")
const RIFKI_SIDEKICKS := [
	["Turgut", "Hal Şoförü", "yanci_turgut_0", "Abi Rıfkı Bey yolladı, bu balkondan çıkan mantarı çarşıya sokturmam dedi ama... vallahi kokusu buradan mis gibi geliyor!"],
	["Kamil", "Komisyoncu Çırağı", "yanci_kamil_0", "Patron duymasın ama sizin istiridyeler haldekilerden taze, iki kasa kenara ayırır mısınız?"],
]

func label_for(box: Control, message: String, bold := false) -> void:
	var l := Label.new()
	l.theme_type_variation = &"InkBoldLabel" if bold else &"InkLabel"
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.text = message
	box.add_child(l)

func card(title: String, line: String) -> VBoxContainer:
	var panel := PanelContainer.new()
	panel.theme_type_variation = &"ParchmentCard"
	add_child(panel)
	var lines := VBoxContainer.new()
	lines.add_theme_constant_override("separation",6)
	panel.add_child(lines)
	label_for(lines,title,true)
	if not line.is_empty():
		label_for(lines,line)
	return lines

func _card_in(parent: Control) -> VBoxContainer:
	var panel := PanelContainer.new()
	panel.theme_type_variation = &"ParchmentCard"
	panel.size_flags_horizontal = SIZE_EXPAND_FILL
	parent.add_child(panel)
	var lines := VBoxContainer.new()
	lines.add_theme_constant_override("separation",6)
	panel.add_child(lines)
	return lines

func _pill(parent: Control, text: String, icon_tex: Texture2D = null, variation: StringName = &"BrassPill") -> PanelContainer:
	var p := PanelContainer.new()
	p.theme_type_variation = variation
	p.size_flags_horizontal = SIZE_SHRINK_BEGIN
	parent.add_child(p)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation",5)
	p.add_child(row)
	if icon_tex != null:
		_pixel_icon(row, icon_tex, 18)
	var l := Label.new()
	l.text = text
	l.theme_type_variation = &"Label" if variation == &"BrassPill" else &"InkBoldLabel"
	row.add_child(l)
	return p

func _pixel_icon(parent: Control, tex: Texture2D, sz: int = 20) -> TextureRect:
	var ico := TextureRect.new()
	ico.texture = tex
	ico.texture_filter = TEXTURE_FILTER_NEAREST
	ico.custom_minimum_size = Vector2(sz, sz)
	ico.size_flags_vertical = SIZE_SHRINK_CENTER
	ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	parent.add_child(ico)
	return ico

func _speaker_texture(speaker: String, fallback_area: String = "") -> Texture2D:
	if speaker == "Raisa Hoca" or speaker.begins_with("Raisa"):
		return book.TEX_RAISA_STARDEW
	for key in PORTRAITS:
		if speaker == key or speaker.begins_with(key):
			var p: String = PORTRAITS[key]
			if ResourceLoader.exists(p): return load(p)
	if fallback_area != "" and DISTRICT_BACKDROPS.has(fallback_area):
		var bp: String = DISTRICT_BACKDROPS[fallback_area]
		if ResourceLoader.exists(bp): return load(bp)
	return null

func _has_portrait(speaker: String) -> bool:
	if speaker == "Raisa Hoca" or speaker.begins_with("Raisa"): return true
	for key in PORTRAITS:
		if speaker == key or speaker.begins_with(key): return true
	return false

func _backdrop(parent: Control, area: String, height: float) -> void:
	var path: String = DISTRICT_BACKDROPS.get(area, "")
	if path == "" or not ResourceLoader.exists(path): return
	var img := TextureRect.new()
	img.texture = load(path)
	img.texture_filter = TEXTURE_FILTER_NEAREST
	img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	img.custom_minimum_size.y = height
	img.size_flags_horizontal = SIZE_EXPAND_FILL
	parent.add_child(img)

func _quote_stage(parent: Control, speaker: String, quote: String, area: String = "") -> void:
	var stage := BoxContainer.new()
	stage.vertical = book._compact and quote.length() > 95
	stage.add_theme_constant_override("separation",10)
	parent.add_child(stage)
	var tex := _speaker_texture(speaker, area)
	if tex != null:
		var frame := PanelContainer.new()
		frame.theme_type_variation = &"BrassPill"
		frame.size_flags_vertical = SIZE_SHRINK_CENTER
		frame.size_flags_horizontal = SIZE_SHRINK_BEGIN
		stage.add_child(frame)
		var pic := TextureRect.new()
		pic.texture = tex
		pic.texture_filter = TEXTURE_FILTER_NEAREST
		var is_face := _has_portrait(speaker)
		pic.custom_minimum_size = Vector2(68,68) if book._compact else Vector2(86,86)
		pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED if is_face else TextureRect.STRETCH_KEEP_ASPECT_COVERED
		frame.add_child(pic)
	var speech := _card_in(stage)
	speech.add_theme_constant_override("separation",4)
	_pill(speech, speaker)
	label_for(speech, "“" + quote + "”")

func _reward_row(parent: Control, rd: int = 5, rep: int = 1) -> void:
	var row := HFlowContainer.new()
	row.add_theme_constant_override("h_separation",8)
	row.add_theme_constant_override("v_separation",4)
	parent.add_child(row)
	_pill(row, "+%d Ar-Ge" % rd, TEX_RD)
	_pill(row, "+%d İtibar" % rep, TEX_STAR_REP)

func action(box: Control, title: String, cb: Callable, enabled := true) -> void:
	var b := Button.new()
	b.text = title
	b.theme_type_variation = &"GreenButton" if enabled else &"WoodButton"
	b.custom_minimum_size = Vector2(48, 48)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.disabled = not enabled
	b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	b.pressed.connect(cb)
	box.add_child(b)
	if enabled:
		buttons.append(b)

func portrait(box: Control, path: String, hidden_identity := false) -> void:
	var pic := TextureRect.new()
	pic.texture = load(path)
	if hidden_identity: pic.self_modulate = Color.BLACK
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	pic.custom_minimum_size.y = 140
	pic.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	box.add_child(pic)

func view(id: int) -> void:
	book.open_story(id)

func build(owner_book: Control, selected: int) -> void:
	book = owner_book
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	add_theme_constant_override("separation",8)
	var st: Dictionary = story.state
	if selected == -9 and GameState.company_founded:
		var episode := preload("res://scripts/ui/drawers/MarketStory.gd").new()
		add_child(episode)
		episode.start(book)
	elif selected == -10:
		_business()
	elif selected == -6:
		_history()
	elif selected == -7:
		_library()
	elif selected == -8 and st.end >= 0 and st.end < story.FINALE.size() and story.progress()==100:
		_ending()
	elif selected >= 0 and story.catalog().has(selected):
		_shop(selected)
	elif selected == -5 and story.phone_available():
		_phone()
	elif selected == -2:
		_supply()
	elif selected == -4 and story.NAMES.has(book.page_area):
		action(self,"<  Deftere dön",view.bind(-1))
		_chapter(book.page_area)
	elif selected == -3:
		_regulars()
	else:
		_home()
	if not buttons.is_empty():
		for i in buttons.size():
			buttons[i].focus_neighbor_top = buttons[(i-1+buttons.size())%buttons.size()].get_path()
			buttons[i].focus_neighbor_bottom = buttons[(i+1)%buttons.size()].get_path()
		if InputHelper.is_gamepad():
			buttons[0].call_deferred("grab_focus")

func _seal_lead() -> void:
	if not GameState.company_founded or not story.state.proof or story.revealed(): return
	var box := _card_in(self)
	var top := HFlowContainer.new()
	top.add_theme_constant_override("h_separation",8)
	top.add_theme_constant_override("v_separation",4)
	box.add_child(top)
	_pill(top, "Fulya Hal")
	_pill(top, "Delil bulundu")
	label_for(box,"Rıfkı kimin için çalışıyor?   •   " + str(story.state.source),true)
	label_for(box,"Bereket’in sorunlu poşetlerini bu fişle eşleştirdin. Mührü Raisa tanıyabilir. Başka fiş arama.")
	_meter(box, "Raisa ile bağ", mini(40, GameState.raisa_score), 40)
	if GameState.raisa_score < 40:
		label_for(box,"Raisa’ya numune sun. Bağınız %d/40." % GameState.raisa_score,true)
	else:
		label_for(box,"Raisa incelemeye hazır.",true)
	if not GameState.is_district_unlocked("fulya_hal"):
		label_for(box,"Rıfkı’nın depoları kapalı. Önce Fulya Hal’i aç.")
		var req := GameState.can_unlock_district("fulya_hal")
		if not req.ok: label_for(box,req.reason)
		action(box,"Fulya Hal’i aç   •   %d TL" % req.cost,_unlock_fulya,req.ok)
	elif GameState.raisa_score < 40:
		action(box,"Raisa’nın panosuna git",book.set_subtab.bind("raisa"))
	else:
		label_for(box,"Telefon kaydını dinle, sonra mührü Raisa’ya göster.")
		action(box,"Rıfkı’nın telefonunu dinle",_follow_lead)

func _unlock_fulya() -> void:
	if GameState.unlock_district("fulya_hal"): view(-1)

func _follow_lead() -> void:
	# Önceden kazanılan adımların ödülleri tek kez verilir. Mühür oyuncuya kalır.
	while story.state.steps.fulya_hal < 3:
		if not story.claim("fulya_hal",true): return
	GameState.save_game()
	_listen()

func _business() -> void:
	var p := GameState.progression
	var nav := BoxContainer.new()
	nav.vertical = book._compact
	nav.add_theme_constant_override("separation",6)
	add_child(nav)
	action(nav,"<  Görevlere dön",view.bind(-1))
	buttons.back().theme_type_variation = &"WoodButton"
	action(nav,"Otomasyon nasıl kurulur?",EventBus.job_requested.emit.bind("auto" if GameState.facility_level>=2 else "facility"))
	buttons.back().theme_type_variation = &"WoodButton"

	var levels := range(1,GameState.facility_level+1)
	var total_jobs := levels.size() * 5
	var total_done := 0
	for lv in levels:
		total_done += p.JOBS.slice((lv-1)*5,lv*5).filter(func(job): return p.job_done(job[0])).size()
	var summary := _card_in(self)
	var sum_head := HBoxContainer.new()
	sum_head.add_theme_constant_override("separation",8)
	summary.add_child(sum_head)
	var sum_title := Label.new()
	sum_title.theme_type_variation = &"InkTitleLabel"
	sum_title.text = "Atölye İşletme Özeti"
	sum_title.size_flags_horizontal = SIZE_EXPAND_FILL
	sum_title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sum_head.add_child(sum_title)
	_pill(sum_head, "%d/%d" % [total_done, total_jobs], TEX_CHECK if total_done == total_jobs else null)
	_meter(summary, "Açık tesis görevleri", total_done, maxi(1, total_jobs), false)

	var active_job := p.next_job()
	var active_key := str(active_job[0]) if not active_job.is_empty() else ""
	levels.reverse()
	for lv in levels:
		var group := p.JOBS.slice((lv-1)*5,lv*5)
		var done := group.filter(func(job):return p.job_done(job[0])).size()
		var tier: Dictionary = GameData.besiktas_db.facility_tiers[lv-1]
		var box := _card_in(self)
		var head := HBoxContainer.new()
		head.add_theme_constant_override("separation",8)
		box.add_child(head)
		var t_lbl := Label.new()
		t_lbl.theme_type_variation = &"InkBoldLabel"
		t_lbl.text = String(tier.short_name)
		t_lbl.size_flags_horizontal = SIZE_EXPAND_FILL
		t_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		head.add_child(t_lbl)
		if done == 5:
			_pill(head, "Usta", TEX_CHECK)
		else:
			_pill(head, "%d/5" % done)
		_meter(box, "", done, 5, false)
		if done == 5:
			var badge := Label.new()
			badge.theme_type_variation = &"SuccessLabel"
			badge.text = "Ustalık rozeti kazanıldı"
			box.add_child(badge)
		for job in group:
			if p.job_done(job[0]):
				var done_row := HBoxContainer.new()
				done_row.add_theme_constant_override("separation",8)
				box.add_child(done_row)
				_pixel_icon(done_row, TEX_CHECK, 20)
				var done_lbl := Label.new()
				done_lbl.theme_type_variation = &"SuccessLabel"
				done_lbl.text = "Tamam   •   " + job[1]
				done_lbl.size_flags_horizontal = SIZE_EXPAND_FILL
				done_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
				done_row.add_child(done_lbl)
			else:
				action(box,job[1]+"   >   Git",EventBus.job_requested.emit.bind(job[2]))
				buttons.back().theme_type_variation = &"GreenButton" if job[0] == active_key else &"WoodButton"

func _home() -> void:
	var next_job := GameState.progression.next_job()
	var caption := "İşletme   •   "+(str(next_job[1]) if not next_job.is_empty() else "Görevler tamam")
	var biz_card := _card_in(self)
	var biz_top := HBoxContainer.new()
	biz_top.add_theme_constant_override("separation",8)
	biz_card.add_child(biz_top)
	var biz_done := 0
	var biz_total := GameState.facility_level * 5
	for lv in range(1, GameState.facility_level + 1):
		biz_done += GameState.progression.JOBS.slice((lv-1)*5, lv*5).filter(func(job): return GameState.progression.job_done(job[0])).size()
	_pixel_icon(biz_top, TEX_CHECK if biz_done == biz_total else TEX_STAR_REP, 20)
	var biz_lbl := Label.new()
	biz_lbl.theme_type_variation = &"InkBoldLabel"
	biz_lbl.text = "Atölye İşletme Görevleri"
	biz_lbl.size_flags_horizontal = SIZE_EXPAND_FILL
	biz_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	biz_top.add_child(biz_lbl)
	_pill(biz_top, "%d/%d" % [biz_done, biz_total])
	_meter(biz_card, "", biz_done, maxi(1, biz_total), false)
	action(biz_card,caption,view.bind(-10))
	buttons.back().theme_type_variation = &"WoodButton"

	var st: Dictionary = story.state
	_seal_lead()
	if GameState.company_founded and not st.case_paid:
		var ep := _card_in(self)
		var ep_row := HBoxContainer.new()
		ep_row.add_theme_constant_override("separation",8)
		ep.add_child(ep_row)
		_pill(ep_row, "ÖZEL BÖLÜM")
		action(ep,"Sude arıyor   •   On Üçüncü Kasa" if st.case_line == 0 else "On Üçüncü Kasa   •   Devam et",view.bind(-9))

	var next := ""
	var locked := ""
	for area in story.NAMES:
		if not GameState.is_district_unlocked(area):
			if locked == "": locked = area
			continue
		var q: Array = story.chapter(area)
		if q.is_empty(): continue
		if next == "": next = area
		if story.value(area) >= int(q[4]):
			next = area
			break
	if st.steps.fulya_hal in [1,2,3,4] and GameState.is_district_unlocked("fulya_hal"): next = "fulya_hal"
	if next == "": next = locked
	if next != "":
		_chapter(next)
	else:
		var top := _card_in(self)
		_backdrop(top, "ortakoy", 92 if book._compact else 118)
		_pill(top, "Beşiktaş  %100", TEX_CHECK)
		label_for(top,"İstanbul yakında. Mahallende üretime ve satışa devam edebilirsin.",true)
		action(top,"Evdeki buluşmayı izle",_replay_ending)

	if _group("districts","Beşiktaş  %%%d" % story.progress()):
		var grid := GridContainer.new()
		grid.columns = 1 if book._compact else 2
		grid.size_flags_horizontal = SIZE_EXPAND_FILL
		grid.add_theme_constant_override("h_separation",8)
		grid.add_theme_constant_override("v_separation",8)
		add_child(grid)
		for area in story.NAMES:
			var unlocked := GameState.is_district_unlocked(area)
			var step := int(st.steps[area])
			var ready := unlocked and step < 5 and story.value(area) >= int(story.chapter(area)[4])
			var progress := "%d/5" % step
			if not unlocked: progress = "Açılış şartları"
			elif step == 5: progress = "5/5   •   Tamamlandı"
			elif ready: progress += "   •   Ödül hazır"
			var dcard := _card_in(grid)
			var dtop := HBoxContainer.new()
			dtop.add_theme_constant_override("separation",8)
			dcard.add_child(dtop)
			var bp: String = DISTRICT_BACKDROPS.get(area, "")
			if bp != "" and ResourceLoader.exists(bp):
				var thumb := TextureRect.new()
				thumb.texture = load(bp)
				thumb.texture_filter = TEXTURE_FILTER_NEAREST
				thumb.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
				thumb.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
				thumb.custom_minimum_size = Vector2(52,38)
				thumb.self_modulate = Color.WHITE if unlocked else Color(0.55,0.55,0.55,1.0)
				dtop.add_child(thumb)
			var dname := Label.new()
			dname.theme_type_variation = &"InkBoldLabel"
			dname.text = story.NAMES[area]
			dname.size_flags_horizontal = SIZE_EXPAND_FILL
			dname.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			dtop.add_child(dname)
			if not unlocked:
				_pixel_icon(dtop, TEX_LOCK, 20)
			elif step == 5:
				_pixel_icon(dtop, TEX_CHECK, 20)
			elif ready:
				_pixel_icon(dtop, TEX_STAR_REP, 20)
			_meter(dcard, "", step if unlocked else 0, 5)
			action(dcard,"%s   •   %s" % [story.NAMES[area],progress],book.open_area.bind(area))
			if not ready:
				buttons.back().theme_type_variation = &"WoodButton"

	if _group("people","Dostlar ve esnaf"):
		var people_row := BoxContainer.new()
		people_row.vertical = book._compact
		people_row.add_theme_constant_override("separation",6)
		add_child(people_row)
		action(people_row,"Raisa’nın panosu",book.set_subtab.bind("raisa"))
		buttons.back().theme_type_variation = &"WoodButton"
		if GameState.progression.allows("team"):
			action(people_row,"Mahalle esnafı",view.bind(-3))
			buttons.back().theme_type_variation = &"WoodButton"
		if st.rival:
			var rival_card := _card_in(self)
			var r_row := HBoxContainer.new()
			r_row.add_theme_constant_override("separation",8)
			rival_card.add_child(r_row)
			_pixel_icon(r_row, TEX_CHECK, 20)
			label_for(r_row,"Rekabet rozeti   •   Rıfkı’nın tekeli kırıldı.",true)

func _library() -> void:
	var cafe := GameState.adeks
	if _group("ideas","Adeks   •   Fikir defteri   %d/4" % cafe.notes.size()):
		for idea in cafe.IDEAS:
			if not cafe.notes.has(idea[0]): continue
			var note := card("%s   •   %d. gün" % [idea[0],cafe.notes[idea[0]]],idea[2])
			var locked: bool = GameState.facility_level<2 and idea[4]!="market"
			action(note,"Konteyneri incele" if locked else idea[3],EventBus.job_requested.emit.bind("facility" if locked else idea[4]))
		action(self,"Adeks’te buluş",EventBus.station_requested.emit.bind("adeks","book"))
		return
	if _group("how","Nasıl yaparım?"):
		var racks := card("Ekim ve hasat","Boş rafta Aşıla’yı seç. Büyümeye hazır poşeti Şokla (Çiz) ile aç, olgunlaşınca Hasat Et’e bas.")
		action(racks,"Rafları aç",func(): EventBus.racks_modal_requested.emit("all"))
		if GameState.progression.allows("depot"):
			var stock := card("Depo nerede?","Sağ altta Depo’ya dokun. Kalan süreyi kontrol et, yer açmak için sat veya depoyu büyüt.")
			action(stock,"Depoyu aç",func(): EventBus.racks_modal_requested.emit("depot"))
		if GameState.sales_ready():
			var sale := card("Nasıl satarım?","Sude +%25 kazanır. Hızlı Satış hemen öder. Mehmet 2 kg olunca yarısını %10 ucuza satar. Pazar’dan kapatabilirsin.")
			action(sale,"Pazarı aç",func(): EventBus.drawer_requested.emit("market"))
		var jobs := card("Raflar kendiliğinden çalışsın","Hüseyin boş rafları doldurur ve hasat eder. Raf ayarlarında raf adına dokunup sıradaki türü seç. Stok bitince alış için ayrıca izin ver.")
		if GameState.progression.allows("workers"):
			action(jobs,"Otomasyonu aç",EventBus.job_requested.emit.bind("auto"))
		else:
			action(jobs,"Tesis koşullarını gör",func(): EventBus.workshop_tab_requested.emit("facility"))
		return
	_collection("mushrooms","Mantarlar","m_",GameData.mushrooms_db.list)
	_collection("substrates","Kompostlar","s_",GameData.substrates_db.list)
	_collection("crises","Atölye olayları","c_",GameData.crises_db.molds_pests_and_crises)

	if not GameState.progression.seen.is_empty() and _group("guide","Rehber • Öğrendiklerim"):
		var hints := preload("res://scripts/ui/TutorialDirector.gd").HINTS
		var notes := card("Karşılaştığın ipuçları","")
		for id in GameState.progression.seen:
			if hints.has(id): label_for(notes,"•  " + hints[id])

func _group(id: String,title: String) -> bool:
	var opened: bool = book.expanded_group == id
	action(self,("-   " if opened else "+   ") + title,book.expand.bind(id))
	buttons.back().theme_type_variation = &"ActiveTabButton" if opened else &"WoodButton"
	buttons.back().alignment = HORIZONTAL_ALIGNMENT_LEFT
	return opened

func _collection(section: String,title: String,prefix: String,entries: Array) -> void:
	var known := {}
	for entry in entries:
		var key: String = prefix+entry.id
		if GameState.progression.knows(key) or (prefix=="s_" and GameState.facility_level>=2):
			known[key] = entry.get("ui_title",entry.get("ui",{}).get("name",entry.id))
	if known.is_empty() or not _group(section,title+"  ("+str(known.size())+")"): return
	for key in known:
		action(self,known[key],book.open_entry.bind(section,key))
		buttons.back().set_meta("archive_key",key)

func _chapter(area: String) -> void:
	var st: Dictionary = story.state
	var count := int(st.steps[area])
	var name_text := "%s   •   %d/5" % [story.NAMES[area],count]
	if not GameState.is_district_unlocked(area):
		var req: Dictionary = GameState.can_unlock_district(area)
		var closed := _card_in(self)
		_backdrop(closed, area, 76 if book._compact else 100)
		var ch_head := HBoxContainer.new()
		ch_head.add_theme_constant_override("separation",8)
		closed.add_child(ch_head)
		_pill(ch_head, name_text, TEX_LOCK)
		label_for(closed,"Bölgeyi açabilirsin." if req.ok else str(req.get("reason","Önce bölgeyi aç.")),true)
		action(closed,"Açılış şartları",func(): EventBus.district_selected.emit(area))
		return
	var q: Array = story.chapter(area)
	if q.is_empty():
		var done_box := _card_in(self)
		_backdrop(done_box, area, 76 if book._compact else 100)
		_pill(done_box, name_text, TEX_CHECK)
		label_for(done_box,"Mahalle hatırası   •   " + str(story.chapters[area][4][0]),true)
		return
	var ready := story.value(area) >= int(q[4])
	var lines := _card_in(self)
	var header_row := HFlowContainer.new()
	header_row.add_theme_constant_override("h_separation",8)
	header_row.add_theme_constant_override("v_separation",4)
	lines.add_child(header_row)
	_pill(header_row, story.NAMES[area] + "  %d/5" % count, TEX_CHECK if ready else TEX_MAP)
	_pill(header_row, "Ödül hazır" if ready else "Aktif görev")
	var q_title := Label.new()
	q_title.theme_type_variation = &"InkTitleLabel"
	q_title.text = q[0]
	q_title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	lines.add_child(q_title)
	_quote_stage(lines, str(q[1]), str(q[2]), area)
	if count > 0:
		var prev_lbl := Label.new()
		prev_lbl.theme_type_variation = &"InkMutedLabel"
		prev_lbl.text = "Tamamladın  •  " + story.chapters[area][count-1][0]
		prev_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		lines.add_child(prev_lbl)
	if not ready:
		var do_box := _card_in(lines)
		var do_lbl := Label.new()
		do_lbl.theme_type_variation = &"InkBoldLabel"
		do_lbl.text = "Ne Yapmalısın?  " + _instruction(area, q)
		do_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		do_box.add_child(do_lbl)
	_meter(lines, story.objective(area), story.value(area), int(q[4]))
	_reward_row(lines, 5, 1)
	if q[3]=="investigate":
		if not st.proof:
			action(lines,"Teslimat fişini bul",view.bind(-2))
		elif GameState.raisa_score<40:
			action(lines,"Raisa’nın Panosu   •   %d/40" % GameState.raisa_score,book.set_subtab.bind("raisa"))
		else:
			action(lines,"Mührü Raisa Hoca’ya göster",_claim.bind(area))
	elif q[3]=="independent" and story.value(area) < int(q[4]):
		portrait(lines,"res://assets/map/muhittin.png")
		label_for(lines,"Raisa Hoca  •  Rıfkı’nın patronu Misel Muhittin. Fulya Hal’de onu görebilirsin.",true)
		action(lines,"Muhittin’i dinle",func(): book.voice_index=3; AudioManager.play_voice("story_0"); view(-6))
		_batch_button(lines,-1)
	elif ready:
		action(lines,"Görevi tamamla",_claim.bind(area))
	elif q[3] == "friend":
		action(lines,"Raisa’nın Panosu",func(): book.set_subtab("raisa"))
	elif q[3] == "trust":
		action(lines,"Esnafa git",view.bind(int(q[5])))
	elif q[3]=="evidence":
		label_for(lines,"Tedarik’te Basri’nin fişini kontrol et.")
		action(lines,"Tedarik defteri",view.bind(-2))
	elif q[3] == "contract":
		action(lines,"Kontrata git" if GameState.company_founded else "Şirket kur",EventBus.contract_requested.emit.bind(q[5]))
	elif q[3] == "sales":
		action(lines,"Pazara git",func(): EventBus.drawer_requested.emit("market"))
	elif q[3] == "district":
		action(lines,"Mahalleye git",func(): EventBus.visit_area.emit(area))
	elif q[3] in ["level","company"]:
		action(lines,"Tesise git",EventBus.workshop_tab_requested.emit.bind("facility"))
	else:
		action(lines,"Raflara git",func(): EventBus.racks_modal_requested.emit("all"))

func _instruction(area: String, q: Array) -> String:
	var left := int(q[4])-int(story.value(area))
	match q[3]:
		"harvest": return "Raflar’da olgun ürüne dokun ve Hasat Et’i seç."
		"sales": return "Pazar’da Sude’yi satış turuna gönder."
		"trust": return "%s için %d teslimat daha yap. Dükkâna girmen tek başına sayılmaz." % [story.catalog()[int(q[5])].shop,left]
		"district": return "%s esnafına toplam %d teslimat daha yap. Aynı dükkâna tekrar gidebilirsin." % [story.NAMES[area],left]
		"level": return "Atölye’de Tesis’i aç. %d. seviyeye yüksel." % int(q[4])
		"company": return "Atölye’de Tesis’e girip şirketi kur."
		"friend": return "Raisa’nın panosunda numune sun. %d bağ puanı daha gerekiyor." % left
		"contract":
			for ct in GameData.besiktas_db.b2b_contracts:
				if ct.id == q[5]:
					return "Pazar’daki Kontratlar’dan %d kez daha %d kg %s gönder." % [left,ct.kg,GameData.mushroom_by_id[ct.mushroom].ui.name]
		"independent": return "Kimliği öğrendin. Bereket’ten ayrılmak için atölyede %d parti daha hazırla." % left
		"evidence": return "Basri’nin fişini al. Sorunlu teslimatı bununla kanıtlayabilirsin."
		"investigate": return "Raisa’ya delili götür. Gerekirse önce numune sunarak güvenini kazan."
	return story.objective(area)

func _meter(box: Control, text: String, value: int, total: int, show_count := true) -> void:
	if not text.is_empty():
		label_for(box,text,true)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation",8)
	box.add_child(row)
	var meter := ProgressBar.new()
	meter.theme_type_variation = &"GreenProgressBar"
	meter.size_flags_horizontal = SIZE_EXPAND_FILL
	meter.size_flags_vertical = SIZE_SHRINK_CENTER
	meter.custom_minimum_size.y = 14
	meter.show_percentage = false
	meter.max_value = maxi(1,total)
	meter.value = mini(value,total)
	row.add_child(meter)
	if show_count:
		var pct := Label.new()
		pct.theme_type_variation = &"InkBoldLabel"
		pct.text = "%d/%d" % [mini(value,total), maxi(1,total)]
		row.add_child(pct)

func _batch_button(box: Control, page: int) -> void:
	label_for(box,"Bir parti hazırla. Ekim poşetleri depoya gidecek.")
	action(box,"Kendi partini hazırla",EventBus.station_requested.emit.bind("batch","task" if page==-1 else "supply"))

func _listen() -> void:
	if not story.phone_available(): return
	AudioManager.play_voice("story_4")
	view(-5)

func _phone() -> void:
	# Test kontratı (flow_paths.gd): tam olarak 1 siyah silüet TextureRect, "Muhittin" geçmemeli.
	var final_call: bool = story.state.steps.fulya_hal == 3
	var box := card("Fulya Hal  •  " + ("Açık kalan hat" if final_call else "Mesai bitince"),"")
	portrait(box,"res://assets/map/muhittin.png",true)
	if final_call:
		label_for(box,"Rıfkı   “" + story.VOICES[4] + "”",true)
		label_for(box,"Aradığı kişi fişteki mührün sahibi. Raisa’ya göster, adını öğren.")
		action(box,"Mührü Raisa Hoca’ya göster",_claim.bind("fulya_hal"),story.value("fulya_hal")==1)
		action(box,"Tekrar dinle",_listen)
	else:
		label_for(box,"Rıfkı kepengi indirip birini aradı. Karşı taraftan tek bir soru geldi.")
		label_for(box,"“"+story.VOICES[5]+"”",true)
		action(box,"Tekrar dinle",func(): AudioManager.play_voice("story_5"))
		action(box,"Teslimat fişlerine bak",view.bind(-2))
	action(box,"Deftere dön",view.bind(-1))

func _claim(area: String) -> void:
	if not story.claim(area): return
	EventBus.lesson_action.emit("codex")
	if area == "fulya_hal" and story.state.steps.fulya_hal == 1:
		view(-2)
	elif area == "fulya_hal" and story.state.steps.fulya_hal == 4:
		book.voice_index=2
		view(-1)
		AudioManager.play_voice("seal_1")
	else:
		view(-1)

func _regulars() -> void:
	var top := card("Mahalle esnafı","Üç ziyarette tanıdık, altı ziyarette müdavim olursun.")
	action(top,"Görevlere dön",view.bind(-1))
	for area in story.NAMES:
		if not GameState.is_district_unlocked(area): continue
		if not _group("shops_"+area,story.NAMES[area]): continue
		var box := card(story.NAMES[area],"")
		var list := GridContainer.new()
		list.columns = 2 if book._wide else 1
		list.add_theme_constant_override("h_separation",6)
		list.add_theme_constant_override("v_separation",6)
		box.add_child(list)
		for id in story.catalog():
			var s: Dictionary = story.shops[id]
			if s.district == area:
				action(list,"%s  •  %s  %d/3" % [s.owner,s.shop,story.relationship(id)],view.bind(id))

func _shop(id: int) -> void:
	var shop: Dictionary = story.catalog()[id]
	var tier: int = story.relationship(id)
	var box := _card_in(self)
	_pill(box, story.NAMES.get(shop.district, str(shop.district)), TEX_MAP)
	label_for(box, "%s  •  %s" % [shop.shop, shop.owner], true)
	_quote_stage(box, str(shop.owner), ["","Önce bir tadına bakalım.","Dünkü mal daha tezgâha gelmeden bitti!","Bizim masada artık senin yerin hazır."][tier], str(shop.district))
	label_for(box,"Güven %d/3   •   %d teslimat   •   +%%%d fiyat" % [tier,story.visits(id),(tier-1)*10],true)
	var deal: Dictionary = story.offer(id)
	if not GameState.sales_ready():
		label_for(box,"Önce Raflar’dan ilk hasadı topla.")
	elif deal.is_empty():
		label_for(box,"Önce bölgeyi aç." if not GameState.is_district_unlocked(shop.district) else "Bu müşteri için Sv.3’te şirket kur.")
	else:
		var contract := GameState.shop_contract(id)
		if not contract.is_empty():
			_offer_actions(box,id,contract.mushroom,contract.kg,GameState.contract_payout(contract),contract.id)
			box = card("Düzenli sipariş","")
		if id==18 and tier<2: label_for(box,"Saray kontratı için Şef Selin’e üç teslimat yap.")
		_offer_actions(box,id,deal.kind,deal.kg,deal.tl,"")
	if _group("shop_more","Diğer seçenekler"):
		action(self,"Bölge ve kontratlar",EventBus.district_selected.emit.bind(shop.district))
		action(self,"Sokakta göster",EventBus.visit_area.emit.bind(shop.area))
		action(self,"Esnaf listesi",view.bind(-3))

func _offer_actions(box: VBoxContainer, id: int, mid: String, amount: float, price: int, contract: String) -> void:
	var kind: String = GameData.mushroom_by_id[mid].ui.name
	var have := float(GameState.inventory_kg.get(mid,0))
	var owner := str(story.catalog()[id].owner)
	var pinned: bool = GameState.shop_plan.get("node",-1)==id and GameState.shop_plan.get("contract","-")==contract
	var title := "Kontrat" if contract!="" else "Sipariş"
	label_for(box,"%s  •  %d kg %s  •  %d TL" % [title,amount,kind,price],true)
	if contract=="c_balikcilar":
		action(box,"Esnafı dinle  •  “Bugün çarşı kalabalık Sude!”",AudioManager.play_voice.bind("shop_fish"))
	else:
		var reply: String = ["Sude, bugün %d kilo ayırır mısın?","Son kasa hemen bitti. Yine %d kilo alayım.","Bizi unutma Sude, %d kiloyu bekliyoruz."][story.relationship(id)-1]
		label_for(box,owner+"  •  "+(reply % amount))
	if have>=amount:
		if GameState.partner_is_inside("sude") and not GameState.sude_tour_active:
			action(box,"Sude ile teslim et" if contract=="" else "Kontratı teslim et",func():
				if contract=="": story.deliver(id)
				else: GameState.deliver_contract(contract))
		else: label_for(box,"Sude yolda. Dönünce buradan gönderebilirsin.")
	else:
		label_for(box,"Sude  •  Depoda %s kg var. %s." % [("%.1f" % have).replace(".",","),GameState.missing_kg(amount-have)],true)
		if not GameState.is_mushroom_unlocked(mid):
			action(box,"Türü aç",EventBus.workshop_tab_requested.emit.bind("mushrooms"))
			return
		var count := 0
		var ripe := 0
		var ready := 0
		for index in GameState.get_active_rack_count():
			var r: Dictionary = GameState.racks[index]
			if r.mushroom_id!=mid or r.mold_id!="": continue
			count+=1
			if ripe==0 and r.progress>=99.95: ripe=index+1
			elif ready==0 and not r.fruiting_opened and r.progress>=55: ready=index+1
		if ripe:
			action(box,"Hasat et  •  Raf %d" % ripe,func():
				if GameState.racks[ripe-1].mushroom_id==mid: GameState.harvest_rack(ripe))
		elif ready:
			action(box,"Şokla  •  Raf %d" % ready,func():
				if GameState.racks[ready-1].mushroom_id==mid: GameState.open_rack_for_fruiting(ready)
				view(id))
		elif count: label_for(box,"%d rafta yetişiyor. Hasat için bu kartı açık tutabilirsin." % count)
		var sow_row := HBoxContainer.new()
		box.add_child(sow_row)
		var quote := GameState.sow_quote(mid)
		if quote.count>0:
			var rack := int(quote.ids[0])
			var single := GameState.sow_quote(mid,rack)
			action(sow_row,"Raf %d  •  Ek  •  %s" % [rack,"Stoktan" if single.cost==0 else "%d TL" % single.cost],_sow_for.bind(id,mid,amount,contract,single,rack))
			if quote.count>1:
				action(sow_row,"%d boş rafa ek  •  %d TL" % [quote.count,quote.cost],_sow_for.bind(id,mid,amount,contract,quote,0))
		else:
			label_for(box,"Boş raf yok." if quote.ids.is_empty() else "Poşet için bakiye yetersiz.")
	var controls := HBoxContainer.new()
	box.add_child(controls)
	action(controls,"Rafları düzenle",EventBus.racks_modal_requested.emit.bind("all"))
	buttons.back().theme_type_variation = &"WoodButton"
	if pinned:
		action(controls,"Ayırmayı kaldır",func():
			GameState.release_order(id,contract)
			GameState.save_game()
			view(id))
	elif GameState.shop_plan.is_empty():
		action(controls,"Stoğu ayır",func():
			GameState.reserve_order(id,mid,amount,contract)
			view(id))

func _sow_for(id: int, mid: String, kg: float, contract: String, quote: Dictionary, rack: int) -> void:
	var previous := GameState.selected_seed
	if GameState.confirm_sowing(quote,rack):
		GameState.selected_seed=previous
		if GameState.shop_plan.is_empty(): GameState.reserve_order(id,mid,kg,contract)
		else: GameState.save_game()
	view(id)

func _supply() -> void:
	var st: Dictionary = story.state
	_seal_lead()
	var lines := card("Tedarik defteri","")
	if st.steps.fulya_hal in [1,2,3] and not st.proof:
		action(lines,"Basri’nin şikâyetini dinle",func(): story.witness(); view(-1))
	if st.steps.fulya_hal == 4:
		_meter(lines,"Kendi kompostunu hazırla",mini(3,st.own),3)
	if st.steps.fulya_hal == 4 and st.own >= 3:
		action(lines,"Görevi tamamla   +5 Ar-Ge",_claim.bind("fulya_hal"))
	elif GameState.facility_level >= 2:
		_batch_button(lines,-2)
	if not story.revealed() and GameState.company_founded:
		label_for(lines,"Bereket Tedarik hazır poşetlerde %10 indirim sunuyor.")
		action(lines,"Yerel tedarikçiye geç" if st.supplier else "Bereket Tedarik’e geç",func(): st.supplier = not st.supplier; GameState.save_game(); view(-2))
	if story.independent(): label_for(lines,"Bağımsız üretici   •   Yeni tedarikçiden %15 indirim.",true)
	_sidekicks_card(self)
	if not _group("receipts","Son teslimatlar   •   %d fiş" % st.batches.size()): return
	var receipts := card("Son fişler","Sorunlu fiş ayrıca saklanır.")
	for i in range(st.batches.size()-1,-1,-1):
		var batch: Dictionary = st.batches[i]
		label_for(receipts,"Gün %d   •   Fiş %d   •   %s" % [batch.day,batch.number,batch.source])
	if st.batches.is_empty(): label_for(receipts,"Aşıladığın poşetlerin fişleri burada birikir.")

const SEAL_SCENES := [
	["Raisa Hoca","Mühür","seal_0","raisa","Can, şu fişin köşesine bak. Bu çift halkalı mührü yıllar önce Fulya’da görmüştüm. Bir de Rıfkı’nın ses kaydını dinle."],
	["Kral Rıfkı","Telefon","story_4","rifki",""],
	["Raisa Hoca","Patron","seal_1","raisa","Rıfkı’nın patronu Misel Muhittin. Mühür onun. Bereket Tedarik de onun. Bize indirim yapıp sorunlu poşetleri elden çıkarmışlar."],
	["Misel Muhittin","İtiraf","story_0","boss",""],
	["Raisa Hoca","Çözüm","seal_2","raisa","Can, o firmadan alımı kestik. Şimdi atölyede üç ayrı parti hazırlayalım. Böylece poşet için kimseye muhtaç olmayız."]
]
const FACES := {"rifki":"ui/kral_rifki_portre_pixel.png","boss":"map/muhittin.png"}

func _history() -> void:
	var st: Dictionary = story.state
	var columns := BoxContainer.new()
	columns.vertical = not book._wide
	columns.add_theme_constant_override("separation",12)
	add_child(columns)
	var main := VBoxContainer.new()
	main.size_flags_horizontal = SIZE_EXPAND_FILL
	main.add_theme_constant_override("separation",8)
	columns.add_child(main)
	var areas := VBoxContainer.new()
	areas.custom_minimum_size.x = 340 if book._wide else 0
	areas.add_theme_constant_override("separation",6)
	columns.add_child(areas)
	var selected: String = book.expanded_group.trim_prefix("story_")
	if story.NAMES.has(selected) and GameState.is_district_unlocked(selected):
		var count := mini(int(st.steps[selected])+1,5)
		var i := count-1 if book.history_page<0 else mini(book.history_page,count-1)
		var chapter: Array = story.chapters[selected][i]
		var box := _card_in(main)
		_backdrop(box, selected, 96 if book._compact else 128)
		var top_tags := HFlowContainer.new()
		top_tags.add_theme_constant_override("h_separation",8)
		top_tags.add_theme_constant_override("v_separation",4)
		box.add_child(top_tags)
		_pill(top_tags, "%s   •   %d/5" % [story.NAMES[selected], i+1], TEX_MAP)
		if i < int(st.steps[selected]):
			_pill(top_tags, "Tamamlandı", TEX_CHECK)
		var ch_title := Label.new()
		ch_title.theme_type_variation = &"InkTitleLabel"
		ch_title.text = chapter[0]
		ch_title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		box.add_child(ch_title)
		_quote_stage(box, str(chapter[1]), str(chapter[2]), selected)
		if i < int(st.steps[selected]):
			var ok_lbl := Label.new()
			ok_lbl.theme_type_variation = &"SuccessLabel"
			ok_lbl.text = "Tamamlandı   •   Ödülü aldın."
			box.add_child(ok_lbl)
		else:
			label_for(box,"Sıradaki adım   •   "+("Ödülünü al." if story.value(selected)>=int(chapter[4]) else _instruction(selected,chapter)),true)
			action(box,"Göreve git",book.open_area.bind(selected))
		var pills_row := VBoxContainer.new()
		pills_row.add_theme_constant_override("separation",6)
		main.add_child(pills_row)
		for n in 5:
			if n < count:
				action(pills_row,"%d   •   %s" % [n+1,story.chapters[selected][n][0]],book.history_turn.bind(n))
				buttons.back().theme_type_variation = &"ActiveTabButton" if n==i else &"WoodButton"
				buttons.back().alignment = HORIZONTAL_ALIGNMENT_LEFT
			else:
				var locked_b := Button.new()
				locked_b.text = "%d   •   Kilitli bölüm" % (n+1)
				locked_b.icon = TEX_LOCK
				locked_b.disabled = true
				locked_b.alignment = HORIZONTAL_ALIGNMENT_LEFT
				locked_b.theme_type_variation = &"WoodButton"
				locked_b.custom_minimum_size = Vector2(48,48)
				pills_row.add_child(locked_b)
		action(main,"Hikâyelere dön",book.expand.bind("story_"+selected))
		buttons.back().theme_type_variation = &"WoodButton"
	elif story.revealed():
		_seal_scene(main)
	elif story.phone_available():
		var call_box := _card_in(main)
		_backdrop(call_box, "fulya_hal", 88 if book._compact else 112)
		_pill(call_box, "ÖZEL KAYIT")
		label_for(call_box,"Fulya   •   Telefon kaydı",true)
		label_for(call_box,"Rıfkı dükkânı kapatınca birini aradı. Karşı taraf fişlerden neden korkuyor?")
		action(call_box,"Telefonu dinle",_listen if st.steps.fulya_hal==3 else func(): AudioManager.play_voice("story_5"); view(-5))
	else:
		var intro := _card_in(main)
		_backdrop(intro, "ihlamurdere", 88 if book._compact else 112)
		_pill(intro, "Beşiktaş  %%%d" % story.progress(), TEX_MAP)
		label_for(intro,"Beşiktaş hikâyeleri",true)
		label_for(intro,"Semt seçerek son konuşmayı, görsel sahneyi ve sıradaki işi görebilirsin.")
		action(intro,"Sıradaki görevi aç",view.bind(-1))

	if GameState.company_founded:
		var case_card := _card_in(main)
		var case_row := HBoxContainer.new()
		case_row.add_theme_constant_override("separation",10)
		case_card.add_child(case_row)
		var sude_tex := _speaker_texture("Sude")
		if sude_tex != null:
			var s_pic := TextureRect.new()
			s_pic.texture = sude_tex
			s_pic.texture_filter = TEXTURE_FILTER_NEAREST
			s_pic.custom_minimum_size = Vector2(52,52)
			s_pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			s_pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			case_row.add_child(s_pic)
		var case_info := VBoxContainer.new()
		case_info.size_flags_horizontal = SIZE_EXPAND_FILL
		case_info.add_theme_constant_override("separation",4)
		case_row.add_child(case_info)
		_pill(case_info, "ÖZEL BÖLÜM" if not st.case_paid else "TAMAMLANDI", TEX_CHECK if st.case_paid else null)
		action(case_card,"On Üçüncü Kasa   •   " + ("Tekrar izle" if st.case_paid else "Sesli hikâye"),view.bind(-9))
		buttons.back().theme_type_variation = &"WoodButton"

	if story.progress()==100:
		var end_card := _card_in(main)
		var end_row := HBoxContainer.new()
		end_row.add_theme_constant_override("separation",10)
		end_card.add_child(end_row)
		if ResourceLoader.exists("res://assets/map/dikilitas.webp"):
			var e_pic := TextureRect.new()
			e_pic.texture = load("res://assets/map/dikilitas.webp")
			e_pic.texture_filter = TEXTURE_FILTER_NEAREST
			e_pic.custom_minimum_size = Vector2(58,48)
			e_pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			e_pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
			end_row.add_child(e_pic)
		var end_info := VBoxContainer.new()
		end_info.size_flags_horizontal = SIZE_EXPAND_FILL
		end_info.add_theme_constant_override("separation",4)
		end_row.add_child(end_info)
		_pill(end_info, "FİNAL BÖLÜMÜ", TEX_STAR_REP)
		action(end_card,"Evdeki buluşmayı izle",_replay_ending)

	_sidekicks_card(main)

	var heading := Label.new()
	heading.text = "Semtler   •   %%%d" % story.progress()
	heading.theme_type_variation = &"WoodTitleLabel"
	areas.add_child(heading)
	var total_bar := ProgressBar.new()
	total_bar.theme_type_variation = &"GreenProgressBar"
	total_bar.show_percentage = false
	total_bar.custom_minimum_size.y = 12
	total_bar.max_value = 100
	total_bar.value = story.progress()
	areas.add_child(total_bar)
	for area in story.NAMES:
		if not GameState.is_district_unlocked(area): continue
		var step := int(st.steps[area])
		var title: String = "Tamamlandı" if step==5 else story.chapters[area][step][0]
		var a_row := HBoxContainer.new()
		a_row.add_theme_constant_override("separation",6)
		areas.add_child(a_row)
		var bp: String = DISTRICT_BACKDROPS.get(area, "")
		if bp != "" and ResourceLoader.exists(bp):
			var a_pic := TextureRect.new()
			a_pic.texture = load(bp)
			a_pic.texture_filter = TEXTURE_FILTER_NEAREST
			a_pic.custom_minimum_size = Vector2(54,48)
			a_pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			a_pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
			a_row.add_child(a_pic)
		action(a_row,"%s   •   %d/5\n%s" % [story.NAMES[area],step,title],book.expand.bind("story_"+area))
		buttons.back().theme_type_variation = &"ActiveTabButton" if selected==area else &"WoodButton"
		buttons.back().alignment = HORIZONTAL_ALIGNMENT_LEFT
		if step == 5:
			_pixel_icon(a_row, TEX_CHECK, 20)

func _seal_scene(main: VBoxContainer) -> void:
	var i: int = book.voice_index
	var part: Array = SEAL_SCENES[i]
	var panel := _card_in(main)
	_backdrop(panel, "fulya_hal", 76 if book._compact else 100)
	var badge_row := HFlowContainer.new()
	badge_row.add_theme_constant_override("h_separation",8)
	badge_row.add_theme_constant_override("v_separation",4)
	panel.add_child(badge_row)
	_pill(badge_row, "ÖZEL BÖLÜM")
	_pill(badge_row, "Fulya Hal")
	var title_lbl := Label.new()
	title_lbl.theme_type_variation = &"InkTitleLabel"
	title_lbl.text = "Fulya Hal   •   Mührün sırrı"
	title_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	panel.add_child(title_lbl)
	var stage := BoxContainer.new()
	stage.vertical = book._compact
	stage.add_theme_constant_override("separation",12)
	panel.add_child(stage)
	var face_frame := PanelContainer.new()
	face_frame.theme_type_variation = &"BrassPill"
	face_frame.size_flags_vertical = SIZE_SHRINK_CENTER
	face_frame.size_flags_horizontal = SIZE_SHRINK_CENTER if book._compact else SIZE_SHRINK_BEGIN
	stage.add_child(face_frame)
	var face := TextureRect.new()
	face.custom_minimum_size = Vector2(100,116) if book._compact else Vector2(130,142)
	face.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	face.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	face.texture_filter = TEXTURE_FILTER_NEAREST
	face.texture = book.TEX_RAISA_STARDEW if part[3]=="raisa" else load("res://assets/"+FACES[part[3]])
	face_frame.add_child(face)
	var speech := _card_in(stage)
	speech.alignment = BoxContainer.ALIGNMENT_CENTER
	_pill(speech, part[0])
	var quote: String = part[4]
	if i==1: quote = story.VOICES[4]
	if i==3: quote = story.VOICES[0]
	label_for(speech,"“"+quote+"”")
	label_for(panel,"Dinlemek için bir başlığa dokun.")
	var nav := GridContainer.new()
	nav.columns = 2 if book._compact else 5
	nav.add_theme_constant_override("h_separation",6)
	nav.add_theme_constant_override("v_separation",6)
	panel.add_child(nav)
	for n in SEAL_SCENES.size():
		action(nav,SEAL_SCENES[n][1],_play_seal.bind(n))
		buttons.back().name = "Recording"+str(n)
		buttons.back().theme_type_variation = &"ActiveTabButton" if i==n else &"WoodButton"
		buttons.back().size_flags_vertical = SIZE_EXPAND_FILL
	label_for(panel,"Delil   •   "+str(story.state.source),true)
	var own := mini(3,int(story.state.own))
	if story.independent():
		var ok_lbl := Label.new()
		ok_lbl.theme_type_variation = &"SuccessLabel"
		ok_lbl.text = "Bereket’ten ayrıldın. Yeni tedarikçin %15 indirim yapıyor."
		ok_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		panel.add_child(ok_lbl)
	elif own<3:
		_meter(panel, "Kendi partilerini hazırla", own, 3)
		action(panel,"Kendi partini hazırla",_batch_button_pressed)
	else:
		action(panel,"Görevi tamamla   •   3/3",_claim.bind("fulya_hal"))

	if i == 3:
		for clip in [1,2]:
			action(panel,"Dinle   •   “"+story.VOICES[clip]+"”",AudioManager.play_voice.bind("story_"+str(clip)))
			buttons.back().theme_type_variation = &"WoodButton"

func _sidekicks_card(parent: Control) -> void:
	var box := _card_in(parent)
	var head := BoxContainer.new()
	head.vertical = book._compact
	head.add_theme_constant_override("separation",8)
	box.add_child(head)
	var truck := TextureRect.new()
	truck.texture = TEX_RIFKI_TRUCK
	truck.texture_filter = TEXTURE_FILTER_NEAREST
	truck.custom_minimum_size = Vector2(76,48)
	truck.size_flags_vertical = SIZE_SHRINK_CENTER
	truck.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	truck.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	head.add_child(truck)
	var head_info := VBoxContainer.new()
	head_info.size_flags_horizontal = SIZE_EXPAND_FILL
	head_info.add_theme_constant_override("separation",4)
	head.add_child(head_info)
	_pill(head_info, "Kral Rıfkı’nın Çevresi")
	label_for(head_info, "Halden gelen kulis notları (oynanabilir ekip üyesi değil).")
	var grid := GridContainer.new()
	grid.columns = 1 if book._compact else 2
	grid.size_flags_horizontal = SIZE_EXPAND_FILL
	grid.add_theme_constant_override("h_separation",8)
	grid.add_theme_constant_override("v_separation",8)
	box.add_child(grid)
	for entry in RIFKI_SIDEKICKS:
		var c := _card_in(grid)
		var tag_row := HFlowContainer.new()
		tag_row.add_theme_constant_override("h_separation",6)
		tag_row.add_theme_constant_override("v_separation",4)
		c.add_child(tag_row)
		_pill(tag_row, str(entry[0]))
		_pill(tag_row, str(entry[1]), null, &"ParchmentCard")
		label_for(c, "“" + str(entry[3]) + "”")
		var voice_id := str(entry[2])
		if ResourceLoader.exists("res://assets/audio/voice/" + voice_id + ".mp3"):
			action(c, "Dinle • " + str(entry[0]), AudioManager.play_voice.bind(voice_id))
			buttons.back().theme_type_variation = &"WoodButton"

func _batch_button_pressed() -> void:
	EventBus.station_requested.emit("batch","task")

func _play_seal(i: int) -> void:
	book.voice_index = i
	AudioManager.play_voice(SEAL_SCENES[i][2])
	book.refresh()
	if InputHelper.is_gamepad(): book.call_deferred("focus_recording",i)

func _replay_ending() -> void:
	if story.state.end < 0 or story.state.end >= story.FINALE.size(): story.state.end = 0
	view(-8)

func _ending() -> void:
	var index := int(story.state.end)
	var line: Array = story.FINALE[index]
	var box := _card_in(self)
	_pill(box, "FİNAL BÖLÜMÜ  %d/6" % (index + 1), TEX_STAR_REP)
	label_for(box,"Can & Doğa’nın Evi   •   " + line[0],true)
	if index == 4:
		portrait(box,"res://assets/map/muhittin.png")
		label_for(box, line[1])
	else:
		if ResourceLoader.exists("res://assets/map/dikilitas.webp"):
			var bg := TextureRect.new()
			bg.texture = load("res://assets/map/dikilitas.webp")
			bg.texture_filter = TEXTURE_FILTER_NEAREST
			bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
			bg.custom_minimum_size.y = 104 if book._compact else 136
			box.add_child(bg)
		_quote_stage(box, str(line[0]), str(line[1]))
	action(box,"İşletmeme dön" if index == 5 else "Devam et",func():
		story.state.end += 1
		if story.state.end == 4:
			AudioManager.play_voice("story_3")
		GameState.save_game()
		view(-1 if story.state.end >= story.FINALE.size() else -8)
	)
