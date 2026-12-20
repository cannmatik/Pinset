extends RefCounted
## Tek şehrin kayıt defteri. Sahne, kamera ve yükleme zamanlarından bağımsız.
const NAMES := {"ihlamurdere":"Ihlamurdere", "koyici":"Köyiçi", "akaretler":"Akaretler", "meydan_iskele":"İskele", "fulya_hal":"Fulya", "ortakoy":"Çırağan ve Ortaköy"}
const VOICES := ["Rıfkı mı? Oğlum gibidir. Biraz çok konuşur yalnız.", "Ben kimsenin ekmeğiyle oynamam evladım. Benim oyuncağım kompost!", "Siz mantar yetiştiriyorsunuz çocuklar. Ben mantarcı yetiştiriyorum.", "Alo... Çocuklar Beşiktaş’ı aldı. İstanbul’dakilere haber verin.", "Efendim patron? Yok, faturayı görmediler. Ne? Raisa Hoca mı?", "Rıfkı… İlk üç partiye sakın dokundum deme! Dokundun mu?"]
const FINALE := [
	["Sude", "Beşiktaş tamam da... Bugün Nişantaşı’ndan üç restoran aradı."],
	["Doğa", "Üç restoran mı? Bizim raflar yine yetmeyecek."],
	["Can", "Gayrettepe’ye kadar yürüyelim mi?"],
	["Doğaç", "Yürüyelim de kiraları sen ödersin."],
	["Misel Muhittin", VOICES[3]],
	["Beşiktaş %100", "İstanbul yakında. Bu arada mahalle senden sipariş bekliyor!"]
]
var chapters: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/besiktas_story.json"))
var state: Dictionary
var shops: Dictionary = {}

func _init() -> void:
	restore({})

func restore(raw: Variant) -> void:
	state = {"case_line":0,"case_paid":false,"case_net":0,"steps":{}, "trust":{}, "orders":[], "order_day":0, "research_day":0, "sales":0,
		"auto_deals":true, "deal_day":0, "deal_shops":[], "deal_net":0, "deal_tasks":0, "deal_call":false, "supplier":true, "invoices":0, "losses":0,
		"proof":false, "source":"", "own":0, "serial":0, "batches":[], "rival":false, "rescue":false, "end":-1, "last_badge":""}
	if raw is Dictionary:
		for key in state:
			if not raw.has(key):
				continue
			if state[key] is int and (raw[key] is int or raw[key] is float):
				state[key] = int(raw[key])
			elif typeof(state[key]) == typeof(raw[key]):
				state[key] = raw[key].duplicate(true) if raw[key] is Dictionary or raw[key] is Array else raw[key]
	for area in NAMES:
		state.steps[area] = clampi(int(state.steps.get(area,0)),0,5)

func catalog() -> Dictionary:
	if shops.is_empty():
		for node in GameData.besiktas_db.besiktas_street_network.nodes:
			if node.has("owner"):
				shops[int(node.id)] = node
	return shops

func revealed() -> bool:
	return state.steps.fulya_hal >= 4

func phone_available() -> bool:
	return GameState.company_founded and GameState.is_district_unlocked("fulya_hal") and state.steps.fulya_hal in [1,2,3]

func independent() -> bool:
	return state.steps.fulya_hal == 5

func progress() -> int:
	var points := 0
	for area in NAMES:
		if GameState.is_district_unlocked(area):
			# Ihlamurdere is open by default. Count the five unlocks a player earns.
			points += int(state.steps[area]) + (0 if area=="ihlamurdere" else 1)
	return floori(points * 100.0 / 35.0)

func visits(id: int) -> int:
	return int(state.trust.get(str(id),0))

func relationship(id: int) -> int:
	return 3 if visits(id) >= 6 else (2 if visits(id) >= 3 else 1)

func can_trade(id: int) -> bool:
	var shop: Dictionary = catalog().get(id,{})
	return not shop.is_empty() and GameState.is_district_unlocked(shop.district) and (not shop.get("company",false) or GameState.company_founded)

func credit(id: int) -> void:
	if not can_trade(id):
		return
	var old := relationship(id)
	state.trust[str(id)] = visits(id) + 1
	state.sales += 1
	GameState.progression.mark("merchant")
	if old != relationship(id):
		EventBus.toast_requested.emit("%s artık seni tanıyor! Güven %d/3" % [shops[id].owner, relationship(id)],"good")

func competition() -> void:
	if GameState.company_founded and GameState.baron_dominance_pct < 20 and not state.rival:
		state.rival = true
		PlatformService.unlock_achievement("ACH_BARON_BREAKER")
		EventBus.toast_requested.emit("Rıfkı’nın tekeli kırıldı! Defter’e bir rozet eklendi.","good")

func event_name() -> String:
	if GameState.day % 7 == 5:
		return "Maç günü"
	if GameState.day % 7 in [6,0]:
		return "Hafta sonu pazarı"
	if GameState.day % 5 == 0:
		return "Şeflerin tadımı"
	return GameState.get_season_name_tr() + " sofrası"

func orders() -> Array:
	if int(state.order_day) == GameState.day and not state.orders.is_empty():
		return state.orders
	var ids: Array = []
	for id in catalog():
		if can_trade(id):
			ids.append(id)
	state.orders = []
	state.order_day = GameState.day
	var rng := RandomNumberGenerator.new()
	rng.seed = GameState.day * 199 + GameState.season_index
	for i in mini(3,ids.size()):
		var id := int(ids.pop_at(rng.randi_range(0,ids.size()-1)))
		state.orders.append({"id":id,"done":false})
	return state.orders

func record_research(stops: Array[int]) -> void:
	var todays := orders()
	for id in stops:
		var matched := false
		for order in todays:
			if int(order.id) == id:
				matched = true
				if not order.done: order.researched = true
		if not matched:
			todays.append({"id":id,"done":false,"researched":true})
	state.research_day = GameState.day

func offer(id: int) -> Dictionary:
	if not can_trade(id):
		return {}
	var s: Dictionary = shops[id]
	var featured := false
	var researched := false
	for order in orders():
		if int(order.id) == id and not order.done:
			featured = true
			researched = order.get("researched",false)
	var kind: String = s.favorite
	if not GameState.is_mushroom_unlocked(kind):
		kind = "oyster"
	var level := relationship(id)
	var extra := 2 if featured and GameState.day % 7 in [0,5,6] else 0
	var kg := 2 + (level-1)*2 + extra
	var rate := 1.0 + (level-1)*0.10
	if featured:
		if researched: rate += 0.10
		rate += 0.30 if GameState.day % 5 == 0 else 0.20
		if GameState.season_index == int(s.local_index):
			rate += 0.10
	var tl := roundi(GameState.get_mushroom_unit_price(kind,"b2b",s.district)*kg*rate)
	return {"kind":kind, "kg":kg, "tl":tl, "featured":featured}

func can_delegate() -> bool:
	return GameState.facility_level >= 6 and GameState.company_founded

func toggle_deals() -> void:
	if not can_delegate(): return
	state.auto_deals = not state.auto_deals
	EventBus.market_updated.emit()
	GameState.save_game()

func answer_deals() -> void:
	if not can_delegate() or state.deal_shops.is_empty(): return
	state.deal_call = false
	AudioManager.play_voice("sude_deals")
	EventBus.market_updated.emit()
	GameState.save_game()

func deal_summary() -> String:
	if state.deal_shops.is_empty(): return "Can, hazır ürün olunca anlaşmaları ben yaparım."
	return "Can, %d. gün %d anlaşma yaptım. Net %d TL  •  %d görev" % [state.deal_day,state.deal_shops.size(),state.deal_net,state.deal_tasks]

func _available(id: int, mid: String, kg: float, key: String) -> bool:
	if id == GameState.auto_destination() or id == int(GameState.shop_plan.get("node",-1)): return false
	if state.deal_day == GameState.day and key in state.deal_shops: return false
	return float(GameState.inventory_kg.get(mid,0)) - GameState.reserved_for_shop(mid) >= kg

func arrange_deal() -> bool:
	if not can_delegate() or not state.auto_deals or not GameState.sales_ready() or GameState.ledger.closed(): return false
	if GameState.sude_tour_active or not GameState.partner_is_inside("sude"): return false
	# Bir seferde tek teslimat. Kontrat koşulları ve günlük siparişler normal akışla aynı.
	for ct in GameData.besiktas_db.b2b_contracts:
		if not GameState.is_district_unlocked(ct.district): continue
		var id := int(ct.get("target_node",GameState.get_district_center_node(ct.district)))
		if ct.has("target_node") and (not can_trade(id) or GameState.shop_contract(id).get("id") != ct.id): continue
		var key := str(id) if ct.has("target_node") else str(ct.id)
		if _available(id,ct.mushroom,ct.kg,key): return GameState.deliver_contract(ct.id,true)
	for order in orders():
		if order.done: continue
		var id := int(order.id)
		var deal := offer(id)
		if not deal.is_empty() and _available(id,deal.kind,deal.kg,str(id)):
			return deliver(id,true)
	return false

func record_deal(key: String, net: int) -> void:
	if state.deal_day != GameState.day:
		state.deal_day = GameState.day
		state.deal_shops = []
		state.deal_net = 0
		state.deal_tasks = 0
		state.deal_call = true
	state.deal_shops.append(key)
	GameState.progression.record("deal")
	state.deal_net += net
	for area in NAMES:
		var q := chapter(area)
		while not q.is_empty() and q[3] in ["sales","trust","contract","district"] and claim(area,true):
			state.deal_tasks += 1
			q = chapter(area)
	EventBus.market_updated.emit()

func deliver(id: int, automatic := false) -> bool:
	var deal := offer(id)
	if not GameState.sales_ready() or deal.is_empty() or not GameState.partner_is_inside("sude") or GameState.sude_tour_active:
		return false
	var stock := float(GameState.inventory_kg.get(deal.kind,0))
	if stock < deal.kg:
		return false
	var shop: Dictionary = shops[id]
	if not GameState.storehouse.take(deal.kind, deal.kg):
		return false
	GameState.release_order(id,"")
	for task in orders():
		if int(task.id) == id:
			task.done = true
	if automatic: deal.tl = roundi(deal.tl * 0.9)
	var net := GameState.receive_sale(deal.tl)
	GameState.reputation += 2 if deal.featured else 1
	GameState.baron_dominance_pct = maxf(0.0,GameState.baron_dominance_pct-1.0)
	credit(id)
	GameState.progression.record("order")
	if automatic: record_deal(str(id),net)
	competition()
	EventBus.courier_dispatched.emit(shop.district,id,shop.shop,deal.tl)
	EventBus.cash_changed.emit(GameState.cash,net,Vector2.ZERO)
	EventBus.reputation_changed.emit(GameState.reputation)
	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	GameState.save_game()
	if not automatic: EventBus.follow_sude_requested.emit()
	return true

func finish_case(line: int) -> int:
	if state.case_paid or not GameState.company_founded or line not in [17,22] or state.case_line != line: return 0
	state.case_paid = true
	var net := GameState.receive_sale(18000 if line == 22 else 12000)
	state.case_net = net
	GameState.reputation += 2 if line == 22 else 4
	GameState.baron_dominance_pct = maxf(0,GameState.baron_dominance_pct-3)
	GameState.save_game()
	EventBus.cash_changed.emit(GameState.cash,net,Vector2.ZERO)
	EventBus.reputation_changed.emit(GameState.reputation)
	AudioManager.play_sfx("coin")
	return net

func chapter(area: String) -> Array:
	var step := int(state.steps.get(area,0))
	return chapters[area][step] if NAMES.has(area) and step < 5 else []

func value(area: String) -> int:
	var q := chapter(area)
	if q.is_empty():
		return 0
	match q[3]:
		"harvest": return int(GameState.first_harvest_done)
		"company": return int(GameState.company_founded)
		"level": return GameState.facility_level
		"sales": return int(state.sales)
		"friend": return GameState.raisa_score
		"trust": return visits(int(q[5]))
		"contract": return int(GameState.completed_contracts.get(q[5],0))
		"evidence": return int(state.proof)
		"investigate": return int(state.proof and GameState.raisa_score >= 40)
		"independent": return int(state.own)
		"district":
			var n := 0
			for id in catalog():
				if shops[id].district == area:
					n += visits(id)
			return n
	return 0

func objective(area: String) -> String:
	var q := chapter(area)
	if q.is_empty():
		return "Hikâye tamamlandı"
	var hint := str({"harvest":"İlk hasadı topla","company":"Şirket kur","level":"Tesis seviyesi","sales":"Satış","friend":"Raisa ile dostluk","evidence":"Sorunlu partiye ait fişi bul","investigate":"Raisa ile mührü incele","independent":"Kendi kompostunu hazırla","district":"Bölgedeki teslimatlar"}.get(q[3],""))
	if q[3] == "trust":
		hint = catalog()[int(q[5])].shop + " için sipariş götür"
	if q[3] == "contract":
		for ct in GameData.besiktas_db.b2b_contracts:
			if ct.id == q[5]:
				hint = ct.client + " kontratını teslim et"
	return "%s  %d/%d" % [hint,mini(value(area),int(q[4])),int(q[4])]

func claim(area: String, automatic := false) -> bool:
	var q := chapter(area)
	if q.is_empty() or not GameState.is_district_unlocked(area) or value(area) < int(q[4]):
		return false
	state.steps[area] += 1
	if not automatic: AudioManager.play_sfx("reward")
	state.last_badge = q[0]
	if q[3] == "investigate":
		state.supplier = false
	if progress() == 100 and state.end < 0:
		state.end = 0
	GameState.rd_points += 5
	GameState.reputation += 1
	EventBus.rd_points_changed.emit(GameState.rd_points)
	EventBus.reputation_changed.emit(GameState.reputation)
	if not automatic:
		EventBus.toast_requested.emit("%s • +5 Ar-Ge, +1 itibar" % q[0],"good")
		GameState.save_game()
	return true

func register_bag(own: bool, rifki := false, from_move := false) -> Dictionary:
	if from_move: return {"source":"Taşınma paketi","day":GameState.day,"bad":false,"number":0}
	var alias: bool = not rifki and not own and GameState.company_founded and state.supplier and not revealed()
	var source := "Kral Rıfkı" if rifki else "Atölye" if own else ("Bereket Tedarik" if alias else "Yerel tedarikçi")
	state.serial += 1
	if alias:
		state.invoices += 1
	var bad: bool = alias and state.invoices in [4,7]
	var receipt := {"source":source,"number":state.serial,"day":GameState.day,"bad":bad}
	state.batches.append(receipt)
	if state.batches.size() > 8:
		state.batches.pop_front()
	return receipt

func quality_factor(rack: Dictionary) -> float:
	var receipt: Dictionary = rack.get("receipt",{})
	if receipt.get("bad",false) and not rack.get("own_compost",false):
		state.proof = true
		state.losses += 1
		state.source = "Bereket Tedarik • Fiş %d" % receipt.number
		EventBus.toast_requested.emit("Sorunlu parti! Fişi Defter’e koyduk. Raisa Hoca’ya danış.","warning")
		return 0.8
	return 1.0

func witness() -> void:
	if state.steps.fulya_hal in [1,2,3] and not state.proof:
		state.proof = true
		state.source = "Basri’nin teslimat fişi • Bereket Tedarik"
		GameState.save_game()

func needs_help() -> bool:
	if GameState.cash >= GameState.get_bag_cost_tl() or GameState.ledger.move_bags > 0 or GameState.prepared_bags > 0 or not GameState.partner_is_inside("sude"):
		return false
	for kg in GameState.inventory_kg.values():
		if float(kg) > 0.05:
			return false
	for rack in GameState.racks.slice(0,GameState.get_active_rack_count()):
		if rack.mushroom_id != "" and rack.get("mold_id","") == "":
			return false
	return true

func rescue() -> void:
	if not needs_help():
		return
	if not state.rescue:
		state.rescue = true
		GameState.gift_bags(2)
		EventBus.toast_requested.emit("Raisa Hoca iki poşet bıraktı. İlk hasattan sonra büfeye uğra.","good")
	else:
		GameState.gift_bags(1)
		EventBus.toast_requested.emit("Mahalle dayanışmasıyla bir poşet aldın.","good")
	GameState.save_game()
