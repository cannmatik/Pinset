extends VBoxContainer
## Defter ile aynı çekmeceyi ve kaydırma alanını paylaşır.
var story = GameState.story
var book: Control
var buttons: Array[Button] = []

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
	panel.add_child(lines)
	label_for(lines,title,true)
	if not line.is_empty():
		label_for(lines,line)
	return lines

func action(box: Control, title: String, cb: Callable, enabled := true) -> void:
	var b := Button.new()
	b.text = title
	b.theme_type_variation = &"GreenButton" if enabled else &"WoodButton"
	b.custom_minimum_size.y = 48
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
	if selected == -6:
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

func _home() -> void:
	var st: Dictionary = story.state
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
		var top := card("Beşiktaş  %100","İstanbul yakında. Mahallende üretime ve satışa devam edebilirsin.")
		action(top,"Evdeki buluşmayı izle",_replay_ending)
	if _group("districts","Beşiktaş  %%%d" % story.progress()):
		for area in story.NAMES:
			var progress := "%d/5" % st.steps[area]
			if not GameState.is_district_unlocked(area): progress = "Açılış şartları"
			elif st.steps[area]==5: progress = "5/5   •   Tamamlandı"
			elif story.value(area)>=int(story.chapter(area)[4]): progress += "   •   Ödül hazır"
			action(self,"%s   •   %s" % [story.NAMES[area],progress],book.open_area.bind(area))
	if _group("people","Dostlar ve esnaf"):
		action(self,"Raisa’nın panosu",book.set_subtab.bind("raisa"))
		if GameState.progression.allows("team"):
			action(self,"Mahalle esnafı",view.bind(-3))
		if st.rival: card("Rekabet rozeti","Rıfkı’nın tekeli kırıldı.")

func _library() -> void:
	_collection("mushrooms","Mantarlar","m_",GameData.mushrooms_db.list)
	_collection("substrates","Harçlar","s_",GameData.substrates_db.list)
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

func _chapter(area: String) -> void:
	var st: Dictionary = story.state
	var count := int(st.steps[area])
	var name_text := "%s   •   %d/5" % [story.NAMES[area],count]
	if not GameState.is_district_unlocked(area):
		var req: Dictionary = GameState.can_unlock_district(area)
		var closed := card(name_text,"Bölgeyi açabilirsin." if req.ok else str(req.get("reason","Önce bölgeyi aç.")))
		action(closed,"Açılış şartları",func(): EventBus.district_selected.emit(area))
		return
	var q: Array = story.chapter(area)
	if q.is_empty():
		card(name_text,"Mahalle hatırası   •   " + str(story.chapters[area][4][0]))
		return
	var ready := story.value(area) >= int(q[4])
	var lines := card(("Ödül hazır" if ready else "Sıradaki görev") + "   •   " + story.NAMES[area],q[0])
	_meter(lines, story.objective(area), story.value(area), int(q[4]))
	label_for(lines,"Ödül   •   5 Ar-Ge ve 1 itibar")
	if q[3]=="investigate":
		if not st.proof:
			action(lines,"Teslimat fişini bul",view.bind(-2))
		elif GameState.raisa_score<40:
			action(lines,"Raisa’nın Panosu   •   %d/40" % GameState.raisa_score,book.set_subtab.bind("raisa"))
		else:
			action(lines,"Mührü Raisa Hoca’ya göster",_claim.bind(area))
	elif q[3]=="independent" and story.value(area) < int(q[4]):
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

func _meter(box: Control, text: String, value: int, total: int) -> void:
	label_for(box,text,true)
	var meter := ProgressBar.new()
	meter.theme_type_variation = &"GreenProgressBar"
	meter.custom_minimum_size.y = 14
	meter.show_percentage = false
	meter.max_value = maxi(1,total)
	meter.value = mini(value,total)
	box.add_child(meter)

func _batch_button(box: Control, page: int) -> void:
	label_for(box,"Bir parti hazırla. Ekim poşetleri depoya gidecek.")
	action(box,"Kendi partini hazırla",EventBus.station_requested.emit.bind("batch","task" if page==-1 else "supply"))

func _listen() -> void:
	if not story.phone_available(): return
	AudioManager.play_voice("story_4")
	view(-5)

func _phone() -> void:
	var final_call: bool = story.state.steps.fulya_hal == 3
	var box := card("Fulya Hal  •  " + ("Açık kalan hat" if final_call else "Mesai bitince"),"")
	portrait(box,"res://assets/map/muhittin.png",true)
	if final_call:
		label_for(box,"Rıfkı   “" + story.VOICES[4] + "”",true)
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
		view(-1)
		EventBus.toast_requested.emit("Kimliği ortaya çıktı! Hikâyeler’e yeni bir kayıt eklendi.","success")
	else:
		view(-1)

func _regulars() -> void:
	var top := card("Mahalle esnafı","Üç ziyarette tanıdık, altı ziyarette müdavim olursun.")
	action(top,"Görevlere dön",view.bind(-1))
	for area in story.NAMES:
		if not GameState.is_district_unlocked(area): continue
		var box := card(story.NAMES[area],"")
		var list := GridContainer.new()
		list.columns = 2 if book._wide else 1
		box.add_child(list)
		for id in story.catalog():
			var s: Dictionary = story.shops[id]
			if s.district == area:
				action(list,"%s  •  %s  %d/3" % [s.owner,s.shop,story.relationship(id)],view.bind(id))

func _shop(id: int) -> void:
	var shop: Dictionary = story.catalog()[id]
	var tier: int = story.relationship(id)
	var box := card("%s  •  %s" % [shop.shop,shop.owner],["","“Önce bir tadına bakalım.”","“Dünkü mal daha tezgâha gelmeden bitti!”","“Bizim masada artık senin yerin hazır.”"][tier])
	label_for(box,"Güven %d/3   •   %d teslimat   •   +%%%d fiyat" % [tier,story.visits(id),(tier-1)*10],true)
	var deal: Dictionary = story.offer(id)
	if not GameState.sales_ready():
		label_for(box,"Önce Raflar’dan ilk hasadı topla.")
	elif deal.is_empty():
		label_for(box,"Önce bölgeyi aç." if not GameState.is_district_unlocked(shop.district) else "Bu müşteri için Sv.3’te şirket kur.")
	else:
		var kind := str(GameData.mushroom_by_id[deal.kind].ui.name)
		var kg := float(GameState.inventory_kg.get(deal.kind,0))
		label_for(box,"%s   •   %d kg %s   •   %d TL" % ["Günün siparişi" if deal.featured else "Düzenli sipariş",deal.kg,kind,deal.tl])
		if id == 18:
			label_for(box,"Saray kontratı için Şef Selin’e üç teslimat yap.")
		if kg < deal.kg:
			label_for(box,GameState.missing_kg(deal.kg-kg),true)
			if GameState.is_mushroom_unlocked(deal.kind):
				action(box,"Raflara git",EventBus.racks_modal_requested.emit.bind("all"))
			else:
				action(box,"Türü aç",EventBus.workshop_tab_requested.emit.bind("mushrooms"))
		elif not GameState.partner_is_inside("sude") or GameState.sude_tour_active:
			label_for(box,"Sude yolda. Dönünce teslim edebilir.")
		else:
			action(box,"Sude ile teslim et",func(): story.deliver(id))
	if _group("shop_more","Diğer seçenekler"):
		action(self,"Bölge ve kontratlar",EventBus.district_selected.emit.bind(shop.district))
		action(self,"Sokakta göster",EventBus.visit_area.emit.bind(shop.area))
		action(self,"Esnaf listesi",view.bind(-3))

func _supply() -> void:
	var st: Dictionary = story.state
	var lines := card("Tedarik defteri","")
	if st.steps.fulya_hal in [1,2,3] and not st.proof:
		action(lines,"Basri’nin şikâyetini dinle",func(): story.witness(); view(-1))
	if st.steps.fulya_hal == 4:
		_meter(lines,"Kendi kompostunu hazırla   %d/3" % mini(3,st.own),st.own,3)
	if st.steps.fulya_hal == 4 and st.own >= 3:
		action(lines,"Görevi tamamla   +5 Ar-Ge",_claim.bind("fulya_hal"))
	elif GameState.facility_level >= 2:
		_batch_button(lines,-2)
	if not story.revealed() and GameState.company_founded:
		label_for(lines,"Bereket Tedarik hazır poşetlerde %10 indirim sunuyor.")
		action(lines,"Yerel tedarikçiye geç" if st.supplier else "Bereket Tedarik’e geç",func(): st.supplier = not st.supplier; GameState.save_game(); view(-2))
	if story.independent(): label_for(lines,"Bağımsız üretici   •   Yeni tedarikçiden %15 indirim.",true)
	var receipts := card("Teslimat fişleri","")
	if st.proof: label_for(receipts,"Delil   •   " + st.source,true)
	for i in range(st.batches.size()-1,-1,-1):
		var batch: Dictionary = st.batches[i]
		label_for(receipts,"Gün %d   •   Fiş %d   •   %s" % [batch.day,batch.number,batch.source])
	if st.batches.is_empty(): label_for(receipts,"Aşıladığın poşetlerin fişleri burada birikir.")

func _history() -> void:
	var st: Dictionary = story.state
	for area in story.NAMES:
		if book.expanded_group != "story_"+area or not GameState.is_district_unlocked(area): continue
		var count := mini(int(st.steps[area])+1,5)
		var i := count-1 if book.history_page<0 else mini(book.history_page,count-1)
		var chapter: Array = story.chapters[area][i]
		var box := card("%s   •   %d/%d" % [story.NAMES[area],i+1,count],chapter[0])
		label_for(box,chapter[1],true)
		label_for(box,"“"+chapter[2]+"”")
		if i>0: action(box,"Önceki bölüm",book.history_turn.bind(i-1))
		if i+1<count: action(box,"Sonraki bölüm",book.history_turn.bind(i+1))
		action(box,"Hikâyelere dön",book.expand.bind("story_"+area))
		buttons.back().theme_type_variation = &"WoodButton"
		return
	if story.progress()==100:
		var home := card("Can ve Doğa’nın evi","")
		action(home,"Evdeki buluşmayı izle",_replay_ending)
	if story.revealed():
		var scene := card("Fulya   •   Mührün sırrı","")
		portrait(scene,"res://assets/map/muhittin.png")
		label_for(scene,"Raisa Hoca   “Muhittin... Demek hâlâ aynı numaralar. Rıfkı’nın patronu o!”",true)
		var line := Label.new()
		line.theme_type_variation = &"InkLabel"
		line.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		scene.add_child(line)
		_dialogue(line,book.voice_index)
		var controls := HBoxContainer.new()
		scene.add_child(controls)
		action(controls,"Önceki",_switch_voice.bind(line,-1))
		action(controls,"Dinle",_switch_voice.bind(line,0))
		action(controls,"Sonraki",_switch_voice.bind(line,1))
	elif story.phone_available():
		var call_box := card("Fulya   •   Telefon kaydı","")
		action(call_box,"Telefonu dinle",_listen if st.steps.fulya_hal==3 else func(): AudioManager.play_voice("story_5"); view(-5))
	for area in story.NAMES:
		if not GameState.is_district_unlocked(area): continue
		var count := mini(int(st.steps[area])+1,5)
		_group("story_"+area,"%s   •   %d bölüm" % [story.NAMES[area],count])

const RECORDINGS := [4,0,1,2]
func _dialogue(line: Label, index: int) -> void:
	var clip: int = RECORDINGS[index]
	line.text = "%s  •  %d/4   “%s”" % ["Rıfkı" if clip == 4 else "Misel Muhittin",index+1,story.VOICES[clip]]

func _switch_voice(line: Label, direction: int) -> void:
	book.voice_index = posmod(book.voice_index + direction, RECORDINGS.size())
	_dialogue(line,book.voice_index)
	AudioManager.play_voice("story_" + str(RECORDINGS[book.voice_index]))

func _replay_ending() -> void:
	if story.state.end < 0 or story.state.end >= story.FINALE.size(): story.state.end = 0
	view(-8)

func _ending() -> void:
	var index := int(story.state.end)
	var line: Array = story.FINALE[index]
	var box := card("Can & Doğa’nın Evi   •   " + line[0],line[1])
	portrait(box,"res://assets/map/muhittin.png" if index == 4 else "res://assets/map/dikilitas.webp")
	action(box,"İşletmeme dön" if index == 5 else "Devam et",func():
		story.state.end += 1
		if story.state.end == 4:
			AudioManager.play_voice("story_3")
		GameState.save_game()
		view(-1 if story.state.end >= story.FINALE.size() else -8)
	)
