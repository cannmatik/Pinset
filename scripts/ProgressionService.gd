extends RefCounted
## Persist accomplishments separately from tutorial dismissal and equipment storage.
var flags := {}
var discovered := {}
var lessons := {}
var seen := {}
var practice := {}
var deferred_lessons := {}

const PRACTICE_LIMITS := {
	"map": 1,
	"return": 1,
	"rack": 1,
	"seed": 1,
	"racks": 1,
	"harvest": 1,
}

func needs_practice(id: String) -> bool:
	if id.is_empty(): return false
	var limit := int(PRACTICE_LIMITS.get(id, 1))
	return not GameState.guide_dismissed and not deferred_lessons.has(id) and int(practice.get(id, 0)) < limit

func practiced(id: String) -> void:
	if id.is_empty(): return
	var limit := int(PRACTICE_LIMITS.get(id, 1))
	if int(practice.get(id, 0)) < limit:
		practice[id] = int(practice.get(id, 0)) + 1


func reset_lessons() -> void:
	seen.clear()
	practice.clear()
	deferred_lessons.clear()
	lessons.clear()

func reset() -> void:
	flags.clear()
	reset_lessons()
	discovered = {"m_oyster":true}

func restore(raw: Variant) -> void:
	reset()
	if raw is Dictionary:
		var sections := ["flags","discovered"]
		if int(raw.get("lesson_version",0)) == 2:
			sections.append_array(["lessons","seen","deferred_lessons","practice"])
		for section in sections:
			if raw.get(section) is Dictionary:
				get(section).merge(raw[section],true)
	else:
		# Existing businesses keep access without replaying the tutorial.
		if GameState.first_harvest_done or GameState.facility_level > 1 or GameState.guide_step >= 6:
			flags.merchant = true
			flags.sale = true
		for id in GameState.machine_placements:
			if id != "hand_sprayer":
				flags.installed = true
	for id in GameState.inventory_kg:
		if GameState.inventory_kg[id] > 0:
			discovered["m_"+id] = true
	for id in GameState.mushroom_mastery:
		if GameState.mushroom_mastery[id] > 0:
			discovered["m_"+id] = true
	for r in GameState.racks:
		if r.get("mushroom_id","") != "":
			discovered["m_"+r.mushroom_id] = true
	discovered["s_"+GameState.active_substrate] = true

func snapshot() -> Dictionary:
	return {"flags":flags,"discovered":discovered,"lesson_version":2,"lessons":lessons,"seen":seen,"practice":practice,"deferred_lessons":deferred_lessons}

func mark(id: String) -> void:
	if flags.has(id):
		return
	flags[id] = true
	EventBus.progression_changed.emit()

func allows(id: String) -> bool:
	var expanded := GameState.facility_level >= 2
	var harvested := GameState.first_harvest_done or expanded
	var sold := flags.has("sale") or expanded or int(GameState.story.state.sales)>0
	match id:
		"racks","cash","settings","codex": return true
		"market","depot": return harvested
		"map": return sold or not GameState.partner_is_inside("sude")
		"workshop": return sold
		"team","orders": return flags.has("merchant") or int(GameState.story.state.sales)>0 or expanded
		"rooms","equipment","batch","workers": return expanded
		"machine": return flags.has("installed")
		"automation": return expanded
		"contracts","supply": return GameState.company_founded
	return false

# Milestones are durable. Replaying a lesson cannot erase a completed task.
func record(key: String) -> void:
	flags[key] = true

# Each group belongs to a real facility. Routes use the existing game actions.
const JOBS := [
	["opened","İlk poşeti aç","racks"],["second","İkinci rafı ek","racks"],
	["climate","Odanın iklimini ayarla","climate"],["harvest","İlk hasadı topla","racks"],["sale","İlk satışını yap","market"],
	["four","Dört rafı birlikte doldur","racks"],["batch","Bir parti kompost hazırla","batch"],
	["pack","Taze ürün paketle","pack"],["worker","İlk çalışanı işe al","auto"],["koyici","Köyiçi’ni aç","district:koyici"],
	["company","Şirket kur","facility"],["picked_white_button","Kültür mantarı hasat et","grow:white_button"],
	["installed","Bir makine kur","equipment"],["contract","Bir kontrat teslim et","contracts"],["auto_harvest","Otomatik hasadı depoya al","auto"],
	["bulk","En az iki rafı birlikte hasat et","racks"],["picked_lions_mane","Aslan yelesi hasat et","grow:lions_mane"],
	["staff","İkinci çalışanı işe al","auto"],["order","Bir mahalle siparişi teslim et","orders"],
	["machines","Üç makineyi birlikte çalıştır","equipment"],
	["room_incubation_room","Kuluçka odasına gir","rooms"],["machine_modular_cold_room_2c","Soğuk odayı kur","equip:modular_cold_room_2c"],
	["picked_cordyceps","Kordiseps hasat et","grow:cordyceps"],["c_umami_ramen","Umami kontratını teslim et","contract:c_umami_ramen"],
	["ortakoy","Ortaköy’ü aç","district:ortakoy"],
	["machine_fed_batch_bioreactor_25d","Biyoreaktörü kur","equip:fed_batch_bioreactor_25d"],
	["picked_truffle_isolate","Trüf izolatı hasat et","grow:truffle_isolate"],
	["deal","Sude ile otomatik anlaşma yap","market"],["c_nordic_bio","Nordic BioHealth ihracatını yap","contract:c_nordic_bio"],
	["lines","Ekim, açma ve hasadı otomatikleştir","auto"]
]

func job_done(key: String) -> bool:
	if flags.has(key): return true
	match key:
		"second": return GameState.racks[1].mushroom_id!=""
		"harvest": return GameState.first_harvest_done
		"sale": return GameState.story.state.sales>0
		"worker": return GameState.hired_workers.size()>0
		"staff": return GameState.hired_workers.size()>=2
		"company": return GameState.company_founded
		"koyici","ortakoy": return GameState.is_district_unlocked(key)
		"c_umami_ramen","c_nordic_bio": return int(GameState.completed_contracts.get(key,0))>0
		"contract": return GameState.completed_contracts.values().any(func(n):return n>0)
		"machines": return GameState.machine_placements.keys().filter(func(id):return id!="hand_sprayer").size()>=3
		"lines": return GameState.cycle_count()==3
		"deal": return GameState.story.state.deal_day>0
		"batch": return GameState.story.state.own>0
		"four": return GameState.racks.slice(0,GameState.get_active_rack_count()).filter(func(s):return s.mushroom_id!="").size()>=4
	if key.begins_with("machine_"): return GameState.is_equipment_active(key.trim_prefix("machine_"))
	if key.begins_with("room_"): return GameState.active_room==key.trim_prefix("room_")
	if key.begins_with("picked_"): return float(GameState.inventory_kg.get(key.trim_prefix("picked_"),0))>0
	return false

func next_job() -> Array:
	for i in range((GameState.facility_level-1)*5,GameState.facility_level*5):
		if not job_done(JOBS[i][0]): return JOBS[i]
	for i in (GameState.facility_level-1)*5:
		if not job_done(JOBS[i][0]): return JOBS[i]
	return []

func knows(key: String) -> bool:
	return discovered.has(key) or GameState.read_codex_entries.get(key,false)
