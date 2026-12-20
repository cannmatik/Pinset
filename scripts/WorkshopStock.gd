extends RefCounted
## Fictional game tokens. Incoming batches keep species and grade through save/load.
const PATTERNS := {
	"oyster":[2,1,1], "pink_yellow_oyster":[1,2,1], "king_oyster":[2,2,1],
	"white_button":[1,3,2], "chestnut_button":[2,3,1], "reishi":[3,1,2],
	"shiitake":[2,1,2], "lions_mane":[1,2,2], "maitake":[3,2,2],
	"cordyceps":[1,1,3], "truffle_isolate":[2,2,3]
}
const PACKS := [
	{"name":"Plastik poşet","price":4,"days":1,"lv":2},
	{"name":"Filtreli poşet","price":9,"days":2,"lv":3},
	{"name":"Otoklavlanabilir poşet","price":16,"days":3,"lv":4}
]
const GRADES := ["Zayıf","Normal","İyi"]
const QUALITY := [0.80,1.0,1.15]
var bags := {}
var packaging := [0,0,0]
# The two product lines describe game inventory, not physical process settings.
const LINERS := ["Filtreli üretim poşeti","Otoklav poşeti"]
const LINER_PRICES := [3,6]
const MATERIALS := {
	"wheat_straw":"Buğday samanı", "cotton_waste":"Pamuk kapçığı",
	"clean_hull_straw_60_40":"Saman ve kapçık", "oak_sawdust_bran":"Meşe talaşı",
	"masters_mix":"Odun bazlı kompost","phase3_compost_casing":"Hazır kompost",
	"brown_rice_liquid_media":"Pirinç bazlı kompost",
	"tea_leaf":"Çay posası","grape_pomace":"Üzüm posası",
	"olive_pomace":"Zeytin pirinası","corn_cob":"Mısır koçanı"
}
# Stable fictional contract ratings, independent of item names and localization.
const RATINGS := {
	"cotton_waste":42,"wheat_straw":62,"clean_hull_straw_60_40":70,"oak_sawdust_bran":78,
	"masters_mix":88,"phase3_compost_casing":76,"brown_rice_liquid_media":84,
	"tea_leaf":52,"grape_pomace":73,"olive_pomace":79,"corn_cob":64
}
const INTRO_TYPES := ["oyster","pink_yellow_oyster","king_oyster"]

func mentor_available(mid: String, batch: bool) -> bool:
	if GameState.guide_dismissed or mid not in INTRO_TYPES or drafts.has(mid): return false
	return not GameState.progression.lessons.has(("mix_" if batch else "bag_")+mid)

func mentor_base(mid: String) -> String:
	# Pick the best shop rating within the player's current budget per bag.
	var best := GameState.base_for(mid)
	var budget := GameState.get_bag_cost_tl(best)
	for id in choices(mid):
		if GameState.get_bag_cost_tl(id)<=budget and RATINGS[id]>RATINGS[best]: best=id
	return best

func mentor_draft(mid: String) -> Dictionary:
	var selected := mentor_base(mid)
	var result := {selected:100}
	for id in choices(mid):
		if not result.has(id) and result.size()<3: result[id]=0
	return result

func offer(id: String) -> String:
	var item: Dictionary = GameData.substrate_by_id[id]
	var season: int = item.get("offer_season",-1)
	if season < 0: return "Sabit fiyat"
	return "Bugün indirimli" if GameState.season_index == season else ["İlkbahar","Yaz","Sonbahar","Kış"][season]+" indirimi"
var liners := [0,0]
var wipes := 0
var expansions := 0
var drafts := {}
var reports := {}
const FEES := {"raisa":30,"lab":60}

func choices(mid: String) -> Array:
	return MATERIALS.keys().filter(func(id): return GameState.base_allowed(mid,id))

func valid_blend(mid: String, blend: Dictionary) -> bool:
	if not PATTERNS.has(mid) or blend.is_empty() or blend.size()>3: return false
	var total := 0
	for id in blend:
		var n = blend[id]
		if not MATERIALS.has(id) or not GameState.base_allowed(mid,id): return false
		if not (n is float or n is int) or n!=int(n) or n<0 or n>100 or int(n)%10!=0: return false
		total += int(n)
	return total==100

func draft(mid: String) -> Dictionary:
	var prior = drafts.get(mid)
	if prior is Dictionary and valid_blend(mid,prior):
		var copy := {}
		for id in prior: copy[id]=int(prior[id])
		return copy
	var fresh := {GameState.base_for(mid):100}
	for id in choices(mid):
		if not fresh.has(id) and fresh.size()<3: fresh[id]=0
	return fresh

func blend_stats(mid: String, blend: Dictionary) -> Dictionary:
	if not valid_blend(mid,blend): return {}
	var key := mid
	var main := ""
	var value := 0
	var score := 0
	# Deterministic fictional supplier ratings. No biological recipe or process model.
	for id in MATERIALS:
		var share := int(blend.get(id,0))
		if share==0: continue
		if main=="" or share>blend[main]: main=id
		key += "|%s=%d" % [id,share]
		value += share*GameState.get_bag_cost_tl(id)
		score += share*int(RATINGS[id])
	return {"key":key,"base":main,"price":value/100.0,"score":roundi(score/100.0)}

func request_report(mid: String, blend: Dictionary, service: String) -> bool:
	if not FEES.has(service) or not GameState.is_mushroom_unlocked(mid) or not GameState.is_room_unlocked("compost_room"): return false
	var info := blend_stats(mid,blend)
	if info.is_empty(): return false
	if reports.get(info.key,{}).get(service,false): return true
	if GameState.cash<FEES[service]: return false
	if not reports.has(info.key):
		if reports.size()>=40: reports.erase(reports.keys()[0])
		reports[info.key]={}
	reports[info.key][service]=true
	drafts[mid]=blend.duplicate()
	_pay(FEES[service])
	AudioManager.play_sfx("note")
	return true

func estimate(info: Dictionary, service: String) -> String:
	if not reports.get(info.key,{}).get(service,false): return ""
	var tier := clampi(int(GameState.get_raisa_tier().tier),1,5)
	var width := int(([25,20,15,10,1] if service=="raisa" else [10,8,6,4,1])[tier-1])
	var low := floori(info.score/float(width))*width
	return str(low) if width==1 else "%d - %d" % [low,mini(100,low+width-1)]

func export_data() -> Dictionary:
	return {"bags":bags.duplicate(true),"liners":liners.duplicate(),"packages":packaging.duplicate(),"wipes":wipes,"expansions":expansions,
		"drafts":drafts.duplicate(true),"reports":reports.duplicate(true)}

func restore(raw: Variant, total: int) -> void:
	var data: Dictionary = raw if raw is Dictionary else {}
	bags.clear()
	drafts.clear()
	reports.clear()
	if data.get("drafts") is Dictionary: drafts=data.drafts.duplicate(true)
	if data.get("reports") is Dictionary:
		for key in data.reports.keys().slice(-40):
			if data.reports[key] is Dictionary: reports[key]=data.reports[key].duplicate()
	expansions = clampi(int(data.get("expansions",0)),0,1000000)
	wipes = maxi(0,int(data.get("wipes",0)))
	var packs = data.get("packages",[])
	var raw_liners = data.get("liners",[])
	for i in 2:
		liners[i] = maxi(0,int(raw_liners[i])) if raw_liners is Array and raw_liners.size()>i else 0
	for i in 3:
		packaging[i] = maxi(0,int(packs[i])) if packs is Array and packs.size()>i else 0
	var left := total
	var saved = data.get("bags",{})
	for mid in PATTERNS:
		if not saved is Dictionary or not saved.get(mid) is Array: continue
		for run in saved[mid]:
			if not run is Dictionary: continue
			var n := clampi(int(run.get("n",0)),0,left)
			var base := str(run.get("base","wheat_straw"))
			add(mid,n,clampi(int(run.get("grade",1)),0,2),base if GameData.substrate_by_id.has(base) else "wheat_straw")
			left -= n
	# Old unlabelled bags were made for the starter rack.
	add("oyster",left,1)

func count(mid: String) -> int:
	var n := 0
	for run in bags.get(mid,[]): n += run.n
	return n

func add(mid: String, n: int, grade := 1, base := "wheat_straw") -> void:
	if n<=0: return
	if not bags.has(mid): bags[mid]=[]
	var runs: Array = bags[mid]
	if not runs.is_empty() and runs.back().grade == grade and runs.back().base==base: runs.back().n += n
	else: runs.append({"grade":grade,"n":n,"base":base})

func take(mid: String) -> float:
	var runs: Array = bags[mid]
	var grade := int(runs[0].grade)
	runs[0].n -= 1
	if runs[0].n == 0: runs.pop_front()
	return QUALITY[grade]

func grade_for(mid: String, parts: Array, machine: String) -> int:
	var distance := 0
	for i in 3: distance += absi(int(parts[i])-PATTERNS[mid][i])
	if GameState.is_equipment_active(machine): distance -= 2 if machine=="autoclave_mixer_bagger" else 1
	return 2 if distance<=0 else (1 if distance<=2 else 0)

func capacity() -> int:
	return GameState.get_active_rack_count()*12 + expansions*50

func used() -> float:
	var total := 0.0
	for n in GameState.inventory_kg.values(): total += float(n)
	return snappedf(total,0.1)

func expansion_cost() -> int:
	return 1000*(expansions+1)

func expand(price: int) -> bool:
	if price != expansion_cost() or GameState.cash < price: return false
	expansions += 1
	_pay(price)
	AudioManager.play_sfx("upgrade")
	return true

func buy_liners(index: int, n: int) -> bool:
	if index<0 or index>=liners.size() or n<1 or n>999 or GameState.facility_level<2: return false
	var price := n*int(LINER_PRICES[index])
	if GameState.cash<price: return false
	liners[index]+=n
	_pay(price)
	return true

func buy_pack(index: int, n: int) -> bool:
	if index<0 or index>=PACKS.size() or n<1 or n>99: return false
	var spec: Dictionary = PACKS[index]
	var cost := n*(int(spec.price)+1)
	if GameState.facility_level<spec.lv or GameState.cash<cost: return false
	packaging[index]+=n
	wipes+=n
	_pay(cost)
	return true

func _pay(cost: int) -> void:
	GameState.cash-=cost
	EventBus.cash_changed.emit(GameState.cash,-cost,Vector2.ZERO)
	EventBus.inventory_changed.emit()
	GameState.save_game()
