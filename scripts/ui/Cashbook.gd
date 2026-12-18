extends PanelContainer
## One short statement, with an optional conversation before any loan is accepted.
var hud
var talking := false
var line := ""
var scroll := ScrollContainer.new()
var box := VBoxContainer.new()
var actions: Array[Button] = []
var _offer := {}
var ledger = GameState.ledger

func setup(owner_hud) -> void:
	hud = owner_hud
	minimum_size_changed.connect(layout,CONNECT_DEFERRED)
	hide()
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	theme_type_variation = &"ParchmentCard"
	var layout_box := VBoxContainer.new()
	add_child(layout_box)
	layout_box.add_child(scroll)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	TouchScrollHelper.attach(scroll)
	scroll.add_child(box)
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	box.add_theme_constant_override("separation",8)
	EventBus.cashbook_requested.connect(open)
	EventBus.cash_changed.connect(func(_a,_b,_c):
		if visible:
			_refresh.call_deferred()
	)
	if ledger.closed():
		open.call_deferred(false)

func open(call_rifki := false) -> void:
	if hud.crisis_modal.visible:
		return
	hud.close_all_modals()
	talking = call_rifki
	if talking:
		if not ledger.met:
			ledger.met = true
			GameState.save_game()
		var quotes: Array = GameData.character_by_id.kral_rifki.ui.cozy_quotes
		var idx := AudioManager.play_rifki_quote()
		line = str(quotes[idx]) if idx >= 0 else "Hayırdır, kasanın dibi mi göründü?"
	scroll.scroll_vertical = 0
	show()
	_refresh()
	var topic := "credit" if talking else ("bankruptcy" if ledger.closed() else ("arrears" if ledger.arrears > 0 else "expenses"))
	hud.lessons.start(topic,self)
	if not get_tree().process_frame.is_connected(layout):
		get_tree().process_frame.connect(layout,CONNECT_ONE_SHOT)
	hud._sync_backdrop_state()

func _label(parent: Control, message: String, style := &"InkLabel") -> void:
	var label := Label.new()
	label.theme_type_variation = style
	label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	label.text = message
	parent.add_child(label)

func _button(title: String, action: Callable, primary := false) -> void:
	var b := Button.new()
	b.text = title
	b.theme_type_variation = &"GreenButton" if primary else &"WoodButton"
	b.custom_minimum_size = Vector2(48,48)
	box.add_child(b)
	b.pressed.connect(action)
	actions.append(b)

func _refresh() -> void:
	if not visible:
		return
	actions.clear()
	for child in box.get_children():
		box.remove_child(child)
		child.queue_free()
	var costs := GameState.daily_costs()
	var header := HBoxContainer.new()
	box.add_child(header)
	if talking:
		var icon := TextureRect.new()
		icon.texture = preload("res://assets/ui/kral_rifki_portre_pixel.png")
		icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		icon.custom_minimum_size = Vector2(84,84)
		header.add_child(icon)
		_label(header,"Kral Rıfkı\n“" + line + "”",&"InkBoldLabel")
	else:
		_label(header,"İflas  •  Üretim durdu" if ledger.closed() else "Kasa   •   %d TL" % GameState.cash,&"InkBoldLabel")
		_label(box,"Günlük gider   %d TL\nTesis %d TL   •   Maaşlar %d TL" % [costs.total,costs.facility,costs.wages])
	if ledger.arrears > 0:
		var status := "Kayıt ve raflar korundu." if ledger.closed() else "İflasa %d gün." % (ledger.GRACE-ledger.missed)
		_label(box,"Ödenmemiş %d TL   •   %s" % [ledger.arrears,status],&"DangerLabel")
	if ledger.loan > 0:
		_label(box,"Rıfkı’ya %d TL kaldı. Satışların %%25’i borca gidiyor." % ledger.loan)
	if talking:
		var bag := ledger.bag_offer()
		if not bag.is_empty():
			_label(box,"Misellenmiş istiridye kompostu  •  %d TL. %%10 farkla %d TL’yi satışlardan %%25 payla öde." % [bag.price,bag.total])
			_button("Veresiye al ve %d. rafa koy" % bag.rack,_take_bag.bind(bag),true)
		_offer = ledger.offer()
		if not _offer.is_empty():
			_label(box,"Rıfkı faturaları kapatıp %d TL verecek. %%10 farkla toplam %d TL’yi satışlardan %%25 payla alacak." % [_offer.cash,_offer.total])
			_button("Avansı kabul et",_accept,true)
		elif ledger.loan == 0 and bag.is_empty():
			_label(box,"Kasan bugünü çıkarıyor. Rıfkı avansı zor günlere saklıyor.")
		_button("Kasaya dön",open.bind(false))
	else:
		var sell := GameState.sales_ready() and not GameState.storehouse.rows().is_empty() and GameState.partner_is_inside("sude")
		if sell:
			_button("Pazar’da sat",EventBus.drawer_requested.emit.bind("market"),true)
		if ledger.closed():
			_button("Mahalleyle yeniden aç   •   -5 itibar",_restart,true)
			_label(box,"Mahalle gecikmiş giderleri üstlenir. Rıfkı’ya borcun kalır." if ledger.loan > 0 else "Mahalle gecikmiş giderleri üstlenir ve iki poşet hazırlar.")
		elif GameState.story.needs_help():
			_button("Raisa’dan poşet iste",_rescue,true)
		_button("Rıfkı’yı ara",open.bind(true))
	_button("Kapat",hud.close_all_modals)
	for i in actions.size():
		var b := actions[i]
		b.focus_neighbor_top = actions[i-1].get_path()
		b.focus_neighbor_bottom = actions[(i+1)%actions.size()].get_path()
		b.focus_neighbor_left = b.focus_neighbor_top
		b.focus_neighbor_right = b.focus_neighbor_bottom
	if InputHelper.is_gamepad():
		actions[0].grab_focus()
	layout()
	layout.call_deferred()

func layout() -> void:
	if not visible:
		return
	var available: Vector2 = hud.center_stage.size
	size = Vector2(minf(492,available.x-16),minf(438,available.y-16))
	position = ((available-size)*0.5).round()

func _take_bag(bag: Dictionary) -> void:
	if not visible or not talking:
		return
	if GameState.inoculate_rack(bag.rack,"oyster",true,bag):
		hud.lessons.complete("credit")
		hud.open_racks_modal()
		EventBus.toast_requested.emit("Rıfkı’nın miselli poşeti rafta.","success")
	else:
		_refresh()

func _accept() -> void:
	if ledger.accept(_offer):
		hud.lessons.complete("credit")
		hud.close_all_modals()
		EventBus.toast_requested.emit("Avans kasada. Rıfkı’nın payını Kasa’dan takip et.","info")
	else:
		_refresh()

func _rescue() -> void:
	GameState.story.rescue()
	hud.open_racks_modal()

func _restart() -> void:
	ledger.reopen()
	if not ledger.closed(): hud.lessons.complete("bankruptcy")
	hud.open_racks_modal()