extends Node
## Oyun Durumu, Aralık 2026 Ekonomisi (Hal %12.6 vs B2B, EPDK Tarife Arbitrajı),
## 5 Odalı Üretim Boru Hattı, Makine Yerleştirme, İşçi Otomasyonu, Şirket Kuruluşu ve Kriz/Denetim Motoru

const SAVE_PATH := "user://pinset_save.json"
const SECONDS_PER_GAME_DAY := 120.0
const GROWTH_INCUBATION_SEC_PER_DAY := 10.0 # Yaprak İstiridye (2.5g): 0->55% ~25 sn (1x)
const GROWTH_FRUITING_SEC_PER_DAY := 16.0   # Yaprak İstiridye (1.5g): 55->100% ~24 sn (1x)
const COMPANY_FOUND_COST_TL := 6500

const SEASONS := ["spring", "summer", "autumn", "winter"]
const SEASON_NAMES_TR := {
	"spring": "Bahar",
	"summer": "Yaz",
	"autumn": "Güz",
	"winter": "Kış"
}
const PERIOD_NAMES_TR := {
	"day": "Gündüz",
	"peak": "Akşam",
	"night": "Gece"
}
const ROOMS := [
	{"id": "ev_odasi", "name": "Üretim Odası"},
	{"id": "lab_odasi", "name": "Kültür Masası"},
	{"id": "pazar_satis", "name": "Beşiktaş Satış"},
	{"id": "soguk_depo", "name": "Soğuk Depo"}
]
const FACILITY_ROOMS := [
	{"id": "fruiting_room", "name": "Üretim Odası", "short": "Üretim", "unlock_lv": 1},
	{"id": "compost_room", "name": "Kompost & Poşetleme", "short": "Kompost", "unlock_lv": 2},
	{"id": "packing_cold_room", "name": "Soğuk Depo & Paketleme", "short": "Paketleme", "unlock_lv": 2},
	{"id": "spawn_lab_room", "name": "Misel & Steril Lab", "short": "Misel Lab", "unlock_lv": 3},
	{"id": "incubation_room", "name": "Kuluçka Odası", "short": "Kuluçka", "unlock_lv": 3}
]
const RACK_CRISES := [
	"trichoderma_green_mold",
	"cladobotryum_cobweb",
	"neurospora_orange_mold",
	"bacillus_sour_rot",
	"pseudomonas_blotch",
	"false_alarm_metabolites",
	"false_alarm_fuzzy_feet"
]

var cash: int = 3500
var rd_points: int = 10
var reputation: int = 5
var raisa_score: int = 15
var day: int = 1
var day_progress: float = 0.0
var season_index: int = 0
var game_speed: float = 1.0

var facility_level: int = 1
var active_room: String = "fruiting_room"
var active_substrate: String = "wheat_straw"
var selected_seed: String = "oyster"

# İklim dengeleme ayarları (sıcaklık ve nem ne az ne çok olmalı)
var climate_temp_trim: int = 0 # -3..+3 (her adım 2.0°C)
var climate_rh_trim: int = 0   # -3..+3 (her adım %4.5 RH)
var fresh_air_timer: float = 0.0

# Faz 4: 5 oda makine yerleşimi, hazır/kendi kompost poşet stoğu, işçiler ve şirket kuruluşu
var owned_equipment: Dictionary = {"hand_sprayer": true}
const Layout = preload("res://scripts/EquipmentLayout.gd")
var machine_placements: Dictionary = {}
var progression := preload("res://scripts/ProgressionService.gd").new()
var modal_open := false
# A window can close without releasing the first climate checkpoint.
var lesson_paused := false:
	get: return lesson_paused or climate_lesson_due()

func climate_lesson_due() -> bool:
	return facility_level==1 and guide_step==3 and not guide_dismissed
var tour_cargo := {}

var prepared_bags: int = 0
var supplies := preload("res://scripts/WorkshopStock.gd").new()
var ready_bag_mode: bool = true
var hired_workers: Dictionary = {}
var auto_buy_bags := false
const RACK_STEPS := {"inoculate":"lab_technician","shock":"incubation_keeper","harvest":"harvest_worker"}
var auto_settings: Dictionary = {"inoculate": false, "shock": false, "harvest": false, "climate": false}
var company_founded: bool = false
const INTRO_VERSION := 5
var intro_version := 0
var intro_checkpoint := 0
var intro_seen: bool = false

func needs_intro() -> bool:
	return not intro_seen or intro_version < INTRO_VERSION

# Raisa Hoca başlangıç rehberi: 0..5 aktif adım, 6 = tamamlandı
var guide_reward_step := 0
var story = preload("res://scripts/BesiktasStory.gd").new()
var first_harvest_done := false
var guide_step: int = 0
var guide_dismissed: bool = false
var cloud_nudge_shown: bool = false
var simulation_active: bool = true
var last_saved_at: int = 0
# A deliberate restart is a different campaign, even at day 1. The local
# profile key never travels in the Firestore payload.
var restart_ms := 0
var local_profile := ""
const AUTOSAVE_SECONDS := 30.0
var _autosave_elapsed := 0.0
var _visibility_save: JavaScriptObject

var unlocked_districts: Array[String] = ["ihlamurdere"]
var inventory_kg: Dictionary = {}
var inventory_age_days: Dictionary = {}
var adeks := preload("res://scripts/Adeks.gd").new()
var ledger := preload("res://scripts/WorkshopLedger.gd").new()
var storehouse := preload("res://scripts/Storehouse.gd").new()
var racks: Array[Dictionary] = []

var team_state: Dictionary = {
	"can": {"level": 1, "room": "ev_odasi"},
	"doga": {"level": 1, "room": "ev_odasi"},
	"dogac": {"level": 1, "room": "ev_odasi"},
	"sude": {"level": 1, "room": "pazar_satis"}
}
var baron_dominance_pct: float = 68.0
var completed_contracts: Dictionary = {}
var read_codex_entries: Dictionary = {}
var completed_quests: Dictionary = {}
var mushroom_mastery: Dictionary = {"oyster": 20}
var donated_mold_samples: int = 0
var settings: Dictionary = {
	"master_vol": 0.85,
	"sfx_vol": 0.85,
	"music_vol": 0.70
}

const FOUNDER_VIP_HASHES := ["c3dcb8436d609ec342c4aeaf00a1ff521959a8d9096ebb97f72ad6dd8e55141f","eca845e0088fd1be444022b7b0eed108d9def426b5f6bd8ed51c4f6661ca3734"]

var active_crisis: Dictionary = {}
var _last_period: String = "day"
var _last_mood_id: String = "cozy"
var _crisis_cooldown: float = 42.0
var _worker_auto_timer: float = 0.0
var _stock_timer := 0.0
var _stock_cursor := 0
var auto_sales := true
var shop_call := -1
var shop_plan := {}

func shop_contract(id: int) -> Dictionary:
	if not company_founded: return {}
	for ct in GameData.besiktas_db.b2b_contracts:
		if int(ct.get("target_node",-1))==id and is_district_unlocked(ct.district):
			if id==18 and story.visits(18)<3: continue
			return ct
	return {}

func call_from_shop(id: int) -> void:
	if not shop_plan.is_empty() or not story.can_trade(id): return
	var contract := shop_contract(id)
	var deal := story.offer(id)
	var mid: String = contract.get("mushroom",deal.kind)
	var kg := float(contract.get("kg",deal.kg))
	if float(inventory_kg.get(mid,0))>=kg: return
	if shop_call>0 and not shop_contract(shop_call).is_empty() and contract.is_empty(): return
	shop_call = id
	EventBus.market_updated.emit()

func reserve_order(id: int, mid: String, kg: float, contract: String) -> void:
	shop_plan = {"node":id,"mid":mid,"kg":kg,"contract":contract}
	shop_call = id
	EventBus.market_updated.emit()
	save_game()

func release_order(id: int, contract: String) -> void:
	if not shop_plan.is_empty():
		if shop_plan.node!=id or shop_plan.contract!=contract: return
		shop_plan = {}
	if shop_call==id: shop_call = -1
	EventBus.market_updated.emit()

func reserved_for_shop(mid: String) -> float:
	return float(shop_plan.kg) if shop_plan.get("mid","")==mid else 0.0

# A consignment is removed from stock once, then paid only at the destination.
var mehmet_trip: Dictionary = {}
var last_auto_shop := -1
const AUTO_RATE := 0.90
const SUDE_RATE := 1.25
var _auto_step_timer: float = 0.0
var _auto_rack_cursor: int = 0
var founder_boost_applied: bool = false
var ozone_shield_days: float = 0.0
var night_tariff_enabled: bool = false
var tasting_bonus_days: float = 0.0
var _rng := RandomNumberGenerator.new()

# Sude 3 Dükkan Satış Turu durumu
var sude_tour_active: bool = false
var sude_research := false
var sude_tour_stops_done: int = 0
var sude_tour_stops_total: int = 3
var sude_tour_earned_tl: int = 0
var sude_tour_activity: String = ""
var _sude_tour_stop_payouts: Array[int] = []
var _sude_stop_ids: Array[int] = []
var sude_route_seconds := 0.0

# Konum, açık ekrandan ve ortağın oda görevinden bağımsızdır.
var partner_places: Dictionary = {}
var errands := {}
var shifts := {}

func shift_caption(cid: String) -> String:
	if not cid in ["can","doga","dogac"]: return ""
	if shifts.get(cid,-1)==day:
		return {"can":"Bugün elektrik -%20","doga":"Bugün hasat +%10","dogac":"Yolda" if errands.has(cid) else "İki poşet teslim edildi"}[cid]
	if not partner_is_inside(cid): return "Dönüşünü bekle"
	if cid=="dogac":
		return "2 poşet getir  •  "+str(GameData.mushroom_by_id[selected_seed].ui.name)
	return "Elektriği %20 azalt" if cid=="can" else "Hasadı %10 artır"

func start_shift(cid: String) -> bool:
	if not first_harvest_done or shift_caption(cid)=="" or not partner_is_inside(cid) or shifts.get(cid,-1)==day or ledger.closed(): return false
	if cid=="dogac":
		if not is_mushroom_unlocked(selected_seed): return false
		errands[cid] = {"item":"bags","mid":selected_seed,"returning":false}
		set_partner_place(cid,"street")
		EventBus.partner_trip_requested.emit(cid)
	shifts[cid] = day
	AudioManager.play_voice("shift_"+cid)
	EventBus.team_updated.emit()
	save_game()
	return true

func errand_title(job: Dictionary) -> String:
	if job.item=="bags": return "2 poşet "+str(GameData.mushroom_by_id[job.mid].ui.name)
	return str(GameData.equipment_by_id[job.item].ui.name)
const BUYERS := {"can":"Can", "doga":"Doğa", "dogac":"Doğaç"}
const BATCH_TOOLS := {"compost_mixer":"Karıştırıcı","modular_cold_room_2c":"Soğuk depo","commercial_split_chiller":"Klima"}
const BATCH_RECIPES := [
	{"name":"Standart","extra":0},
	{"name":"Büyük parti","extra":2}
]
var dispatch_period := ""

func street_period() -> String:
	return get_time_period_id() if dispatch_period.is_empty() else dispatch_period

func set_partner_place(cid: String, place: String) -> void:
	if partner_places.get(cid) == place:
		return
	if cid == "sude":
		if place == "workshop": dispatch_period = ""
		elif partner_is_inside(cid): dispatch_period = get_time_period_id()
	partner_places[cid] = place
	EventBus.partner_place_changed.emit(cid, place)

func partner_is_inside(cid: String) -> bool:
	return partner_places.get(cid, "workshop") == "workshop"

func _ready() -> void:
	_rng.randomize()
	_init_racks(40)
	_init_placed_machines()
	if not load_game():
		inventory_kg = {"oyster": 2.5}
		inventory_age_days = {"oyster": 0.0}
		storehouse.lots.clear()
	_last_period = get_time_period_id()
	apply_audio_settings()

	if OS.has_feature("web"):
		_visibility_save = JavaScriptBridge.create_callback(_web_save)
		JavaScriptBridge.get_interface("window").pinsetSave = _visibility_save

func _web_save(_args: Array) -> void:
	if simulation_active:
		save_game()

func _notification(what: int) -> void:
	if simulation_active and is_node_ready() and not OS.has_feature("web") and is_inside_tree() and get_tree().current_scene != null and what in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_WM_CLOSE_REQUEST]:
		save_game()

func _init_racks(total_slots: int) -> void:
	racks.clear()
	for i in range(total_slots):
		# Taze oyun: Raf #1 hazır aşılanmış poşet kuluçkasını bitirmiş (şoklamaya hazır, %55); Raf #2 boş
		var init_prog: float = 55.0 if i == 0 else 0.0
		var init_stage: String = String(SimTranslator.get_growth_stage(init_prog, false).get("id", "compost")) if i == 0 else "empty"
		racks.append({
			"id": i + 1,
			"mushroom_id": "oyster" if i == 0 else "",
			"substrate_id": "wheat_straw",
			"progress": init_prog,
			"fruiting_opened": false,
			"stage": init_stage,
			"quality": 1.0,
			"own_compost": false,
			"mold_id": "",
			"auto_seed": ""
		})

func _init_placed_machines() -> void:
	machine_placements.clear()
	progression.reset()
	tour_cargo.clear()
	lesson_paused = false

func _restore_placements(raw: Variant) -> void:
	machine_placements.clear()
	for id in owned_equipment:
		if not owned_equipment[id] or id in Layout.PASSIVE or not GameData.equipment_by_id.has(id):
			continue
		var room: String = GameData.equipment_by_id[id].room_id
		var slots := Layout.available(id,machine_placements)
		if slots.is_empty():
			continue
		var slot: int = slots[0]
		if raw is Dictionary:
			var place = raw.get(id)
			if not place is Dictionary or place.get("room") != room or int(place.get("slot",-1)) not in slots:
				continue
			slot = int(place.slot)
		machine_placements[id] = {"room":room,"slot":slot}

func _sync_placed_machines_from_owned() -> void:
	# Debug level presets only. A normal load must never reinstall stored machines.
	_restore_placements(null)

func get_season_id() -> String:
	return SEASONS[season_index % SEASONS.size()]

func get_season_name_tr() -> String:
	return String(SEASON_NAMES_TR.get(get_season_id(), "Bahar"))

func get_time_period_id() -> String:
	if day_progress < 46.0:
		return "day"
	elif day_progress < 70.0:
		return "peak"
	return "night"

func get_time_period_name_tr() -> String:
	return String(PERIOD_NAMES_TR.get(get_time_period_id(), "Gündüz"))

func get_clock_text_tr() -> String:
	# 06:00 -> 23:45 arası 15'er dakika adımlı sakin oyun saati
	var ratio: float = clampf(day_progress / 100.0, 0.0, 0.999)
	var total_mins: int = 360 + int(floor(ratio * 1080.0))
	total_mins = (total_mins / 15) * 15
	var hh: int = clampi(total_mins / 60, 6, 23)
	var mm: int = total_mins % 60
	return "%02d:%02d" % [hh, mm]

func is_room_unlocked(room_id: String) -> bool:
	return facility_level >= get_room_unlock_lv(room_id)

func get_room_unlock_lv(room_id: String) -> int:
	for rm in FACILITY_ROOMS:
		if String(rm["id"]) == room_id:
			return int(rm.get("unlock_lv", 1))
	return 99

func get_room_name_tr(room_id: String) -> String:
	if facility_level == 2:
		var zones := {"fruiting_room":"Üretim rafları","compost_room":"Hazırlık tezgâhı","packing_cold_room":"Paketleme köşesi"}
		if zones.has(room_id): return zones[room_id]
	for rm in FACILITY_ROOMS:
		if String(rm["id"]) == room_id:
			return String(rm.get("name", room_id))
	return "Üretim Odası"

func set_active_room(room_id: String) -> bool:
	var req_lv: int = get_room_unlock_lv(room_id)
	if facility_level < req_lv:
		var tier_nm: String = "Mekan Sv." + str(req_lv)
		for t in GameData.besiktas_db.get("facility_tiers", []):
			if int(t.get("lv", 0)) == req_lv:
				tier_nm = "Sv." + str(req_lv) + " " + String(t.get("name", ""))
				break
		EventBus.toast_requested.emit(get_room_name_tr(room_id) + " " + tier_nm + " ile açılır!", "warning")
		return false
	if active_room == room_id:
		return true
	active_room = room_id
	progression.record("room_"+room_id)
	EventBus.room_changed.emit(active_room)
	return true

func is_equipment_active(id: String) -> bool:
	return owned_equipment.get(id,false) and (id in Layout.PASSIVE or machine_placements.has(id))

func place_machine_in_room(eq_id: String, room_id: String, slot: int = -1) -> bool:
	if not owned_equipment.get(eq_id,false) or slot not in Layout.available(eq_id,machine_placements):
		return false
	if GameData.equipment_by_id[eq_id].room_id != room_id:
		return false
	machine_placements[eq_id] = {"room":room_id,"slot":slot}
	progression.record("machine_"+eq_id)
	if progression.job_done("machines"): progression.record("machines")
	progression.mark("installed")
	EventBus.machine_placed.emit(room_id,eq_id)
	_equipment_changed()
	return true

func store_machine(id: String) -> bool:
	if not machine_placements.erase(id):
		return false
	_equipment_changed()
	return true

func _equipment_changed() -> void:
	EventBus.placement_changed.emit()
	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	save_game()

func get_machines_in_room(room_id: String) -> Array:
	var machines := []
	for id in machine_placements:
		if machine_placements[id].room == room_id:
			machines.append(id)
	if room_id == "fruiting_room":
		machines.append("hand_sprayer")
	return machines

func get_compost_batch_size() -> int:
	var sz: int = 4
	if bool(is_equipment_active("compost_mixer")):
		sz += 2
	if bool(is_equipment_active("auto_bagger_machine")):
		sz += 3
	return sz

func gift_bags(n: int) -> void:
	if n<=0: return
	supplies.add("oyster",n)
	prepared_bags+=n

func batch_quote(recipe := 0, target := "oyster", tokens := [], chosen_base := "", blend := {}) -> Dictionary:
	var info := supplies.blend_stats(target,blend)
	if not blend.is_empty() and info.is_empty(): return {}
	if not info.is_empty(): chosen_base=info.base
	var mix: Dictionary = BATCH_RECIPES[recipe]
	var parts: Array = tokens.duplicate() if tokens.size()==3 else supplies.PATTERNS[target].duplicate()
	if recipe==1 and tokens.is_empty():
		parts[0]+=1
		parts[1]+=1
	var base := chosen_base if base_allowed(target,chosen_base) else base_for(target)
	var spec: Dictionary = GameData.substrate_by_id[base]
	var liner := int(spec.sim.get("requires_pressure_steril",false) or spec.sim.get("requires_15psi_autoclave",false) or base=="brown_rice_liquid_media")
	var process_id := "steam_pasteurization_drum" if liner==0 else "autoclave_mixer_bagger"
	var method := "Pastörizasyon" if liner==0 else "Otoklav"
	var grade := supplies.grade_for(target,parts,process_id)
	var sz: int = get_compost_batch_size() + mix.extra
	var per_bag: float = float(get_bag_cost_tl(base) if info.is_empty() else info.price) * 0.55
	if not info.is_empty():
		var score := int(info.score) + (5 if is_equipment_active(process_id) else 0)
		grade = 2 if score>=75 else (1 if score>=50 else 0)
	if bool(is_equipment_active("compost_mixer")):
		per_bag *= 0.80
	var can_lv: int = int(team_state.get("can", {}).get("level", 1))
	if partner_room("can") == "compost_room" and partner_is_inside("can"):
		per_bag *= maxf(0.55, 1.0 - 0.12 * float(can_lv))
	var missing: Array[String] = []
	for id in BATCH_TOOLS:
		if not is_equipment_active(id):
			missing.append(BATCH_TOOLS[id])
	if not is_equipment_active(process_id): missing.append("Buhar varili" if liner==0 else "Otoklav")
	var rent := 30 * missing.size()
	var extra := maxi(0,int(parts[0]+parts[1]+parts[2])-4)*3
	return {"bags":sz, "parts":parts, "target":target, "grade":grade, "base":base, "missing":missing, "rent":rent,
		"liner":liner,"method":method,"machine":process_id,"blend":blend.duplicate(),"info":info,
		"cost":maxi(30,roundi(per_bag*sz)) + rent + extra}

func get_own_compost_batch_cost_tl() -> int:
	return batch_quote().cost

func produce_own_compost_batch(recipe := 0, expected := {}, target := "oyster", tokens := [], chosen_base := "", blend := {}, automatic := false) -> int:
	if recipe < 0 or recipe >= BATCH_RECIPES.size(): return 0
	if not is_mushroom_unlocked(target) or not supplies.PATTERNS.has(target): return 0
	if not tokens.is_empty() and (tokens.size()!=3 or tokens.any(func(n):return not n is int or n<1 or n>6)): return 0
	if not is_room_unlocked("compost_room"):
		EventBus.toast_requested.emit("Kendi kompostunu üretmek için Sv.2 Külüstür Konteyner gerekli!", "warning")
		return 0
	if chosen_base!="" and not base_allowed(target,chosen_base): return 0
	var quote := batch_quote(recipe,target,tokens,chosen_base,blend)
	if quote.is_empty(): return 0
	if not expected.is_empty() and expected != quote:
		EventBus.toast_requested.emit("Parti bedeli değişti. Yeniden kontrol et.", "info")
		return 0
	var batch_sz: int = quote.bags
	if supplies.liners[quote.liner]<batch_sz:
		EventBus.toast_requested.emit("Önce üretim poşeti al.", "warning")
		return 0
	var cost: int = quote.cost
	if cash < cost:
		EventBus.toast_requested.emit("Kompost hazırlamak için " + str(cost) + " TL gerekli!", "warning")
		return 0
	cash -= cost
	supplies.liners[quote.liner]-=batch_sz
	if not blend.is_empty(): supplies.drafts[target]=blend.duplicate()
	active_substrate = quote.base
	prepared_bags += batch_sz
	supplies.add(target,batch_sz,quote.grade,quote.base)
	progression.record("batch")
	if story.revealed():
		story.state.own += 1
	ready_bag_mode = false
	EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
	EventBus.inventory_changed.emit()
	if not automatic: EventBus.toast_requested.emit("%s   •   %d poşet   •   %s" % [GameData.mushroom_by_id[target].ui.name,batch_sz,supplies.GRADES[quote.grade]], "success")
	AudioManager.play_sfx("batch")
	PlatformService.trigger_light_haptic(18)
	save_game()
	return batch_sz

func has_packaging_bonus() -> bool:
	if bool(is_equipment_active("auto_packaging_line")):
		return true
	return is_worker_hired("packaging_clerk")

func get_packaging_bonus_mult() -> float:
	return 1.18 if has_packaging_bonus() else 1.0

func get_courier_speed_mult() -> float:
	return 1.333 if is_worker_hired("packaging_clerk") else 1.0

func get_lab_sterile_level_tr() -> String:
	if bool(is_equipment_active("ulpa_u15_filter")):
		return "ULPA U15 Ultra-Steril (+%15 Verim)"
	if bool(is_equipment_active("hepa_h14_laminar_flow")):
		return "HEPA H14 Steril Perde (-%75 Bulaşma)"
	if bool(is_equipment_active("diy_still_air_box")):
		return "Durgun Hava Kutusu (-%60 Misel Masrafı)"
	return "Temel Steril Masa (Alevli Aşılama)"

func get_packing_status_tr() -> String:
	var parts: Array[String] = []
	if bool(is_equipment_active("modular_cold_room_2c")):
		parts.append("+2°C Soğuk Koruma")
	if has_packaging_bonus():
		parts.append("Paketli (+%18 Gelir, +2 Gün)")
	if parts.is_empty():
		return "Kasa Bekletme (Standart Tazelik)"
	return " • ".join(parts)

func get_worker_def(wid: String) -> Dictionary:
	for w in GameData.besiktas_db.get("hireable_workers", []):
		if String(w.get("id", "")) == wid:
			return w
	return {}

func is_worker_hired(wid: String) -> bool:
	return bool(hired_workers.get(wid, {}).get("hired", false))

func get_workers_in_room(room_id: String) -> Array:
	var out: Array = []
	for w in GameData.besiktas_db.get("hireable_workers", []):
		var wid: String = String(w.get("id", ""))
		if String(w.get("room_id", "")) == room_id and is_worker_hired(wid):
			var st: Dictionary = hired_workers.get(wid, {})
			out.append({
				"id": wid,
				"name": String(w.get("short_name", w.get("name", wid))),
				"auto": bool(st.get("auto", true)),
				"room_id": room_id
			})
	return out

func hire_worker(wid: String) -> bool:
	if is_worker_hired(wid):
		return false
	var w: Dictionary = get_worker_def(wid)
	if w.is_empty():
		return false
	var req_lv: int = int(w.get("unlock_facility_lv", 2))
	if facility_level < req_lv:
		EventBus.toast_requested.emit("Bu işçi için Mekan Sv." + str(req_lv) + " gerekli!", "warning")
		return false
	var cost: int = int(w.get("hire_cost_tl", 3000))
	if cash < cost:
		EventBus.toast_requested.emit("İşe alım için nakit yetersiz (" + str(cost) + " TL).", "warning")
		return false
	cash -= cost
	hired_workers[wid] = {
		"hired": true,
		"auto": true,
		"room": String(w.get("room_id", "fruiting_room"))
	}
	if wid=="harvest_worker" and not is_worker_hired("lab_technician"):
		auto_settings.inoculate = true
		EventBus.auto_settings_changed.emit(auto_settings.duplicate())
	EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
	if cycle_count()==3: progression.record("lines")
	EventBus.worker_hired.emit(wid)
	EventBus.team_updated.emit()
	EventBus.market_updated.emit()
	EventBus.toast_requested.emit(String(w.first_name) + " ekibe katıldı. İşe başladı!", "success")
	PlatformService.trigger_light_haptic(20)
	save_game()
	return true

func can_found_company() -> Dictionary:
	if company_founded:
		return {"ok": false, "reason": "Şirket zaten kurulu.", "cost": 0, "min_lv": 3}
	if facility_level < 3:
		return {"ok": false, "reason": "Sv.3 Kendi Mantar Çadırımız gerekli!", "cost": COMPANY_FOUND_COST_TL, "min_lv": 3}
	if cash < COMPANY_FOUND_COST_TL:
		return {"ok": false, "reason": "Şirket kuruluşu için 6.500 TL gerekli.", "cost": COMPANY_FOUND_COST_TL, "min_lv": 3}
	return {"ok": true, "reason": "", "cost": COMPANY_FOUND_COST_TL, "min_lv": 3}

func found_company() -> bool:
	var chk: Dictionary = can_found_company()
	if not bool(chk.get("ok", false)):
		EventBus.toast_requested.emit(String(chk.get("reason", "Şirket kurulamadı!")), "warning")
		return false
	cash -= COMPANY_FOUND_COST_TL
	company_founded = true
	reputation += 5
	EventBus.cash_changed.emit(cash, -COMPANY_FOUND_COST_TL, Vector2.ZERO)
	EventBus.reputation_changed.emit(reputation)
	EventBus.company_founded_changed.emit(true)
	EventBus.market_updated.emit()
	EventBus.toast_requested.emit("Şirket kuruldu! Şeflerin siparişleri açıldı.", "success")
	PlatformService.trigger_light_haptic(28)
	save_game()
	return true

func get_active_rack_count() -> int:
	var tiers: Array = GameData.besiktas_db.get("facility_tiers", [])
	for t in tiers:
		if int(t.get("lv", 1)) == facility_level:
			return int(t.get("racks", 2))
	return 2

func get_current_facility_tier() -> Dictionary:
	var tiers: Array = GameData.besiktas_db.get("facility_tiers", [])
	for t in tiers:
		if int(t.get("lv", 1)) == facility_level:
			return t
	return {"lv": 1, "name": "Kendi Evimiz (Balkon)", "cost": 0, "racks": 2}

func get_next_facility_tier() -> Dictionary:
	var tiers: Array = GameData.besiktas_db.get("facility_tiers", [])
	for t in tiers:
		if int(t.get("lv", 1)) == facility_level + 1:
			return t
	return {}

func get_facility_upgrade_requirements(target_lv: int) -> Dictionary:
	var tiers: Array = GameData.besiktas_db.get("facility_tiers", [])
	var t_def: Dictionary = {}
	for t in tiers:
		if int(t.get("lv", 1)) == target_lv:
			t_def = t
			break
	if t_def.is_empty():
		return {"lv": target_lv, "name": "", "cost": 0, "all_met": false, "unlocks_summary": "", "checks": []}

	var cost: int = int(t_def.get("cost", 0))
	var req_rep: int = int(t_def.get("req_rep", 0))
	var req_district: String = String(t_def.get("req_district", ""))
	var req_company: bool = bool(t_def.get("req_company", false))
	var checks: Array[Dictionary] = []

	if target_lv > 1:
		var prev_ok: bool = facility_level >= (target_lv - 1)
		checks.append({
			"id": "prev_lv",
			"label": "Önceki Tesis: Sv." + str(target_lv - 1),
			"met": prev_ok
		})

	checks.append({
		"id": "cash",
		"label": "Nakit: " + _fmt_tl_short(cash) + " / " + _fmt_tl_short(cost),
		"met": cash >= cost
	})

	if req_rep > 0:
		checks.append({
			"id": "rep",
			"label": "İtibar: " + str(reputation) + " / " + str(req_rep),
			"met": reputation >= req_rep
		})

	if req_district != "":
		var d_name: String = String(GameData.district_by_id.get(req_district, {}).get("name", req_district))
		checks.append({
			"id": "district",
			"label": "Bölge: " + d_name,
			"met": unlocked_districts.has(req_district)
		})

	if req_company:
		checks.append({
			"id": "company",
			"label": "Resmi Şirket Kurulumu (Sv.3)",
			"met": company_founded
		})

	var all_met: bool = true
	for c in checks:
		if not bool(c.get("met", false)):
			all_met = false
			break

	return {
		"lv": target_lv,
		"name": String(t_def.get("name", "Tesis Sv." + str(target_lv))),
		"cost": cost,
		"all_met": all_met and facility_level == (target_lv - 1),
		"unlocks_summary": String(t_def.get("unlocks_summary", t_def.get("ui_benefit", ""))),
		"checks": checks
	}

func _fmt_tl_short(val: int) -> String:
	var s := str(abs(val))
	var out := ""
	var cnt := 0
	for i in range(s.length() - 1, -1, -1):
		out = s[i] + out
		cnt += 1
		if cnt % 3 == 0 and i > 0:
			out = "." + out
	return out + " TL"

func facility_quote() -> Dictionary:
	var nxt := get_next_facility_tier()
	if nxt.is_empty(): return {}
	var district := str(nxt.get("req_district",""))
	var region := 0
	if district != "" and not is_district_unlocked(district):
		region = int(GameData.district_by_id[district].get("unlock_cost_tl",0))
	var company := COMPANY_FOUND_COST_TL if nxt.get("req_company",false) and not company_founded else 0
	var costs := daily_costs(false,nxt)
	return {"level":int(nxt.lv),"name":str(nxt.short_name),"price":int(nxt.cost),
		"total":int(nxt.cost)+company+region,"region":region,"district":district,"company":company,
		"rep":int(nxt.req_rep),"bags":int(nxt.racks),"cash":cash,"after":cash-int(nxt.cost),
		"bill":costs.facility,"wages":costs.wages,"ready":get_facility_upgrade_requirements(int(nxt.lv)).all_met}

func upgrade_facility(expected := {}) -> bool:
	if not expected.is_empty() and expected != facility_quote():
		EventBus.toast_requested.emit("Taşınma koşulları değişti. Tekrar kontrol et.","warning")
		return false
	var nxt: Dictionary = get_next_facility_tier()
	if nxt.is_empty():
		return false
	var target_lv: int = int(nxt.get("lv", facility_level + 1))
	var req: Dictionary = get_facility_upgrade_requirements(target_lv)
	if not bool(req.get("all_met", false)):
		for chk in req.get("checks", []):
			if not bool(chk.get("met", false)):
				EventBus.toast_requested.emit("Eksik koşul: " + String(chk.get("label", "")), "warning")
				return false
		EventBus.toast_requested.emit("Mekan büyütme koşulları henüz tamamlanmadı!", "warning")
		return false
	var cost: int = int(req.get("cost", nxt.get("cost", 0)))
	cash -= cost
	facility_level = target_lv
	ledger.grant_move(target_lv)
	if facility_level >= 2:
		ready_bag_mode = false
	EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
	EventBus.inventory_changed.emit()
	EventBus.facility_upgraded.emit(facility_level)
	EventBus.toast_requested.emit(String(nxt.get("name", "Yeni Tesis")) + " açıldı!", "success")
	PlatformService.trigger_light_haptic(28)
	save_game()
	return true

func get_current_room_climate() -> Dictionary:
	var sid: String = get_season_id()
	var pid: String = get_time_period_id()
	var base_temp: float = 18.0
	var base_rh: float = 83.0
	var base_co2: float = 820.0
	match sid:
		"summer":
			base_temp = 24.5
			base_rh = 76.0
		"winter":
			base_temp = 13.5
			base_rh = 80.0
		"autumn":
			base_temp = 17.5
			base_rh = 84.0
	if pid == "night":
		base_temp -= 1.8
		base_rh += 2.0
	elif pid == "peak":
		base_temp += 0.8

	var cap: int = get_active_rack_count()
	for i in range(mini(cap, racks.size())):
		var r: Dictionary = racks[i]
		if String(r.get("mushroom_id", "")) == "":
			continue
		var sub_id: String = String(r.get("substrate_id", "wheat_straw"))
		var sub_sim: Dictionary = GameData.substrate_by_id.get(sub_id, {}).get("sim", {})
		# İlk odadaki iki rafın toplam etkisini büyük odanın kapasitesine yay.
		base_temp += float(sub_sim.get("overheat_c_bonus", 0.0)) * 0.9 / maxf(1,cap)

	# Termostat soğuk odada çalışmaz. İki makine birbirini aşırı soğutmaz.
	for cooler in ["evaporative_pet_panel","commercial_split_chiller"]:
		if not is_equipment_active(cooler) or base_temp <= 18.5: continue
		var power := absf(float(GameData.equipment_by_id[cooler].sim.cooling_delta_c))
		var cooling := minf(power,base_temp - 18.5)
		base_temp -= cooling
		if cooler == "evaporative_pet_panel": base_rh += 5.5 * cooling / power
	if is_equipment_active("diy_ultrasonic_humidifier"):
		base_rh += 6.5
	if is_equipment_active("hepa_fresh_air_fan"):
		base_co2 = minf(base_co2, 650.0)
	var can_lv: int = int(team_state.get("can", {}).get("level", 1))
	var can_room: String = partner_room("can")
	if can_room == "ev_odasi" or can_room == "fruiting_room":
		base_temp = lerpf(base_temp, 18.5, minf(0.45, 0.12 * can_lv))
		base_rh = lerpf(base_rh, 86.0, minf(0.40, 0.10 * can_lv))

	base_temp += float(climate_temp_trim) * 2.0
	base_rh += float(climate_rh_trim) * 4.5
	if fresh_air_timer > 0.0:
		base_co2 = minf(base_co2, 620.0)
		if base_rh > 90.0:
			base_rh -= 3.5

	base_temp = clampf(base_temp, 6.0, 36.0)
	base_rh = clampf(base_rh, 55.0, 100.0)
	return {"temp_c": base_temp, "rh_pct": base_rh, "co2_ppm": base_co2}

func adjust_room_temp(delta_step: int) -> void:
	var nxt: int = clampi(climate_temp_trim + delta_step, -3, 3)
	if nxt == climate_temp_trim:
		return
	climate_temp_trim = nxt
	EventBus.climate_adjusted.emit(climate_temp_trim, climate_rh_trim, fresh_air_timer)
	_emit_climate_mood_now()
	PlatformService.trigger_light_haptic(10)
	save_game()

func adjust_room_rh(delta_step: int) -> void:
	var nxt: int = clampi(climate_rh_trim + delta_step, -3, 3)
	if nxt == climate_rh_trim:
		return
	climate_rh_trim = nxt
	EventBus.climate_adjusted.emit(climate_temp_trim, climate_rh_trim, fresh_air_timer)
	_emit_climate_mood_now()
	PlatformService.trigger_light_haptic(10)
	save_game()

func trigger_fresh_air() -> void:
	fresh_air_timer = 14.0
	EventBus.climate_adjusted.emit(climate_temp_trim, climate_rh_trim, fresh_air_timer)
	_emit_climate_mood_now()
	EventBus.toast_requested.emit("Oda havalandırıldı; taze hava içeri doldu!", "info")
	PlatformService.trigger_light_haptic(12)

func _emit_climate_mood_now() -> void:
	var clim: Dictionary = get_current_room_climate()
	var mood: Dictionary = SimTranslator.evaluate_room_comfort(
		float(clim.get("temp_c", 18.5)),
		float(clim.get("rh_pct", 85.0)),
		float(clim.get("co2_ppm", 780.0))
	)
	_last_mood_id = String(mood.get("id", "cozy"))
	EventBus.climate_mood_changed.emit(_last_mood_id, String(mood.get("badge", "")), int(mood.get("severity", 0)))

func has_existing_save() -> bool:
	return FileAccess.file_exists(SAVE_PATH)

func mark_intro_seen() -> void:
	intro_seen = true
	intro_checkpoint = 0
	intro_version = INTRO_VERSION
	save_game()

func _process(delta: float) -> void:
	if not simulation_active:
		return
	_autosave_elapsed += delta
	if _autosave_elapsed >= AUTOSAVE_SECONDS:
		save_game()
	if adeks.visiting or lesson_paused or game_speed <= 0.0 or ledger.closed():
		return
	var dt: float = delta * game_speed
	# Keep the street lighting stable while Sude travels.
	var clock_dt := dt if partner_is_inside("sude") else delta * 0.1
	day_progress += clock_dt * (100.0 / SECONDS_PER_GAME_DAY)
	if day_progress >= 100.0:
		day_progress = 0.0
		_advance_day()
		if ledger.closed():
			return

	var cur_period: String = get_time_period_id()
	if cur_period != _last_period:
		_last_period = cur_period
		EventBus.time_period_changed.emit(cur_period, get_time_period_name_tr())

	EventBus.day_progressed.emit(day, get_season_id(), day_progress / 100.0)
	_step_racks(dt)
	_step_worker_automation(dt)
	_step_automation(dt)
	_tick_crisis_spawner(dt)

func get_active_climate_hint_tr() -> String:
	var has_inc: bool = false
	var has_fruit: bool = false
	var has_ready_open: bool = false
	var cap: int = get_active_rack_count()
	for i in range(mini(cap, racks.size())):
		var r: Dictionary = racks[i]
		if String(r.get("mushroom_id", "")) == "":
			continue
		var st_id: String = String(SimTranslator.get_rack_stage(r).get("id", "empty"))
		if st_id == "compost" or st_id == "incubation":
			has_inc = true
		elif st_id == "ready_to_fruit":
			has_ready_open = true
		elif st_id == "fruiting":
			has_fruit = true
	if has_ready_open:
		return "Kuluçkayı bitiren raf var! Rafa tıklayıp 'Şokla / Poşeti Çiz' ile pin oluşumunu başlat."
	if has_inc and has_fruit:
		return "Odada hem kuluçka hem pin ve şapka gelişimi var: orta serinlik ve dengeli nem en güvenli aralıktır."
	if has_fruit:
		return "Pin ve şapka gelişimi evresinde sıcaklık, nem ve taze hava ne az ne çok olmalı — fazlası küf getirir!"
	if has_inc:
		return "Kuluçka evresindeki raflar ılık ve sakin oda sever; gereksiz yüksek nem verme."
	return "Sıcaklık ve nem ne az ne çok olmalı — orta yeşil bantta kalite artar, küf uzak durur."

func _step_racks(dt: float) -> void:
	if fresh_air_timer > 0.0:
		fresh_air_timer = maxf(0.0, fresh_air_timer - dt)
	var cap: int = get_active_rack_count()
	var lc_mult: float = 1.45 if is_equipment_active("liquid_culture_stirrer") else 1.0
	var hum_mult: float = 1.10 if is_equipment_active("diy_ultrasonic_humidifier") else 1.0
	var can_lv: int = int(team_state.get("can", {}).get("level", 1))
	var can_room: String = partner_room("can")
	var can_bonus: float = 1.0 + (0.12 if (can_room == "fruiting_room" or can_room == "incubation_room") else 0.06) * float(can_lv)
	var doga_lv: int = int(team_state.get("doga", {}).get("level", 1))
	var doga_room: String = partner_room("doga")
	var doga_in_grow: bool = (doga_room == "fruiting_room" or doga_room == "incubation_room")
	var doga_growth_mult: float = 1.0 + (0.15 if doga_in_grow else 0.05) * float(doga_lv)
	var inc_worker_mult: float = 1.20 if (_is_worker_auto("lab_technician") or _is_worker_auto("compost_master")) else 1.0
	var koyici_mult: float = 1.15 if unlocked_districts.has("koyici") else 1.0
	var clim: Dictionary = get_current_room_climate()
	var room_temp: float = float(clim.get("temp_c", 18.5))
	var room_rh: float = float(clim.get("rh_pct", 85.0))
	var room_co2: float = float(clim.get("co2_ppm", 780.0))
	var mood: Dictionary = SimTranslator.evaluate_room_comfort(room_temp, room_rh, room_co2)
	var mood_id: String = String(mood.get("id", "cozy"))
	if mood_id != _last_mood_id:
		_last_mood_id = mood_id
		EventBus.climate_mood_changed.emit(mood_id, String(mood.get("badge", "")), int(mood.get("severity", 0)))

	for i in range(mini(cap, racks.size())):
		var r: Dictionary = racks[i]
		if r["mushroom_id"] == "" or r["mold_id"] != "":
			continue
		var m_def: Dictionary = GameData.mushroom_by_id.get(r["mushroom_id"], {})
		var m_sim: Dictionary = m_def.get("sim", {})
		var inc_days: float = float(m_sim.get("incubation_days", 2.5))
		var fruit_days: float = float(m_sim.get("fruiting_days", 1.5))
		var cur_prog: float = float(r.get("progress", 0.0))
		var opened: bool = bool(r.get("fruiting_opened", false))
		var st_info: Dictionary = SimTranslator.get_growth_stage(cur_prog, opened)
		var st_id: String = String(st_info.get("id", "compost"))

		# Kuluçka bittiğinde oyuncu poşeti çizip şoklayana kadar (ready_to_fruit) bekler
		if st_id == "ready_to_fruit" or st_id == "harvest_ready":
			r["stage"] = st_id
			continue

		# Evre ve türe özgü Goldilocks ("ne az ne çok") sıcaklık, nem ve hava dengesi
		var opt_t := Vector2(15.0, 22.0)
		var opt_rh := Vector2(80.0, 92.0)
		var max_co2: float = float(m_sim.get("max_co2_ppm", 1000.0))
		if not opened:
			var inc_arr: Array = m_sim.get("incubation_temp_c", [19, 25])
			if inc_arr.size() >= 2:
				opt_t = Vector2(float(inc_arr[0]), float(inc_arr[1]))
			else:
				opt_t = Vector2(19.0, 25.0)
			opt_rh = Vector2(70.0, 88.0)
			max_co2 = 2200.0
		else:
			var t_arr: Array = m_sim.get("temp_c", [14, 21])
			if t_arr.size() >= 2:
				opt_t = Vector2(float(t_arr[0]), float(t_arr[1]))
			var rh_arr: Array = m_sim.get("rh_pct", [82, 92])
			if rh_arr.size() >= 2:
				opt_rh = Vector2(float(rh_arr[0]), float(rh_arr[1]))

		var rack_mood: Dictionary = SimTranslator.evaluate_room_comfort(room_temp, room_rh, room_co2, opt_t, max_co2, opt_rh)
		var climate_mult: float = float(rack_mood.get("growth_mult", 1.0))
		var q_delta: float = float(rack_mood.get("quality_delta", 0.0))

		# İklim Zorluk Eğrisi: Sv.1-2 veya Yaprak İstiridye geniş toleranslıdır;
		# Sv.3+ ve ileri türlerde iklim sapması büyüme & kaliteyi ciddi etkiler!
		var is_easy_species: bool = r["mushroom_id"] == "oyster"
		if facility_level <= 2 or is_easy_species:
			var t_pad: float = 5.5
			var rh_pad: float = 16.0
			var soft_ok: bool = (room_temp >= opt_t.x - t_pad and room_temp <= opt_t.y + t_pad) and (room_rh >= opt_rh.x - rh_pad and room_rh <= opt_rh.y + rh_pad)
			if soft_ok:
				climate_mult = maxf(climate_mult, 0.96)
				q_delta = maxf(q_delta, 0.0)
			else:
				climate_mult = maxf(climate_mult, 0.78)
				q_delta = maxf(q_delta * 0.4, -0.04)
		elif facility_level >= 3:
			var t_tight: float = 2.2
			var rh_tight: float = 7.0
			var tight_bad: bool = (room_temp < opt_t.x - t_tight or room_temp > opt_t.y + t_tight) or (room_rh < opt_rh.x - rh_tight or room_rh > opt_rh.y + rh_tight)
			if tight_bad:
				var doga_stab: float = minf(0.75, 0.15 * float(doga_lv)) if doga_in_grow else 0.0
				climate_mult = minf(climate_mult, lerpf(0.55, 0.92, doga_stab))
				q_delta = minf(q_delta, lerpf(-0.22, -0.05, doga_stab))

		r["quality"] = clampf(float(r.get("quality", 1.0)) + q_delta * (dt / 10.0), 0.55, 1.25)

		var prev_p: float = cur_prog
		var prev_stage: String = String(r.get("stage", st_id))
		var speed_mult: float = lc_mult * hum_mult * can_bonus * doga_growth_mult * climate_mult * koyici_mult
		if not opened:
			speed_mult *= inc_worker_mult
		if opened and facility_level == 1 and guide_step < 5 and i == 0:
			# İlk Hasat Rehber Desteği: Şoklamadan ~8-10 sn sonra hasat hazır olsun
			speed_mult *= 3.0
		var next_p: float = cur_prog
		if not opened:
			if inc_days <= 0.01:
				next_p = 55.0
			else:
				var inc_sec: float = maxf(6.0, inc_days * GROWTH_INCUBATION_SEC_PER_DAY)
				next_p = minf(55.0, cur_prog + (55.0 / inc_sec) * dt * speed_mult)
		else:
			var fruit_sec: float = maxf(6.0, fruit_days * GROWTH_FRUITING_SEC_PER_DAY)
			next_p = minf(100.0, cur_prog + (45.0 / fruit_sec) * dt * speed_mult)

		r["progress"] = next_p
		var next_stage: String = String(SimTranslator.get_growth_stage(next_p, opened).get("id", "compost"))
		r["stage"] = next_stage
		if next_stage == "ready_to_fruit" and prev_stage != "ready_to_fruit" and not rack_step_active("shock"):
			EventBus.toast_requested.emit("Raf %d hazır. Poşeti çizmek için Şokla’ya dokun." % int(r["id"]), "info")
		if int(r["progress"]) != int(prev_p) or next_stage != prev_stage:
			EventBus.rack_state_updated.emit(r["id"])

# Minimum extra space to fit one of the ripe, healthy racks.
func harvest_space_needed() -> float:
	var smallest := INF
	for i in get_active_rack_count():
		var r: Dictionary = racks[i]
		if r.mushroom_id != "" and r.mold_id == "" and r.progress >= 100.0:
			smallest = minf(smallest,harvest_amount(r))
	if is_inf(smallest): return 0.0
	return maxf(0.0,snappedf(smallest+supplies.used()-supplies.capacity(),0.1))

func harvest_worker_status() -> String:
	if ledger.closed(): return "Kasayı aç"
	if game_speed<=0 or lesson_paused: return "Oyun durdu"
	var issue := false
	var blocked := false
	var needs_open := false
	var growing := false
	for i in get_active_rack_count():
		var r: Dictionary = racks[i]
		if r.mold_id!="":
			issue = true
		elif r.mushroom_id=="": continue
		elif r.progress>=100.0:
			if supplies.used()+harvest_amount(r)<=supplies.capacity()+0.001:
				return "Hasada %d sn" % maxi(1,ceili((12.0-_worker_auto_timer)/game_speed))
			blocked = true
		elif r.progress>=55.0 and not r.fruiting_opened: needs_open = true
		else: growing = true
	if blocked: return "Depoda yer aç"
	var target := stocking_target()
	if target>=0: return "Raf %d doluyor" % (target+1)
	if rack_step_active("inoculate") and not growing and not needs_open and not issue:
		return "Poşet bekliyor" if not auto_buy_bags else "Bakiyeyi kontrol et"
	if needs_open: return "Poşet açılacak" if rack_step_active("shock") else "Rafı şokla"
	if issue: return "Karantinaya bak"
	if growing: return "Ürün büyüyor"
	if rack_step_active("inoculate"): return "Ekim bekliyor"
	return "Boş rafa ek"

func stocking_target() -> int:
	if not is_worker_hired("harvest_worker") or not rack_step_active("inoculate"): return -1
	if supplies.used()>=supplies.capacity(): return -1
	var cap := get_active_rack_count()
	for offset in cap:
		var idx := (_stock_cursor+offset)%cap
		var rack: Dictionary = racks[idx]
		if rack.mushroom_id!="" or rack.mold_id!="": continue
		if can_auto_sow(get_rack_auto_seed(idx+1)): return idx
	return -1

func _stock_shelves(dt: float) -> void:
	_stock_timer += dt
	var interval := 0.7 if is_worker_hired("lab_technician") else 1.5
	if _stock_timer<interval: return
	_stock_timer = 0.0
	var idx := stocking_target()
	if idx<0: return
	if inoculate_rack(idx+1,get_rack_auto_seed(idx+1),false):
		_stock_cursor = (idx+1)%get_active_rack_count()

func _step_worker_automation(dt: float) -> void:
	if hired_workers.is_empty() and not story.can_delegate():
		return
	if is_worker_hired("harvest_worker"): _stock_shelves(dt)
	_worker_auto_timer += dt
	if _worker_auto_timer < 12.0:
		return
	_worker_auto_timer = 0.0

	# 1. Kompost & Poşetleme Ustası -> otomatik kendi poşeti hazırlar
	if _is_worker_auto("compost_master") and is_room_unlocked("compost_room"):
		var target := worker_batch_target()
		if target!="":
			var blend := supplies.draft(target)
			var q := batch_quote(0,target,[],"",blend)
			if worker_can_make(q): produce_own_compost_batch(0,q,target,[],"",blend,true)

	var cap: int = mini(get_active_rack_count(), racks.size())
	# 2. Hasat İşçisi -> olgunlaşan TÜM rafları toplu hasat eder
	if _is_worker_auto("harvest_worker"):
		var collected := 0.0
		for i in range(cap):
			var r: Dictionary = racks[i]
			if String(r.get("mushroom_id", "")) != "" and String(r.get("mold_id", "")) == "" and (float(r.get("progress", 0.0)) >= 99.95 or String(r.get("stage", "")) == "harvest_ready"):
				collected += harvest_rack(i + 1,true,1.0,true)
		if collected>0:
			EventBus.worker_harvested.emit(collected)

	# 3. Kuluçka & İklim Bakıcısı -> kuluçkası biten TÜM rafları otomatik şoklar
	if _is_worker_auto("incubation_keeper"):
		for i in range(cap):
			var r: Dictionary = racks[i]
			if String(r.get("stage", "")) == "ready_to_fruit" and String(r.get("mold_id", "")) == "":
				open_rack_for_fruiting(i + 1, false)

	# 4. Lab Aşılama Teknisyeni -> boş TÜM rafları raf bazlı hedef mantarla toplu steril aşılar
	if _is_worker_auto("lab_technician") and not is_worker_hired("harvest_worker"):
		for i in range(cap):
			var r: Dictionary = racks[i]
			if String(r.get("mushroom_id", "")) == "" and String(r.get("mold_id", "")) == "":
				var mid := get_rack_auto_seed(i+1)
				if can_auto_sow(mid): inoculate_rack(i+1,mid,false)

	if _is_worker_auto("packaging_clerk") and supplies.wipes>0:
		for index in supplies.packaging.size():
			var n := mini(int(supplies.packaging[index]),ceili(storehouse.packable_kg()))
			if n>0 and storehouse.pack_fresh(index,n)>0:
				AudioManager.play_sfx("pack")
				break

	# Oyuncu teklif seçerken Sude veya Mehmet aynı stoğu yola çıkarmasın.
	if modal_open: return
	story.arrange_deal()
	if auto_sales and is_worker_hired("sales_helper") and mehmet_trip.is_empty():
		start_auto_sale()

func toggle_auto_sales() -> void:
	if not is_worker_hired("sales_helper"): return
	auto_sales = not auto_sales
	EventBus.market_updated.emit()
	save_game()

func auto_destination() -> int:
	return int(mehmet_trip.get("shop",-1)) if not mehmet_trip.get("returning",false) else -1

func auto_sales_status() -> String:
	if not mehmet_trip.is_empty():
		if mehmet_trip.returning: return "Atölyeye dönüyor."
		var shop := _sales_shop(int(mehmet_trip.shop))
		return ("%s  •  %.1f kg" % [shop.get("shop","Teslimat"),mehmet_trip.kg]).replace(".",",")
	if not auto_sales: return "Yeni satışlar kapalı."
	if supplies.used() < 1.99: return "Depoda 2 kg bekliyor."
	return "Hazırlanıyor."

func _auto_shop(exclude := -1) -> int:
	var choices: Array[int] = []
	for node in GameData.besiktas_db.besiktas_street_network.nodes:
		var id := int(node.id)
		if id == exclude or id == 18 or id in _sude_stop_ids: continue
		if node.has("shop") and story.can_trade(id): choices.append(id)
	if choices.is_empty(): return -1
	# Rotate customers independently of Sude's three-stop tour.
	return choices[(choices.find(last_auto_shop)+1)%choices.size()]

func start_auto_sale() -> bool:
	if not auto_sales or not is_worker_hired("sales_helper") or not mehmet_trip.is_empty(): return false
	if not sales_ready() or supplies.used() < 1.99 or ledger.closed(): return false
	if not partner_is_inside("sude") and not sude_tour_active: return false
	var shop := _auto_shop()
	if shop < 0: return false
	var district := get_best_direct_district()
	var gross := 0
	var kg := 0.0
	var cargo := {}
	for mid in inventory_kg:
		var qty := floori((float(inventory_kg[mid])-reserved_for_shop(mid))*5.0+0.001)/10.0
		if qty <= 0: continue
		cargo[mid] = qty
		kg += qty
		gross += roundi(qty*get_mushroom_unit_price(mid,"b2b",district)*AUTO_RATE)
	if gross <= 0: return false
	for mid in cargo:
		storehouse.take(mid,cargo[mid])
	last_auto_shop = shop
	mehmet_trip = {"shop":shop,"kg":snappedf(kg,0.1),"gross":gross,"returning":false,"elapsed":0.0}
	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	save_game()
	return true

func finish_auto_leg(node_id: int) -> void:
	if mehmet_trip.is_empty(): return
	if mehmet_trip.returning:
		if node_id != 0: return
		mehmet_trip = {}
	else:
		if node_id != auto_destination(): return
		var gross := int(mehmet_trip.gross)
		mehmet_trip.returning = true
		mehmet_trip.elapsed = 0.0
		mehmet_trip.gross = 0
		var net := receive_sale(gross)
		story.credit(node_id)
		EventBus.cash_changed.emit(cash,net,Vector2.ZERO)
	EventBus.market_updated.emit()
	save_game()

func worker_batch_target() -> String:
	var first := ""
	var visited := {}
	for i in get_active_rack_count():
		var mid := get_rack_auto_seed(i+1)
		if visited.has(mid) or available_bags(mid)>=4: continue
		visited[mid]=true
		if first=="": first=mid
		if worker_can_make(batch_quote(0,mid,[],"",supplies.draft(mid))): return mid
	return first

func worker_can_make(q: Dictionary) -> bool:
	return not q.is_empty() and q.rent==0 and supplies.liners[q.liner]>=q.bags and cash>=q.cost

func can_auto_sow(mid: String) -> bool:
	if supplies.used()>=supplies.capacity(): return false
	return available_bags(mid)>0 or (auto_buy_bags and cash>=get_bag_cost_tl(base_for(mid)))

func rack_step_active(step: String) -> bool:
	var job: String = RACK_STEPS[step]
	return _is_worker_auto(job) if is_worker_hired(job) else bool(auto_settings[step])

func cycle_count() -> int:
	var total := 0
	for step in RACK_STEPS:
		if rack_step_active(step): total+=1
	return total

func set_rack_cycle(on: bool) -> void:
	if hired_workers.is_empty(): return
	for step in RACK_STEPS:
		var job: String=RACK_STEPS[step]
		auto_settings[step]=on and not is_worker_hired(job)
	if cycle_count()==3: progression.record("lines")
	EventBus.auto_settings_changed.emit(auto_settings.duplicate())
	EventBus.team_updated.emit()
	save_game()

func toggle_bag_supply() -> void:
	auto_buy_bags=not auto_buy_bags
	EventBus.auto_settings_changed.emit(auto_settings.duplicate())
	save_game()

func rack_cycle_status() -> String:
	if supplies.used()>=supplies.capacity(): return "Depo dolu. Satış yap veya depoyu büyüt."
	var waiting := ""
	var sick := 0
	var early := 0
	var ready := 0
	var growing := 0
	for i in get_active_rack_count():
		var r: Dictionary=racks[i]
		if r.mold_id!="": sick+=1
		elif r.mushroom_id=="":
			var mid := get_rack_auto_seed(i+1)
			if not can_auto_sow(mid) and waiting=="": waiting=GameData.mushroom_by_id[mid].ui.name
		elif r.stage=="ready_to_fruit": ready+=1
		elif not r.fruiting_opened: early+=1
		elif r.progress>=99.95 and harvest_amount(r)+supplies.used()>supplies.capacity()+0.001:
			return "Hasat depoya sığmıyor. Depoyu aç."
		else: growing+=1
	if sick>0: return "%d sorunlu rafı incele." % sick
	if ready>0 and not rack_step_active("shock"): return "%d raf şoklama bekliyor." % ready
	if waiting!="" and rack_step_active("inoculate"):
		return waiting+(" için para eksik." if auto_buy_bags else " poşeti bekleniyor.")
	return "Kuluçka %d   •   Şok bekleyen %d   •   Üretim %d" % [early,ready,growing]

func automation_loss_factor() -> float:
	return 1.0-0.15*clampi(int(team_state.can.level)-1,0,4)

func disease_factor() -> float:
	return maxf(0.2,1.0-(0.25 if partner_room("dogac")=="spawn_lab_room" else 0.15)*clampi(int(team_state.dogac.level),1,5))

func _is_worker_auto(wid: String) -> bool:
	return is_worker_hired(wid)

const MASTERY_TITLES := ["Çırak", "Kalfa", "Deneyimli", "Uzman", "Usta"]

func get_mushroom_mastery_info(mid: String) -> Dictionary:
	var xp: int = int(mushroom_mastery.get(mid, 0))
	var diff := "Orta"
	var safe_lv: int = 3
	var thresholds: Array[int] = [0, 35, 85, 160, 260]
	var xp_per_harvest: int = 16
	match mid:
		"oyster":
			diff = "Kolay"
			safe_lv = 2
			thresholds = [0, 20, 45, 80, 120]
			xp_per_harvest = 20
		"pink_yellow_oyster":
			diff = "Orta"
			safe_lv = 3
			thresholds = [0, 35, 85, 160, 260]
			xp_per_harvest = 16
		"king_oyster", "shiitake", "lions_mane":
			diff = "Zor"
			safe_lv = 4
			thresholds = [0, 60, 150, 280, 440]
			xp_per_harvest = 14
		"chestnut_button", "reishi", "maitake", "cordyceps", "truffle_isolate":
			diff = "Usta"
			safe_lv = 4
			thresholds = [0, 90, 220, 420, 680]
			xp_per_harvest = 12

	var lv: int = 1
	for i in range(thresholds.size() - 1, -1, -1):
		if xp >= thresholds[i]:
			lv = i + 1
			break
	var cur_base: int = thresholds[lv - 1]
	var next_xp: int = thresholds[lv] if lv < thresholds.size() else thresholds[thresholds.size() - 1]
	var prog_pct: float = 100.0 if lv >= 5 else clampf(float(xp - cur_base) / maxf(1.0, float(next_xp - cur_base)) * 100.0, 0.0, 100.0)
	return {
		"level": lv,
		"title": MASTERY_TITLES[clampi(lv - 1, 0, MASTERY_TITLES.size() - 1)],
		"xp": xp,
		"next_xp": next_xp,
		"progress_pct": prog_pct,
		"safe_auto_lv": safe_lv,
		"auto_safe": lv >= safe_lv,
		"difficulty": diff,
		"xp_per_harvest": xp_per_harvest
	}

func _add_mushroom_mastery_xp(mid: String, gain: int) -> void:
	if mid == "" or gain <= 0:
		return
	var dogac_mult: float = 1.30
	if partner_room("dogac") == "spawn_lab_room":
		var dogac_lv: int = int(team_state.get("dogac", {}).get("level", 1))
		dogac_mult = 1.30 + 0.05 * float(maxi(0, dogac_lv - 1))
	var final_gain: int = maxi(1, int(round(float(gain) * dogac_mult)))
	var prev_lv: int = int(get_mushroom_mastery_info(mid).get("level", 1))
	mushroom_mastery[mid] = int(mushroom_mastery.get(mid, 0)) + final_gain
	var new_info: Dictionary = get_mushroom_mastery_info(mid)
	var new_lv: int = int(new_info.get("level", 1))
	if new_lv > prev_lv:
		var m_name: String = String(GameData.mushroom_by_id.get(mid, {}).get("ui", {}).get("name", mid))
		var safe_note: String = " • Otomasyon artık güvenli!" if bool(new_info.get("auto_safe", false)) else ""
		EventBus.toast_requested.emit(m_name + " ustalığı Sv." + str(new_lv) + " (" + String(new_info.get("title", "")) + ")!" + safe_note, "success")
	EventBus.mastery_updated.emit(mid, new_lv)

func toggle_auto_setting(key: String) -> bool:
	if not auto_settings.has(key):
		return false
	auto_settings[key] = not bool(auto_settings[key])
	if key == "climate" and auto_settings[key]: _balance_room()
	if cycle_count()==3: progression.record("lines")
	EventBus.auto_settings_changed.emit(auto_settings.duplicate())
	save_game()
	return bool(auto_settings[key])

func get_rack_auto_seed(rack_id: int) -> String:
	var idx: int = rack_id - 1
	if idx >= 0 and idx < racks.size():
		var a_seed: String = String(racks[idx].get("auto_seed", ""))
		if a_seed != "" and is_mushroom_unlocked(a_seed):
			return a_seed
	if selected_seed != "" and is_mushroom_unlocked(selected_seed):
		return selected_seed
	return "oyster"

func set_rack_auto_seed(rack_id: int, mid: String) -> bool:
	if rack_id < 1 or rack_id > get_active_rack_count() or rack_id > racks.size(): return false
	if mid != "" and (not GameData.mushroom_by_id.has(mid) or not is_mushroom_unlocked(mid)): return false
	# Boş seçim genel türü izler. Büyüyen ürün ve poşet stoku değişmez.
	racks[rack_id - 1]["auto_seed"] = mid
	progression.record("auto_type")
	EventBus.auto_settings_changed.emit(auto_settings.duplicate())
	save_game()
	return true

func _step_automation(dt: float) -> void:
	var any_on: bool = false
	for v in auto_settings.values():
		if bool(v):
			any_on = true
			break
	if not any_on:
		return
	_auto_step_timer += dt
	if _auto_step_timer < 3.5:
		return
	_auto_step_timer = 0.0

	var cap: int = mini(get_active_rack_count(), racks.size())
	if cap <= 0:
		return
	var has_lab_worker: bool = _is_worker_auto("lab_technician") or _is_worker_auto("compost_master")
	var has_inc_worker: bool = _is_worker_auto("incubation_keeper")
	var has_harvest_worker: bool = _is_worker_auto("harvest_worker")
	var dogac_risk_mult := 0.5*disease_factor()
	var lab_risk_mult: float = 0.5 if has_lab_worker else 1.0
	var start_cursor: int = _auto_rack_cursor % cap

	# 1. Oto Aşıla (işçi varsa tüm boş raflar, yoksa round-robin 2 raf)
	if bool(auto_settings.get("inoculate", false)) and not is_worker_hired("lab_technician") and not has_harvest_worker:
		var max_inoc: int = cap if has_lab_worker else 2
		var done_inoc: int = 0
		for step in range(cap):
			var i: int = (start_cursor + step) % cap
			var r: Dictionary = racks[i]
			if String(r.get("mushroom_id", "")) == "" and String(r.get("mold_id", "")) == "":
				var target_seed: String = get_rack_auto_seed(i + 1)
				var t_safe: bool = bool(get_mushroom_mastery_info(target_seed).get("auto_safe", false))
				if can_auto_sow(target_seed):
					if inoculate_rack(i + 1, target_seed, false):
						done_inoc += 1
						if not t_safe:
							var roll: float = _rng.randf()
							var m_name: String = String(GameData.mushroom_by_id.get(target_seed, {}).get("ui", {}).get("name", target_seed))
							var mold_chance: float = 0.20 * lab_risk_mult * dogac_risk_mult
							var dmg_chance: float = mold_chance + 0.35 * lab_risk_mult * automation_loss_factor()
							if roll < mold_chance:
								r["mold_id"] = "trichoderma_green_mold"
								EventBus.rack_state_updated.emit(i + 1)
								EventBus.toast_requested.emit("Düşük ustalık! Otomatik aşılamada " + m_name + " poşeti küflendi!", "warning")
							elif roll < dmg_chance:
								r["quality"] = 0.65
								EventBus.toast_requested.emit("Düşük ustalık! Otomatik aşılamada " + m_name + " poşeti zarar gördü!", "warning")
					if done_inoc >= max_inoc:
						break
				else:
					continue

	# 2. Oto Şokla (işçi varsa tüm hazır raflar, yoksa round-robin 2 raf)
	if bool(auto_settings.get("shock", false)) and not is_worker_hired("incubation_keeper"):
		var max_shock: int = cap if (has_inc_worker or has_lab_worker) else 2
		var done_shock: int = 0
		var tear_chance: float = 0.15 if (has_inc_worker or has_lab_worker) else 0.30
		for step in range(cap):
			var i: int = (start_cursor + step) % cap
			var r: Dictionary = racks[i]
			if String(r.get("stage", "")) == "ready_to_fruit" and String(r.get("mold_id", "")) == "":
				var mid: String = String(r.get("mushroom_id", "oyster"))
				var safe: bool = bool(get_mushroom_mastery_info(mid).get("auto_safe", false))
				if open_rack_for_fruiting(i + 1, false):
					done_shock += 1
					if not safe and _rng.randf() < tear_chance*automation_loss_factor():
						r["quality"] = maxf(0.55, float(r.get("quality", 1.0)) - 0.30)
						EventBus.toast_requested.emit("Düşük ustalık! Otomatik şoklamada poşet yırtıldı, verim düştü!", "warning")
					if done_shock >= max_shock:
						break

	# 3. Oto Hasat (Hasat İşçisi varsa tüm olgun raflar toplu, yoksa round-robin 2 raf)
	if bool(auto_settings.get("harvest", false)) and not is_worker_hired("harvest_worker"):
		var max_harv: int = cap if has_harvest_worker else 2
		var done_harv: int = 0
		for step in range(cap):
			var i: int = (start_cursor + step) % cap
			var r: Dictionary = racks[i]
			if String(r.get("mushroom_id", "")) != "" and String(r.get("mold_id", "")) == "" and (float(r.get("progress", 0.0)) >= 99.95 or String(r.get("stage", "")) == "harvest_ready"):
				var mid: String = String(r.get("mushroom_id", "oyster"))
				var safe: bool = bool(get_mushroom_mastery_info(mid).get("auto_safe", false))
				if not safe:
					var loss := (0.12 if has_harvest_worker else 0.35)*automation_loss_factor()
					if harvest_rack(i+1,false,1.0-loss,true)<=0: continue
					var pct_txt := "-%%%d" % roundi(loss*100)
					EventBus.toast_requested.emit("Düşük ustalık! Otomatik hasatta şapkalar ezildi (" + pct_txt + " verim)!", "warning")
				else:
					harvest_rack(i + 1,false,1.0,true)
				done_harv += 1
				if done_harv >= max_harv:
					break

	_auto_rack_cursor = (start_cursor + 1) % cap

	if auto_settings.get("climate",false): _balance_room()

func _balance_room() -> void:
	# Tüm sağlıklı rafların hedefini birlikte değerlendir. Ayarı tek seferde
	# en yakın kademeye getir, iki komşu kademe arasında gidip gelme.
	var total := Vector2.ZERO
	var n := 0
	for i in mini(get_active_rack_count(),racks.size()):
		var r: Dictionary = racks[i]
		if r.mushroom_id == "" or r.mold_id != "": continue
		var sim: Dictionary = GameData.mushroom_by_id.get(r.mushroom_id,{}).get("sim",{})
		var t: Array = sim.get("temp_c",[15,21]) if r.fruiting_opened else sim.get("incubation_temp_c",[19,25])
		var h: Array = sim.get("rh_pct",[82,92])
		total += Vector2((t[0]+t[1])*0.5,(h[0]+h[1])*0.5)
		n += 1
	var target := total / n if n>0 else Vector2(19,85)
	var room := get_current_room_climate()
	var next_t := clampi(roundi(climate_temp_trim + (clampf(target.x,16,21)-room.temp_c)/2.0),-3,3)
	var next_h := clampi(roundi(climate_rh_trim + (clampf(target.y,83,89)-room.rh_pct)/4.5),-3,3)
	if climate_temp_trim == next_t and climate_rh_trim == next_h: return
	climate_temp_trim = next_t
	climate_rh_trim = next_h
	EventBus.climate_adjusted.emit(next_t,next_h,fresh_air_timer)
	_emit_climate_mood_now()

func set_game_speed(spd: float) -> void:
	game_speed = clampf(spd, 0.0, 3.0)
	EventBus.game_speed_changed.emit(game_speed)

func is_mushroom_unlocked(m_id: String) -> bool:
	match m_id:
		"oyster":
			return true
		"pink_yellow_oyster":
			return facility_level >= 2
		"white_button":
			return facility_level >= 3
		"king_oyster":
			return is_equipment_active("industrial_cooker_120l") and is_equipment_active("diy_still_air_box")
		"shiitake":
			return facility_level >= 3 and is_equipment_active("home_pressure_cooker_15l")
		"lions_mane":
			return facility_level >= 4 and is_equipment_active("liquid_culture_stirrer")
		"chestnut_button":
			return is_equipment_active("phase3_tunnel_and_cookout")
		"reishi":
			return is_equipment_active("autoclave_mixer_bagger") and is_equipment_active("hepa_h14_laminar_flow")
		"maitake":
			return is_equipment_active("iso_cleanroom_cordyceps_led") and is_equipment_active("commercial_split_chiller")
		"cordyceps":
			return is_equipment_active("autoclave_mixer_bagger") and is_equipment_active("iso_cleanroom_cordyceps_led")
		"truffle_isolate":
			return facility_level >= 6 and is_equipment_active("fed_batch_bioreactor_25d")
	return false

func get_mushroom_requirements(m_id: String) -> Dictionary:
	var req_lv: int = 1
	var eq_ids: Array[String] = []
	var sub_hint := "Altın Buğday Samanı"
	match m_id:
		"oyster":
			req_lv = 1
			sub_hint = "Hazır Kompost / Buğday Samanı"
		"pink_yellow_oyster":
			req_lv = 2
			sub_hint = "Pamuk Kapçığı & Saman"
		"white_button":
			req_lv = 3
			sub_hint = "Beyaz Şapka kompostu"
		"king_oyster":
			req_lv = 3
			eq_ids = ["industrial_cooker_120l", "diy_still_air_box"]
			sub_hint = "Kepekli Meşe Talaşı"
		"shiitake":
			req_lv = 3
			eq_ids = ["home_pressure_cooker_15l"]
			sub_hint = "Meşe & Kayın Talaşı"
		"lions_mane":
			req_lv = 4
			eq_ids = ["liquid_culture_stirrer"]
			sub_hint = "Şefin Altın Kompostu"
		"chestnut_button":
			req_lv = 5
			eq_ids = ["phase3_tunnel_and_cookout"]
			sub_hint = "Olgun Kompost & Torf Örtü"
		"reishi":
			req_lv = 4
			eq_ids = ["autoclave_mixer_bagger", "hepa_h14_laminar_flow"]
			sub_hint = "Şefin Altın Kompostu"
		"maitake":
			req_lv = 5
			eq_ids = ["iso_cleanroom_cordyceps_led", "commercial_split_chiller"]
			sub_hint = "Meşe & Şefin Altın Kompostu"
		"cordyceps":
			req_lv = 5
			eq_ids = ["autoclave_mixer_bagger", "iso_cleanroom_cordyceps_led"]
			sub_hint = "Esmer Pirinç Besiyeri"
		"truffle_isolate":
			req_lv = 6
			eq_ids = ["fed_batch_bioreactor_25d"]
			sub_hint = "Sıvı Biyoreaktör Besiyeri"

	var missing_cat := ""
	for eid in eq_ids:
		if not bool(is_equipment_active(eid)):
			var eq_d: Dictionary = GameData.equipment_by_id.get(eid, {})
			missing_cat = String(eq_d.get("category", "compost_steril"))
			break
	if missing_cat == "" and facility_level < req_lv:
		missing_cat = "compost_steril"

	return {
		"unlocked": is_mushroom_unlocked(m_id),
		"facility_lv": req_lv,
		"equipment_ids": eq_ids,
		"substrate_hint": sub_hint,
		"missing_category": missing_cat
	}

func base_allowed(mid: String, base: String) -> bool:
	var spec: Dictionary = GameData.substrate_by_id.get(base,{})
	if spec.is_empty() or spec.min_compost_lv>facility_level: return false
	var only: Array = spec.sim.get("only_for",[])
	return only.is_empty() or mid in only or (mid=="white_button" and "chestnut_button" in only)

func base_for(mid: String) -> String:
	return active_substrate if base_allowed(mid,active_substrate) else "wheat_straw"

func set_active_substrate(sub_id: String) -> void:
	if GameData.substrate_by_id.has(sub_id):
		active_substrate = sub_id
		var sub_name: String = String(GameData.substrate_by_id[sub_id].get("ui", {}).get("name", sub_id))
		EventBus.toast_requested.emit("Aktif kompost: " + sub_name, "info")
		save_game()

func available_bags(mid: String) -> int:
	return supplies.count(mid) + (ledger.move_bags if mid == "oyster" else 0)

func get_bag_cost_tl(sub_id: String = "") -> int:
	var sid: String = sub_id if sub_id != "" else active_substrate
	var sub_def: Dictionary = GameData.substrate_by_id.get(sid, {})
	var bag_cost: int = int(sub_def.get("sim", {}).get("cost_per_bag_tl", 58))
	if sub_def.get("offer_season",-1) == season_index: bag_cost -= 12
	if story.independent():
		bag_cost = roundi(bag_cost * 0.85)
	elif company_founded and story.state.supplier and not story.revealed():
		bag_cost = roundi(bag_cost * 0.90)
	if is_equipment_active("cold_lime_barrel"):
		bag_cost = int(round(bag_cost * 0.65))
	var doga_lv: int = int(team_state.get("doga", {}).get("level", 1))
	bag_cost = maxi(8, int(round(bag_cost * (1.0 - 0.03 * float(doga_lv - 1)))))
	return bag_cost

func inoculate_rack(rack_id: int, mushroom_id: String = "", manual: bool = true, credit: Dictionary = {}) -> bool:
	var idx: int = rack_id - 1
	if idx < 0 or idx >= get_active_rack_count():
		return false
	if racks[idx].mushroom_id != "":
		return false
	var m_id: String = mushroom_id if mushroom_id != "" else selected_seed
	if not is_mushroom_unlocked(m_id):
		EventBus.toast_requested.emit("Bu mantar kültürü henüz kilitli!", "warning")
		return false

	var using_own_bag := credit.is_empty() and supplies.count(m_id)>0
	var from_move := not using_own_bag and credit.is_empty() and m_id=="oyster" and ledger.move_bags>0
	var base := base_for(m_id)
	var start_quality := 1.0
	var spent_cost: int = 0
	var start_prog: float = 0.0
	if not credit.is_empty():
		if credit != ledger.bag_offer() or credit.rack != rack_id or m_id != "oyster":
			return false
		ledger.loan = credit.total
		ledger.met = true
		start_prog = 35.0
	elif from_move:
		ledger.move_bags -= 1
		base = "wheat_straw"
	elif using_own_bag:
		prepared_bags -= 1
		base = supplies.bags[m_id][0].base
		start_quality = supplies.take(m_id)
		start_prog = 0.0
	else:
		# Lv.1 (veya stok yokken): Hazır Aşılanmış Kompost Poşeti -> %35 kuluçka ilerlemesiyle başlar!
		spent_cost = get_bag_cost_tl(base)
		if cash < spent_cost:
			EventBus.toast_requested.emit("Hazır kompost poşeti için nakit yetersiz!", "warning")
			return false
		cash -= spent_cost
		start_prog = 35.0 if ready_bag_mode else 0.0

	if manual: selected_seed = m_id
	progression.discovered["m_"+m_id] = true
	progression.discovered["s_"+base] = true
	var start_stage: String = String(SimTranslator.get_growth_stage(start_prog, false).get("id", "compost"))
	racks[idx]["mushroom_id"] = m_id
	racks[idx]["substrate_id"] = base
	racks[idx]["progress"] = start_prog
	racks[idx]["fruiting_opened"] = false
	racks[idx]["stage"] = start_stage
	racks[idx]["quality"] = start_quality
	racks[idx]["own_compost"] = using_own_bag
	if not manual: progression.record("auto_sow")
	if rack_id == 2: progression.record("second")
	if get_active_rack_count() >= 4 and racks.slice(0,get_active_rack_count()).filter(func(slot): return slot.mushroom_id!="").size() >= 4:
		progression.record("four")
	racks[idx]["receipt"] = story.register_bag(using_own_bag,not credit.is_empty(),from_move)
	racks[idx]["mold_id"] = ""
	if spent_cost > 0:
		EventBus.cash_changed.emit(cash, -spent_cost, Vector2.ZERO)
	else:
		EventBus.inventory_changed.emit()
	EventBus.rack_state_updated.emit(rack_id)
	EventBus.rack_conditioned.emit(rack_id)
	if manual:
		_add_mushroom_mastery_xp(m_id, 4)
	if manual: PlatformService.trigger_light_haptic(15)
	if not credit.is_empty():
		save_game()
	return true

func open_rack_for_fruiting(rack_id: int, manual: bool = true) -> bool:
	var idx: int = rack_id - 1
	if idx < 0 or idx >= get_active_rack_count():
		return false
	var r: Dictionary = racks[idx]
	if String(r.get("mushroom_id", "")) == "" or String(r.get("mold_id", "")) != "":
		return false
	if bool(r.get("fruiting_opened", false)) or float(r.get("progress", 0.0)) < 55.0:
		return false
	r["fruiting_opened"] = true
	if not manual: progression.record("auto_open")
	progression.mark("opened")
	r["progress"] = maxf(56.0, float(r.get("progress", 55.0)))
	r["stage"] = "fruiting"
	EventBus.rack_state_updated.emit(rack_id)
	EventBus.rack_conditioned.emit(rack_id)
	if manual:
		_add_mushroom_mastery_xp(String(r.get("mushroom_id", "")), 4)
		EventBus.toast_requested.emit("Raf #%d açıldı. Büyüme başladı." % rack_id, "success")
		PlatformService.trigger_light_haptic(16)
	save_game()
	return true

func plant_rack(rack_id: int, mushroom_id: String = "") -> bool:
	return inoculate_rack(rack_id, mushroom_id)

func quarantine_rack(rack_id: int) -> void:
	var idx: int = rack_id - 1
	if idx < 0 or idx >= get_active_rack_count():
		return
	var r: Dictionary = racks[idx]
	if String(r.get("mold_id", "")) != "":
		var mid: String = String(r.get("mold_id", ""))
		if not active_crisis.is_empty():
			EventBus.crisis_card_triggered.emit(active_crisis)
			return
		# Older saves retained the affected rack but not its pending decision.
		if mid in RACK_CRISES and r.get("mushroom_id","") != "":
			for issue in GameData.crises_db.get("molds_pests_and_crises", []):
				if issue.id == mid:
					active_crisis = {"crisis":issue, "rack_id":rack_id}
					EventBus.lesson_action.emit("quarantine")
					EventBus.crisis_card_triggered.emit(active_crisis)
					return
		_clear_rack(idx)
		EventBus.rack_state_updated.emit(rack_id)
		EventBus.lesson_action.emit("quarantine")
		EventBus.toast_requested.emit("Raf #%d temizlendi." % rack_id, "success")
		save_game()
	elif String(r.get("mushroom_id", "")) == "":
		EventBus.toast_requested.emit("Raf #" + str(rack_id) + " boş ve steril. Yeni kompost aşılamaya hazır.", "info")
	else:
		var m_name: String = String(GameData.mushroom_by_id.get(r["mushroom_id"], {}).get("ui", {}).get("name", "Mantar"))
		var st: Dictionary = SimTranslator.get_rack_stage(r)
		EventBus.toast_requested.emit(m_name + " • " + String(st.get("name", "")) + ": " + String(st.get("hint", "")), "info")

func harvest_amount(r: Dictionary, quality_factor := 1.0) -> float:
	var m_id: String = r["mushroom_id"]
	var m_def: Dictionary = GameData.mushroom_by_id.get(m_id, {})
	var sub_id: String = String(r.get("substrate_id", active_substrate))
	var sub_def: Dictionary = GameData.substrate_by_id.get(sub_id, {})
	var base_kg: float = float(m_def.get("sim", {}).get("yield_kg", 3.0))
	var be_mult: float = float(sub_def.get("sim", {}).get("be_mult", 1.0))
	var doga_lv: int = int(team_state.get("doga", {}).get("level", 1))
	var doga_room: String = partner_room("doga")
	var doga_bonus: float = 1.0 + (0.15 if (doga_room == "fruiting_room" or doga_room == "incubation_room") else 0.05) * float(doga_lv)
	var harvest_worker_mult: float = 1.15 if _is_worker_auto("harvest_worker") else 1.0
	var qual_mult: float = clampf(float(r.get("quality", 1.0))*quality_factor, 0.50, 1.25)
	var own_mult: float = 1.15 if bool(r.get("own_compost", false)) else 1.0
	if bool(r.get("own_compost", false)) and bool(is_equipment_active("auto_bagger_machine")):
		own_mult *= 1.08
	var lab_mult: float = 1.12 if is_room_unlocked("spawn_lab_room") else 1.0
	if bool(is_equipment_active("ulpa_u15_filter")):
		lab_mult *= 1.15

	own_mult *= story.quality_factor(r)
	if shifts.get("doga",-1)==day: doga_bonus *= 1.10
	return snappedf(base_kg * be_mult * doga_bonus * harvest_worker_mult * qual_mult * own_mult * lab_mult, 0.1)

func harvest_rack(rack_id: int, manual: bool = true, quality_factor := 1.0, quiet := false) -> float:
	var idx: int = rack_id - 1
	if idx < 0 or idx >= get_active_rack_count():
		return 0.0
	var r: Dictionary = racks[idx]
	if r["mushroom_id"] == "" or float(r.get("progress", 0.0)) < 100.0 or String(r.get("mold_id", "")) != "":
		return 0.0
	var m_id: String = r.mushroom_id
	var m_def: Dictionary = GameData.mushroom_by_id.get(m_id,{})
	var qual_mult := float(r.get("quality",1.0))*quality_factor
	var total_kg := harvest_amount(r,quality_factor)
	if supplies.used()+total_kg>supplies.capacity()+0.001:
		if not quiet: EventBus.toast_requested.emit("Depoda yer yok. Ürün rafta kaldı. Depoyu büyüt veya satış yap.", "warning")
		return 0.0
	storehouse.add(m_id,total_kg)
	if quiet or not manual: progression.record("auto_harvest")
	progression.record("picked_"+m_id)
	if manual:
		var xp_gain: int = int(get_mushroom_mastery_info(m_id).get("xp_per_harvest", 16))
		_add_mushroom_mastery_xp(m_id, xp_gain)
	_clear_rack(idx)
	EventBus.rack_state_updated.emit(rack_id)
	first_harvest_done = true
	progression.discovered["m_"+m_id] = true
	progression.mark("harvest")
	EventBus.rack_harvested.emit(rack_id, m_id, total_kg)
	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	PlatformService.unlock_achievement("ACH_FIRST_FLUSH")
	if not quiet: PlatformService.trigger_light_haptic(25)
	var m_name: String = String(m_def.get("ui", {}).get("name", m_id))
	var q_note: String = " (Üstün Kalite!)" if qual_mult >= 1.10 else ""
	if not quiet: EventBus.toast_requested.emit(m_name + " flaş hasadı: +" + str(total_kg) + " kg!" + q_note, "success")
	save_game()
	return total_kg

func _get_eligible_crisis_pool(mood_id: String) -> Array[String]:
	var pool: Array[String] = ["false_alarm_metabolites", "false_alarm_fuzzy_feet", "trichoderma_green_mold", "cladobotryum_cobweb", "pseudomonas_blotch"]
	if mood_id == "too_humid":
		pool.append("pseudomonas_blotch")
		pool.append("pseudomonas_blotch")
		pool.append("cladobotryum_cobweb")
		pool.append("cladobotryum_cobweb")
		pool.append("trichoderma_green_mold")
	elif mood_id == "too_hot":
		pool.append("trichoderma_green_mold")
		pool.append("trichoderma_green_mold")
		pool.append("pseudomonas_blotch")
	elif mood_id == "stuffy":
		pool.append("false_alarm_fuzzy_feet")
		pool.append("false_alarm_fuzzy_feet")
	if facility_level >= 2:
		pool.append("sciarid_fly_swarm")
	if facility_level >= 3:
		pool.append("neurospora_orange_mold")
		pool.append("bacillus_sour_rot")
		pool.append("rodent_tent_raid")
	# Kral Rıfkı müdahalesi ve resmi denetimler YALNIZCA şirket kurulduktan sonra aktif olur!
	if company_founded:
		pool.append("baron_rifki_dumping")
		pool.append("official_hygiene_inspection")
		pool.append("cold_chain_audit")
	return pool

func _tick_crisis_spawner(dt: float) -> void:
	if not active_crisis.is_empty():
		return
	var cap: int = get_active_rack_count()
	var planted_racks: Array[int] = []
	var cotton_risk: bool = false
	for i in range(mini(cap, racks.size())):
		var r: Dictionary = racks[i]
		if String(r.get("mushroom_id", "")) != "" and String(r.get("mold_id", "")) == "":
			planted_racks.append(i + 1)
			if String(r.get("substrate_id", "")) == "cotton_waste":
				cotton_risk = true
	if planted_racks.is_empty():
		return

	var clim: Dictionary = get_current_room_climate()
	var mood: Dictionary = SimTranslator.evaluate_room_comfort(
		float(clim.get("temp_c", 18.5)),
		float(clim.get("rh_pct", 85.0)),
		float(clim.get("co2_ppm", 780.0))
	)
	var speed_mult: float = float(mood.get("mold_mult", 1.0)) + (0.45 if cotton_risk else 0.0)
	var only_easy: bool = true
	for rid in planted_racks:
		if String(racks[rid - 1].get("mushroom_id", "")) != "oyster":
			only_easy = false
			break
	if facility_level <= 2 or only_easy:
		speed_mult *= 0.18 # İlk seviyeler / Yaprak İstiridye: iklim kaynaklı kriz çok nadir
	elif facility_level >= 3 and String(mood.get("id", "cozy")) != "cozy":
		speed_mult *= 2.5 # İleri seviye/türlerde iklim bozulursa küf riski ciddi artar
	var defense_mult := disease_factor()
	if ozone_shield_days > 0.0:
		defense_mult *= 0.30
	if bool(is_equipment_active("ulpa_u15_filter")):
		defense_mult *= 0.65
	_crisis_cooldown -= dt * speed_mult * defense_mult
	# Queue a due random event until the player finishes the open interaction.
	if _crisis_cooldown > 0.0 or modal_open:
		return

	_crisis_cooldown = _rng.randf_range(50.0, 82.0)
	var mood_id: String = String(mood.get("id", "cozy"))
	var pool: Array[String] = _get_eligible_crisis_pool(mood_id)
	var chosen_id: String = pool[_rng.randi_range(0, pool.size() - 1)]
	var target_rid: int = planted_racks[_rng.randi_range(0, planted_racks.size() - 1)]
	trigger_crisis_by_id(chosen_id, target_rid)

func trigger_crisis_by_id(crisis_id: String, rack_id: int = -1) -> bool:
	var cr_dict: Dictionary = {}
	for item in GameData.crises_db.get("molds_pests_and_crises", []):
		if String(item.get("id", "")) == crisis_id:
			cr_dict = item
			break
	if cr_dict.is_empty():
		return false

	var target_rid: int = -1
	if crisis_id in RACK_CRISES:
		target_rid = rack_id
		if target_rid < 1 or target_rid > get_active_rack_count():
			target_rid = 1
			for i in range(mini(get_active_rack_count(), racks.size())):
				if String(racks[i].get("mushroom_id", "")) != "":
					target_rid = i + 1
					break
		var idx: int = target_rid - 1
		if String(racks[idx].get("mushroom_id", "")) == "":
			racks[idx]["mushroom_id"] = "oyster"
			racks[idx]["progress"] = maxf(25.0, float(racks[idx].get("progress", 25.0)))
		racks[idx]["mold_id"] = crisis_id
		EventBus.rack_state_updated.emit(target_rid)

	progression.discovered["c_"+crisis_id] = true
	active_crisis = {"crisis": cr_dict, "rack_id": target_rid}
	EventBus.crisis_card_triggered.emit(active_crisis)
	PlatformService.trigger_light_haptic(25)
	return true

func is_crisis_choice_available(choice: Dictionary) -> bool:
	var req: String = String(choice.get("req", "none"))
	match req:
		"none", "":
			return true
		"dogac_lv3":
			return int(team_state.get("dogac", {}).get("level", 1)) >= 3
		"sude_lv3":
			return int(team_state.get("sude", {}).get("level", 1)) >= 3
		_:
			return bool(is_equipment_active(req))

func get_crisis_req_label(req: String) -> String:
	match req:
		"dogac_lv3":
			return "Doğaç Sv.3 Gerekli"
		"sude_lv3":
			return "Sude Sv.3 Gerekli"
		"none", "":
			return ""
		_:
			var eq: Dictionary = GameData.equipment_by_id.get(req, {})
			var nm: String = String(eq.get("ui", {}).get("name", req))
			return nm + " Gerekli"

func _clear_rack(r_idx: int) -> void:
	if r_idx < 0 or r_idx >= racks.size():
		return
	racks[r_idx]["mold_id"] = ""
	racks[r_idx]["mushroom_id"] = ""
	racks[r_idx]["progress"] = 0.0
	racks[r_idx]["fruiting_opened"] = false
	racks[r_idx]["stage"] = "empty"
	racks[r_idx]["quality"] = 1.0
	racks[r_idx]["own_compost"] = false
	racks[r_idx].erase("receipt")

func resolve_crisis(choice_id: String) -> void:
	if active_crisis.is_empty():
		return
	var cr: Dictionary = active_crisis.get("crisis", {})
	if not cr.get("choices",[]).any(func(c): return c.get("id","") == choice_id and is_crisis_choice_available(c)):
		return
	var cr_id: String = String(cr.get("id", ""))
	var rid: int = int(active_crisis.get("rack_id", -1))
	var r_idx: int = rid - 1
	var valid_rack: bool = r_idx >= 0 and r_idx < racks.size()
	var toast_msg := "Olay çözüldü."
	var toast_tone := "info"

	match choice_id:
		"dogac_pinset":
			if valid_rack:
				racks[r_idx]["mold_id"] = ""
				racks[r_idx]["progress"] = maxf(10.0, float(racks[r_idx].get("progress", 40.0)) * 0.5)
				racks[r_idx]["stage"] = String(SimTranslator.get_rack_stage(racks[r_idx]).get("id", "compost"))
			toast_msg = "Doğaç steril izolasyonla mahsulün yarısını kurtardı!"
			toast_tone = "success"
		"raisa_sample":
			if valid_rack:
				_clear_rack(r_idx)
			donated_mold_samples += 1
			rd_points += 18
			raisa_score += 8
			EventBus.rd_points_changed.emit(rd_points)
			EventBus.raisa_score_changed.emit(raisa_score)
			toast_msg = "Numune Raisa Hoca'ya ulaştı: +18 Ar-Ge, +8 Gönül!"
			toast_tone = "success"
		"open_inside_mistake":
			if valid_rack:
				_clear_rack(r_idx)
			for i in range(mini(get_active_rack_count(), racks.size())):
				if i != r_idx and String(racks[i].get("mushroom_id", "")) != "":
					racks[i]["progress"] = maxf(0.0, float(racks[i].get("progress", 0.0)) * 0.5)
					racks[i]["stage"] = String(SimTranslator.get_rack_stage(racks[i]).get("id", "compost"))
			toast_msg = "Sporlar odaya dağıldı! Diğer raflar da etkilendi."
			toast_tone = "warning"
		"fans_off_salt":
			if valid_rack:
				racks[r_idx]["mold_id"] = ""
				racks[r_idx]["progress"] = maxf(15.0, float(racks[r_idx].get("progress", 40.0)) * 0.7)
				racks[r_idx]["stage"] = String(SimTranslator.get_rack_stage(racks[r_idx]).get("id", "compost"))
			toast_msg = "Fanlar durduruldu, tuz örtüsüyle %70 mahsul kurtuldu!"
			toast_tone = "success"
		"spray_water_mistake", "discard_sour", "sealed_quarantine":
			if valid_rack:
				_clear_rack(r_idx)
			toast_msg = "Poşet izole edilip raf temizlendi."
			toast_tone = "warning" if choice_id == "spray_water_mistake" else "info"
		"generator_shield":
			if valid_rack:
				racks[r_idx]["mold_id"] = ""
			toast_msg = "Yedek jeneratör sayesinde sıfır kayıp!"
			toast_tone = "success"
		"air_dry":
			if valid_rack:
				racks[r_idx]["mold_id"] = ""
			toast_msg = "Taze hava akışı şapkaları kurutup kaliteyi korudu!"
			toast_tone = "success"
		"sell_discounted":
			if valid_rack:
				_clear_rack(r_idx)
			cash += 280
			EventBus.cash_changed.emit(cash, 280, Vector2.ZERO)
			toast_msg = "Mantarlar esnaf lokantasına indirimli satıldı (+280 TL)."
			toast_tone = "info"
		"ask_raisa", "ventilate_only":
			if valid_rack:
				racks[r_idx]["mold_id"] = ""
				var mid: String = String(racks[r_idx].get("mushroom_id", "oyster"))
				var gain: int = 10 if choice_id == "ask_raisa" else 8
				mushroom_mastery[mid] = mini(100, int(mushroom_mastery.get(mid, 0)) + gain)
			rd_points += 5
			EventBus.rd_points_changed.emit(rd_points)
			toast_msg = "Yanlış alarmmış! Mahsul sapasağlam (+5 Ar-Ge)."
			toast_tone = "success"
		"panic_trash":
			if valid_rack:
				_clear_rack(r_idx)
			toast_msg = "Sağlıklı poşet yanlışlıkla çöpe gitti!"
			toast_tone = "warning"
		"mesh_blocked", "mesh_traps", "cold_storage_wait":
			toast_msg = "Önlemler devrede: Atölye sıfır hasarla devam ediyor!"
			toast_tone = "success"
		"sude_brand_story":
			reputation += 4
			baron_dominance_pct = maxf(0.0, baron_dominance_pct - 4.0)
			EventBus.reputation_changed.emit(reputation)
			EventBus.market_updated.emit()
			toast_msg = "Sude şefleri kaliteyle ikna etti (+4 İtibar)!"
			toast_tone = "success"
		"patch_bags", "clean_sweep":
			cash = maxi(0, cash - 180)
			EventBus.cash_changed.emit(cash, -180, Vector2.ZERO)
			toast_msg = "Temizlik ve onarım yapıldı (-180 TL)."
			toast_tone = "warning"
		"hal_compromise":
			baron_dominance_pct = minf(95.0, baron_dominance_pct + 2.5)
			EventBus.market_updated.emit()
			toast_msg = "Kral Rıfkı Hal'de baskıyı artırdı; şef siparişlerine yönel!"
			toast_tone = "warning"
		"hygiene_pass_clean":
			reputation += 8
			cash += 2500
			EventBus.reputation_changed.emit(reputation)
			EventBus.cash_changed.emit(cash, 2500, Vector2.ZERO)
			toast_msg = "Resmi hijyen denetiminden tam not! +8 İtibar, +2.500 TL teşvik!"
			toast_tone = "success"
		"hygiene_pass_basic":
			if active_substrate == "cotton_waste":
				cash = maxi(0, cash - 650)
				EventBus.cash_changed.emit(cash, -650, Vector2.ZERO)
				toast_msg = "Ucuz pamuk kompostu uyarısı! -650 TL idari düzenleme gideri."
				toast_tone = "warning"
			else:
				reputation += 4
				EventBus.reputation_changed.emit(reputation)
				toast_msg = "Temiz kompostla denetimden geçildi! +4 İtibar."
				toast_tone = "success"
		"cold_audit_gold":
			reputation += 10
			cash += 3200
			EventBus.reputation_changed.emit(reputation)
			EventBus.cash_changed.emit(cash, 3200, Vector2.ZERO)
			toast_msg = "Soğuk zincir denetiminden altın onay! +10 İtibar, +3.200 TL!"
			toast_tone = "success"
		"cold_audit_pack":
			reputation += 7
			cash += 1800
			EventBus.reputation_changed.emit(reputation)
			EventBus.cash_changed.emit(cash, 1800, Vector2.ZERO)
			toast_msg = "Ambalaj ve hijyen onayı alındı! +7 İtibar, +1.800 TL!"
			toast_tone = "success"
		"cold_audit_warn":
			cash = maxi(0, cash - 500)
			EventBus.cash_changed.emit(cash, -500, Vector2.ZERO)
			toast_msg = "Denetim eksikleri not alındı (-500 TL düzenleme masrafı)."
			toast_tone = "warning"

	if valid_rack:
		EventBus.rack_state_updated.emit(rid)
	active_crisis.clear()
	EventBus.crisis_resolved.emit(cr_id, choice_id)
	EventBus.toast_requested.emit(toast_msg, toast_tone)
	save_game()

func is_district_unlocked(dist_id: String) -> bool:
	return unlocked_districts.has(dist_id)

func get_district_center_node(dist_id: String) -> int:
	var d: Dictionary = GameData.district_by_id.get(dist_id, {})
	return int(d.get("center_node", 0))

func can_unlock_district(dist_id: String) -> Dictionary:
	var d: Dictionary = GameData.district_by_id.get(dist_id, {})
	if d.is_empty():
		return {"ok": false, "reason": "Bölge bulunamadı.", "cost": 0, "min_rep": 0}
	if is_district_unlocked(dist_id):
		return {"ok": false, "reason": "Zaten açık.", "cost": 0, "min_rep": 0}
	var cost: int = int(d.get("unlock_cost_tl", 0))
	var min_rep: int = int(d.get("min_rep", 0))
	if reputation < min_rep:
		return {"ok": false, "reason": "En az " + str(min_rep) + " İtibar gerekli!", "cost": cost, "min_rep": min_rep}
	if cash < cost:
		return {"ok": false, "reason": "Yeterli nakit yok (" + str(cost) + " TL).", "cost": cost, "min_rep": min_rep}
	return {"ok": true, "reason": "", "cost": cost, "min_rep": min_rep}

func unlock_district(dist_id: String) -> bool:
	var chk: Dictionary = can_unlock_district(dist_id)
	if not bool(chk.get("ok", false)):
		EventBus.toast_requested.emit(String(chk.get("reason", "Bölge açılamadı!")), "warning")
		return false
	var cost: int = int(chk.get("cost", 0))
	cash -= cost
	unlocked_districts.append(dist_id)
	var d_name: String = String(GameData.district_by_id.get(dist_id, {}).get("name", dist_id))
	EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
	EventBus.district_unlocked.emit(dist_id)
	EventBus.market_updated.emit()
	EventBus.toast_requested.emit(d_name + " sislerden arındı ve ticarete açıldı!", "success")
	PlatformService.trigger_light_haptic(25)
	save_game()
	return true

func get_best_direct_district() -> String:
	for did in ["ortakoy", "akaretler", "meydan_iskele", "koyici"]:
		if unlocked_districts.has(did):
			return did
	return "ihlamurdere"

func _can_dispatch_sude() -> bool:
	if not sales_ready():
		EventBus.toast_requested.emit("Önce Raflar’dan ilk hasadı topla.","info")
		return false
	if partner_is_inside("sude") and not sude_tour_active:
		return true
	EventBus.toast_requested.emit("Sude hâlâ yolda. Yeni sipariş için dönüşünü bekle.", "info")
	return false

func dispatch_tasting_tour(dist_id: String) -> bool:
	if not _can_dispatch_sude():
		return false
	var d: Dictionary = GameData.district_by_id.get(dist_id, {})
	if d.is_empty() or not is_district_unlocked(dist_id):
		EventBus.toast_requested.emit("Tadım turu için önce bu bölgeyi açmalısın!", "warning")
		return false
	var d_name: String = String(d.get("name", dist_id))
	EventBus.courier_dispatched.emit(dist_id, get_district_center_node(dist_id), "Sude Tadım Turu: " + d_name, 0)
	EventBus.toast_requested.emit("Sude " + d_name + " sokaklarına tadım turuna çıktı!", "info")
	PlatformService.trigger_light_haptic(14)
	return true

func get_mushroom_unit_price(m_id: String, channel: String, district_id: String = "") -> int:
	var m_sim: Dictionary = GameData.mushroom_by_id.get(m_id, {}).get("sim", {})
	if m_sim.is_empty():
		return 140
	var unit_price: float = 0.0
	if channel == "hal":
		if m_sim.has("hal_net_tl"):
			unit_price = float(m_sim["hal_net_tl"])
		elif m_sim.has("hal_gross_tl"):
			unit_price = float(m_sim["hal_gross_tl"]) * 0.874
		else:
			unit_price = float(m_sim.get("b2b_price_tl", m_sim.get("raw_woody_tl", 180.0))) * 0.58
	else:
		unit_price = float(m_sim.get("b2b_price_tl", m_sim.get("raw_woody_tl", 220.0)))
		var sude_lv: int = int(team_state.get("sude", {}).get("level", 1))
		var sude_room: String = partner_room("sude")
		var sude_step: float = 0.15 if sude_room == "packing_cold_room" else 0.10
		unit_price *= (1.0 + sude_step * float(sude_lv))
		unit_price *= get_packaging_bonus_mult()
		if unlocked_districts.has("akaretler") or district_id == "akaretler":
			unit_price *= 1.18
	if unlocked_districts.has("meydan_iskele"):
		unit_price *= 1.12
	var is_processed: bool = is_equipment_active("hot_air_dehydrator") or is_equipment_active("freeze_dry_lyophilizer") or is_equipment_active("dual_extraction_and_mycoleather")
	if is_equipment_active("dual_extraction_and_mycoleather") and m_id in ["reishi", "truffle_isolate"]:
		unit_price *= 4.2
	elif is_equipment_active("freeze_dry_lyophilizer"):
		unit_price *= 3.4 if m_id in ["reishi", "lions_mane"] else 2.85
	elif is_equipment_active("hot_air_dehydrator"):
		unit_price *= 1.9
	if channel != "hal" and (unlocked_districts.has("ortakoy") or district_id == "ortakoy") and (is_processed or district_id == "ortakoy"):
		unit_price *= 1.25
	if tasting_bonus_days > 0.0:
		unit_price *= 1.20
	return maxi(50, int(round(unit_price)))

func sell_mushroom(m_id: String, channel: String, district_id: String = "") -> int:
	if not _can_dispatch_sude():
		return 0
	var kg: float = float(inventory_kg.get(m_id, 0.0))
	if kg <= 0.05:
		return 0
	var target_dist: String = "fulya_hal" if channel == "hal" else district_id
	if target_dist == "":
		target_dist = get_best_direct_district()
	if not is_district_unlocked(target_dist) or (district_id != "" and not is_district_unlocked(district_id)):
		return 0
	var unit_p: int = get_mushroom_unit_price(m_id, channel, target_dist)
	var earned: int = int(round(kg * float(unit_p)))
	storehouse.take(m_id,inventory_kg[m_id])
	var net := receive_sale(earned)
	if channel == "b2b":
		baron_dominance_pct = maxf(0.0, baron_dominance_pct - 0.8)
		reputation += 1
		EventBus.reputation_changed.emit(reputation)
	EventBus.cash_changed.emit(cash, net, Vector2.ZERO)
	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	var m_name: String = String(GameData.mushroom_by_id.get(m_id, {}).get("ui", {}).get("name", m_id))
	var ch_txt: String = "Doğrudan Beşiktaş" if channel == "b2b" else "Fulya Hal (-%12,6)"
	var target_node: int = get_district_center_node(target_dist)
	story.credit(target_node)
	EventBus.courier_dispatched.emit(target_dist, target_node, m_name + " (" + ch_txt + ")", earned)
	EventBus.toast_requested.emit(m_name + " (" + ch_txt + "): +" + str(net) + " TL", "success")
	save_game()
	return earned

func _sales_shop(node_id: int) -> Dictionary:
	for node in GameData.besiktas_db["besiktas_street_network"]["nodes"]:
		if int(node.id) == node_id and story.can_trade(node_id) and node_id != 18:
			return node
	return {}

func next_sude_stop() -> int:
	if not sude_tour_active or sude_tour_stops_done >= _sude_stop_ids.size():
		return -1
	return _sude_stop_ids[sude_tour_stops_done]

func _update_sude_activity() -> void:
	var shop := _sales_shop(next_sude_stop())
	sude_tour_activity = String(shop.get("shop", "")) + " yolunda" if not shop.is_empty() else ""

func sales_ready() -> bool:
	return progression.allows("market")

func start_sude_sales_tour(research := false) -> Dictionary:
	if not sales_ready():
		return {"ok":false,"reason":"first_harvest"}
	if sude_tour_active or not partner_is_inside("sude"):
		return {"ok": false, "reason": "busy"}
	var shops: Array[int] = []
	for node in GameData.besiktas_db["besiktas_street_network"]["nodes"]:
		if node.has("shop") and story.can_trade(int(node.id)) and int(node.id) != 18 and int(node.id) != auto_destination():
			shops.append(int(node.id))
	if shops.size() < sude_tour_stops_total:
		return {"ok": false, "reason": "no_shops"}
	if research:
		if not progression.allows("orders") or story.state.research_day == day:
			return {"ok":false,"reason":"research_locked"}
		var daily: Array = story.orders().map(func(o): return int(o.id))
		var fresh := shops.filter(func(id): return not id in daily)
		var open := story.orders().filter(func(o): return not o.done and int(o.id) in shops)
		for order in open: fresh.append(int(order.id))
		if fresh.size() < 3: return {"ok":false,"reason":"no_shops"}
		_sude_stop_ids.assign(fresh.slice(0,3))
		_sude_tour_stop_payouts.assign([0,0,0])
		sude_tour_stops_done = 0
		sude_tour_earned_tl = 0
		sude_research = true
		sude_tour_active = true
		tour_cargo.clear()
		_update_sude_activity()
		set_partner_place("sude","street")
		EventBus.sude_tour_started.emit(0.0,0)
		save_game()
		return {"ok":true}
	sude_research = false
	var total_kg: float = 0.0
	var total_expected: int = 0
	var target_dist: String = get_best_direct_district()
	for m_id in inventory_kg.keys():
		var kg: float = float(inventory_kg[m_id])
		if kg <= 0.05:
			continue
		total_kg += kg
		var unit_p: float = float(get_mushroom_unit_price(m_id, "b2b", target_dist))
		total_expected += int(round(kg * unit_p * SUDE_RATE))
	if total_kg <= 0.05 or total_expected <= 0:
		return {"ok": false, "reason": "empty"}

	tour_cargo = inventory_kg.duplicate()
	for m_id in inventory_kg.keys():
		storehouse.take(m_id,inventory_kg[m_id])

	var p1: int = int(floor(float(total_expected) * 0.30))
	var p2: int = int(floor(float(total_expected) * 0.35))
	var p3: int = maxi(1, total_expected - p1 - p2)
	_sude_tour_stop_payouts = [p1, p2, p3]
	sude_tour_active = true
	sude_tour_stops_done = 0
	sude_tour_stops_total = 3
	sude_tour_earned_tl = 0
	_sude_stop_ids.clear()
	# İlk durak yakın bir dükkân, sonraki iki durak açık bölgelerden seçilir.
	for i in range(sude_tour_stops_total):
		var index := shops.find(5) if i == 0 and shops.has(5) else _rng.randi_range(0, shops.size() - 1)
		_sude_stop_ids.append(shops.pop_at(index))
	_update_sude_activity()
	set_partner_place("sude", "street")

	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	EventBus.sude_tour_started.emit(snappedf(total_kg, 0.1), total_expected)
	EventBus.toast_requested.emit("Sude turu sen dönsen de sürdürür.", "info")
	save_game()
	return {"ok": true, "total_kg": snappedf(total_kg, 0.1), "expected_tl": total_expected}

func complete_sude_tour_stop(node_id: int) -> int:
	# Geçiş izni satış hakkı vermez. Sadece sıradaki gerçek dükkân ödeme yapar.
	var shop := _sales_shop(node_id)
	if shop.is_empty() or node_id != next_sude_stop():
		return 0
	call_from_shop(node_id)
	if sude_research:
		sude_tour_stops_done += 1
		_update_sude_activity()
		EventBus.sude_tour_progress.emit(sude_tour_stops_done,3,0,shop.shop)
		if sude_tour_stops_done == 3:
			story.record_research(_sude_stop_ids)
			sude_tour_active = false
			sude_tour_activity = ""
			sude_research = false
			_sude_stop_ids.clear()
			_sude_tour_stop_payouts.clear()
			EventBus.progression_changed.emit()
			EventBus.market_updated.emit()
			EventBus.toast_requested.emit("Sude’nin bulduğu teklifler Siparişler’de.","success")
		save_game()
		return 0
	story.credit(node_id)
	var shop_name: String = shop.shop
	var pay: int = _sude_tour_stop_payouts[sude_tour_stops_done]
	sude_tour_stops_done += 1
	if sude_tour_stops_done == 3:
		tour_cargo.clear()
	pay = receive_sale(pay)
	sude_tour_earned_tl += pay
	_update_sude_activity()
	EventBus.cash_changed.emit(cash, pay, Vector2.ZERO)
	EventBus.sude_tour_progress.emit(sude_tour_stops_done, sude_tour_stops_total, pay, shop_name)
	EventBus.toast_requested.emit("Sude (" + shop_name + "): +" + str(pay) + " TL!", "success")

	if sude_tour_stops_done >= sude_tour_stops_total:
		reputation += 1
		EventBus.reputation_changed.emit(reputation)
		baron_dominance_pct = maxf(0.0, baron_dominance_pct - 1.5)
		sude_tour_active = false
		sude_tour_activity = ""
		_sude_tour_stop_payouts.clear()
		_sude_stop_ids.clear()
		var total_res: int = sude_tour_earned_tl
		EventBus.sude_tour_finished.emit(total_res)
		EventBus.market_updated.emit()
		EventBus.toast_requested.emit("Sude 3 dükkan turunu tamamladı: +" + str(total_res) + " TL ve +1 İtibar!", "success")
	save_game()
	return pay

func get_sude_tour_remaining_sec() -> int:
	if not sude_tour_active:
		return 0
	return maxi(1, ceili(sude_route_seconds / maxf(1,game_speed)))

func _restore_sude_tour(value: Variant) -> void:
	sude_tour_active = false
	sude_research = false
	sude_tour_stops_done = 0
	sude_tour_earned_tl = 0
	sude_tour_activity = ""
	_sude_stop_ids.clear()
	_sude_tour_stop_payouts.clear()
	sude_route_seconds = 0.0
	if value is Dictionary and value.get("stops") is Array and value.get("payments") is Array:
		var done := int(value.get("done", 0))
		if value.stops.size() == 3 and value.payments.size() == 3 and done >= 0 and done < 3:
			for i in range(3):
				var id := int(value.stops[i])
				if _sales_shop(id).is_empty() or id in _sude_stop_ids or int(value.payments[i]) < 0:
					break
				_sude_stop_ids.append(id)
				_sude_tour_stop_payouts.append(int(value.payments[i]))
			if _sude_stop_ids.size() == 3:
				sude_tour_active = true
				sude_research = value.get("research",false) == true
				sude_tour_stops_done = done
				for i in range(done):
					sude_tour_earned_tl += _sude_tour_stop_payouts[i]
				sude_tour_earned_tl = clampi(int(value.get("earned",sude_tour_earned_tl)),0,sude_tour_earned_tl)
				_update_sude_activity()
	set_partner_place("sude", "street" if sude_tour_active else "workshop")
	EventBus.sude_route_reset.emit()

func pickup_net() -> int:
	var gross := 0
	var district := get_best_direct_district()
	for mid in inventory_kg:
		if inventory_kg[mid]>0.05:
			gross+=roundi(inventory_kg[mid]*get_mushroom_unit_price(mid,"b2b",district))
	return ledger.net_for(gross)

func sell_all_direct_besiktas(district_id: String = "") -> int:
	var pickup := district_id.is_empty()
	if not sales_ready() or (not pickup and not _can_dispatch_sude()):
		return 0
	var total_earned: int = 0
	var target_dist := district_id if district_id != "" else get_best_direct_district()
	if not is_district_unlocked(target_dist):
		return 0
	var channel := "hal" if target_dist == "fulya_hal" else "b2b"
	for m_id in inventory_kg.keys():
		var kg: float = float(inventory_kg[m_id])
		if kg <= 0.05:
			continue
		total_earned += int(round(kg * float(get_mushroom_unit_price(m_id, channel, target_dist))))
		storehouse.take(m_id,inventory_kg[m_id])
	if total_earned > 0:
		var net := receive_sale(total_earned)
		if channel == "b2b":
			baron_dominance_pct = maxf(0.0, baron_dominance_pct - 1.5)
		EventBus.cash_changed.emit(cash, net, Vector2.ZERO)
		EventBus.inventory_changed.emit()
		EventBus.market_updated.emit()
		var d_name: String = String(GameData.district_by_id.get(target_dist, {}).get("name", "Beşiktaş"))
		story.credit(get_district_center_node(target_dist))
		if pickup:
			var note := "Alıcı atölyeden aldı. Kasaya +%d TL" % net
			if net<total_earned: note+="   •   Borç ve gider %d TL" % (total_earned-net)
			EventBus.toast_requested.emit(note,"success")
			AudioManager.play_sfx("coin")
		else:
			EventBus.courier_dispatched.emit(target_dist, get_district_center_node(target_dist), d_name + " Sevkiyatı", total_earned)
			EventBus.toast_requested.emit("Tüm sepet satıldı (" + d_name + "): +" + str(net) + " TL", "success")
		save_game()
	return total_earned

func contract_payout(ct: Dictionary) -> int:
	var unit := get_mushroom_unit_price(ct.mushroom, "b2b", ct.district)
	return roundi(float(ct.kg) * unit * float(ct.get("price_mult", 1.5)))

func missing_kg(amount: float) -> String:
	return ("%.1f kg eksik" % (ceilf(amount * 10) / 10)).replace(".",",")

func deliver_contract(contract_id: String, automatic := false) -> bool:
	if not _can_dispatch_sude():
		return false
	if not company_founded:
		EventBus.toast_requested.emit("Market & şef kontratları için önce Sv.3 Mantar Çadırı'nda şirket kurmalısın!", "warning")
		return false
	var contracts: Array = GameData.besiktas_db.get("b2b_contracts", [])
	var ct: Dictionary = {}
	for item in contracts:
		if String(item.get("id", "")) == contract_id:
			ct = item
			break
	if ct.is_empty():
		return false
	var dist_id: String = String(ct.get("district", "koyici"))
	if not is_district_unlocked(dist_id):
		var d_name: String = String(GameData.district_by_id.get(dist_id, {}).get("name", dist_id))
		EventBus.toast_requested.emit("Önce Beşiktaş Haritası'ndan " + d_name + " bölgesini açmalısın!", "warning")
		return false
	var m_id: String = String(ct.get("mushroom", ""))
	if contract_id == "c_saray" and story.visits(18) < 3:
		EventBus.toast_requested.emit("Saray için önce Şef Selin’e üç küçük teslimat yap.","info")
		return false
	var req_kg: float = float(ct.get("kg", 0))
	var have_kg: float = float(inventory_kg.get(m_id, 0.0))
	if have_kg < req_kg:
		EventBus.toast_requested.emit("Sepette yeterli mantar yok!", "warning")
		return false
	if not storehouse.take(m_id,req_kg): return false
	release_order(int(ct.get("target_node",-1)),contract_id)
	var payout := contract_payout(ct)
	if automatic: payout = roundi(payout * 0.9)
	var rep_gain: int = int(ct.get("rep_reward", 5))
	var net := receive_sale(payout)
	reputation += rep_gain
	baron_dominance_pct = maxf(0.0, baron_dominance_pct - 6.0)
	completed_contracts[contract_id] = int(completed_contracts.get(contract_id, 0)) + 1
	EventBus.cash_changed.emit(cash, net, Vector2.ZERO)
	EventBus.reputation_changed.emit(reputation)
	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	var client_name: String = String(ct.get("client", "Şef"))
	EventBus.courier_dispatched.emit(dist_id, int(ct.get("target_node", get_district_center_node(dist_id))), client_name, payout)
	story.credit(int(ct.get("target_node", get_district_center_node(dist_id))))
	PlatformService.unlock_achievement("ACH_BESIKTAS_COURIER")
	story.competition()
	if automatic: story.record_deal(str(int(ct.target_node)) if ct.has("target_node") else contract_id,net)
	else: EventBus.toast_requested.emit(client_name + " teslimatı: +" + str(net) + " TL!", "success")
	save_game()
	return true

func partner_room(char_id: String) -> String:
	var room := str(team_state.get(char_id,{}).get("room","ev_odasi"))
	if room in ["ev_odasi","pazar_satis"]:
		room = {"can":"compost_room","doga":"fruiting_room","dogac":"spawn_lab_room" if facility_level >= 3 else "compost_room","sude":"packing_cold_room"}.get(char_id,"fruiting_room")
	elif room == "soguk_depo": room = "packing_cold_room"
	elif room == "lab_odasi": room = "spawn_lab_room"
	return room if is_room_unlocked(room) else "fruiting_room"

func assign_partner_room(char_id: String, room_id: String) -> void:
	if not team_state.has(char_id) or errands.has(char_id):
		return
	var legacy_map := {
		"ev_odasi": "fruiting_room",
		"pazar_satis": "compost_room",
		"soguk_depo": "packing_cold_room",
		"lab_odasi": "spawn_lab_room"
	}
	var resolved: String = String(legacy_map.get(room_id, room_id))
	var valid_rooms := ["fruiting_room", "compost_room", "packing_cold_room", "spawn_lab_room", "incubation_room"]
	if not valid_rooms.has(resolved) or not is_room_unlocked(resolved): return
	team_state[char_id]["room"] = resolved
	EventBus.team_updated.emit()
	save_game()

func get_partner_upgrade_cost(char_id: String) -> int:
	var lv: int = int(team_state.get(char_id, {}).get("level", 1))
	return 1200 * lv * lv

func upgrade_partner(char_id: String) -> bool:
	if not team_state.has(char_id):
		return false
	var lv: int = int(team_state[char_id].get("level", 1))
	if lv >= 5:
		return false
	var cost: int = get_partner_upgrade_cost(char_id)
	if cash < cost:
		EventBus.toast_requested.emit("Eğitim için nakit yetersiz!", "warning")
		return false
	cash -= cost
	team_state[char_id]["level"] = lv + 1
	EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
	EventBus.team_updated.emit()
	var cname: String = String(GameData.character_by_id.get(char_id, {}).get("name", char_id))
	EventBus.toast_requested.emit(cname + " artık Sv." + str(lv + 1) + "!", "success")
	save_game()
	return true

func get_partner_room_bonus_text(pid: String) -> String:
	var st: Dictionary = team_state.get(pid, {})
	var lv: int = int(st.get("level", 1))
	var room_id: String = partner_room(pid)
	var room_names := {
		"fruiting_room": "Büyüme Odası",
		"compost_room": "Kompost Odası",
		"packing_cold_room": "Paketleme & Soğuk",
		"spawn_lab_room": "Steril Lab",
		"incubation_room": "Kuluçka Odası"
	}
	var rname: String = String(room_names.get(room_id, room_id))
	match pid:
		"can":
			var eff_pct: int = (12 if (room_id == "fruiting_room" or room_id == "incubation_room" or room_id == "compost_room") else 6) * lv
			var energy_pct: int = mini(50, 12 * lv)
			return "%s   •   +%%%d verim, -%%%d enerji\nOtomasyon kaybı -%%%d" % [rname,eff_pct,energy_pct,roundi(100*(1-automation_loss_factor()))]
		"doga":
			var grow_pct: int = (15 if (room_id == "fruiting_room" or room_id == "incubation_room") else 5) * lv
			return "Aktif (%s): +%%%d Büyüme, İklim & Verim" % [rname, grow_pct]
		"dogac":
			var mold_pct: int = mini(80, (25 if room_id == "spawn_lab_room" else 15) * lv)
			return "%s   •   Küf riski -%%%d\nOtomatik ekimde de korur." % [rname,mold_pct]
		"sude":
			var sale_pct: int = (15 if room_id == "packing_cold_room" else 10) * lv
			return "Aktif (%s): +%%%d Satış & Tur Kârı" % [rname, sale_pct]
	return ""

func get_raisa_tier() -> Dictionary:
	var tiers: Array = GameData.besiktas_db.get("raisa_friendship_tiers", [])
	var best: Dictionary = {"tier": 1, "min_score": 0, "title": "Yeni Kursiyer", "perk_ui": ""}
	for t in tiers:
		if raisa_score >= int(t.get("min_score", 0)):
			best = t
	return best

func mark_codex_read(entry_id: String) -> int:
	if read_codex_entries.get(entry_id, false):
		return 0
	read_codex_entries[entry_id] = true
	var reward: int = 5
	rd_points += reward
	EventBus.rd_points_changed.emit(rd_points)
	EventBus.codex_entry_read.emit(entry_id, reward)
	EventBus.toast_requested.emit("Yeni mikoloji notu keşfedildi! +5 Ar-Ge", "success")
	save_game()
	return reward

func can_complete_raisa_quest(quest_id: String) -> bool:
	if completed_quests.get(quest_id, false):
		return false
	for q in GameData.besiktas_db.get("raisa_quests", []):
		if String(q.get("id", "")) != quest_id:
			continue
		if q.has("req_mushroom"):
			var req_kg: float = float(q.get("req_kg", 5.0))
			return float(inventory_kg.get(q["req_mushroom"], 0.0)) >= req_kg
		if q.has("min_facility_lv"):
			return facility_level >= int(q["min_facility_lv"]) and cash >= int(q.get("cost_tl", 0))
		if q.has("req_mastery"):
			var target: int = int(q["req_mastery"])
			for m_val in mushroom_mastery.values():
				if int(m_val) >= target:
					return true
			return false
		if q.has("req_mold_sample"):
			return donated_mold_samples >= int(q["req_mold_sample"]) or rd_points >= 25
	return false

func complete_raisa_quest(quest_id: String) -> bool:
	if not can_complete_raisa_quest(quest_id):
		return false
	for q in GameData.besiktas_db.get("raisa_quests", []):
		if String(q.get("id", "")) != quest_id:
			continue
		if q.has("req_mushroom"):
			var mid: String = String(q["req_mushroom"])
			storehouse.take(mid,float(q.get("req_kg",0.0)))
			EventBus.inventory_changed.emit()
		if q.has("cost_tl") and int(q["cost_tl"]) > 0:
			var cost: int = int(q["cost_tl"])
			cash -= cost
			EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
		completed_quests[quest_id] = true
		raisa_score += int(q.get("reward_heart", 10))
		rd_points += int(q.get("reward_rd", 15))
		EventBus.raisa_score_changed.emit(raisa_score)
		EventBus.rd_points_changed.emit(rd_points)
		EventBus.quest_completed.emit(quest_id)
		if raisa_score >= 80:
			PlatformService.unlock_achievement("ACH_RAISA_ALLY")
		EventBus.toast_requested.emit("Raisa Hoca görevi tamamlandı!", "success")
		save_game()
		return true
	return false

func equipment_help(id: String) -> String:
	match id:
		"compost_mixer": return "Partiye 2 poşet ekler, poşet başına maliyeti azaltır."
		"steam_pasteurization_drum": return "Pastörizasyon kirasını kaldırır. 1 puanlık karışım hatasını telafi eder."
		"autoclave_mixer_bagger": return "Otoklav kirasını kaldırır. 2 puanlık karışım hatasını telafi eder."
		"auto_bagger_machine": return "Her partiden 3 poşet daha çıkar."
		"modular_cold_room_2c": return "Temel raf ömrünü 3,5 katına çıkarır ve depo kirasını kaldırır."
		"commercial_split_chiller": return "Odayı serinletir ve kompostta klima kirasını kaldırır."
		"auto_packaging_line": return "Doğrudan satışa %18, tazeliğe 2 gün ekler."
		"hot_air_dehydrator", "freeze_dry_lyophilizer": return "Depodaki ürünleri fireden korur."
		"diy_ultrasonic_humidifier": return "Odayı nemlendirir, büyümeye yardım eder."
		"hepa_fresh_air_fan": return "Üretim odasına taze hava verir."
		"ulpa_u15_filter": return "Hasattan daha fazla ürün alırsın."
	return str(GameData.equipment_by_id[id].ui.benefit).split(";")[0].strip_edges()

func equipment_cost(eq_id: String) -> int:
	var price := int(GameData.equipment_by_id[eq_id].cost_tl)
	return roundi(price * 0.85) if unlocked_districts.has("fulya_hal") else price

func buyer_for(eq_id: String) -> String:
	for cid in errands:
		if errands[cid].item == eq_id: return cid
	return ""

func finish_errand(cid: String) -> void:
	if not errands.has(cid) or not errands[cid].returning: return
	var id: String = errands[cid].item
	if id=="bags":
		var mid: String = errands[cid].mid
		errands.erase(cid)
		supplies.add(mid,2,1,base_for(mid))
		prepared_bags += 2
		set_partner_place(cid,"workshop")
		EventBus.inventory_changed.emit()
		EventBus.team_updated.emit()
		AudioManager.play_sfx("arrival")
		save_game()
		return
	errands.erase(cid)
	owned_equipment[id] = true
	set_partner_place(cid, "workshop")
	EventBus.market_updated.emit()
	EventBus.toast_requested.emit("%s getirdi. Depodan kurabilirsin." % BUYERS[cid], "success")
	AudioManager.play_sfx("arrival")
	save_game()

func _restore_errands(raw: Variant) -> void:
	errands.clear()
	for cid in BUYERS:
		var job: Variant = raw.get(cid) if raw is Dictionary else null
		if job is Dictionary and job.get("item") is String:
			var item: String = job.item
			if cid=="dogac" and item=="bags" and GameData.mushroom_by_id.has(job.get("mid","")):
				errands[cid] = {"item":item,"mid":job.mid,"returning":job.get("returning",false)==true}
			elif GameData.equipment_by_id.has(item) and not item in Layout.PASSIVE and not owned_equipment.get(item,false) and buyer_for(item).is_empty():
				errands[cid] = {"item":item, "returning":job.get("returning",false) == true}
		set_partner_place(cid,"street" if errands.has(cid) else "workshop")
	EventBus.errands_loaded.emit()

func buy_equipment(eq_id: String, buyer := "", quoted_price := -1) -> bool:
	if owned_equipment.get(eq_id,false) or not buyer_for(eq_id).is_empty() or not progression.allows("equipment"):
		return false
	if buyer != "" and (not BUYERS.has(buyer) or not partner_is_inside(buyer) or errands.has(buyer) or eq_id in Layout.PASSIVE):
		return false
	var eq: Dictionary = GameData.equipment_by_id.get(eq_id, {})
	if eq.is_empty():
		return false
	if not is_room_unlocked(eq.room_id) or facility_level < int(eq.get("unlock_facility_lv", 1)):
		EventBus.toast_requested.emit("Bu ekipman için mekanı büyütmelisin!", "warning")
		return false
	var cost := equipment_cost(eq_id)
	if quoted_price >= 0 and quoted_price != cost: return false
	if cash < cost:
		EventBus.toast_requested.emit("Nakit yetersiz!", "warning")
		return false
	cash -= cost
	if buyer != "":
		errands[buyer] = {"item":eq_id,"returning":false}
		set_partner_place(buyer,"street")
		EventBus.partner_trip_requested.emit(buyer)
		EventBus.cash_changed.emit(cash,-cost,Vector2.ZERO)
		EventBus.market_updated.emit()
		save_game()
		return true
	owned_equipment[eq_id] = true
	EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
	EventBus.market_updated.emit()
	if eq_id in Layout.PASSIVE:
		EventBus.toast_requested.emit("Tarife etkinleştirildi.", "success")
	else:
		EventBus.placement_requested.emit(eq_id)
	PlatformService.trigger_light_haptic(20)
	save_game()
	return true

func apply_audio_settings() -> void:
	var master_idx: int = AudioServer.get_bus_index("Master")
	if master_idx >= 0:
		var mv: float = clampf(float(settings.get("master_vol", 0.85)), 0.001, 1.0)
		AudioServer.set_bus_volume_db(master_idx, linear_to_db(mv))

func _advance_day() -> void:
	day += 1
	ozone_shield_days = maxf(0.0, ozone_shield_days - 1.0)
	tasting_bonus_days = maxf(0.0, tasting_bonus_days - 1.0)
	if day % 15 == 1 and day > 1:
		season_index = (season_index + 1) % 4

	ledger.close_day()
	_apply_daily_spoilage()
	if progression.allows("map") and not ledger.low() and (day-maxi(1,adeks.last_day))%4==0:
		EventBus.toast_requested.emit("Bir mola iyi gelir. Harita’dan Barbaros Bulvarı’na uğra.","info")
	save_game()

func daily_costs(closing := false, tier := {}) -> Dictionary:
	if tier.is_empty(): tier = get_current_facility_tier()
	var tariffs: Dictionary = GameData.crises_db.get("macro_economy_dec_2026", {}).get("epdk_electricity_tariffs_tl_per_kwh", {})
	var base_bill: float = float(tier.get("daily_bill", 25 * facility_level))
	var peak_rate: float = float(tariffs.get("three_time_peak_17_22", 7.0))
	var night_rate: float = float(tariffs.get("three_time_night_22_06", 3.26))
	var agri_rate: float = float(tariffs.get("agricultural_irrigation_production", 4.92))

	if is_equipment_active("evaporative_pet_panel"):
		base_bill *= 0.65
	if is_equipment_active("iot_vpd_night_tariff_panel"):
		base_bill *= (night_rate / maxf(1.0, peak_rate))
	if is_equipment_active("agricultural_tariff_permit"):
		base_bill *= (agri_rate / maxf(1.0, peak_rate))

	var can_lv: int = int(team_state.get("can", {}).get("level", 1))
	base_bill *= maxf(0.50, 1.0 - 0.12 * float(can_lv))
	if _is_worker_auto("incubation_keeper"):
		base_bill *= 0.70
	if night_tariff_enabled:
		base_bill *= 0.65

	if shifts.get("can",-1)==day-(1 if closing else 0): base_bill *= 0.8
	var wages: int = 0
	for w in GameData.besiktas_db.get("hireable_workers", []):
		var wid: String = String(w.get("id", ""))
		if is_worker_hired(wid):
			wages += int(w.get("daily_wage_tl", 0))

	var facility := maxi(10,roundi(base_bill))
	return {"facility":facility,"wages":wages,"total":facility+wages}

func receive_sale(gross: int) -> int:
	if gross <= 0: return 0
	var amount := ledger.settle(gross)
	cash += amount
	progression.mark("sale")
	EventBus.lesson_action.emit("sale")
	return amount

func _apply_daily_spoilage() -> void:
	var losses := storehouse.age_day()
	EventBus.inventory_changed.emit()
	if not losses.is_empty():
		EventBus.market_updated.emit()
		var label: String = GameData.mushroom_by_id.get(losses[0],{}).get("ui",{}).get("name",losses[0])
		EventBus.toast_requested.emit(label + " tazeliğini yitiriyor. Depoyu kontrol et!", "warning")

func export_save_dict() -> Dictionary:
	return {
		"updated_at": last_saved_at,
		"restart_ms": restart_ms,
		"cash": cash,
		"rd_points": rd_points,
		"reputation": reputation,
		"raisa_score": raisa_score,
		"day": day,
		"day_progress":day_progress, "dispatch_period":dispatch_period,
		"season_index": season_index,
		"facility_level": facility_level,
		"active_room": active_room,
		"active_substrate": active_substrate,
		"selected_seed": selected_seed,
		"climate_temp_trim": climate_temp_trim,
		"climate_rh_trim": climate_rh_trim,
		"owned_equipment": owned_equipment,
		"machine_placements": machine_placements,
		"progression":progression.snapshot(),
		"tour_cargo":tour_cargo,
		"prepared_bags": prepared_bags,
		"supplies": supplies.export_data(),
		"ready_bag_mode": ready_bag_mode,
		"hired_workers": hired_workers,
		"shop_call":shop_call,"shop_plan":shop_plan.duplicate(),
		"shifts":shifts.duplicate(),
		"stock_cursor":_stock_cursor,
		"auto_sales": auto_sales, "mehmet_trip": mehmet_trip.duplicate(), "last_auto_shop":last_auto_shop,
		"auto_settings": auto_settings,
		"auto_buy_bags": auto_buy_bags,
		"company_founded": company_founded,
		"intro_seen": intro_seen, "intro_version": intro_version, "intro_checkpoint": intro_checkpoint,
		"guide_step": guide_step,
		"guide_reward_step": guide_reward_step,
		"besiktas_v1": story.state.duplicate(true),
		"first_harvest_done": first_harvest_done,
		"guide_dismissed": guide_dismissed,
		"cloud_nudge_shown": cloud_nudge_shown,
		"unlocked_districts": unlocked_districts,
		"inventory_kg": inventory_kg,
		"sude_tour": {"research":sude_research, "stops": _sude_stop_ids.duplicate(), "payments": _sude_tour_stop_payouts.duplicate(), "done": sude_tour_stops_done, "earned":sude_tour_earned_tl} if sude_tour_active else {},
		"inventory_age_days": inventory_age_days,
		"inventory_lots": storehouse.lots,
		"ledger": ledger.snapshot(),
		"adeks": adeks.snapshot(),
		"racks": racks,
		"team_state": team_state,
		"equipment_errands": errands.duplicate(true),
		"baron_dominance_pct": baron_dominance_pct,
		"completed_contracts": completed_contracts,
		"read_codex_entries": read_codex_entries,
		"completed_quests": completed_quests,
		"mushroom_mastery": mushroom_mastery,
		"donated_mold_samples": donated_mold_samples,
		"founder_boost_applied": founder_boost_applied,
		"ozone_shield_days": ozone_shield_days,
		"night_tariff_enabled": night_tariff_enabled,
		"tasting_bonus_days": tasting_bonus_days,
		"settings": settings
	}

func _write_local(json: String) -> bool:
	var temp := SAVE_PATH + ".tmp"
	var f := FileAccess.open(temp, FileAccess.WRITE)
	if f == null: return false
	var ok := f.store_string(json)
	f.flush()
	ok = ok and f.get_error() == OK
	f.close()
	if not ok: return false
	return DirAccess.rename_absolute(ProjectSettings.globalize_path(temp), ProjectSettings.globalize_path(SAVE_PATH)) == OK

func save_game(skip_cloud_queue: bool = false) -> bool:
	_autosave_elapsed = 0.0
	story.competition()
	var previous_time := last_saved_at
	if not skip_cloud_queue or last_saved_at <= 0:
		last_saved_at = int(Time.get_unix_time_from_system())
	var payload: Dictionary = export_save_dict()
	var local := payload.duplicate()
	local["local_write_ms"] = int(Time.get_unix_time_from_system()*1000)
	local["local_profile"] = local_profile
	var json := JSON.stringify(local)
	var saved := _write_local(json)
	if OS.has_feature("web"):
		var checkpoint = JavaScriptBridge.get_interface("pinsetCheckpoint")
		var mirrored: bool = checkpoint != null and checkpoint.write(json)
		saved = mirrored or (saved and OS.is_userfs_persistent())
	if not saved:
		last_saved_at = previous_time
		EventBus.toast_requested.emit("Yerel kayıt yazılamadı. Depolama alanını kontrol et.", "warning")
	if not skip_cloud_queue and get_tree() != null and get_tree().root != null and get_tree().root.has_node("CloudSaveService"):
		get_tree().root.get_node("CloudSaveService").queue_cloud_save(payload)
	return saved

func apply_save_dict(parsed: Dictionary, emit_refresh: bool = true) -> bool:
	if typeof(parsed) != TYPE_DICTIONARY or parsed.is_empty():
		return false
	last_saved_at = int(parsed.get("updated_at", last_saved_at))
	restart_ms = maxi(0,int(parsed.get("restart_ms",0)))
	cash = int(parsed.get("cash", cash))
	rd_points = int(parsed.get("rd_points", rd_points))
	reputation = int(parsed.get("reputation", reputation))
	raisa_score = int(parsed.get("raisa_score", raisa_score))
	day = int(parsed.get("day", day))
	day_progress = clampf(float(parsed.get("day_progress",0)),0,99.999)
	_last_period = get_time_period_id()
	season_index = int(parsed.get("season_index", season_index)) % SEASONS.size()
	facility_level = int(parsed.get("facility_level", facility_level))
	active_room = String(parsed.get("active_room", "fruiting_room"))
	if not is_room_unlocked(active_room):
		active_room = "fruiting_room"
	active_substrate = String(parsed.get("active_substrate", active_substrate))
	selected_seed = String(parsed.get("selected_seed", selected_seed))
	climate_temp_trim = clampi(int(parsed.get("climate_temp_trim", 0)), -3, 3)
	climate_rh_trim = clampi(int(parsed.get("climate_rh_trim", 0)), -3, 3)
	prepared_bags = maxi(0, int(parsed.get("prepared_bags", 0)))
	supplies.restore(parsed.get("supplies",{}),prepared_bags)
	ready_bag_mode = bool(parsed.get("ready_bag_mode", facility_level < 2))
	company_founded = bool(parsed.get("company_founded", false))
	intro_seen = bool(parsed.get("intro_seen", false))
	intro_version = int(parsed.get("intro_version",0))
	intro_checkpoint = int(parsed.get("intro_checkpoint",0)) if intro_version == INTRO_VERSION else 0
	# Rehber alanı olmayan eski kayıtlar rehberi tamamlanmış sayılır (devam eden oyuncuyu rahatsız etme)
	guide_step = clampi(int(parsed.get("guide_step", 8)), 0, 8)
	guide_reward_step = clampi(int(parsed.get("guide_reward_step",guide_step)),0,8)
	first_harvest_done = bool(parsed.get("first_harvest_done", guide_step >= 5 or facility_level > 1))
	guide_dismissed = bool(parsed.get("guide_dismissed", false))
	cloud_nudge_shown = bool(parsed.get("cloud_nudge_shown", false))
	baron_dominance_pct = float(parsed.get("baron_dominance_pct", baron_dominance_pct))
	donated_mold_samples = int(parsed.get("donated_mold_samples", donated_mold_samples))
	founder_boost_applied = bool(parsed.get("founder_boost_applied", founder_boost_applied))
	ozone_shield_days = maxf(0.0, float(parsed.get("ozone_shield_days", 0.0)))
	night_tariff_enabled = bool(parsed.get("night_tariff_enabled", false))
	tasting_bonus_days = maxf(0.0, float(parsed.get("tasting_bonus_days", 0.0)))
	if typeof(parsed.get("owned_equipment")) == TYPE_DICTIONARY:
		owned_equipment = parsed["owned_equipment"]
	_restore_placements(parsed.get("machine_placements"))
	shifts = parsed.shifts.duplicate() if parsed.get("shifts") is Dictionary else {}
	_restore_errands(parsed.get("equipment_errands"))
	if typeof(parsed.get("hired_workers")) == TYPE_DICTIONARY:
		hired_workers = parsed["hired_workers"].duplicate(true)
	var had_auto_sow := is_worker_hired("lab_technician") and bool(hired_workers.lab_technician.get("auto",true))
	auto_buy_bags = bool(parsed.get("auto_buy_bags",had_auto_sow or (parsed.get("auto_settings") is Dictionary and parsed.auto_settings.get("inoculate",false))))
	for job in hired_workers:
		if is_worker_hired(job): hired_workers[job].auto = true
	if typeof(parsed.get("auto_settings")) == TYPE_DICTIONARY:
		for ak in auto_settings.keys():
			if parsed["auto_settings"].has(ak):
				auto_settings[ak] = bool(parsed["auto_settings"][ak])
	_stock_cursor = maxi(0,int(parsed.get("stock_cursor",0)))%get_active_rack_count()
	_stock_timer = 0.0
	if not parsed.has("stock_cursor") and is_worker_hired("harvest_worker") and not is_worker_hired("lab_technician"):
		auto_settings.inoculate = true
	if typeof(parsed.get("inventory_kg")) == TYPE_DICTIONARY:
		inventory_kg = parsed["inventory_kg"]
	if typeof(parsed.get("inventory_age_days")) == TYPE_DICTIONARY:
		inventory_age_days = parsed["inventory_age_days"]
	else:
		inventory_age_days = {}
	storehouse.restore(parsed.get("inventory_lots",{}))
	ledger.restore(parsed.get("ledger",{}))
	adeks.restore(parsed.get("adeks",{}))
	if typeof(parsed.get("unlocked_districts")) == TYPE_ARRAY:
		unlocked_districts.clear()
		for d in parsed["unlocked_districts"]:
			unlocked_districts.append(String(d))
	story.restore(parsed.get("besiktas_v1", {}))
	auto_sales = parsed.get("auto_sales",true) == true
	last_auto_shop = int(parsed.get("last_auto_shop",-1))
	mehmet_trip = {}
	var trip = parsed.get("mehmet_trip")
	if trip is Dictionary and is_worker_hired("sales_helper") and not _sales_shop(int(trip.get("shop",-1))).is_empty():
		var returning := bool(trip.get("returning",false))
		if returning or (float(trip.get("kg",0))>0 and int(trip.get("gross",0))>0):
			mehmet_trip = {"shop":int(trip.shop),"returning":returning,"gross":int(trip.get("gross",0)),
				"kg":float(trip.get("kg",0)),"elapsed":maxf(0,float(trip.get("elapsed",0)))}
	shop_call = int(parsed.get("shop_call",-1))
	if not story.can_trade(shop_call): shop_call=-1
	shop_plan = {}
	var plan = parsed.get("shop_plan")
	if shop_call>0 and plan is Dictionary and int(plan.get("node",-1))==shop_call and GameData.mushroom_by_id.has(plan.get("mid","")):
		shop_plan={"node":shop_call,"mid":plan.mid,"kg":maxf(0,float(plan.get("kg",0))),"contract":str(plan.get("contract",""))}
	_restore_sude_tour(parsed.get("sude_tour"))
	if typeof(parsed.get("team_state")) == TYPE_DICTIONARY:
		for k in parsed["team_state"].keys():
			team_state[k] = parsed["team_state"][k]
	if typeof(parsed.get("completed_contracts")) == TYPE_DICTIONARY:
		completed_contracts = parsed["completed_contracts"]
	if typeof(parsed.get("read_codex_entries")) == TYPE_DICTIONARY:
		read_codex_entries = parsed["read_codex_entries"]
	if typeof(parsed.get("completed_quests")) == TYPE_DICTIONARY:
		completed_quests = parsed["completed_quests"]
	if typeof(parsed.get("mushroom_mastery")) == TYPE_DICTIONARY:
		mushroom_mastery = parsed["mushroom_mastery"]
	if typeof(parsed.get("settings")) == TYPE_DICTIONARY:
		for k in parsed["settings"].keys():
			settings[k] = parsed["settings"][k]
	if typeof(parsed.get("racks")) == TYPE_ARRAY:
		var saved_racks: Array = parsed["racks"]
		for i in range(mini(saved_racks.size(), racks.size())):
			if typeof(saved_racks[i]) == TYPE_DICTIONARY:
				for k in saved_racks[i].keys():
					racks[i][k] = saved_racks[i][k]
				if not racks[i].has("fruiting_opened"):
					racks[i]["fruiting_opened"] = float(racks[i].get("progress", 0.0)) >= 60.0
				if not racks[i].has("quality"):
					racks[i]["quality"] = 1.0
				if not racks[i].has("own_compost"):
					racks[i]["own_compost"] = false
				racks[i]["stage"] = String(SimTranslator.get_rack_stage(racks[i]).get("id", "empty"))

	active_crisis.clear()
	dispatch_period = str(parsed.get("dispatch_period",get_time_period_id())) if sude_tour_active else ""
	progression.restore(parsed.get("progression"))
	ledger.migrate_business()
	for key in ["four","lines","machines","second"]:
		if progression.job_done(key): progression.record(key)
	tour_cargo = parsed.get("tour_cargo",{}).duplicate() if sude_tour_active and parsed.get("tour_cargo") is Dictionary else {}
	EventBus.progression_changed.emit()
	EventBus.placement_changed.emit()
	# Yerel dosyayı bulut döngüsüne girmeden güncelle
	save_game(true)

	if emit_refresh:
		apply_audio_settings()
		EventBus.cash_changed.emit(cash, 0, Vector2.ZERO)
		EventBus.reputation_changed.emit(reputation)
		EventBus.rd_points_changed.emit(rd_points)
		EventBus.raisa_score_changed.emit(raisa_score)
		EventBus.facility_upgraded.emit(facility_level)
		EventBus.room_changed.emit(active_room)
		EventBus.company_founded_changed.emit(company_founded)
		EventBus.inventory_changed.emit()
		EventBus.team_updated.emit()
		EventBus.market_updated.emit()
		EventBus.guide_step_changed.emit(guide_step)
		EventBus.day_progressed.emit(day, get_season_id(), day_progress / 100.0)
		var active_cap: int = mini(get_active_rack_count(), racks.size())
		for i in range(active_cap):
			EventBus.rack_state_updated.emit(i + 1)
	return true

func load_game() -> bool:
	var parsed = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH)) if FileAccess.file_exists(SAVE_PATH) else {}
	if not parsed is Dictionary: parsed = {}
	if OS.has_feature("web"):
		var checkpoint = JavaScriptBridge.get_interface("pinsetCheckpoint")
		var raw: String = checkpoint.read() if checkpoint != null else ""
		var backup = JSON.parse_string(raw) if raw != "" else null
		if backup is Dictionary and backup.get("racks") is Array and int(backup.get("local_write_ms",0)) > int(parsed.get("local_write_ms",0)):
			parsed = backup
	local_profile = str(parsed.get("local_profile",""))
	return not parsed.is_empty() and apply_save_dict(parsed, false)

func reset_save_for_debug() -> void:
	start_new_game()

func start_new_game() -> bool:
	var previous := export_save_dict().duplicate(true)
	var previous_profile := local_profile
	var cloud = get_node_or_null("/root/CloudSaveService")
	if cloud and cloud.uid!="": local_profile=cloud.uid.sha256_text()
	restart_ms = maxi(restart_ms+1,int(Time.get_unix_time_from_system()*1000))
	# Replace the old file atomically through save_game. A failed write must
	# neither erase the checkpoint nor queue an empty campaign for upload.
	_restore_errands({})
	game_speed = 1.0
	dispatch_period = ""
	_last_mood_id = "cozy"
	_crisis_cooldown = 42.0
	cash = 3500
	rd_points = 10
	reputation = 5
	raisa_score = 15
	day = 1
	day_progress = 0.0
	_last_period = get_time_period_id()
	season_index = 0
	facility_level = 1
	active_room = "fruiting_room"
	active_substrate = "wheat_straw"
	selected_seed = "oyster"
	climate_temp_trim = 0
	climate_rh_trim = 0
	fresh_air_timer = 0.0
	owned_equipment = {"hand_sprayer": true}
	_init_placed_machines()
	prepared_bags = 0
	supplies.restore({},0)
	ready_bag_mode = true
	hired_workers = {}
	shifts.clear()
	shop_call = -1
	shop_plan = {}
	mehmet_trip = {}
	last_auto_shop = -1
	auto_sales = true
	auto_settings = {"inoculate": false, "shock": false, "harvest": false, "climate": false}
	auto_buy_bags = false
	company_founded = false
	intro_seen = false
	intro_checkpoint = 0
	intro_version = 0
	guide_step = 0
	guide_reward_step = 0
	first_harvest_done = false
	guide_dismissed = false
	cloud_nudge_shown = false
	last_saved_at = 0
	unlocked_districts = ["ihlamurdere"]
	inventory_kg = {"oyster": 2.5}
	inventory_age_days = {"oyster": 0.0}
	storehouse.lots.clear()
	team_state = {
		"can": {"level": 1, "room": "ev_odasi"},
		"doga": {"level": 1, "room": "ev_odasi"},
		"dogac": {"level": 1, "room": "ev_odasi"},
		"sude": {"level": 1, "room": "pazar_satis"}
	}
	baron_dominance_pct = 68.0
	completed_contracts = {}
	read_codex_entries = {}
	completed_quests = {}
	mushroom_mastery = {"oyster": 20}
	donated_mold_samples = 0
	active_crisis.clear()
	_stock_timer = 0.0
	_stock_cursor = 0
	_worker_auto_timer = 0.0
	_auto_step_timer = 0.0
	_auto_rack_cursor = 0
	ozone_shield_days = 0.0
	night_tariff_enabled = false
	tasting_bonus_days = 0.0
	ledger.restore({"package_level":1})
	adeks.restore({})
	story.restore({})
	_restore_sude_tour(null)
	_init_racks(40)
	if not save_game(true):
		local_profile = previous_profile
		apply_save_dict(previous,false)
		return false
	if cloud: cloud.queue_new_game(export_save_dict())
	EventBus.cash_changed.emit(cash, 0, Vector2.ZERO)
	EventBus.reputation_changed.emit(reputation)
	EventBus.rd_points_changed.emit(rd_points)
	EventBus.raisa_score_changed.emit(raisa_score)
	EventBus.facility_upgraded.emit(facility_level)
	EventBus.room_changed.emit(active_room)
	EventBus.company_founded_changed.emit(false)
	EventBus.inventory_changed.emit()
	EventBus.team_updated.emit()
	EventBus.market_updated.emit()
	EventBus.rack_state_updated.emit(1)
	EventBus.rack_state_updated.emit(2)
	EventBus.guide_step_changed.emit(guide_step)
	return true

func set_guide_step(step: int) -> void:
	var nxt: int = clampi(step, 0, 8)
	if nxt == guide_step:
		return
	guide_step = nxt
	EventBus.guide_step_changed.emit(guide_step)
	save_game()

func show_guide_again() -> void:
	progression.reset_lessons()
	guide_dismissed = false
	if facility_level >= 2:
		guide_step = 8
	elif guide_step >= 8:
		guide_step = 7 if progression.flags.has("sale") else (5 if first_harvest_done else 0)
	EventBus.guide_step_changed.emit(guide_step)
	save_game()

func apply_showcase_tier(target_lv: int) -> void:
	## Senaryo & Evre Gezgini (F12 / ?test=1): İstenen tesis aşamasına anında geçer
	var lv: int = clampi(target_lv, 1, 6)
	facility_level = lv
	ready_bag_mode = lv < 2
	company_founded = lv >= 3
	cash = maxi(cash, lv * 25000)
	reputation = maxi(reputation, lv * 8)
	rd_points = maxi(rd_points, lv * 20)
	if lv >= 2:
		for eid in ["compost_mixer", "auto_bagger_machine", "cold_lime_barrel", "auto_packaging_line", "modular_cold_room_2c"]:
			owned_equipment[eid] = true
		if not unlocked_districts.has("koyici"):
			unlocked_districts.append("koyici")
	if lv >= 3:
		for eid in ["home_pressure_cooker_15l", "diy_still_air_box", "industrial_cooker_120l", "commercial_split_chiller"]:
			owned_equipment[eid] = true
		for did in ["akaretler", "fulya_hal"]:
			if not unlocked_districts.has(did):
				unlocked_districts.append(did)
	if lv >= 4:
		for eid in ["liquid_culture_stirrer", "autoclave_mixer_bagger", "hepa_h14_laminar_flow", "ulpa_u15_filter"]:
			owned_equipment[eid] = true
		if not unlocked_districts.has("meydan_iskele"):
			unlocked_districts.append("meydan_iskele")
	if lv >= 5:
		for eid in ["phase3_tunnel_and_cookout", "iso_cleanroom_cordyceps_led", "freeze_dry_lyophilizer", "dual_extraction_and_mycoleather"]:
			owned_equipment[eid] = true
	if lv >= 6:
		owned_equipment["fed_batch_bioreactor_25d"] = true
		if not unlocked_districts.has("ortakoy"):
			unlocked_districts.append("ortakoy")
	_sync_placed_machines_from_owned()
	active_room = "fruiting_room"
	save_game()
	EventBus.cash_changed.emit(cash, 0, Vector2.ZERO)
	EventBus.reputation_changed.emit(reputation)
	EventBus.rd_points_changed.emit(rd_points)
	EventBus.facility_upgraded.emit(facility_level)
	EventBus.room_changed.emit(active_room)
	EventBus.company_founded_changed.emit(company_founded)
	EventBus.market_updated.emit()
	EventBus.inventory_changed.emit()
	EventBus.toast_requested.emit("Sv." + str(lv) + " aşamasına geçildi!", "success")

func set_rack_stage_for_debug(rack_id: int, stage_id: String) -> void:
	var idx: int = rack_id - 1
	if idx < 0 or idx >= racks.size():
		return
	var r: Dictionary = racks[idx]
	if String(r.get("mushroom_id", "")) == "":
		r["mushroom_id"] = selected_seed if selected_seed != "" else "oyster"
	r["mold_id"] = ""
	match stage_id:
		"compost":
			r["progress"] = 10.0
			r["fruiting_opened"] = false
		"incubation":
			r["progress"] = 40.0
			r["fruiting_opened"] = false
		"ready_to_fruit":
			r["progress"] = 55.0
			r["fruiting_opened"] = false
		"fruiting_pin":
			r["progress"] = 66.0
			r["fruiting_opened"] = true
		"fruiting_cap":
			r["progress"] = 86.0
			r["fruiting_opened"] = true
		"harvest_ready":
			r["progress"] = 100.0
			r["fruiting_opened"] = true
	r["stage"] = String(SimTranslator.get_rack_stage(r).get("id", "compost"))
	EventBus.rack_state_updated.emit(rack_id)
	save_game()

func unlock_everything_for_debug() -> void:
	apply_showcase_tier(6)
	cash = maxi(cash, 500000)
	for eq in GameData.equipment_db.get("items", []):
		owned_equipment[String(eq.get("id", ""))] = true
	_sync_placed_machines_from_owned()
	for w in GameData.besiktas_db.get("hireable_workers", []):
		var wid: String = String(w.get("id", ""))
		hired_workers[wid] = {"hired": true, "auto": true, "room": String(w.get("room_id", "fruiting_room"))}
	for m in GameData.mushrooms_db.get("list", []):
		var mid: String = String(m.get("id", ""))
		if float(inventory_kg.get(mid, 0.0)) < 12.0:
			inventory_kg[mid] = 15.0
			inventory_age_days[mid] = 0.0
	gift_bags(16-supplies.count("oyster"))
	save_game()
	EventBus.cash_changed.emit(cash, 0, Vector2.ZERO)
	EventBus.team_updated.emit()
	EventBus.market_updated.emit()
	EventBus.inventory_changed.emit()
	EventBus.facility_upgraded.emit(facility_level)
	EventBus.toast_requested.emit("Tüm makineler, mantarlar, işçiler ve bölgeler açıldı!", "success")

func apply_founder_max_state() -> void:
	facility_level = 6
	ready_bag_mode = false
	company_founded = true
	unlocked_districts = ["ihlamurdere", "koyici", "akaretler", "fulya_hal", "meydan_iskele", "ortakoy"]
	for eq in GameData.equipment_db.get("items", []):
		var eid: String = String(eq.get("id", ""))
		if eid != "":
			owned_equipment[eid] = true
	_sync_placed_machines_from_owned()
	for w in GameData.besiktas_db.get("hireable_workers", []):
		var wid: String = String(w.get("id", ""))
		if wid != "":
			hired_workers[wid] = {"hired": true, "auto": true, "room": String(w.get("room_id", "fruiting_room"))}
	for pid in ["can", "doga", "dogac", "sude"]:
		if team_state.has(pid):
			team_state[pid]["level"] = 5
	for m in GameData.mushrooms_db.get("list", []):
		var mid: String = String(m.get("id", ""))
		if mid != "":
			mushroom_mastery[mid] = maxi(int(mushroom_mastery.get(mid, 0)), 1000)
	cash = maxi(cash, 2500000)
	reputation = maxi(reputation, 120)
	rd_points = maxi(rd_points, 500)
	intro_seen = true
	intro_version = INTRO_VERSION
	guide_step = 8
	founder_boost_applied = true
	save_game()
	EventBus.cash_changed.emit(cash, 0, Vector2.ZERO)
	EventBus.reputation_changed.emit(reputation)
	EventBus.rd_points_changed.emit(rd_points)
	EventBus.facility_upgraded.emit(facility_level)
	EventBus.room_changed.emit(active_room)
	EventBus.company_founded_changed.emit(true)
	EventBus.inventory_changed.emit()
	EventBus.team_updated.emit()
	EventBus.market_updated.emit()
	EventBus.guide_step_changed.emit(guide_step)
	for i in range(mini(get_active_rack_count(), racks.size())):
		EventBus.rack_state_updated.emit(i + 1)
	EventBus.toast_requested.emit("Kurucu VIP Hesap: Sv.6 Biyoteknoloji Üssü tam seviye açıldı!", "success")

func sow_quote(mid: String, rack_id := 0, choice := "") -> Dictionary:
	if not is_mushroom_unlocked(mid): return {}
	var ids := []
	for i in mini(get_active_rack_count(),racks.size()):
		if rack_id!=0 and i+1!=rack_id: continue
		if racks[i].mushroom_id=="" and racks[i].mold_id=="": ids.append(i+1)
	var base := choice if base_allowed(mid,choice) else base_for(mid)
	var free := mini(available_bags(mid),ids.size())
	var price := get_bag_cost_tl(base)
	var buy := mini(ids.size()-free,floori(maxi(cash,0)/float(price)))
	return {"ids":ids,"base":base,"mid":mid,"free":free,"buy":buy,"cost":price*buy,"count":free+buy}

func confirm_sowing(quote: Dictionary, rack_id: int) -> bool:
	if quote.is_empty() or quote!=sow_quote(quote.mid,rack_id,quote.base) or quote.count==0: return false
	if quote.buy>0: active_substrate=quote.base
	var previous_seed := selected_seed
	for id in quote.ids.slice(0,quote.count):
		if not inoculate_rack(id,quote.mid,true): return false
	if rack_id==0:
		selected_seed=previous_seed
		EventBus.toast_requested.emit("%d raf ekildi   •   %s" % [quote.count,GameData.mushroom_by_id[quote.mid].ui.name],"success")
	save_game()
	return true

func batch_inoculate_all_empty() -> int:
	var cap: int = mini(get_active_rack_count(), racks.size())
	var count: int = 0
	for i in range(cap):
		var r: Dictionary = racks[i]
		if String(r.get("mushroom_id", "")) == "" and String(r.get("mold_id", "")) == "":
			if available_bags(get_rack_auto_seed(i+1)) <= 0 and cash < get_bag_cost_tl(base_for(get_rack_auto_seed(i+1))):
				continue
			if inoculate_rack(i + 1, get_rack_auto_seed(i + 1), true):
				count += 1
	if count > 0:
		save_game()
		EventBus.toast_requested.emit("%d boş raf toplu aşılandı!" % count, "success")
	else:
		EventBus.toast_requested.emit("Aşılanacak uygun boş raf veya bütçe yok.", "info")
	return count

func batch_shock_all_ready() -> int:
	var cap: int = mini(get_active_rack_count(), racks.size())
	var count: int = 0
	for i in range(cap):
		var r: Dictionary = racks[i]
		if String(r.get("stage", "")) == "ready_to_fruit" and String(r.get("mold_id", "")) == "":
			if open_rack_for_fruiting(i + 1, true):
				count += 1
	if count > 0:
		save_game()
		EventBus.toast_requested.emit("%d hazır raf toplu şoklandı!" % count, "success")
	else:
		EventBus.toast_requested.emit("Şoklanmaya hazır raf bulunamadı.", "info")
	return count

func batch_harvest_all_ready() -> int:
	var cap: int = mini(get_active_rack_count(), racks.size())
	var count: int = 0
	for i in range(cap):
		var r: Dictionary = racks[i]
		if String(r.get("mushroom_id", "")) != "" and String(r.get("mold_id", "")) == "" and (float(r.get("progress", 0.0)) >= 99.95 or String(r.get("stage", "")) == "harvest_ready"):
			if harvest_rack(i + 1, true) > 0.0:
				count += 1
	if count > 0:
		if count>=2: progression.record("bulk")
		save_game()
		EventBus.toast_requested.emit("%d olgun raf toplu hasat edildi!" % count, "success")
	else:
		EventBus.toast_requested.emit("Hasada hazır raf bulunamadı.", "info")
	return count

func run_ozone_sterilization() -> bool:
	if cash < 450:
		EventBus.toast_requested.emit("Ozon sterilizasyonu için 450 TL gerekli!", "warning")
		return false
	cash -= 450
	var cap: int = mini(get_active_rack_count(), racks.size())
	for i in range(cap):
		if String(racks[i].get("mold_id", "")) != "":
			racks[i]["mold_id"] = ""
			EventBus.rack_state_updated.emit(i + 1)
	ozone_shield_days = 1.0
	EventBus.cash_changed.emit(cash, -450, Vector2.ZERO)
	EventBus.market_updated.emit()
	EventBus.toast_requested.emit("Ozon sterilizasyonu tamamlandı! Küfler temizlendi ve 1 gün -%70 küf kalkanı aktif.", "success")
	PlatformService.trigger_light_haptic(20)
	save_game()
	return true

func toggle_night_tariff_mode() -> bool:
	night_tariff_enabled = not night_tariff_enabled
	EventBus.market_updated.emit()
	EventBus.toast_requested.emit("Gece Tarifesi açıldı (-%35 elektrik gideri)!" if night_tariff_enabled else "Gece Tarifesi kapatıldı.", "info")
	PlatformService.trigger_light_haptic(12)
	save_game()
	return night_tariff_enabled

func host_gourmet_tasting_event() -> bool:
	if tasting_bonus_days > 0.0:
		EventBus.toast_requested.emit("Gurme Tadım Günü bonusu zaten aktif!", "info")
		return false
	if cash < 600:
		EventBus.toast_requested.emit("Gurme Tadım Günü için 600 TL gerekli!", "warning")
		return false
	cash -= 600
	reputation += 4
	tasting_bonus_days = 1.0
	EventBus.cash_changed.emit(cash, -600, Vector2.ZERO)
	EventBus.reputation_changed.emit(reputation)
	EventBus.market_updated.emit()
	EventBus.toast_requested.emit("Gurme Tadım Günü düzenlendi! +4 İtibar ve 1 gün +%20 satış bonusu!", "success")
	PlatformService.trigger_light_haptic(22)
	save_game()
	return true
