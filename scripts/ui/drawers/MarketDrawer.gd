extends PanelContainer

signal close_requested

const TEX_REP := preload("res://assets/ui/icons/icon_star_rep.png")
const TEX_CROWN := preload("res://assets/ui/icons/icon_crown_rifki.png")
const RIFKI_PORTRAIT_PATH := "res://assets/ui/kral_rifki_portre_pixel.png"
const SUDE_PORTRAIT_PATH := "res://assets/nano_banana_3/sude_portre.png"
const SUDE_FALLBACK_PORTRAIT_PATH := "res://assets/nano_banana_3/sude_buyuk_model_2k.png"

@onready var title_label: Label = $VBox/Header/Title
@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var main_split: BoxContainer = $VBox/Scroll/MainSplit
@onready var rifki_portrait: TextureRect = $VBox/Scroll/MainSplit/LeftCol/BaronCard/HBox/RifkiPortrait
@onready var baron_title_label: Label = $VBox/Scroll/MainSplit/LeftCol/BaronCard/HBox/VBox/TopRow/BaronTitle
@onready var baron_pct_label: Label = $VBox/Scroll/MainSplit/LeftCol/BaronCard/HBox/VBox/TopRow/BaronPct
@onready var baron_bar: ProgressBar = $VBox/Scroll/MainSplit/LeftCol/BaronCard/HBox/VBox/BaronBar
@onready var baron_hint_label: Label = $VBox/Scroll/MainSplit/LeftCol/BaronCard/HBox/VBox/HintLabel
@onready var action_row: BoxContainer = $VBox/Scroll/MainSplit/LeftCol/BaronCard/HBox/VBox/ActionRow
@onready var sude_tour_btn: Button = $VBox/Scroll/MainSplit/LeftCol/BaronCard/HBox/VBox/ActionRow/SudeTourBtn
@onready var sell_all_btn: Button = $VBox/Scroll/MainSplit/LeftCol/BaronCard/HBox/VBox/ActionRow/SellAllBtn
@onready var crates_title: Label = $VBox/Scroll/MainSplit/Stock/CratesTitle
@onready var crates_grid: GridContainer = $VBox/Scroll/MainSplit/Stock/CratesGrid
@onready var company_lock_banner: PanelContainer = $VBox/Scroll/MainSplit/LeftCol/CompanyLockBanner
@onready var contracts_grid: GridContainer = $VBox/Scroll/MainSplit/RightCol/ContractsGrid

var _focusable_buttons: Array[Button] = []
var research := Button.new()
var delegate := Button.new()
var phone := Button.new()
var helper := Button.new()
var auto_sale := Button.new()
var sales_row := HBoxContainer.new()
var _compact: bool = false
var _wide: bool = false
var _tour_tick_acc: float = 0.0

var section := "market"
var contract_target := ""
var show_locked := false
var more_contracts := Button.new()
var missing_contracts := Button.new()
var show_missing := false
var tabs := HBoxContainer.new()
var offers := VBoxContainer.new()
var last_day := -1

func lesson_topic() -> String:
	return section

func _select(id: String) -> void:
	contract_target = ""
	show_missing = false
	show_locked = false
	section = id
	TouchScrollHelper.attach($VBox/Scroll).reset()
	refresh()
	EventBus.lesson_requested.emit(id)

func _pages() -> void:
	if not GameState.progression.allows(section): section = "market"
	var current: Array[Button] = []
	for b in tabs.get_children():
		b.visible = GameState.progression.allows(b.name)
		b.theme_type_variation = &"ActiveTabButton" if b.name == section else &"WoodButton"
		if b.visible: current.append(b)
	tabs.visible = current.size() > 1
	for i in current.size():
		current[i].focus_neighbor_left = current[i-1].get_path()
		current[i].focus_neighbor_right = current[(i+1)%current.size()].get_path()
	main_split.get_node("LeftCol").visible = section == "market"
	main_split.get_node("RightCol").visible = section == "contracts"
	offers.visible = section == "orders"
	if section != "orders": return
	last_day = GameState.day
	for c in offers.get_children():
		offers.remove_child(c)
		c.queue_free()
	var header := Label.new()
	header.theme_type_variation = &"WoodTitleLabel"
	header.text = "Gün %d  •  %s" % [GameState.day,GameState.story.event_name()]
	offers.add_child(header)
	if GameState.story.state.research_day == GameState.day:
		var note := Label.new()
		note.theme_type_variation = &"WoodTitleLabel"
		note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		note.text = "Sude’nin bulduğu teklifler bugün daha çok kazandırır."
		offers.add_child(note)
	var priorities := [[],[],[]]
	for order in GameState.story.orders():
		var id := int(order.id)
		var b := Button.new()
		b.theme_type_variation = &"WoodButton"
		b.custom_minimum_size.y = 52
		var deal := GameState.story.offer(id)
		var detail := "Teslim edildi" if order.done else "Dükkân kapalı"
		var priority := 2
		if not order.done and not deal.is_empty():
			var missing := float(deal.kg)-float(GameState.inventory_kg.get(deal.kind,0))
			var status := GameState.missing_kg(missing) if missing>0 else "Hazır"
			priority = 1 if missing>0 else 0
			if priority==0: b.theme_type_variation = &"GreenButton"
			detail = "%d kg %s  •  %d TL\n%s" % [deal.kg,GameData.mushroom_by_id[deal.kind].ui.name,deal.tl,status]
		b.text = ("Sude   •   " if order.get("researched",false) else "") + GameState.story.catalog()[id].shop + "\n" + detail
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.disabled = order.done or deal.is_empty()
		b.pressed.connect(EventBus.story_requested.emit.bind(id))
		priorities[priority].append(b)
	for group in priorities:
		for b in group: offers.add_child(b)

func _ready() -> void:
	$VBox.add_child(tabs)
	$VBox.move_child(tabs,1)
	offers.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	main_split.add_child(offers)
	var names := {"market":"Satış","orders":"Siparişler","contracts":"Kontratlar"}
	for id in names:
		var b := Button.new()
		b.text = names[id]
		b.name = id
		b.custom_minimum_size.y = 48
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.pressed.connect(_select.bind(id))
		tabs.add_child(b)
	more_contracts.theme_type_variation = &"WoodButton"
	more_contracts.custom_minimum_size.y = 48
	more_contracts.pressed.connect(func():
		if contract_target != "": _select("contracts")
		else:
			show_locked = not show_locked
			refresh())
	missing_contracts.theme_type_variation = &"WoodButton"
	missing_contracts.pressed.connect(func():
		show_missing = not show_missing
		refresh())
	contracts_grid.get_parent().add_child(missing_contracts)
	contracts_grid.get_parent().add_child(more_contracts)
	visibility_changed.connect(func():
		if not visible:
			section = "market"
			show_missing = false
			show_locked = false
			contract_target = "")
	EventBus.day_progressed.connect(func(day,_s,_p):
		if visible and section == "orders" and last_day != day: refresh())

	$VBox/Scroll.follow_focus = true
	TouchScrollHelper.attach($VBox/Scroll)
	close_btn.pressed.connect(func(): close_requested.emit())
	sude_tour_btn.pressed.connect(_on_sude_tour_pressed)
	research.theme_type_variation = &"WoodButton"
	research.custom_minimum_size.y = 48
	research.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	research.pressed.connect(func():
		if GameState.story.state.research_day == GameState.day:
			_select("orders")
		elif not GameState.start_sude_sales_tour(true).ok:
			EventBus.toast_requested.emit("Bugün araştırılacak üç açık dükkân kalmadı.", "info"))
	helper.custom_minimum_size.y = 48
	helper.theme_type_variation = &"WoodButton"
	helper.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	helper.pressed.connect(func(): EventBus.workshop_tab_requested.emit("sales_helper"))
	for b in [delegate,phone]:
		b.custom_minimum_size.y = 48
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.theme_type_variation = &"WoodButton"
		action_row.get_parent().add_child(b)
	delegate.pressed.connect(func(): GameState.story.toggle_deals())
	phone.pressed.connect(func(): GameState.story.answer_deals())
	action_row.get_parent().add_child(sales_row)
	for button in [auto_sale,helper]:
		button.custom_minimum_size.y = 48
		button.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		button.size_flags_horizontal = SIZE_EXPAND_FILL
		sales_row.add_child(button)
	auto_sale.pressed.connect(GameState.toggle_auto_sales)
	action_row.add_child(research)
	action_row.move_child(research,1)
	sell_all_btn.pressed.connect(_on_sell_all_pressed)
	EventBus.partner_place_changed.connect(func(cid, _place):
		if cid == "sude" and visible:
			refresh()
	)
	EventBus.inventory_changed.connect(func(): if visible: refresh())
	EventBus.market_updated.connect(func(): if visible: refresh())
	EventBus.company_founded_changed.connect(func(_f): if visible: refresh())
	EventBus.cash_changed.connect(func(_n, _d, _o): if visible: refresh())
	if EventBus.has_signal("sude_tour_started"):
		EventBus.connect("sude_tour_started", func(_kg, _tl): if visible: refresh())
	if EventBus.has_signal("sude_tour_progress"):
		EventBus.connect("sude_tour_progress", func(_d, _t, _p, _s): if visible: refresh())
	if EventBus.has_signal("sude_tour_finished"):
		EventBus.connect("sude_tour_finished", func(_tl): if visible: refresh())
	rifki_portrait.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	rifki_portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	rifki_portrait.mouse_filter = Control.MOUSE_FILTER_STOP
	rifki_portrait.gui_input.connect(func(ev: InputEvent):
		if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
			if GameState.company_founded:
				_play_rifki_taunt()
	)
	visibility_changed.connect(func():
		if visible and GameState.company_founded and not GameState.story.state.deal_call:
			_play_rifki_taunt()
	)
	refresh()

func _play_rifki_taunt() -> void:
	AudioManager.play_rifki_quote()

func _load_card_portrait(is_company: bool) -> void:
	if not is_company:
		if ResourceLoader.exists(SUDE_PORTRAIT_PATH):
			rifki_portrait.texture = load(SUDE_PORTRAIT_PATH)
		elif ResourceLoader.exists(SUDE_FALLBACK_PORTRAIT_PATH):
			rifki_portrait.texture = load(SUDE_FALLBACK_PORTRAIT_PATH)
		else:
			rifki_portrait.texture = TEX_REP
	elif ResourceLoader.exists(RIFKI_PORTRAIT_PATH):
		rifki_portrait.texture = load(RIFKI_PORTRAIT_PATH)
	else:
		rifki_portrait.texture = TEX_CROWN

func apply_responsive(viewport_size: Vector2) -> void:
	_compact = PlatformService.is_compact_width(viewport_size)
	_wide = (not _compact) and viewport_size.x >= 960.0
	if not is_node_ready():
		return
	title_label.text = "Pazar"
	main_split.vertical = not _wide
	main_split.add_theme_constant_override("separation",16 if _wide else 10)
	crates_grid.add_theme_constant_override("v_separation",10)
	action_row.vertical = true
	if _wide:
		crates_grid.columns = 1
		contracts_grid.columns = 2
		rifki_portrait.custom_minimum_size = Vector2(96, 96)
		sude_tour_btn.custom_minimum_size = Vector2(0, 48)
		sell_all_btn.custom_minimum_size = Vector2(0, 48)
	elif _compact:
		crates_grid.columns = 1
		contracts_grid.columns = 1
		rifki_portrait.custom_minimum_size = Vector2(64, 64)
		sude_tour_btn.custom_minimum_size = Vector2(0, 48)
		sell_all_btn.custom_minimum_size = Vector2(0, 48)
	else:
		crates_grid.columns = 2
		contracts_grid.columns = 2
		rifki_portrait.custom_minimum_size = Vector2(96, 96)
		sude_tour_btn.custom_minimum_size = Vector2(0, 48)
		sell_all_btn.custom_minimum_size = Vector2(0, 48)
	if visible:
		refresh()

func refresh() -> void:
	var is_company: bool = GameState.company_founded
	_load_card_portrait(is_company)
	var pct: float = clampf(GameState.baron_dominance_pct, 0.0, 100.0)
	crates_title.text = "Ahşap Mantar Kasaları (+%18 Paketli)" if GameState.has_packaging_bonus() else "Ahşap Mantar Kasaları"
	company_lock_banner.hide()
	_pages()

	var total_kg: float = 0.0
	for v in GameState.inventory_kg.values():
		total_kg += float(v)
	var kg_str := ("%.1f kg" % total_kg).replace(".",",")

	var tour_active: bool = GameState.get("sude_tour_active") == true
	var stops_done_raw = GameState.get("sude_tour_stops_done")
	var stops_done: int = int(stops_done_raw) if stops_done_raw != null else 0
	var stops_total_raw = GameState.get("sude_tour_stops_total")
	var stops_total: int = maxi(1, int(stops_total_raw) if stops_total_raw != null else 3)
	if tour_active:
		var act_raw = GameState.get("sude_tour_activity")
		var act: String = String(act_raw) if (act_raw != null and String(act_raw) != "") else "Beşiktaş esnafını geziyor"
		var rem_sec: int = int(GameState.call("get_sude_tour_remaining_sec")) if GameState.has_method("get_sude_tour_remaining_sec") else maxi(1, (stops_total - stops_done) * 7)
		sude_tour_btn.theme_type_variation = &"ActiveTabButton"
		sude_tour_btn.disabled = false
		sude_tour_btn.text = "Sude’yi izle  •  %d/%d" % [stops_done,stops_total]
		baron_hint_label.text = ("Araştırma" if GameState.sude_research else "Satış") + "   •   " + act + "   •   " + str(rem_sec) + " sn"
	elif not GameState.partner_is_inside("sude"):
		sude_tour_btn.disabled = false
		sude_tour_btn.text = "Sude yolda • Haritada İzle"
	else:
		var est_sude := _estimate_sude_net_tl()
		sude_tour_btn.theme_type_variation = &"GreenButton"
		sude_tour_btn.disabled = total_kg <= 0.05 or not GameState.sales_ready()
		sude_tour_btn.text = "Sude ile sat +%%25 • ~%s TL (%s)" % [_fmt_tl_num(est_sude), kg_str] if total_kg > 0.05 else "Satış için stok yok"
		if not GameState.sales_ready():
			sude_tour_btn.text = "İlk hasadı bekliyor"

	sell_all_btn.theme_type_variation = &"WoodButton"
	sell_all_btn.visible = total_kg > 0.05
	sell_all_btn.disabled = total_kg <= 0.05 or not GameState.sales_ready()
	sell_all_btn.text = "Hızlı Satış • %s TL şimdi" % _fmt_tl_num(GameState.pickup_net())

	if not is_company:
		baron_title_label.text = "Sude  •  Mahalle satışı"
		baron_pct_label.visible = false
		baron_bar.visible = false
		if not tour_active:
			baron_hint_label.text = "Alıcı atölyeden alır. Sude turda %25 fazla kazanır."
	else:
		baron_title_label.text = "Kral Rıfkı Hakimiyeti"
		baron_pct_label.visible = true
		baron_pct_label.text = "%" + str(int(round(pct)))
		baron_bar.visible = true
		baron_bar.value = pct
		if not tour_active:
			baron_hint_label.text = "Alıcı atölyeden alır. Sude turda %25 fazla kazanır."

	research.visible = GameState.progression.allows("orders") and GameState.partner_is_inside("sude")
	research.text = "Pazar araştırması" if GameState.story.state.research_day != GameState.day else "Bulunan siparişler"
	if research.visible:
		baron_hint_label.text = "Satış turu tüm stoğu %25 primle satar. Araştırma ürün harcamadan teklif toplar."
	var hired := GameState.is_worker_hired("sales_helper")
	sales_row.visible = GameState.progression.allows("workers") or hired
	helper.visible = sales_row.visible
	auto_sale.visible = hired
	auto_sale.text = "Oto satış  •  " + ("Açık" if GameState.auto_sales else "Kapalı")
	auto_sale.theme_type_variation = &"GreenButton" if GameState.auto_sales else &"WoodButton"
	helper.text = "Mehmet  •  " + GameState.auto_sales_status() if hired else "Sude’ye yardımcı al"
	if hired and not tour_active and GameState.partner_is_inside("sude"):
		baron_hint_label.text = "Hızlı satışa göre Sude +%25, Mehmet -%10.\nMehmet 2 kg’dan itibaren stoğun yarısını alır."
	delegate.visible = GameState.story.can_delegate()
	phone.visible = delegate.visible and not GameState.story.state.deal_shops.is_empty()
	if delegate.visible:
		var enabled := bool(GameState.story.state.auto_deals)
		delegate.text = "Sude  •  Oto anlaşma  •  " + ("Açık  (-%10)" if enabled else "Kapalı")
		delegate.theme_type_variation = &"GreenButton" if enabled else &"WoodButton"
		phone.text = ("Sude arıyor  •  Yanıtla" if GameState.story.state.deal_call else "Sude’yi dinle") + "\n" + GameState.story.deal_summary()
		phone.theme_type_variation = &"ActiveTabButton" if GameState.story.state.deal_call else &"WoodButton"
		if enabled and GameState.partner_is_inside("sude"):
			baron_hint_label.text = "Sude boşta olduğunda hazır sipariş ve kontratları %10 indirimle teslim eder."
	_focusable_buttons.clear()
	_focusable_buttons.append(close_btn)
	for tab in tabs.get_children():
		if tab.visible: _focusable_buttons.append(tab)
	if section == "market":
		if not sude_tour_btn.disabled: _focusable_buttons.append(sude_tour_btn)
		if research.visible: _focusable_buttons.append(research)
		if sell_all_btn.visible: _focusable_buttons.append(sell_all_btn)
		if delegate.visible: _focusable_buttons.append(delegate)
		if phone.visible: _focusable_buttons.append(phone)
		if auto_sale.visible: _focusable_buttons.append(auto_sale)
		if helper.visible: _focusable_buttons.append(helper)

	main_split.get_node("Stock").visible = section == "market" and total_kg>0.05
	crates_title.visible = total_kg>0.05
	if section == "market":
		_rebuild_crates()
		_wire_focus_chain()
	elif section == "orders":
		for item in offers.get_children():
			if item is Button and not item.disabled: _focusable_buttons.append(item)
		_wire_focus_chain()
	elif section == "contracts": _rebuild_contracts()

var all_crates := false

func _toggle_crates() -> void:
	all_crates = not all_crates
	refresh()
	if InputHelper.is_gamepad():
		crates_grid.get_child(-1).grab_focus.call_deferred()

func _rebuild_crates() -> void:
	for c in crates_grid.get_children():
		crates_grid.remove_child(c)
		c.queue_free()

	const btn_h := 48.0
	var list: Array = GameData.mushrooms_db.list.filter(func(m): return snappedf(GameState.inventory_kg.get(m.id,0.0),0.1)>0.05)
	var remaining := func(m): return GameState.storehouse.shelf_days(m.id)-int(GameState.inventory_age_days.get(m.id,0))
	list.sort_custom(func(a,b):return remaining.call(a)<remaining.call(b))
	var limit := 2 if _wide else 3
	var folded := list.size()>limit
	if folded and not all_crates:
		list = list.slice(0,limit)
		crates_title.text = "Önce satılacak kasalar"
	for m in list:
		var mid: String = String(m.get("id", ""))
		var stock_kg: float = snappedf(float(GameState.inventory_kg.get(mid, 0.0)), 0.1)
		if stock_kg <= 0.05:
			continue

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var vbox := VBoxContainer.new()
		vbox.add_theme_constant_override("separation", 4 if _wide else 6)
		card.add_child(vbox)

		var top_row := HBoxContainer.new()
		top_row.add_theme_constant_override("separation", 8)
		vbox.add_child(top_row)

		var ico := TextureRect.new()
		var ico_path := GameData.mushroom_icon_path(mid)
		if ResourceLoader.exists(ico_path):
			ico.texture = load(ico_path)
		ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		ico.custom_minimum_size = Vector2(28, 28) if _wide else Vector2(32, 32)
		ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		top_row.add_child(ico)

		var name_lbl := Label.new()
		name_lbl.theme_type_variation = &"InkBoldLabel"
		name_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		name_lbl.text = String(m.get("ui", {}).get("name", mid))
		name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		top_row.add_child(name_lbl)

		var stock_lbl := Label.new()
		stock_lbl.theme_type_variation = &"SuccessLabel" if stock_kg > 0.05 else &"InkMutedLabel"
		stock_lbl.text = ("%.1f kg" % stock_kg).replace(".",",")
		top_row.add_child(stock_lbl)

		var hal_price: int = GameState.get_mushroom_unit_price(mid, "hal")
		var b2b_price: int = GameState.get_mushroom_unit_price(mid, "b2b")

		var info_lbl := Label.new()
		info_lbl.theme_type_variation = &"InkMutedLabel"
		info_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		if stock_kg > 0.05:
			var basket_val: int = int(round(stock_kg * float(b2b_price)))
			info_lbl.text = "%s TL/kg • Sepet %s TL\n%s" % [SimTranslator.fmt_num(b2b_price), SimTranslator.fmt_num(basket_val), GameState.storehouse.freshness(mid)]
		else:
			info_lbl.text = "Birim: " + SimTranslator.fmt_num(b2b_price) + " TL/kg"
		vbox.add_child(info_lbl)

		if GameState.company_founded:
			var btn_row := HBoxContainer.new()
			btn_row.add_theme_constant_override("separation", 6)
			vbox.add_child(btn_row)

			var hal_btn := Button.new()
			hal_btn.custom_minimum_size = Vector2(0, btn_h)
			hal_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			var hal_net := GameState.ledger.net_for(int(round(stock_kg * float(hal_price))))
			hal_btn.text = "Toptan Hal (-%%12,6): %s TL (%s TL/kg)" % [SimTranslator.fmt_num(hal_net), SimTranslator.fmt_num(hal_price)]
			hal_btn.disabled = stock_kg <= 0.05 or not GameState.is_district_unlocked("fulya_hal")
			if not GameState.is_district_unlocked("fulya_hal"):
				hal_btn.text = "Fulya Hal kilitli"
			hal_btn.pressed.connect(func():
				if GameState.sell_mushroom(mid, "hal") > 0:
					close_requested.emit()
					EventBus.follow_sude_requested.emit()
					return
				refresh()
			)
			btn_row.add_child(hal_btn)
			_focusable_buttons.append(hal_btn)

		crates_grid.add_child(card)
	if folded:
		var toggle := Button.new()
		toggle.text = "Öncelikli kasalara dön" if all_crates else "Tüm kasaları göster"
		toggle.theme_type_variation = &"WoodButton"
		toggle.pressed.connect(_toggle_crates)
		crates_grid.add_child(toggle)
		_focusable_buttons.append(toggle)

func _rebuild_contracts() -> void:
	# Preserve delivery buttons and focus while time, cash or inventory changes.
	var rebuild := contracts_grid.get_child_count() == 0 or bool(contracts_grid.get_meta("wide", false)) != _wide
	if rebuild:
		contracts_grid.set_meta("wide", _wide)
		for c in contracts_grid.get_children():
			contracts_grid.remove_child(c)
			c.queue_free()

	const btn_h := 48.0
	var groups := [[],[],[]]
	for ct in GameData.besiktas_db.b2b_contracts:
		if contract_target != "" and ct.id != contract_target: continue
		var blocked: bool = not GameState.is_district_unlocked(ct.district) or (ct.id=="c_saray" and GameState.story.visits(18)<3)
		var ready := float(GameState.inventory_kg.get(ct.mushroom,0)) >= float(ct.kg)
		groups[2 if blocked else (0 if ready else 1)].append(ct)
	var filtered := not contract_target.is_empty()
	more_contracts.visible = filtered or not groups[2].is_empty()
	more_contracts.text = "Tüm kontratlar" if filtered else ("Kilitlileri gizle" if show_locked else "Kilitli kontratlar (%d)" % groups[2].size())
	contracts_grid.get_node("../ContractsTitle").text = "Görev kontratı" if filtered else ("Teslime hazır   •   %d" % groups[0].size() if groups[0].size()>0 else "Önce ürün hazırla" if not groups[1].is_empty() else "Önce bölgeyi aç")
	missing_contracts.visible = not filtered and not groups[0].is_empty() and not groups[1].is_empty()
	missing_contracts.text = "Eksikleri gizle" if show_missing else "Ürün bekleyenler (%d)" % groups[1].size()
	var displayed: Array = groups[0].duplicate()
	if filtered or groups[0].is_empty() or show_missing: displayed.append_array(groups[1])
	if filtered or show_locked: displayed.append_array(groups[2])
	var visible_ids := displayed.map(func(item): return str(item.id))
	for child in contracts_grid.get_children(): child.visible = str(child.name) in visible_ids
	for ct in displayed:
		var ct_id := str(ct.id)
		var mid := str(ct.mushroom)
		var dist_id := str(ct.district)
		var req_kg := float(ct.kg)
		var have_kg := float(GameState.inventory_kg.get(mid,0.0))
		var rep_gain := int(ct.get("rep_reward",5))
		var info := "%s  •  %d kg %s  •  %d TL" % [_short_dist(dist_id,dist_id),req_kg,GameData.mushroom_by_id[mid].ui.name,GameState.contract_payout(ct)]
		if contracts_grid.has_node(ct_id):
			var existing := contracts_grid.get_node(ct_id)
			existing.visible = true
			contracts_grid.move_child(existing,visible_ids.find(ct_id))
			existing.get_node("Body/Info").text = info
			_update_delivery(existing.get_node("Body/Deliver"),ct,have_kg)
			continue

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var vbox := VBoxContainer.new()
		vbox.add_theme_constant_override("separation", 3 if _wide else 6)
		card.add_child(vbox)

		var top_row := HBoxContainer.new()
		top_row.add_theme_constant_override("separation", 6)
		vbox.add_child(top_row)

		var ico := TextureRect.new()
		var ico_path := GameData.mushroom_icon_path(mid)
		if ResourceLoader.exists(ico_path):
			ico.texture = load(ico_path)
		ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		ico.custom_minimum_size = Vector2(24, 24) if _wide else Vector2(32, 32)
		ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		top_row.add_child(ico)

		var client_lbl := Label.new()
		client_lbl.theme_type_variation = &"InkBoldLabel"
		client_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		client_lbl.text = String(ct.get("client", ct_id))
		client_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		top_row.add_child(client_lbl)

		var rep_ico := TextureRect.new()
		rep_ico.texture = TEX_REP
		rep_ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		rep_ico.custom_minimum_size = Vector2(18, 18)
		rep_ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		rep_ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		top_row.add_child(rep_ico)

		var rep_lbl := Label.new()
		rep_lbl.theme_type_variation = &"InkBoldLabel"
		rep_lbl.text = "+" + str(rep_gain)
		top_row.add_child(rep_lbl)

		card.name = ct_id
		vbox.name = "Body"
		var meta_lbl := Label.new()
		meta_lbl.name = "Info"
		meta_lbl.theme_type_variation = &"InkMutedLabel"
		meta_lbl.text = info
		meta_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vbox.add_child(meta_lbl)

		var deliv_btn := Button.new()
		deliv_btn.name = "Deliver"
		deliv_btn.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		deliv_btn.custom_minimum_size.y = btn_h
		deliv_btn.pressed.connect(_contract_action.bind(ct))
		vbox.add_child(deliv_btn)
		contracts_grid.add_child(card)
		contracts_grid.move_child(card,visible_ids.find(ct_id))
		_update_delivery(deliv_btn,ct,have_kg)
	if missing_contracts.visible: _focusable_buttons.append(missing_contracts)
	if more_contracts.visible: _focusable_buttons.append(more_contracts)
	_wire_focus_chain()

func _contract_action(ct: Dictionary) -> void:
	if not GameState.is_district_unlocked(ct.district):
		EventBus.district_selected.emit(ct.district)
	elif ct.id == "c_saray" and GameState.story.visits(18)<3:
		EventBus.story_requested.emit(18)
	elif float(GameState.inventory_kg.get(ct.mushroom,0)) < float(ct.kg):
		if ct.has("target_node") and GameState.is_mushroom_unlocked(ct.mushroom):
			EventBus.story_requested.emit(int(ct.target_node))
		elif GameState.is_mushroom_unlocked(ct.mushroom): EventBus.racks_modal_requested.emit("all")
		else: EventBus.workshop_tab_requested.emit("mushrooms")
	elif GameState.deliver_contract(ct.id):
		close_requested.emit()
		EventBus.follow_sude_requested.emit()

func _update_delivery(button: Button, ct: Dictionary, stock: float) -> void:
	button.disabled = false
	button.theme_type_variation = &"WoodButton"
	if not GameState.is_district_unlocked(ct.district):
		button.text = "Bölgeyi aç"
	elif ct.id == "c_saray" and GameState.story.visits(18) < 3:
		button.text = "Şef Selin’e git   •   %d/3 teslimat" % GameState.story.visits(18)
	elif stock < float(ct.kg):
		var next := ("Siparişi aç" if ct.has("target_node") else "Raflara git") if GameState.is_mushroom_unlocked(ct.mushroom) else "Türü aç"
		button.text = GameState.missing_kg(ct.kg-stock) + "   •   " + next
	elif not GameState.partner_is_inside("sude") or GameState.sude_tour_active:
		button.disabled = true
		button.text = "Hazır   •   Sude yolda"
	else:
		button.theme_type_variation = &"GreenButton"
		button.text = "Sude ile teslim et"
	if not button.disabled: _focusable_buttons.append(button)

func _short_mushroom(mid: String, full_name: String) -> String:
	match mid:
		"pink_yellow_oyster":
			return "Pembe İstiridye"
		"king_oyster":
			return "Kral İstiridye"
		"truffle_isolate":
			return "Siyah Trüf"
		"maitake":
			return "Maitake"
	return full_name

func _short_dist(did: String, full_name: String) -> String:
	match did:
		"koyici":
			return "Köyiçi"
		"akaretler":
			return "Akaretler"
		"ortakoy":
			return "Ortaköy"
		"fulya_hal":
			return "Fulya Hal"
		"meydan_iskele":
			return "Meydan"
		"ihlamurdere":
			return "Ihlamurdere"
	return full_name

func _process(delta: float) -> void:
	if not visible or GameState.get("sude_tour_active") != true:
		_tour_tick_acc = 0.0
		return
	_tour_tick_acc += delta
	if _tour_tick_acc < 1.0:
		return
	_tour_tick_acc = 0.0
	var stops_done_raw = GameState.get("sude_tour_stops_done")
	var stops_done: int = int(stops_done_raw) if stops_done_raw != null else 0
	var stops_total_raw = GameState.get("sude_tour_stops_total")
	var stops_total: int = maxi(1, int(stops_total_raw) if stops_total_raw != null else 3)
	var act_raw = GameState.get("sude_tour_activity")
	var act: String = String(act_raw) if (act_raw != null and String(act_raw) != "") else "Beşiktaş esnafını geziyor"
	var rem_sec: int = int(GameState.call("get_sude_tour_remaining_sec")) if GameState.has_method("get_sude_tour_remaining_sec") else maxi(1, (stops_total - stops_done) * 7)
	sude_tour_btn.text = "Sude’yi izle  •  %d/%d" % [stops_done,stops_total]
	baron_hint_label.text = ("Araştırma" if GameState.sude_research else "Satış") + "   •   " + act + "   •   " + str(rem_sec) + " sn"

func _on_sude_tour_pressed() -> void:
	if not GameState.partner_is_inside("sude"):
		close_requested.emit()
		EventBus.follow_sude_requested.emit()
		return
	if GameState.has_method("start_sude_sales_tour"):
		var res: Dictionary = GameState.call("start_sude_sales_tour")
		if bool(res.get("ok", false)):
			close_requested.emit()
			refresh()
	else:
		_on_sell_all_pressed()

func _on_sell_all_pressed() -> void:
	GameState.sell_all_direct_besiktas()
	refresh()

func _estimate_sude_net_tl() -> int:
	var target_dist := GameState.get_best_direct_district()
	var gross := 0
	for m_id in GameState.inventory_kg.keys():
		var kg := float(GameState.inventory_kg[m_id])
		if kg <= 0.05:
			continue
		var unit_p := float(GameState.get_mushroom_unit_price(m_id, "b2b", target_dist))
		gross += int(round(kg * unit_p * GameState.SUDE_RATE))
	return GameState.ledger.net_for(gross)

func _fmt_tl_num(val: int) -> String:
	return SimTranslator.fmt_num(val)

func _wire_focus_chain() -> void:
	var n := _focusable_buttons.size()
	for i in range(n):
		_focusable_buttons[i].focus_neighbor_top = _focusable_buttons[(i - 1 + n) % n].get_path()
		_focusable_buttons[i].focus_neighbor_bottom = _focusable_buttons[(i + 1) % n].get_path()
