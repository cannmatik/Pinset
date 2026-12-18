extends PanelContainer

var hud
var mode := ""
var subject := ""
var recipe := 0
var batch_mid := "oyster"
var blend := {}
var picking := ""
var reviewing := false
var pack_type := 0
var quantity := 1
var production := false
var wide := false
var packs_to_buy := 1
var scroll := ScrollContainer.new()
var box := VBoxContainer.new()
var close := Button.new()
var buttons: Array[Button] = []
var heading := Label.new()

func setup(owner_hud) -> void:
	hud = owner_hud
	hide()
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	theme_type_variation = &"ParchmentCard"
	var body := VBoxContainer.new()
	add_child(body)
	var head := HBoxContainer.new()
	body.add_child(head)
	heading.theme_type_variation = &"InkBoldLabel"
	heading.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	heading.size_flags_horizontal = SIZE_EXPAND_FILL
	head.add_child(heading)
	close.name = "CloseBtn"
	close.text = "Kapat"
	close.theme_type_variation = &"WoodButton"
	close.custom_minimum_size = Vector2(74,48)
	close.pressed.connect(hud.close_all_modals)
	head.add_child(close)
	body.add_child(scroll)
	scroll.size_flags_vertical = SIZE_EXPAND_FILL
	scroll.follow_focus = true
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	TouchScrollHelper.attach(scroll)
	scroll.add_child(box)
	box.size_flags_horizontal = SIZE_EXPAND_FILL
	box.add_theme_constant_override("separation",9)
	EventBus.station_requested.connect(open)
	EventBus.inventory_changed.connect(queue_update)
	EventBus.market_updated.connect(queue_update)
	EventBus.cash_changed.connect(func(_a,_b,_c): queue_update())
	EventBus.partner_place_changed.connect(func(_c,_p): queue_update())
	EventBus.rack_state_updated.connect(func(_id):
		if mode=="incubation": queue_update())

var pending := false
func queue_update() -> void:
	if visible and not pending:
		pending = true
		_refresh.call_deferred()

func open(kind: String, id := "") -> void:
	if hud.crisis_modal.visible: return
	hud.close_all_modals()
	hud.toast_banner.hide()
	mode = kind
	subject = id
	recipe = 0
	batch_mid = GameState.selected_seed if GameState.is_mushroom_unlocked(GameState.selected_seed) else "oyster"
	picking = ""
	reviewing = false
	pack_type = 0
	quantity = clampi(ceili(GameState.storehouse.packable_kg()),1,99)
	if subject=="worker":
		var mid := GameState.worker_batch_target()
		if mid!="":
			batch_mid=mid
	blend = GameState.supplies.draft(batch_mid)
	production = subject=="worker"
	packs_to_buy = 1
	wide = hud.center_stage.size.x>=920
	scroll.scroll_vertical = 0
	show()
	_refresh()
	layout()
	hud._sync_backdrop_state()

func layout() -> void:
	if not visible: return
	var available: Vector2 = hud.center_stage.size
	if mode=="batch":
		if hud.toast_banner.visible: available.y-=minf(152,hud.toast_banner.get_combined_minimum_size().y+12)
		if wide!=(available.x>=920):
			wide=available.x>=920
			queue_update()
		size=Vector2(minf(1080 if wide else 620,available.x-16),minf(548 if wide else 636,available.y-16))
	else:
		size = Vector2(minf(532,available.x-16),minf(546,available.y-16))
	position = ((available-size)*0.5).round()

func _line(text: String, style := &"InkLabel") -> void:
	var label := Label.new()
	label.theme_type_variation = style
	label.text = text
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	box.add_child(label)

func _action(text: String, cb: Callable, active := true, primary := false) -> void:
	var button := Button.new()
	button.theme_type_variation = &"GreenButton" if primary else &"WoodButton"
	button.text = text
	button.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	button.custom_minimum_size = Vector2(48,52)
	button.disabled = not active
	button.pressed.connect(cb)
	box.add_child(button)
	if active: buttons.append(button)

func _refresh() -> void:
	pending = false
	if not visible: return
	if Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		pending = true
		get_tree().process_frame.connect(_refresh,CONNECT_ONE_SHOT)
		return
	buttons.clear()
	for node in box.get_children():
		box.remove_child(node)
		node.queue_free()
	match mode:
		"pack": _pack()
		"batch": _batch()
		"incubation": _incubation()
		"buyer": _buyer()
		"list": _list()
	buttons.append(close)
	for i in buttons.size():
		var b := buttons[i]
		b.focus_neighbor_top = buttons[i-1].get_path()
		b.focus_neighbor_left = b.focus_neighbor_top
		b.focus_neighbor_bottom = buttons[(i+1)%buttons.size()].get_path()
		b.focus_neighbor_right = b.focus_neighbor_bottom
	if InputHelper.is_gamepad(): buttons[0].grab_focus.call_deferred()

func _stepper(title: String, minus: Callable, plus: Callable, left := true, right := true) -> void:
	var row := HBoxContainer.new()
	box.add_child(row)
	for i in 3:
		if i==1:
			var label := Label.new()
			label.text = title
			label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			label.theme_type_variation = &"InkBoldLabel"
			label.size_flags_horizontal = SIZE_EXPAND_FILL
			row.add_child(label)
			continue
		var b := Button.new()
		b.custom_minimum_size = Vector2(56,48)
		b.theme_type_variation = &"WoodButton"
		b.text = "-" if i==0 else "+"
		b.disabled = not (left if i==0 else right)
		b.pressed.connect(minus if i==0 else plus)
		row.add_child(b)
		if not b.disabled: buttons.append(b)

func _incubation() -> void:
	heading.text="Kuluçka takibi"
	var ready := 0
	var waiting := 0
	var sick := 0
	for r in GameState.racks.slice(0,GameState.get_active_rack_count()):
		if r.mold_id!="": sick+=1
		elif r.stage=="ready_to_fruit": ready+=1
		elif r.mushroom_id!="" and not r.fruiting_opened: waiting+=1
	_line("Kuluçkada %d   •   Şoklamaya hazır %d" % [waiting,ready],&"InkBoldLabel")
	_line("Aşılanan raf burada bekler. Şoklama sonrası üretime geçer.")
	if sick: _line("Kontrol bekleyen raf   •   %d" % sick,&"DangerLabel")
	_line("Otomatik şoklama   •   "+("Açık" if GameState.rack_step_active("shock") else "Kapalı"))
	if ready: _action("Hazırları şokla",GameState.batch_shock_all_ready,true,true)
	_action("Rafları incele",hud.open_racks_modal.bind("all"))
	_action("Döngüyü yönet",EventBus.workshop_tab_requested.emit.bind("automation"))

func _quantity(delta: int) -> void:
	quantity = clampi(quantity+delta,1,99)
	_refresh()

func _next_pack() -> void:
	pack_type = (pack_type+1)%GameState.supplies.PACKS.size()
	_refresh()

func _pack() -> void:
	heading.text = "Satış ambalajı"
	var s := GameState.supplies
	var stock := GameState.storehouse
	var kg := stock.packable_kg()
	var spec: Dictionary = s.PACKS[pack_type]
	var available := mini(s.packaging[pack_type],s.wipes)
	var unlock: bool = GameState.facility_level>=spec.lv
	_line(("Depo   •   %.1f / %d kg" % [s.used(),s.capacity()]).replace(".",","),&"InkBoldLabel")
	_line(("Paketlenebilir   •   %.1f kg" % kg).replace(".",",") if kg>0 else "Taze ürün bekleniyor. Önceden malzeme alabilirsin.")
	_action("Türü değiştir   •   "+spec.name,_next_pack)
	_line("Satış seti   •   1 ıslak mendil ve 1 ambalaj")
	_line("En çok 1 kg   •   +%d gün tazelik" % spec.days)
	_line("Stok   •   %d ambalaj, %d mendil" % [s.packaging[pack_type],s.wipes],&"InkBoldLabel")
	if unlock:
		_stepper("%d set" % quantity,_quantity.bind(-1),_quantity.bind(1),quantity>1,quantity<99)
		var need := maxi(0,quantity-available)
		if need>0 or kg<=0:
			var n := need if need>0 else quantity
			var price := (int(spec.price)+1)*n
			_action("%d set satın al   •   %d TL" % [n,price],s.buy_pack.bind(pack_type,n),GameState.cash>=price,true)
			if price>GameState.cash: _line("%d TL eksik" % (price-GameState.cash),&"DangerLabel")
		elif quantity>ceili(kg):
			_line("En çok %d set kullanabilirsin." % ceili(kg))
		else:
			_action(("Taze stoğu paketle   •   %.1f kg" % minf(kg,quantity)).replace(".",","),_do_pack,true,true)
	else:
		_line("Bu poşet tesis %d ile açılır." % spec.lv)
	if GameState.is_equipment_active("modular_cold_room_2c"): _line("Soğuk depo açık. Temel süre 3,5 kat.",&"SuccessLabel")
	if GameState.has_packaging_bonus(): _line("Hat açık. Doğrudan satışta %18 ek gelir.",&"SuccessLabel")
	if not stock.protection().is_empty(): _line(stock.protection()+". Fire durdu.",&"SuccessLabel")
	_action("Depoyu aç",hud.open_racks_modal.bind("depot"))
	if s.used()>0: _action("Pazara git",EventBus.drawer_requested.emit.bind("market"))

func _do_pack() -> void:
	var kg := GameState.storehouse.pack_fresh(pack_type,quantity)
	if kg>0:
		EventBus.toast_requested.emit(("%.1f kg paketlendi   •   +%d gün" % [kg,GameState.supplies.PACKS[pack_type].days]).replace(".",","),"success")
		AudioManager.play_sfx("pack")
		quantity = clampi(ceili(GameState.storehouse.packable_kg()),1,99)
	queue_update()

func _next_mid() -> void:
	var ids := GameState.supplies.PATTERNS.keys().filter(func(id):return GameState.is_mushroom_unlocked(id))
	batch_mid = ids[(ids.find(batch_mid)+1)%ids.size()]
	recipe = 0
	blend = GameState.supplies.draft(batch_mid)
	packs_to_buy = 1
	_refresh()

func _pick(id: String) -> void:
	picking = id
	_refresh()

func _replace(id: String) -> void:
	var next := {}
	for key in blend:
		var replacement: String = id if key==picking else (picking if key==id else key)
		next[replacement] = blend[key]
	blend=next
	picking=""
	_store_mix()

func _adjust(id: String, delta: int) -> void:
	var other := ""
	for key in blend:
		if key==id: continue
		if other=="" or (blend[key]>blend[other] if delta>0 else blend[key]<blend[other]): other=key
	if other=="" or blend[id]+delta<0 or blend[other]-delta<0: return
	blend[id]+=delta
	blend[other]-=delta
	_store_mix()

func _store_mix() -> void:
	GameState.supplies.drafts[batch_mid]=blend.duplicate()
	GameState.save_game()
	packs_to_buy=1
	_refresh()

func _review(active: bool) -> void:
	reviewing=active
	_refresh()

func _order(service: String) -> void:
	if GameState.supplies.request_report(batch_mid,blend,service): _refresh()

func _material_row(key: String) -> void:
	var row := HBoxContainer.new()
	box.add_child(row)
	for i in [-1,0,1]:
		var b := Button.new()
		b.custom_minimum_size = Vector2(52,48)
		b.theme_type_variation = &"WoodButton"
		if i==0:
			b.size_flags_horizontal=SIZE_EXPAND_FILL
			b.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
			b.text="%s   •   %%%d" % [GameState.supplies.MATERIALS[key],blend[key]]
			b.pressed.connect(_pick.bind(key))
		else:
			b.text="-" if i<0 else "+"
			b.disabled=blend[key]==(0 if i<0 else 100)
			b.pressed.connect(_adjust.bind(key,i*10))
		row.add_child(b)
		if not b.disabled: buttons.append(b)

func _review_card(q: Dictionary) -> void:
	var s := GameState.supplies
	var tier := GameState.get_raisa_tier()
	_action("Karışımı düzenle",_review.bind(false))
	_line("Numune   •   "+GameData.mushroom_by_id[batch_mid].ui.name,&"InkBoldLabel")
	for key in blend:
		if blend[key]>0: _line("%s   •   %%%d" % [s.MATERIALS[key],blend[key]])
	_line("Raisa ile bağ   •   %d/5" % tier.tier,&"SuccessLabel")
	_line("Bağ güçlendikçe tahminler netleşir.")
	if GameState.cash<30: _line("Ücret için bakiyen yetersiz.",&"DangerLabel")
	for service in ["raisa","lab"]:
		var result := s.estimate(q.info,service)
		var fee := int(s.FEES[service])
		if result=="":
			var title := "Raisa Hoca’ya sun" if service=="raisa" else "Analize gönder"
			_action(title+"   •   %d TL" % fee,_order.bind(service),GameState.cash>=fee)
		else:
			_line(("Raisa Hoca" if service=="raisa" else "Laboratuvar")+"   •   "+result+" / 100",&"InkBoldLabel")
			if service=="lab":
				_line("Poşet başına malzeme   •   %.1f TL" % ((q.cost-q.rent)/float(q.bags)))
	_line("Parti puanı   •   50 normal, 75 iyi")
	if GameState.is_equipment_active(q.machine): _line("Kurulu makine   •   +5 puan",&"SuccessLabel")

func _column(parent: Control) -> VBoxContainer:
	var col := VBoxContainer.new()
	col.size_flags_horizontal = SIZE_EXPAND_FILL
	col.add_theme_constant_override("separation",6)
	parent.add_child(col)
	return col

func _batch() -> void:
	var s := GameState.supplies
	var q := GameState.batch_quote(recipe,batch_mid,[],"",blend)
	var name_text := str(GameData.mushroom_by_id[batch_mid].ui.name)
	heading.text = "Kompost atölyesi" if wide else ("2/2   •   Üretim" if production else "1/2   •   Özel karışım")
	var root_box := box
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation",24)
	root_box.add_child(row)
	if wide or not production:
		box = _column(row)
		if picking!="":
			_action("Vazgeç",_pick.bind(""))
			_line(s.MATERIALS[picking]+" yerine seç",&"InkBoldLabel")
			for id in s.choices(batch_mid):
				if id!=picking:
					_action(s.MATERIALS[id]+("   •   Değiş tokuş" if blend.has(id) else ""),_replace.bind(id))
		elif reviewing:
			_review_card(q)
		else:
			_action("Tür   •   "+name_text,_next_mid)
			_line("Adına dokun, malzemeyi değiştir.")
			for id in blend: _material_row(id)
			_line("Toplam %100   •   Paylar birlikte değişir.",&"InkBoldLabel")
			_action("Raisa Hoca ve analiz",_review.bind(true))
			if not wide: _action("Üretime geç",_flip,true,true)
	if wide or production:
		box = _column(row)
		if wide: _line("2   Üretimi tamamla",&"InkBoldLabel")
		else: _action("Karışıma dön",_flip)
		_line("%s   •   %d hazır poşet" % [name_text,s.count(batch_mid)],&"InkBoldLabel")
		_action("Parti   •   "+GameState.BATCH_RECIPES[recipe].name+"   •   %d poşet" % q.bags,_switch)
		_line("İşlem   •   "+q.method)
		_line("Kirala   •   "+", ".join(q.missing) if q.rent>0 else "Tüm ekipman kurulu.")
		_line("Malzeme %d TL   •   Kira %d TL" % [q.cost-q.rent,q.rent])
		var have := int(s.liners[q.liner])
		_line("%s   •   %d / %d" % [s.LINERS[q.liner],have,q.bags],&"InkBoldLabel")
		var need := maxi(0,q.bags-have)
		var n := need + (packs_to_buy-1)*int(q.bags)
		var cost := n*int(s.LINER_PRICES[q.liner])
		if need>0:
			_stepper("%d boş poşet" % n,_bag_step.bind(-1),_bag_step.bind(1),packs_to_buy>1,packs_to_buy<20)
		var missing := int(q.cost)+cost-GameState.cash
		if missing>0: _line("Toplam %d TL eksik" % missing,&"DangerLabel")
		if need>0:
			_action("Üretim poşeti al   •   %d TL" % cost,_buy_bags.bind(q.liner,n),GameState.cash>=cost,true)
		else:
			_action("Üretimi başlat   •   %d TL" % q.cost,_make.bind(q),GameState.cash>=q.cost,true)
	box = root_box

func _flip() -> void:
	production=not production
	_refresh()

func _bag_step(step: int) -> void:
	packs_to_buy = clampi(packs_to_buy+step,1,20)
	_refresh()

func _buy_bags(index: int, count: int) -> void:
	if GameState.supplies.buy_liners(index,count):
		packs_to_buy = 1
		AudioManager.play_sfx("pack")
	queue_update()

func _switch() -> void:
	recipe = (recipe+1)%GameState.BATCH_RECIPES.size()
	_refresh()

func _make(q: Dictionary) -> void:
	if GameState.produce_own_compost_batch(recipe,q,batch_mid,[],"",blend)>0:
		hud.close_all_modals()
		if subject in ["task","supply"]: EventBus.story_requested.emit(-1 if subject=="task" else -2)
	else:
		queue_update()

func _buyer() -> void:
	heading.text = "Ekipman alımı"
	var cost := GameState.equipment_cost(subject)
	_line(GameData.equipment_by_id[subject].ui.name,&"InkBoldLabel")
	_line(GameState.equipment_help(subject))
	_line("Kurulum   •   " + GameState.get_room_name_tr(GameData.equipment_by_id[subject].room_id))
	if GameState.cash < cost: _line("%d TL eksik" % (cost-GameState.cash),&"DangerLabel")
	_action("Şimdi al ve yerleştir   •   %d TL" % cost,_instant.bind(subject,cost),GameState.cash>=cost,true)
	_line("Ekibi gönderirsen %d TL şimdi ödenir. Dönüşte depodan kur." % cost)
	for cid in GameState.BUYERS:
		var free := GameState.partner_is_inside(cid)
		_action(GameState.BUYERS[cid]+(" gitsin" if free else " dışarıda"),_dispatch.bind(subject,cid,cost),free and GameState.cash>=cost)

func _instant(id: String, cost: int) -> void:
	if not GameState.buy_equipment(id,"",cost): queue_update()

func _list() -> void:
	heading.text = GameState.BUYERS[subject]+"   •   Alım görevi"
	if GameState.errands.has(subject):
		var job: Dictionary = GameState.errands[subject]
		_line(GameData.equipment_by_id[job.item].ui.name,&"InkBoldLabel")
		_line("Ekipmanla dönüyor." if job.returning else "Tedarikçiye gidiyor.")
		_action("Haritada gör",_map,true,true)
		return
	_line("Bedeli şimdi öde. Ekipman gelince depodan kur.")
	for id in GameData.equipment_by_id:
		var eq: Dictionary = GameData.equipment_by_id[id]
		if id in GameState.Layout.PASSIVE or GameState.owned_equipment.get(id,false) or not GameState.buyer_for(id).is_empty(): continue
		if not GameState.is_room_unlocked(eq.room_id) or GameState.facility_level < eq.unlock_facility_lv: continue
		var price := GameState.equipment_cost(id)
		_line(eq.ui.name,&"InkBoldLabel")
		_line(GameState.equipment_help(id))
		_action("Almaya gönder   •   %d TL" % price,_dispatch.bind(id,subject,price),GameState.cash>=price,true)
	if box.get_child_count()==1: _line("Alınabilecek yeni ekipman yok.")

func _dispatch(id: String, cid: String, cost: int) -> void:
	if GameState.buy_equipment(id,cid,cost):
		open("list",cid)
	else:
		EventBus.toast_requested.emit("Görev başlatılamadı. Kasayı ve ekibi kontrol et.", "warning")
		queue_update()

func _map() -> void:
	hud.close_all_modals()
	EventBus.world_view_toggled.emit(true)
