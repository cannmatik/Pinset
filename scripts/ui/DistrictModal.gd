extends PanelContainer
## Faz 3-4: Beşiktaş Bölge Bilgi, Kilit Açma, Şirket Kuruluşu & Fulya Hal Karşılaştırma Penceresi

signal close_requested

const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const TEX_CROWN := preload("res://assets/ui/icons/icon_crown_rifki.png")
const TEX_MAP := preload("res://assets/ui/icons/icon_map_besiktas.png")
const TEX_HOME := preload("res://assets/ui/icons/icon_workshop_home.png")
const TEX_MARKET := preload("res://assets/ui/icons/icon_dock_market.png")
const PATH_RIFKI_PORTRAIT := "res://assets/ui/kral_rifki_portre_pixel.png"

@onready var header_ico: TextureRect = $VBox/Header/Ico
@onready var title_label: Label = $VBox/Header/Title
@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var status_badge: Label = $VBox/Scroll/Body/InfoCard/VBox/StatusBadge
@onready var perk_label: Label = $VBox/Scroll/Body/InfoCard/VBox/PerkLabel
@onready var unlock_req_label: Label = $VBox/Scroll/Body/InfoCard/VBox/UnlockReqLabel
@onready var unlock_btn: Button = $VBox/Scroll/Body/InfoCard/VBox/UnlockBtn
@onready var compare_card: PanelContainer = $VBox/Scroll/Body/CompareCard
@onready var rifki_portrait: TextureRect = $VBox/Scroll/Body/CompareCard/VBox/CompareRow/RifkiPortrait
@onready var compare_title: Label = $VBox/Scroll/Body/CompareCard/VBox/CompareRow/TextVBox/Title
@onready var compare_label: Label = $VBox/Scroll/Body/CompareCard/VBox/CompareRow/TextVBox/CompareLabel
@onready var advantage_label: Label = $VBox/Scroll/Body/CompareCard/VBox/CompareRow/TextVBox/AdvantageLabel
@onready var action_row: BoxContainer = $VBox/Scroll/Body/CompareCard/VBox/ActionRow
@onready var dispatch_btn: Button = $VBox/Scroll/Body/CompareCard/VBox/ActionRow/DispatchBtn
@onready var open_market_btn: Button = $VBox/Scroll/Body/CompareCard/VBox/ActionRow/OpenMarketBtn
@onready var contracts_box: VBoxContainer = $VBox/Scroll/Body/ContractsBox

var _shop_node := -1
var _neighborhood := TextureRect.new()
var _district_id: String = "ihlamurdere"
var _contract_buttons: Array[Button] = []
var _rifki_tex: Texture2D = null

func _ready() -> void:
	TouchScrollHelper.attach($VBox/Scroll)
	_neighborhood.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_neighborhood.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_neighborhood.custom_minimum_size.y = 140
	_neighborhood.mouse_filter = Control.MOUSE_FILTER_IGNORE
	$VBox/Scroll/Body.add_child(_neighborhood)
	$VBox/Scroll/Body.move_child(_neighborhood, 0)
	EventBus.partner_place_changed.connect(func(cid, _place):
		if visible and cid == "sude":
			refresh()
	)
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	close_btn.pressed.connect(func(): close_requested.emit())
	unlock_btn.pressed.connect(_on_unlock_pressed)
	dispatch_btn.pressed.connect(_on_dispatch_pressed)
	open_market_btn.pressed.connect(_on_open_market_pressed)
	open_market_btn.icon = TEX_MARKET
	_load_rifki_portrait()
	resized.connect(_sync_responsive_layout)
	visibility_changed.connect(_sync_responsive_layout)
	EventBus.district_unlocked.connect(func(_d): if visible: refresh())
	EventBus.inventory_changed.connect(func(): if visible: refresh())
	EventBus.cash_changed.connect(func(_n, _d, _o): if visible: refresh())
	EventBus.reputation_changed.connect(func(_r): if visible: refresh())
	if EventBus.has_signal("company_founded_changed"):
		EventBus.company_founded_changed.connect(func(_f): if visible: refresh())

func _is_company_founded() -> bool:
	var v: Variant = GameState.get("company_founded")
	return v != null and bool(v)

func _load_rifki_portrait() -> void:
	if _rifki_tex == null and ResourceLoader.exists(PATH_RIFKI_PORTRAIT):
		_rifki_tex = load(PATH_RIFKI_PORTRAIT) as Texture2D
	if rifki_portrait != null and _rifki_tex != null:
		rifki_portrait.texture = _rifki_tex
		rifki_portrait.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST

func apply_responsive(vp_size: Vector2) -> void:
	if action_row == null:
		return
	var compact: bool = vp_size.y > vp_size.x or vp_size.x < 680.0
	action_row.vertical = compact
	if rifki_portrait != null:
		rifki_portrait.custom_minimum_size = Vector2(96, 96) if compact else Vector2(128, 128)

func _sync_responsive_layout() -> void:
	if action_row == null:
		return
	var vp: Vector2 = get_viewport_rect().size
	var compact: bool = (vp.y > vp.x) or (size.x > 10.0 and size.x < 520.0)
	action_row.vertical = compact
	if rifki_portrait != null:
		rifki_portrait.custom_minimum_size = Vector2(96, 96) if compact else Vector2(128, 128)

func open_for_district(dist_id: String, target: int = -1) -> void:
	_shop_node = target
	_neighborhood.visible = dist_id in ["koyici", "ortakoy"]
	if _neighborhood.visible:
		var png_path := "res://assets/map/" + dist_id + ".png"
		var webp_path := "res://assets/map/" + dist_id + ".webp"
		if ResourceLoader.exists(png_path):
			_neighborhood.texture = load(png_path) as Texture2D
		elif ResourceLoader.exists(webp_path):
			_neighborhood.texture = load(webp_path) as Texture2D
		else:
			_neighborhood.texture = null
			_neighborhood.visible = false
	$VBox/Scroll.scroll_vertical = 0
	$VBox/Scroll/Body.move_child(contracts_box, 2 if target != -1 else -1)
	compare_card.visible = target == -1
	_district_id = dist_id
	_sync_responsive_layout()
	refresh()

func refresh() -> void:
	var d: Dictionary = GameData.district_by_id.get(_district_id, {})
	if d.is_empty():
		return
	var unlocked: bool = GameState.is_district_unlocked(_district_id)
	var founded: bool = _is_company_founded()
	title_label.text = String(d.get("name", _district_id))
	if _district_id == "fulya_hal":
		header_ico.texture = TEX_CROWN
	elif _district_id == "ihlamurdere":
		header_ico.texture = TEX_HOME
	else:
		header_ico.texture = TEX_MAP
	perk_label.text = String(d.get("perk_ui", ""))

	if unlocked:
		status_badge.text = "Bölge Açık • Sude Sokak Ağına Bağlı"
		status_badge.theme_type_variation = &"SuccessLabel"
		unlock_req_label.visible = false
		unlock_btn.visible = false
	else:
		var chk: Dictionary = GameState.can_unlock_district(_district_id)
		var ok_to_open: bool = bool(chk.get("ok", false))
		var cost: int = int(d.get("unlock_cost_tl", 0))
		var min_rep: int = int(d.get("min_rep", 0))
		status_badge.text = "Sis Altında" + ((" • En az " + str(min_rep) + " İtibar") if min_rep > 0 else " • Kilitli")
		status_badge.theme_type_variation = &"DangerLabel"
		unlock_req_label.visible = not ok_to_open
		if not ok_to_open:
			var reason: String = String(chk.get("reason", ""))
			if min_rep > 0 and GameState.reputation < min_rep:
				unlock_req_label.text = "Gereksinim: " + str(min_rep) + " İtibar (Şu an: " + str(GameState.reputation) + ")"
			elif GameState.cash < cost:
				unlock_req_label.text = "Gereksinim: " + _format_tl(cost) + " (Kasa: " + _format_tl(GameState.cash) + ")"
			else:
				unlock_req_label.text = reason
		unlock_btn.visible = true
		unlock_btn.icon = null if ok_to_open else TEX_LOCK
		unlock_btn.disabled = not ok_to_open
		unlock_btn.text = "Bölgeyi Aç (" + _format_tl(cost) + ")"

	# Kral Rıfkı portresi yalnızca Fulya Hal incelenirken gösterilir
	if _rifki_tex == null:
		_load_rifki_portrait()
	if rifki_portrait != null:
		rifki_portrait.visible = (_district_id == "fulya_hal" and _rifki_tex != null)

	# Fulya Hal (%12,6 Kesinti & Kral Rıfkı) vs Akaretler / Ortaköy Doğrudan Şef & İhracat Karşılaştırması
	var ref_mid: String = _pick_reference_mushroom()
	var ref_name: String = String(GameData.mushroom_by_id.get(ref_mid, {}).get("ui", {}).get("name", "Yaprak İstiridye"))
	var hal_p: int = GameState.get_mushroom_unit_price(ref_mid, "hal", "fulya_hal")
	var akaretler_p: int = GameState.get_mushroom_unit_price(ref_mid, "b2b", "akaretler")
	var ortakoy_p: int = GameState.get_mushroom_unit_price(ref_mid, "b2b", "ortakoy")
	var direct_p: int = GameState.get_mushroom_unit_price(ref_mid, "b2b", _district_id if _district_id != "fulya_hal" else "akaretler")
	var diff_pct: int = int(round((float(direct_p - hal_p) / maxf(1.0, float(hal_p))) * 100.0))

	if _district_id == "fulya_hal":
		if founded:
			compare_title.text = "Fulya Hal (Kral Rıfkı) • %12,6 Kesinti • Rekabet Aktif!"
			compare_label.text = ref_name + " net: Hal (-%12,6) " + SimTranslator.fmt_num(hal_p) + " TL/kg • Akaretler Şef " + SimTranslator.fmt_num(akaretler_p) + " TL/kg • Ortaköy " + SimTranslator.fmt_num(ortakoy_p) + " TL/kg"
			advantage_label.theme_type_variation = &"DangerLabel"
			advantage_label.text = "Eşofmanlı Hal baronu eski kamyonuyla piyasana müdahil oldu; doğrudan şef satışı +%" + str(maxi(0, diff_pct)) + " daha kârlı!"
		else:
			compare_title.text = "Fulya Hal (Kral Rıfkı) • %12,6 Kesinti"
			compare_label.text = ref_name + " net: Hal (-%12,6) " + SimTranslator.fmt_num(hal_p) + " TL/kg • Akaretler Şef " + SimTranslator.fmt_num(akaretler_p) + " TL/kg • Ortaköy " + SimTranslator.fmt_num(ortakoy_p) + " TL/kg"
			advantage_label.theme_type_variation = &"InkMutedLabel"
			advantage_label.text = "Kral Rıfkı küçük balkon/konteyner üretimini henüz ciddiye almıyor; Sv.3 Mantar Çadırı + Şirket Kuruluşu ile piyasasına girince müdahil olmaya başlayacak!"
	elif _district_id == "ortakoy":
		compare_title.text = "Ortaköy Boğaz İhracatı (%0 Kesinti) vs Fulya Hal"
		compare_label.text = ref_name + " için net fiyatlar:\n• Ortaköy Rıhtımı (+%25 ihracat primi): " + SimTranslator.fmt_num(ortakoy_p) + " TL/kg\n• Fulya Hal (Kral Rıfkı, -%12,6): " + SimTranslator.fmt_num(hal_p) + " TL/kg"
		if not founded:
			advantage_label.theme_type_variation = &"InkMutedLabel"
			advantage_label.text = "Kurumsal ihracat kontratları Şirket Kuruluşu (Sv.3) ile açılır • Mahalle tadım turu ve semt satışı açık!"
		else:
			advantage_label.theme_type_variation = &"SuccessLabel"
			advantage_label.text = "Doğrudan Boğaz ihracatıyla Hal'e göre +%" + str(maxi(0, diff_pct)) + " fazla kazanç!"
	elif _district_id == "akaretler":
		compare_title.text = "Akaretler Şef Satışı (%0 Kesinti) vs Fulya Hal"
		compare_label.text = ref_name + " için net fiyatlar:\n• Akaretler Bistroları (+%18 şef primi): " + SimTranslator.fmt_num(akaretler_p) + " TL/kg\n• Fulya Hal (Kral Rıfkı, -%12,6): " + SimTranslator.fmt_num(hal_p) + " TL/kg"
		if not founded:
			advantage_label.theme_type_variation = &"InkMutedLabel"
			advantage_label.text = "Kurumsal şef ve market kontratları Şirket Kuruluşu (Sv.3) ile açılır • Mahalle tadım turu ve semt satışı açık!"
		else:
			advantage_label.theme_type_variation = &"SuccessLabel"
			advantage_label.text = "Aracısız şef teslimatıyla Hal'e göre +%" + str(maxi(0, diff_pct)) + " fazla kazanç!"
	else:
		compare_title.text = "Doğrudan Satış (%0 Kesinti) vs Fulya Hal"
		compare_label.text = ref_name + " için net fiyatlar:\n• Bu Bölge Doğrudan: " + SimTranslator.fmt_num(direct_p) + " TL/kg\n• Akaretler Şef / Ortaköy: " + SimTranslator.fmt_num(akaretler_p) + " / " + SimTranslator.fmt_num(ortakoy_p) + " TL/kg\n• Fulya Hal (Kral Rıfkı, -%12,6): " + SimTranslator.fmt_num(hal_p) + " TL/kg"
		advantage_label.theme_type_variation = &"SuccessLabel"
		advantage_label.text = "Sude'nin aracısız teslimatıyla Hal'e göre +%" + str(maxi(0, diff_pct)) + " daha fazla kazanırsın!"

	var total_kg: float = _total_inventory_kg()
	action_row.visible = unlocked
	dispatch_btn.visible = unlocked
	open_market_btn.visible = unlocked
	if unlocked:
		if total_kg > 0.05:
			var est_net := _estimate_district_net_tl(_district_id)
			var kg_txt := ("%.1f" % snappedf(total_kg, 0.1)).replace(".", ",")
			dispatch_btn.text = "Sude'yi Buraya Gönder (%s kg • ~%s TL)" % [kg_txt, SimTranslator.fmt_num(est_net)]
			dispatch_btn.theme_type_variation = &"WoodButton" if _district_id == "fulya_hal" else &"GreenButton"
		else:
			dispatch_btn.text = "Sude'yi Buraya Gönder"
			dispatch_btn.theme_type_variation = &"GreenButton"

	_rebuild_district_contracts(unlocked, founded)
	_sync_responsive_layout()
	_rebuild_focus_chain()

func _rebuild_district_contracts(unlocked: bool, founded: bool) -> void:
	_contract_buttons.clear()
	for c in contracts_box.get_children():
		c.queue_free()

	var matching: Array = []
	for ct in GameData.besiktas_db.get("b2b_contracts", []):
		if String(ct.get("district", "")) == _district_id and (_shop_node == -1 or int(ct.get("target_node", -1)) == _shop_node):
			matching.append(ct)
	if matching.is_empty():
		return

	var hdr := Label.new()
	hdr.text = "Bölge siparişleri" if _shop_node == -1 else "Esnafın siparişi"
	hdr.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	contracts_box.add_child(hdr)

	if not founded:
		var note := Label.new()
		note.text = "Kurumsal şef/market kontratları Şirket Kuruluşu (Sv.3) ile açılır."
		note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		contracts_box.add_child(note)

	for ct in matching:
		var ct_id: String = String(ct.get("id", ""))
		var mid: String = String(ct.get("mushroom", "oyster"))
		var req_kg: float = float(ct.get("kg", 0))
		var have_kg := float(GameState.inventory_kg.get(mid, 0.0))
		var m_name: String = String(GameData.mushroom_by_id.get(mid, {}).get("ui", {}).get("name", mid))

		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 8)
		card.add_child(row)

		var info := VBoxContainer.new()
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var nm := Label.new()
		nm.theme_type_variation = &"InkBoldLabel"
		nm.text = String(ct.get("client", ct_id))
		nm.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		info.add_child(nm)

		var sub := Label.new()
		sub.theme_type_variation = &"InkMutedLabel"
		sub.text = "%d kg %s • %s TL" % [req_kg, m_name, SimTranslator.fmt_num(GameState.contract_payout(ct))]
		sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		info.add_child(sub)
		row.add_child(info)

		var btn := Button.new()
		btn.custom_minimum_size = Vector2(126, 48)
		btn.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		btn.focus_mode = Control.FOCUS_ALL
		if not unlocked:
			btn.icon = TEX_LOCK
			btn.text = "Kilitli"
			btn.disabled = true
		elif not founded:
			btn.icon = TEX_LOCK
			btn.text = "Şirket (Sv.3)"
			btn.disabled = true
		elif ct_id == "c_saray" and GameState.story.visits(18) < 3:
			btn.text = "Şef Selin • Güven 2"
			btn.disabled = true
		elif not GameState.partner_is_inside("sude") or GameState.sude_tour_active:
			btn.text = "Sude yolda"
			btn.disabled = true
		elif have_kg >= req_kg:
			btn.theme_type_variation = &"GreenButton"
			btn.text = "Teslim Et"
			btn.pressed.connect(func():
				if GameState.deliver_contract(ct_id):
					close_requested.emit()
					EventBus.follow_sude_requested.emit()
			)
			_contract_buttons.append(btn)
		else:
			btn.text = GameState.missing_kg(req_kg-have_kg)
			btn.disabled = true
		row.add_child(btn)
		contracts_box.add_child(card)

func _rebuild_focus_chain() -> void:
	var focusables: Array[Button] = [close_btn]
	if unlock_btn.visible and not unlock_btn.disabled:
		focusables.append(unlock_btn)
	if dispatch_btn.visible and not dispatch_btn.disabled:
		focusables.append(dispatch_btn)
	if open_market_btn.visible and not open_market_btn.disabled:
		focusables.append(open_market_btn)
	for cb in _contract_buttons:
		if is_instance_valid(cb) and cb.visible and not cb.disabled:
			focusables.append(cb)

	var n: int = focusables.size()
	if n == 0:
		return
	for i in range(n):
		var cur: Button = focusables[i]
		var prev_b: Button = focusables[(i - 1 + n) % n]
		var next_b: Button = focusables[(i + 1) % n]
		cur.focus_previous = prev_b.get_path()
		cur.focus_next = next_b.get_path()
		cur.focus_neighbor_top = prev_b.get_path()
		cur.focus_neighbor_bottom = next_b.get_path()
		cur.focus_neighbor_left = prev_b.get_path()
		cur.focus_neighbor_right = next_b.get_path()

	if dispatch_btn.visible and open_market_btn.visible and not action_row.vertical:
		dispatch_btn.focus_neighbor_right = open_market_btn.get_path()
		dispatch_btn.focus_neighbor_left = open_market_btn.get_path()
		open_market_btn.focus_neighbor_left = dispatch_btn.get_path()
		open_market_btn.focus_neighbor_right = dispatch_btn.get_path()

func _on_unlock_pressed() -> void:
	if GameState.unlock_district(_district_id):
		refresh()

func _on_dispatch_pressed() -> void:
	if _total_inventory_kg() > 0.05:
		GameState.sell_all_direct_besiktas(_district_id)
	elif GameState.has_method("dispatch_tasting_tour"):
		GameState.dispatch_tasting_tour(_district_id)
	else:
		var d_name: String = String(GameData.district_by_id.get(_district_id, {}).get("name", _district_id))
		EventBus.courier_dispatched.emit(_district_id, GameState.get_district_center_node(_district_id), "Sude Tadım Turu: " + d_name, 0)
		EventBus.toast_requested.emit("Sude " + d_name + " sokaklarına tadım turuna çıktı!", "info")
	close_requested.emit()
	EventBus.follow_sude_requested.emit()

func _on_open_market_pressed() -> void:
	EventBus.drawer_requested.emit("market")

func _pick_reference_mushroom() -> String:
	for k in GameState.inventory_kg.keys():
		if float(GameState.inventory_kg[k]) > 0.05:
			return String(k)
	return "oyster"

func _total_inventory_kg() -> float:
	var tot: float = 0.0
	for v in GameState.inventory_kg.values():
		tot += float(v)
	return tot

func _estimate_district_net_tl(dist_id: String) -> int:
	var channel := "hal" if dist_id == "fulya_hal" else "b2b"
	var gross := 0
	for m_id in GameState.inventory_kg.keys():
		var kg := float(GameState.inventory_kg[m_id])
		if kg <= 0.05:
			continue
		var unit_p := float(GameState.get_mushroom_unit_price(m_id, channel, dist_id))
		gross += int(round(kg * unit_p))
	return GameState.ledger.net_for(gross)

func _format_tl(val: int) -> String:
	return SimTranslator.fmt_tl(val)
