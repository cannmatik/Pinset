extends PanelContainer
## One short statement, with an optional conversation before any loan is accepted.
const TEX_CLOSE := preload("res://assets/ui/icons/icon_close_x.png")
var hud
var talking := false
var line := ""
var scroll := ScrollContainer.new()
var box := VBoxContainer.new()
var title_label := Label.new()
var close_btn := Button.new()
var actions: Array[Button] = []
var _offer := {}
var ledger = GameState.ledger

func setup(owner_hud) -> void:
	hud = owner_hud
	minimum_size_changed.connect(layout,CONNECT_DEFERRED)
	hide()
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var layout_box := VBoxContainer.new()
	layout_box.add_theme_constant_override("separation", 8)
	add_child(layout_box)
	var top_hdr := HBoxContainer.new()
	top_hdr.name = "Header"
	top_hdr.add_theme_constant_override("separation", 8)
	layout_box.add_child(top_hdr)
	title_label.theme_type_variation = &"WoodTitleLabel"
	title_label.text = "Kasa"
	title_label.clip_text = true
	title_label.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	title_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top_hdr.add_child(title_label)
	close_btn.name = "CloseBtn"
	close_btn.text = "Kapat"
	close_btn.icon = TEX_CLOSE
	close_btn.theme_type_variation = &"WoodButton"
	close_btn.custom_minimum_size = Vector2(92, 48)
	close_btn.tooltip_text = "Kapat (Esc)"
	close_btn.pressed.connect(hud.close_all_modals)
	top_hdr.add_child(close_btn)
	layout_box.add_child(scroll)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	TouchScrollHelper.attach(scroll)
	var card_wrap := PanelContainer.new()
	card_wrap.theme_type_variation = &"ParchmentCard"
	card_wrap.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(card_wrap)
	card_wrap.add_child(box)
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
	b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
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
	title_label.text = "İflas • Üretim durdu" if ledger.closed() else ("Kral Rıfkı • Avans" if talking else "Kasa • %s" % SimTranslator.fmt_tl(GameState.cash))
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
		_label(box,"Günlük gider %s\nTesis %s • Maaşlar %s" % [SimTranslator.fmt_tl(costs.total), SimTranslator.fmt_tl(costs.facility), SimTranslator.fmt_tl(costs.wages)])
	if not talking and (ledger.covered_days > 0 or ledger.move_bags > 0):
		_label(box,"Taşınma paketi • %d istiridye poşeti\nTesis gideri %d gün dahil. Bugün ödenecek %s." % [ledger.move_bags, ledger.covered_days, SimTranslator.fmt_tl(ledger.due_today())])
	if ledger.arrears > 0:
		var status := "Kayıt ve raflar korundu." if ledger.closed() else "İflasa %d gün." % (ledger.GRACE-ledger.missed)
		_label(box,"Ödenmemiş %s • %s" % [SimTranslator.fmt_tl(ledger.arrears), status], &"DangerLabel")
	if ledger.loan > 0:
		_label(box,"Rıfkı’ya %s kaldı. Satışların %%25’i borca gidiyor." % SimTranslator.fmt_tl(ledger.loan))
	if talking:
		var bag := ledger.bag_offer()
		if not bag.is_empty():
			_label(box,"Misellenmiş istiridye kompostu • %s. %%10 farkla %s’yi satışlardan %%25 payla öde." % [SimTranslator.fmt_tl(bag.price), SimTranslator.fmt_tl(bag.total)])
			_button("Veresiye al ve %d. rafa koy" % bag.rack,_take_bag.bind(bag),true)
		_offer = ledger.offer()
		if not _offer.is_empty():
			_label(box,"Rıfkı faturaları kapatıp %s verecek. %%10 farkla toplam %s’yi satışlardan %%25 payla alacak." % [SimTranslator.fmt_tl(_offer.cash), SimTranslator.fmt_tl(_offer.total)])
			_button("Avansı kabul et",_accept,true)
		elif ledger.loan == 0 and bag.is_empty():
			_label(box,"Kasan bugünü çıkarıyor. Rıfkı avansı zor günlere saklıyor.")
		_button("Kasaya dön",open.bind(false))
	else:
		var sell := GameState.sales_ready() and not GameState.storehouse.rows().is_empty()
		if sell:
			_button("Pazar’da sat",EventBus.drawer_requested.emit.bind("market"),true)
		if ledger.closed():
			_button("Mahalleyle yeniden aç • -5 itibar",_restart,true)
			_label(box,"Mahalle gecikmiş giderleri üstlenir. Rıfkı’ya borcun kalır." if ledger.loan > 0 else "Mahalle gecikmiş giderleri üstlenir ve iki poşet hazırlar.")
		elif GameState.story.needs_help():
			_button("Raisa’dan poşet iste",_rescue,true)
		_button("Rıfkı’yı ara",open.bind(true))
	if actions.is_empty():
		actions.append(close_btn)
	for i in actions.size():
		var b := actions[i]
		b.focus_neighbor_top = close_btn.get_path() if i == 0 else actions[i-1].get_path()
		b.focus_neighbor_bottom = close_btn.get_path() if i == actions.size() - 1 else actions[i+1].get_path()
		b.focus_neighbor_left = b.focus_neighbor_top
		b.focus_neighbor_right = b.focus_neighbor_bottom
	close_btn.focus_neighbor_bottom = actions[0].get_path()
	close_btn.focus_neighbor_top = actions.back().get_path()
	if InputHelper.is_gamepad():
		actions[0].grab_focus()
	layout()
	layout.call_deferred()

func layout() -> void:
	if not visible:
		return
	var root_win := get_tree().root
	if DisplayServer.get_name() == "headless" and root_win.size.x <= 64:
		for btn in find_children("*", "Button", true, false):
			var b := btn as Button
			if b.custom_minimum_size.y > 120.0:
				b.custom_minimum_size = b.get_meta("base_target", Vector2(48, 48))
	var available: Vector2 = hud.center_stage.size
	var vp_rect := root_win.get_visible_rect()
	if available.x < 120.0 or available.y < 120.0:
		available = vp_rect.size
	var w := minf(492.0, available.x - 16.0)
	size.x = w
	var content_h := 0.0
	for ch in scroll.get_children():
		if ch is Control and ch.visible:
			content_h = maxf(content_h, ch.get_combined_minimum_size().y)
	var chrome := maxf(64.0, get_minimum_size().y - scroll.get_combined_minimum_size().y)
	var fit_h := ceilf(chrome + content_h + 12.0)
	var h := minf(available.y - 16.0, maxf(180.0, fit_h))
	size = Vector2(roundf(w), roundf(h))
	position = ((available - size) * 0.5).round()
	position.y = maxf(0.0, position.y)
	var stage_rect: Rect2 = hud.center_stage.get_global_rect()
	if stage_rect.position.x + position.x < vp_rect.position.x + 4.0:
		position.x = vp_rect.position.x + 4.0 - stage_rect.position.x
	elif stage_rect.position.x + position.x + size.x > vp_rect.end.x - 4.0:
		position.x = vp_rect.end.x - 4.0 - stage_rect.position.x - size.x
	var stage_top: float = stage_rect.position.y
	if stage_top + position.y + size.y > vp_rect.end.y - 4.0:
		position.y = maxf(-stage_top, vp_rect.end.y - 4.0 - stage_top - size.y)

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