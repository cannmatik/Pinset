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
@onready var crates_title: Label = $VBox/Scroll/MainSplit/LeftCol/CratesTitle
@onready var crates_grid: GridContainer = $VBox/Scroll/MainSplit/LeftCol/CratesGrid
@onready var company_lock_banner: PanelContainer = $VBox/Scroll/MainSplit/LeftCol/CompanyLockBanner
@onready var contracts_grid: GridContainer = $VBox/Scroll/MainSplit/RightCol/ContractsGrid

var _focusable_buttons: Array[Button] = []
var _compact: bool = false
var _wide: bool = false
var _tour_tick_acc: float = 0.0

func _ready() -> void:
	TouchScrollHelper.attach($VBox/Scroll)
	close_btn.pressed.connect(func(): close_requested.emit())
	sude_tour_btn.pressed.connect(_on_sude_tour_pressed)
	sell_all_btn.pressed.connect(_on_sell_all_pressed)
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
	refresh()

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
	title_label.text = "Beşiktaş Pazarı" if _compact else "Beşiktaş Pazarı & Şef Siparişleri"
	main_split.vertical = not _wide
	action_row.vertical = _compact
	if _wide:
		crates_grid.columns = 1
		contracts_grid.columns = 2
		rifki_portrait.custom_minimum_size = Vector2(96, 96)
		sude_tour_btn.custom_minimum_size = Vector2(0, 38)
		sell_all_btn.custom_minimum_size = Vector2(0, 38)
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
		sude_tour_btn.custom_minimum_size = Vector2(0, 44)
		sell_all_btn.custom_minimum_size = Vector2(0, 44)
	if visible:
		refresh()

func refresh() -> void:
	var is_company: bool = GameState.company_founded
	_load_card_portrait(is_company)
	var pct: float = clampf(GameState.baron_dominance_pct, 0.0, 100.0)
	crates_title.text = "Ahşap Mantar Kasaları (+%18 Paketli)" if GameState.has_packaging_bonus() else "Ahşap Mantar Kasaları"
	company_lock_banner.visible = not is_company

	var total_kg: float = 0.0
	for v in GameState.inventory_kg.values():
		total_kg += float(v)
	var kg_str := str(snappedf(total_kg, 0.1)) + " kg"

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
		sude_tour_btn.text = "Sude Turda (" + str(stops_done) + "/" + str(stops_total) + " • ~" + str(rem_sec) + " sn • Haritada İzle)"
		baron_hint_label.text = "Sude satışta: " + act + " • ~" + str(rem_sec) + " sn sonra dönecek"
	else:
		sude_tour_btn.theme_type_variation = &"GreenButton"
		sude_tour_btn.disabled = total_kg <= 0.05
		sude_tour_btn.text = ("Sude'yi Tura Gönder (+%25 • " + kg_str + ")") if total_kg > 0.05 else "Tur İçin Stok Yok"

	sell_all_btn.theme_type_variation = &"WoodButton"
	sell_all_btn.disabled = total_kg <= 0.05
	sell_all_btn.text = ("Hızlı Satış (Anında • " + kg_str + ")") if total_kg > 0.05 else "Hızlı Satış (Stok Yok)"

	if not is_company:
		baron_title_label.text = "Sude • Mahalle Satışı (%0)"
		baron_pct_label.visible = false
		baron_bar.visible = false
		if not tour_active:
			baron_hint_label.text = "Sude dükkan turunda +%25 kârla gezer; acil nakit için Hızlı Satış anında öder."
	else:
		baron_title_label.text = "Kral Rıfkı Hakimiyeti"
		baron_pct_label.visible = true
		baron_pct_label.text = "%" + str(int(round(pct)))
		baron_bar.visible = true
		baron_bar.value = pct
		if not tour_active:
			baron_hint_label.text = "Eşofmanlı Kral Rıfkı Hal'i tutuyor; Sude ile dükkan turunda +%25 kâr veya anında hızlı satış!"

	_focusable_buttons.clear()
	_focusable_buttons.append(close_btn)
	_focusable_buttons.append(sude_tour_btn)
	_focusable_buttons.append(sell_all_btn)

	_rebuild_crates()
	_rebuild_contracts()
	_wire_focus_chain()

func _rebuild_crates() -> void:
	for c in crates_grid.get_children():
		c.queue_free()

	var btn_h: float = 38.0 if _wide else 48.0
	var list: Array = GameData.mushrooms_db.get("list", [])
	for m in list:
		var mid: String = String(m.get("id", ""))
		var stock_kg: float = snappedf(float(GameState.inventory_kg.get(mid, 0.0)), 0.1)
		if not GameState.is_mushroom_unlocked(mid) and stock_kg <= 0.05:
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
		var ico_path := "res://assets/ui/mushrooms/" + mid + ".png"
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
		name_lbl.clip_text = _wide
		if not _wide:
			name_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		top_row.add_child(name_lbl)

		var stock_lbl := Label.new()
		stock_lbl.theme_type_variation = &"SuccessLabel" if stock_kg > 0.05 else &"InkMutedLabel"
		stock_lbl.text = (str(stock_kg) + " kg") if stock_kg > 0.05 else "Stok Yok"
		top_row.add_child(stock_lbl)

		var hal_price: int = GameState.get_mushroom_unit_price(mid, "hal")
		var b2b_price: int = GameState.get_mushroom_unit_price(mid, "b2b")

		var info_lbl := Label.new()
		info_lbl.theme_type_variation = &"InkMutedLabel"
		info_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		if stock_kg > 0.05:
			var basket_val: int = int(round(stock_kg * float(b2b_price)))
			info_lbl.text = "Birim: " + str(b2b_price) + " TL/kg • Sepet Değeri: " + str(basket_val) + " TL"
		else:
			info_lbl.text = "Birim: " + str(b2b_price) + " TL/kg"
		vbox.add_child(info_lbl)

		if GameState.company_founded:
			var btn_row := HBoxContainer.new()
			btn_row.add_theme_constant_override("separation", 6)
			vbox.add_child(btn_row)

			var hal_btn := Button.new()
			hal_btn.custom_minimum_size = Vector2(0, btn_h)
			hal_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			hal_btn.text = "Toptan Hal (-%12.6): " + str(hal_price) + " TL"
			hal_btn.disabled = stock_kg <= 0.05
			hal_btn.pressed.connect(func():
				GameState.sell_mushroom(mid, "hal")
				refresh()
			)
			btn_row.add_child(hal_btn)
			_focusable_buttons.append(hal_btn)

		crates_grid.add_child(card)

func _rebuild_contracts() -> void:
	for c in contracts_grid.get_children():
		c.queue_free()

	var btn_h: float = 34.0 if _wide else 48.0
	var contracts: Array = GameData.besiktas_db.get("b2b_contracts", [])
	for ct in contracts:
		var ct_id: String = String(ct.get("id", ""))
		var mid: String = String(ct.get("mushroom", "oyster"))
		var dist_id: String = String(ct.get("district", "koyici"))
		var req_kg: float = float(ct.get("kg", 0))
		var have_kg: float = snappedf(float(GameState.inventory_kg.get(mid, 0.0)), 0.1)
		var mult: float = float(ct.get("price_mult", 1.5))
		var rep_gain: int = int(ct.get("rep_reward", 5))
		var done_cnt: int = int(GameState.completed_contracts.get(ct_id, 0))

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
		var ico_path := "res://assets/ui/mushrooms/" + mid + ".png"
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
		if _wide:
			client_lbl.clip_text = true
		else:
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

		var dist_name: String = _short_dist(dist_id, String(GameData.district_by_id.get(dist_id, {}).get("name", dist_id)))
		var m_name: String = _short_mushroom(mid, String(GameData.mushroom_by_id.get(mid, {}).get("ui", {}).get("name", mid)))
		var meta_lbl := Label.new()
		meta_lbl.theme_type_variation = &"InkMutedLabel"
		meta_lbl.text = dist_name + " • " + m_name + " " + str(int(req_kg)) + "kg • " + str(mult) + "x" + (" (" + str(done_cnt) + ")" if done_cnt > 0 else "")
		if _wide:
			meta_lbl.clip_text = true
			meta_lbl.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		else:
			meta_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		vbox.add_child(meta_lbl)

		var dist_unlocked: bool = GameState.is_district_unlocked(dist_id)
		var deliv_btn := Button.new()
		deliv_btn.custom_minimum_size = Vector2(0, btn_h)
		var enough: bool = have_kg >= req_kg
		if not GameState.company_founded:
			deliv_btn.theme_type_variation = &"WoodButton"
			deliv_btn.text = "Şirket Kurulmadı (Sv.3)"
			deliv_btn.pressed.connect(func():
				close_requested.emit()
				EventBus.drawer_requested.emit("workshop")
			)
		elif not dist_unlocked:
			deliv_btn.theme_type_variation = &"WoodButton"
			deliv_btn.text = dist_name + " Kilitli — Haritadan Aç"
			deliv_btn.pressed.connect(func():
				close_requested.emit()
				EventBus.world_view_toggled.emit(true)
			)
		elif enough:
			deliv_btn.theme_type_variation = &"GreenButton"
			deliv_btn.text = "Sude ile Teslim Et"
			deliv_btn.pressed.connect(func():
				if GameState.deliver_contract(ct_id):
					refresh()
			)
		else:
			deliv_btn.theme_type_variation = &"GreenButton"
			deliv_btn.disabled = true
			deliv_btn.text = "Stok Eksik (" + str(have_kg) + "/" + str(int(req_kg)) + " kg)"
		vbox.add_child(deliv_btn)
		_focusable_buttons.append(deliv_btn)

		contracts_grid.add_child(card)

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
	sude_tour_btn.text = "Sude Turda (" + str(stops_done) + "/" + str(stops_total) + " • ~" + str(rem_sec) + " sn • Haritada İzle)"
	baron_hint_label.text = "Sude satışta: " + act + " • ~" + str(rem_sec) + " sn sonra dönecek"

func _on_sude_tour_pressed() -> void:
	if GameState.get("sude_tour_active") == true:
		close_requested.emit()
		EventBus.world_view_toggled.emit(true)
		return
	if GameState.has_method("start_sude_sales_tour"):
		var res: Dictionary = GameState.call("start_sude_sales_tour")
		if bool(res.get("ok", false)):
			refresh()
	else:
		_on_sell_all_pressed()

func _on_sell_all_pressed() -> void:
	var was_company: bool = GameState.company_founded
	var earned: int = GameState.sell_all_direct_besiktas()
	if not was_company and earned > 0:
		EventBus.toast_requested.emit("Sude sepeti kaptı, Beşiktaş esnafına anında sattı!", "success")
	refresh()

func _wire_focus_chain() -> void:
	var n := _focusable_buttons.size()
	for i in range(n):
		_focusable_buttons[i].focus_neighbor_top = _focusable_buttons[(i - 1 + n) % n].get_path()
		_focusable_buttons[i].focus_neighbor_bottom = _focusable_buttons[(i + 1) % n].get_path()
