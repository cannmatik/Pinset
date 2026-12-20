extends RefCounted
## Old saves have one age per species. Split only new harvests into daily lots.
var lots: Dictionary = {}

func restore(raw: Variant) -> void:
	lots.clear()
	if raw is Dictionary:
		for id in raw:
			if not raw[id] is Array:
				continue
			lots[id] = []
			for lot in raw[id]:
				if lot is Dictionary and typeof(lot.get("kg")) in [TYPE_INT, TYPE_FLOAT] and typeof(lot.get("age")) in [TYPE_INT, TYPE_FLOAT] and lot.kg >= 0.05:
					var restored := {"kg":snappedf(lot.kg,0.1),"age":maxi(0,int(lot.age))}
					if lot.get("packed",false) == true:
						restored.packed = true
						restored.bonus = clampi(int(lot.get("bonus",1)),1,3)
					lots[id].append(restored)
			lots[id].sort_custom(func(a,b): return a.age > b.age)
	for id in GameState.inventory_kg:
		_batches(id)

func _batches(id: String) -> Array:
	var kg := float(GameState.inventory_kg.get(id,0))
	var total := 0.0
	for lot in lots.get(id,[]):
		total += lot.kg
	if not lots.has(id) or absf(total-kg) > 0.04:
		lots[id] = [{"kg":kg,"age":maxi(0,int(GameState.inventory_age_days.get(id,0)))}] if kg > 0.04 else []
	return lots[id]

func _sync(id: String) -> void:
	var total := 0.0
	for lot in lots[id]:
		total += lot.kg
	GameState.inventory_kg[id] = snappedf(total,0.1)
	GameState.inventory_age_days[id] = 0 if lots[id].is_empty() else lots[id][0].age

func add(id: String, kg: float) -> void:
	var stock := _batches(id)
	if kg <= 0.04:
		return
	if stock.is_empty() or stock.back().age > 0 or stock.back().get("packed",false):
		stock.append({"kg":0.0,"age":0})
	stock.back().kg = snappedf(stock.back().kg + kg,0.1)
	_sync(id)

func take(id: String, kg: float) -> bool:
	var stock := _batches(id)
	if kg < 0 or kg > float(GameState.inventory_kg.get(id,0)) + 0.001:
		return false
	while kg > 0.04 and not stock.is_empty():
		var used := minf(kg,stock[0].kg)
		stock[0].kg = snappedf(stock[0].kg-used,0.1)
		kg -= used
		if stock[0].kg < 0.05:
			stock.pop_front()
	_sync(id)
	return true

func protection() -> String:
	if int(GameState.team_state.get("doga",{}).get("level",1)) >= 3:
		return "Doğa koruyor"
	for equipment in ["hot_air_dehydrator","freeze_dry_lyophilizer"]:
		if GameState.is_equipment_active(equipment):
			return "Kurutucu koruyor"
	return ""

func shelf_days(id: String) -> int:
	var base := float(GameData.mushroom_by_id.get(id,{}).get("sim",{}).get("shelf_life_days",4.0))
	if GameState.is_equipment_active("modular_cold_room_2c"):
		base *= 3.5
	return floori(base) + (2 if GameState.has_packaging_bonus() else 0)

func packable_kg() -> float:
	var amount := 0.0
	for id in GameState.inventory_kg:
		for lot in _batches(id):
			if not lot.get("packed",false) and lot.age <= shelf_days(id):
				amount += lot.kg
	return snappedf(amount,0.1)

func pack_fresh(index := 0, quantity := 1) -> float:
	if not GameState.is_room_unlocked("packing_cold_room"): return 0.0
	var supplies := GameState.supplies
	if index<0 or index>=supplies.PACKS.size() or quantity<=0: return 0.0
	if supplies.packaging[index]<quantity or supplies.wipes<quantity: return 0.0
	if quantity>ceili(packable_kg()): return 0.0
	var amount := 0.0
	var eligible := []
	for id in GameState.inventory_kg:
		for lot in _batches(id):
			if not lot.get("packed",false) and lot.age<=shelf_days(id):
				eligible.append({"id":id,"lot":lot,"left":days_left(id,lot)})
	eligible.sort_custom(func(a,b):return a.left<b.left)
	for entry in eligible:
		var lot: Dictionary = entry.lot
		var kg := minf(quantity-amount,lot.kg)
		if kg<=0.04: break
		var group: Array = lots[entry.id]
		if lot.kg-kg>0.04:
			group.insert(group.find(lot)+1,{"age":lot.age,"kg":snappedf(lot.kg-kg,0.1)})
		lot.kg = snappedf(kg,0.1)
		lot.packed = true
		lot.bonus = supplies.PACKS[index].days
		amount = snappedf(amount+kg,0.1)
	supplies.packaging[index]-=quantity
	supplies.wipes-=quantity
	if amount>0: GameState.progression.record("pack")
	GameState.save_game()
	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	return amount

func days_left(id: String, lot: Dictionary) -> int:
	return shelf_days(id) + int(lot.get("bonus",int(lot.get("packed",false)))) - int(lot.age)

func freshness(id: String) -> String:
	var safe := protection()
	if safe != "":
		return safe
	var stock := _batches(id)
	if stock.is_empty(): return "Stok yok"
	var left := days_left(id,stock.front())
	if left < 0:
		return "Fire başladı"
	return "Bugün sat" if left == 0 else "En eski parti • %d gün kaldı" % left

func rows() -> Array:
	var result := []
	var safe := protection()
	for id in GameState.inventory_kg:
		var stock := _batches(id)
		if stock.is_empty():
			continue
		var shelf := shelf_days(id)
		var name_tr: String = GameData.mushroom_by_id.get(id,{}).get("ui",{}).get("name",id)
		result.append({"id":id,"name":name_tr,"kg":GameState.inventory_kg[id],"oldest":stock.front().kg,
			"days":days_left(id,stock.front()),"shelf":shelf,"safe":safe,"lots":stock.duplicate(true)})
	result.sort_custom(func(a,b): return a.days < b.days)
	return result

func age_day() -> Array:
	var losses := []
	if not protection().is_empty():
		return losses
	for id in GameState.inventory_kg:
		var stock := _batches(id)
		for lot in stock:
			lot.age += 1
			if days_left(id,lot)<0:
				lot.kg = maxf(0.0,snappedf(lot.kg - maxf(0.1,lot.kg*0.25),0.1))
				if not losses.has(id):
					losses.append(id)
		lots[id] = stock.filter(func(lot): return lot.kg > 0.04)
		_sync(id)
	return losses
