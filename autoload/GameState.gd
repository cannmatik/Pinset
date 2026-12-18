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
var placed_machines: Dictionary = {}
var prepared_bags: int = 0
var ready_bag_mode: bool = true
var hired_workers: Dictionary = {}
var company_founded: bool = false
var intro_seen: bool = false
# Raisa Hoca başlangıç rehberi: 0..5 aktif adım, 6 = tamamlandı
var guide_step: int = 0
var guide_dismissed: bool = false
var cloud_nudge_shown: bool = false
var simulation_active: bool = true
var last_saved_at: int = 0

var unlocked_districts: Array[String] = ["ihlamurdere"]
var inventory_kg: Dictionary = {}
var inventory_age_days: Dictionary = {}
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

var active_crisis: Dictionary = {}
var _last_period: String = "day"
var _last_mood_id: String = "cozy"
var _crisis_cooldown: float = 42.0
var _worker_auto_timer: float = 0.0
var _rng := RandomNumberGenerator.new()

# Sude 3 Dükkan Satış Turu durumu
var sude_tour_active: bool = false
var sude_tour_stops_done: int = 0
var sude_tour_stops_total: int = 3
var sude_tour_earned_tl: int = 0
var sude_tour_activity: String = ""
var _sude_tour_stop_payouts: Array[int] = []
var _sude_tour_bg_timer: float = 0.0

func _ready() -> void:
	_rng.randomize()
	sude_tour_active = false
	sude_tour_stops_done = 0
	sude_tour_earned_tl = 0
	sude_tour_activity = ""
	_sude_tour_stop_payouts.clear()
	_sude_tour_bg_timer = 0.0
	_init_racks(40)
	_init_placed_machines()
	if not FileAccess.file_exists(SAVE_PATH):
		inventory_kg = {"oyster": 2.5}
		inventory_age_days = {"oyster": 0.0}
	else:
		load_game()
	_sync_placed_machines_from_owned()
	_last_period = get_time_period_id()
	apply_audio_settings()

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_APPLICATION_FOCUS_OUT:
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
			"mold_id": ""
		})

func _init_placed_machines() -> void:
	placed_machines.clear()
	for rm in FACILITY_ROOMS:
		placed_machines[String(rm["id"])] = []
	placed_machines["fruiting_room"] = ["hand_sprayer"]

func _sync_placed_machines_from_owned() -> void:
	for rm in FACILITY_ROOMS:
		var rid := String(rm["id"])
		if not placed_machines.has(rid) or typeof(placed_machines[rid]) != TYPE_ARRAY:
			placed_machines[rid] = []
	for eq_id in owned_equipment.keys():
		if not bool(owned_equipment[eq_id]):
			continue
		var eq: Dictionary = GameData.equipment_by_id.get(String(eq_id), {})
		var target_room: String = String(eq.get("room_id", "fruiting_room"))
		if not placed_machines.has(target_room):
			target_room = "fruiting_room"
		var arr: Array = placed_machines[target_room]
		if not arr.has(String(eq_id)):
			arr.append(String(eq_id))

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
	return 1

func get_room_name_tr(room_id: String) -> String:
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
	EventBus.room_changed.emit(active_room)
	return true

func place_machine_in_room(eq_id: String, room_id: String = "") -> bool:
	if not bool(owned_equipment.get(eq_id, false)):
		return false
	var eq: Dictionary = GameData.equipment_by_id.get(eq_id, {})
	var target_room: String = room_id if room_id != "" else String(eq.get("room_id", "fruiting_room"))
	if not placed_machines.has(target_room):
		placed_machines[target_room] = []
	var arr: Array = placed_machines[target_room]
	if not arr.has(eq_id):
		arr.append(eq_id)
	EventBus.machine_placed.emit(target_room, eq_id)
	save_game()
	return true

func get_machines_in_room(room_id: String) -> Array:
	if not placed_machines.has(room_id):
		return []
	return placed_machines[room_id]

func get_compost_batch_size() -> int:
	var sz: int = 4
	if bool(owned_equipment.get("compost_mixer", false)):
		sz += 2
	if bool(owned_equipment.get("auto_bagger_machine", false)):
		sz += 3
	return sz

func get_own_compost_batch_cost_tl() -> int:
	var sz: int = get_compost_batch_size()
	var per_bag: float = float(get_bag_cost_tl()) * 0.55
	if bool(owned_equipment.get("compost_mixer", false)):
		per_bag *= 0.80
	return maxi(30, int(round(per_bag * float(sz))))

func produce_own_compost_batch() -> int:
	if not is_room_unlocked("compost_room"):
		EventBus.toast_requested.emit("Kendi kompostunu üretmek için Sv.2 Külüstür Konteyner gerekli!", "warning")
		return 0
	var batch_sz: int = get_compost_batch_size()
	var cost: int = get_own_compost_batch_cost_tl()
	if cash < cost:
		EventBus.toast_requested.emit("Kompost harcı hazırlamak için " + str(cost) + " TL gerekli!", "warning")
		return 0
	cash -= cost
	prepared_bags += batch_sz
	ready_bag_mode = false
	EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
	EventBus.inventory_changed.emit()
	EventBus.toast_requested.emit("+" + str(batch_sz) + " kendi kompost poşetimiz hazır! (Stok: " + str(prepared_bags) + ")", "success")
	PlatformService.trigger_light_haptic(18)
	save_game()
	return batch_sz

func has_packaging_bonus() -> bool:
	if bool(owned_equipment.get("auto_packaging_line", false)):
		return true
	var pk: Dictionary = hired_workers.get("packaging_clerk", {})
	return bool(pk.get("hired", false)) and bool(pk.get("auto", true))

func get_packaging_bonus_mult() -> float:
	return 1.18 if has_packaging_bonus() else 1.0

func get_lab_sterile_level_tr() -> String:
	if bool(owned_equipment.get("ulpa_u15_filter", false)):
		return "ULPA U15 Ultra-Steril (+%15 Verim)"
	if bool(owned_equipment.get("hepa_h14_laminar_flow", false)):
		return "HEPA H14 Steril Perde (-%75 Bulaşma)"
	if bool(owned_equipment.get("diy_still_air_box", false)):
		return "Durgun Hava Kutusu (-%60 Misel Masrafı)"
	return "Temel Steril Masa (Alevli Aşılama)"

func get_packing_status_tr() -> String:
	var parts: Array[String] = []
	if bool(owned_equipment.get("modular_cold_room_2c", false)):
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
	EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
	EventBus.worker_hired.emit(wid)
	EventBus.team_updated.emit()
	EventBus.market_updated.emit()
	EventBus.toast_requested.emit(String(w.get("name", wid)) + " ekibe katıldı (Otomasyon aktif)!", "success")
	PlatformService.trigger_light_haptic(20)
	save_game()
	return true

func toggle_worker_auto(wid: String) -> bool:
	if not is_worker_hired(wid):
		return false
	var cur: bool = bool(hired_workers[wid].get("auto", true))
	hired_workers[wid]["auto"] = not cur
	EventBus.team_updated.emit()
	EventBus.market_updated.emit()
	save_game()
	return bool(hired_workers[wid]["auto"])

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
	EventBus.toast_requested.emit("Şirketimiz resmen kuruldu! Market/şef kontratları açıldı — Kral Rıfkı artık peşimizde!", "success")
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
			"label": "İtibar: " + str(reputation) + " / " + str(req_rep) + " ★",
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

func upgrade_facility() -> bool:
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
	if facility_level >= 2:
		ready_bag_mode = false
	EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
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
		base_temp += float(sub_sim.get("overheat_c_bonus", 0.0)) * 0.45

	if owned_equipment.get("evaporative_pet_panel", false):
		base_temp -= 4.5
		base_rh += 5.5
	if owned_equipment.get("commercial_split_chiller", false):
		base_temp = clampf(base_temp - 5.0, 14.0, 20.0)
	if owned_equipment.get("diy_ultrasonic_humidifier", false):
		base_rh += 6.5
	if owned_equipment.get("hepa_fresh_air_fan", false):
		base_co2 = minf(base_co2, 650.0)
	var can_lv: int = int(team_state.get("can", {}).get("level", 1))
	if String(team_state.get("can", {}).get("room", "")) == "ev_odasi":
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
	save_game()

func _process(delta: float) -> void:
	if not simulation_active or game_speed <= 0.0:
		return
	var dt: float = delta * game_speed
	day_progress += dt * (100.0 / SECONDS_PER_GAME_DAY)
	if day_progress >= 100.0:
		day_progress = 0.0
		_advance_day()

	var cur_period: String = get_time_period_id()
	if cur_period != _last_period:
		_last_period = cur_period
		EventBus.time_period_changed.emit(cur_period, get_time_period_name_tr())

	EventBus.day_progressed.emit(day, get_season_id(), day_progress / 100.0)
	_step_racks(dt)
	_step_worker_automation(dt)
	_step_sude_tour_bg(delta)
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
	var lc_mult: float = 1.45 if owned_equipment.get("liquid_culture_stirrer", false) else 1.0
	var hum_mult: float = 1.10 if owned_equipment.get("diy_ultrasonic_humidifier", false) else 1.0
	var can_bonus: float = 1.0 + 0.08 * float(int(team_state.get("can", {}).get("level", 1)))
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
		r["quality"] = clampf(float(r.get("quality", 1.0)) + q_delta * (dt / 10.0), 0.65, 1.25)

		var prev_p: float = cur_prog
		var prev_stage: String = String(r.get("stage", st_id))
		var speed_mult: float = lc_mult * hum_mult * can_bonus * climate_mult * koyici_mult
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
		if next_stage == "ready_to_fruit" and prev_stage != "ready_to_fruit":
			EventBus.toast_requested.emit("Raf #" + str(r["id"]) + " kuluçkayı bitirdi! Şoklamak / poşeti çizmek için rafa tıkla.", "info")
		if int(r["progress"]) != int(prev_p) or next_stage != prev_stage:
			EventBus.rack_state_updated.emit(r["id"])

func _step_worker_automation(dt: float) -> void:
	if hired_workers.is_empty():
		return
	_worker_auto_timer += dt
	if _worker_auto_timer < 12.0:
		return
	_worker_auto_timer = 0.0

	# 1. Kompost & Poşetleme Ustası -> otomatik kendi poşeti hazırlar
	if _is_worker_auto("compost_master") and is_room_unlocked("compost_room"):
		if prepared_bags < 4 and cash >= get_own_compost_batch_cost_tl():
			produce_own_compost_batch()

	var cap: int = get_active_rack_count()
	# 2. Hasat İşçisi -> olgunlaşan rafları otomatik hasat eder
	if _is_worker_auto("harvest_worker"):
		for i in range(mini(cap, racks.size())):
			var r: Dictionary = racks[i]
			if String(r.get("mushroom_id", "")) != "" and String(r.get("mold_id", "")) == "" and float(r.get("progress", 0.0)) >= 100.0:
				harvest_rack(i + 1)
				break

	# 3. Kuluçka & İklim Bakıcısı -> kuluçkası biten rafları otomatik şoklar
	if _is_worker_auto("incubation_keeper"):
		for i in range(mini(cap, racks.size())):
			var r: Dictionary = racks[i]
			if String(r.get("stage", "")) == "ready_to_fruit" and String(r.get("mold_id", "")) == "":
				open_rack_for_fruiting(i + 1)

	# 4. Lab Aşılama Teknisyeni -> boş rafları otomatik steril aşılar
	if _is_worker_auto("lab_technician"):
		for i in range(mini(cap, racks.size())):
			var r: Dictionary = racks[i]
			if String(r.get("mushroom_id", "")) == "" and String(r.get("mold_id", "")) == "":
				if prepared_bags > 0 or cash >= get_bag_cost_tl():
					inoculate_rack(i + 1, selected_seed)
				break

func _is_worker_auto(wid: String) -> bool:
	var st: Dictionary = hired_workers.get(wid, {})
	return bool(st.get("hired", false)) and bool(st.get("auto", true))

func set_game_speed(spd: float) -> void:
	game_speed = clampf(spd, 0.0, 3.0)
	EventBus.game_speed_changed.emit(game_speed)

func is_mushroom_unlocked(m_id: String) -> bool:
	match m_id:
		"oyster":
			return true
		"pink_yellow_oyster":
			return facility_level >= 2
		"king_oyster":
			return owned_equipment.get("industrial_cooker_120l", false) and owned_equipment.get("diy_still_air_box", false)
		"shiitake":
			return facility_level >= 3 and owned_equipment.get("home_pressure_cooker_15l", false)
		"lions_mane":
			return facility_level >= 4 and owned_equipment.get("liquid_culture_stirrer", false)
		"chestnut_button":
			return owned_equipment.get("phase3_tunnel_and_cookout", false)
		"reishi":
			return owned_equipment.get("autoclave_mixer_bagger", false) and owned_equipment.get("hepa_h14_laminar_flow", false)
		"maitake":
			return owned_equipment.get("iso_cleanroom_cordyceps_led", false) and owned_equipment.get("commercial_split_chiller", false)
		"cordyceps":
			return owned_equipment.get("autoclave_mixer_bagger", false) and owned_equipment.get("iso_cleanroom_cordyceps_led", false)
		"truffle_isolate":
			return facility_level >= 6 and owned_equipment.get("fed_batch_bioreactor_25d", false)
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
			sub_hint = "Şefin Altın Harcı"
		"chestnut_button":
			req_lv = 5
			eq_ids = ["phase3_tunnel_and_cookout"]
			sub_hint = "Olgun Kompost & Torf Örtü"
		"reishi":
			req_lv = 4
			eq_ids = ["autoclave_mixer_bagger", "hepa_h14_laminar_flow"]
			sub_hint = "Şefin Altın Harcı"
		"maitake":
			req_lv = 5
			eq_ids = ["iso_cleanroom_cordyceps_led", "commercial_split_chiller"]
			sub_hint = "Meşe & Şefin Altın Harcı"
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
		if not bool(owned_equipment.get(eid, false)):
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

func set_active_substrate(sub_id: String) -> void:
	if GameData.substrate_by_id.has(sub_id):
		active_substrate = sub_id
		var sub_name: String = String(GameData.substrate_by_id[sub_id].get("ui", {}).get("name", sub_id))
		EventBus.toast_requested.emit("Aktif harç: " + sub_name, "info")
		save_game()

func get_bag_cost_tl(sub_id: String = "") -> int:
	var sid: String = sub_id if sub_id != "" else active_substrate
	var sub_def: Dictionary = GameData.substrate_by_id.get(sid, {})
	var bag_cost: int = int(sub_def.get("sim", {}).get("cost_per_bag_tl", 58))
	if owned_equipment.get("cold_lime_barrel", false):
		bag_cost = int(round(bag_cost * 0.65))
	var doga_lv: int = int(team_state.get("doga", {}).get("level", 1))
	bag_cost = maxi(8, int(round(bag_cost * (1.0 - 0.03 * float(doga_lv - 1)))))
	return bag_cost

func inoculate_rack(rack_id: int, mushroom_id: String = "") -> bool:
	var idx: int = rack_id - 1
	if idx < 0 or idx >= get_active_rack_count():
		return false
	var m_id: String = mushroom_id if mushroom_id != "" else selected_seed
	if not is_mushroom_unlocked(m_id):
		EventBus.toast_requested.emit("Bu mantar kültürü henüz kilitli!", "warning")
		return false

	var using_own_bag: bool = prepared_bags > 0
	var spent_cost: int = 0
	var start_prog: float = 0.0
	if using_own_bag:
		prepared_bags -= 1
		start_prog = 0.0
	else:
		# Lv.1 (veya stok yokken): Hazır Aşılanmış Kompost Poşeti -> %35 kuluçka ilerlemesiyle başlar!
		spent_cost = get_bag_cost_tl()
		if cash < spent_cost:
			EventBus.toast_requested.emit("Hazır kompost poşeti için nakit yetersiz!", "warning")
			return false
		cash -= spent_cost
		start_prog = 35.0 if ready_bag_mode else 0.0

	selected_seed = m_id
	var start_stage: String = String(SimTranslator.get_growth_stage(start_prog, false).get("id", "compost"))
	racks[idx]["mushroom_id"] = m_id
	racks[idx]["substrate_id"] = active_substrate
	racks[idx]["progress"] = start_prog
	racks[idx]["fruiting_opened"] = false
	racks[idx]["stage"] = start_stage
	racks[idx]["quality"] = 1.0
	racks[idx]["own_compost"] = using_own_bag
	racks[idx]["mold_id"] = ""
	if spent_cost > 0:
		EventBus.cash_changed.emit(cash, -spent_cost, Vector2.ZERO)
	else:
		EventBus.inventory_changed.emit()
	EventBus.rack_state_updated.emit(rack_id)
	EventBus.rack_conditioned.emit(rack_id)
	PlatformService.trigger_light_haptic(15)
	return true

func open_rack_for_fruiting(rack_id: int) -> bool:
	var idx: int = rack_id - 1
	if idx < 0 or idx >= get_active_rack_count():
		return false
	var r: Dictionary = racks[idx]
	if String(r.get("mushroom_id", "")) == "" or String(r.get("mold_id", "")) != "":
		return false
	if bool(r.get("fruiting_opened", false)) or float(r.get("progress", 0.0)) < 55.0:
		return false
	r["fruiting_opened"] = true
	r["progress"] = maxf(56.0, float(r.get("progress", 55.0)))
	r["stage"] = "fruiting"
	EventBus.rack_state_updated.emit(rack_id)
	EventBus.rack_conditioned.emit(rack_id)
	EventBus.toast_requested.emit("Raf #" + str(rack_id) + " çizilip soğuk şoklandı! Pin ve şapka gelişimi başladı.", "success")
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
		if active_crisis.get("rack_id", -1) == rack_id and not active_crisis.is_empty():
			EventBus.crisis_card_triggered.emit(active_crisis)
			return
		_clear_rack(idx)
		EventBus.rack_state_updated.emit(rack_id)
		EventBus.toast_requested.emit("Raf #" + str(rack_id) + " temizlenip karantinaya alındı (" + mid + ").", "success")
	elif String(r.get("mushroom_id", "")) == "":
		EventBus.toast_requested.emit("Raf #" + str(rack_id) + " boş ve steril. Yeni kompost aşılamaya hazır.", "info")
	else:
		var m_name: String = String(GameData.mushroom_by_id.get(r["mushroom_id"], {}).get("ui", {}).get("name", "Mantar"))
		var st: Dictionary = SimTranslator.get_rack_stage(r)
		EventBus.toast_requested.emit(m_name + " • " + String(st.get("name", "")) + ": " + String(st.get("hint", "")), "info")

func harvest_rack(rack_id: int) -> float:
	var idx: int = rack_id - 1
	if idx < 0 or idx >= get_active_rack_count():
		return 0.0
	var r: Dictionary = racks[idx]
	if r["mushroom_id"] == "" or float(r.get("progress", 0.0)) < 100.0 or String(r.get("mold_id", "")) != "":
		return 0.0
	var m_id: String = r["mushroom_id"]
	var m_def: Dictionary = GameData.mushroom_by_id.get(m_id, {})
	var sub_id: String = String(r.get("substrate_id", active_substrate))
	var sub_def: Dictionary = GameData.substrate_by_id.get(sub_id, {})
	var base_kg: float = float(m_def.get("sim", {}).get("yield_kg", 3.0))
	var be_mult: float = float(sub_def.get("sim", {}).get("be_mult", 1.0))
	var doga_lv: int = int(team_state.get("doga", {}).get("level", 1))
	var doga_bonus: float = 1.0 + 0.04 * float(doga_lv - 1)
	var qual_mult: float = clampf(float(r.get("quality", 1.0)), 0.65, 1.25)
	var own_mult: float = 1.15 if bool(r.get("own_compost", false)) else 1.0
	if bool(r.get("own_compost", false)) and bool(owned_equipment.get("auto_bagger_machine", false)):
		own_mult *= 1.08
	var lab_mult: float = 1.12 if is_room_unlocked("spawn_lab_room") else 1.0
	if bool(owned_equipment.get("ulpa_u15_filter", false)):
		lab_mult *= 1.15

	var total_kg: float = snappedf(base_kg * be_mult * doga_bonus * qual_mult * own_mult * lab_mult, 0.1)
	inventory_kg[m_id] = snappedf(float(inventory_kg.get(m_id, 0.0)) + total_kg, 0.1)
	inventory_age_days[m_id] = 0.0
	mushroom_mastery[m_id] = mini(100, int(mushroom_mastery.get(m_id, 0)) + 4)
	_clear_rack(idx)
	EventBus.rack_state_updated.emit(rack_id)
	EventBus.rack_harvested.emit(rack_id, m_id, total_kg)
	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	PlatformService.unlock_achievement("ACH_FIRST_FLUSH")
	PlatformService.trigger_light_haptic(25)
	var m_name: String = String(m_def.get("ui", {}).get("name", m_id))
	var q_note: String = " (Üstün Kalite!)" if qual_mult >= 1.10 else ""
	EventBus.toast_requested.emit(m_name + " flaş hasadı: +" + str(total_kg) + " kg!" + q_note, "success")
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
	var dogac_lv: int = int(team_state.get("dogac", {}).get("level", 1))
	var defense_mult: float = maxf(0.45, 1.0 - 0.06 * float(dogac_lv - 1))
	if bool(owned_equipment.get("ulpa_u15_filter", false)):
		defense_mult *= 0.65
	_crisis_cooldown -= dt * speed_mult * defense_mult
	if _crisis_cooldown > 0.0:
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
			return bool(owned_equipment.get(req, false))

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

func resolve_crisis(choice_id: String) -> void:
	if active_crisis.is_empty():
		return
	var cr: Dictionary = active_crisis.get("crisis", {})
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
				toast_msg = "Ucuz pamuk harcı uyarısı! -650 TL idari düzenleme gideri."
				toast_tone = "warning"
			else:
				reputation += 4
				EventBus.reputation_changed.emit(reputation)
				toast_msg = "Temiz harçla denetimden geçildi! +4 İtibar."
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

func dispatch_tasting_tour(dist_id: String) -> bool:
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
		unit_price *= (1.0 + 0.05 * float(sude_lv - 1))
		unit_price *= get_packaging_bonus_mult()
		if unlocked_districts.has("akaretler") or district_id == "akaretler":
			unit_price *= 1.18
	if unlocked_districts.has("meydan_iskele"):
		unit_price *= 1.12
	var is_processed: bool = owned_equipment.get("hot_air_dehydrator", false) or owned_equipment.get("freeze_dry_lyophilizer", false) or owned_equipment.get("dual_extraction_and_mycoleather", false)
	if owned_equipment.get("dual_extraction_and_mycoleather", false) and m_id in ["reishi", "truffle_isolate"]:
		unit_price *= 1.65
	elif owned_equipment.get("freeze_dry_lyophilizer", false):
		unit_price *= 2.5
	elif owned_equipment.get("hot_air_dehydrator", false):
		unit_price *= 1.75
	if channel != "hal" and (unlocked_districts.has("ortakoy") or district_id == "ortakoy") and (is_processed or district_id == "ortakoy"):
		unit_price *= 1.25
	return maxi(50, int(round(unit_price)))

func sell_mushroom(m_id: String, channel: String, district_id: String = "") -> int:
	var kg: float = float(inventory_kg.get(m_id, 0.0))
	if kg <= 0.05:
		return 0
	var target_dist: String = district_id
	if target_dist == "":
		if channel == "hal":
			target_dist = "fulya_hal" if unlocked_districts.has("fulya_hal") else "ihlamurdere"
		else:
			target_dist = get_best_direct_district()
	var unit_p: int = get_mushroom_unit_price(m_id, channel, target_dist)
	var earned: int = int(round(kg * float(unit_p)))
	inventory_kg[m_id] = 0.0
	inventory_age_days[m_id] = 0.0
	cash += earned
	if channel == "b2b":
		baron_dominance_pct = maxf(0.0, baron_dominance_pct - 0.8)
		reputation += 1
		EventBus.reputation_changed.emit(reputation)
	EventBus.cash_changed.emit(cash, earned, Vector2.ZERO)
	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	var m_name: String = String(GameData.mushroom_by_id.get(m_id, {}).get("ui", {}).get("name", m_id))
	var ch_txt: String = "Doğrudan Beşiktaş" if channel == "b2b" else "Fulya Hal (-%12.6)"
	var target_node: int = get_district_center_node(target_dist)
	EventBus.courier_dispatched.emit(target_dist, target_node, m_name + " (" + ch_txt + ")", earned)
	EventBus.toast_requested.emit(m_name + " (" + ch_txt + "): +" + str(earned) + " TL", "success")
	save_game()
	return earned

func start_sude_sales_tour() -> Dictionary:
	if sude_tour_active:
		return {"ok": false, "reason": "busy"}
	var total_kg: float = 0.0
	var total_expected: int = 0
	var target_dist: String = get_best_direct_district()
	for m_id in inventory_kg.keys():
		var kg: float = float(inventory_kg[m_id])
		if kg <= 0.05:
			continue
		total_kg += kg
		var unit_p: float = float(get_mushroom_unit_price(m_id, "b2b", target_dist))
		total_expected += int(round(kg * unit_p * 1.25))
	if total_kg <= 0.05 or total_expected <= 0:
		return {"ok": false, "reason": "empty"}

	for m_id in inventory_kg.keys():
		inventory_kg[m_id] = 0.0
		inventory_age_days[m_id] = 0.0

	var p1: int = int(floor(float(total_expected) * 0.30))
	var p2: int = int(floor(float(total_expected) * 0.35))
	var p3: int = maxi(1, total_expected - p1 - p2)
	_sude_tour_stop_payouts = [p1, p2, p3]
	sude_tour_active = true
	sude_tour_stops_done = 0
	sude_tour_stops_total = 3
	sude_tour_earned_tl = 0
	sude_tour_activity = "Ihlamurdere manavıyla pazarlık yapıyor"
	_sude_tour_bg_timer = 7.5

	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	EventBus.sude_tour_started.emit(snappedf(total_kg, 0.1), total_expected)
	EventBus.toast_requested.emit("Sude " + str(snappedf(total_kg, 0.1)) + " kg mantarla Beşiktaş dükkan turuna çıktı (+%25)!", "success")
	save_game()
	return {"ok": true, "total_kg": snappedf(total_kg, 0.1), "expected_tl": total_expected}

func complete_sude_tour_stop(shop_name: String = "Beşiktaş Esnafı") -> int:
	if not sude_tour_active:
		return 0
	var idx: int = sude_tour_stops_done
	var pay: int = _sude_tour_stop_payouts[idx] if idx < _sude_tour_stop_payouts.size() else 0
	if pay > 0:
		cash += pay
		EventBus.cash_changed.emit(cash, pay, Vector2.ZERO)
	sude_tour_stops_done += 1
	sude_tour_earned_tl += pay
	_sude_tour_bg_timer = 7.5
	var next_acts := [
		"Köyiçi esnafına tadım yaptırıyor",
		"Çarşı şeflerine taze kasa bırakıyor",
		"Sepeti toplayıp atölyeye dönüyor"
	]
	sude_tour_activity = next_acts[mini(sude_tour_stops_done - 1, next_acts.size() - 1)]

	EventBus.sude_tour_progress.emit(sude_tour_stops_done, sude_tour_stops_total, pay, shop_name)
	EventBus.toast_requested.emit("Sude (" + shop_name + "): +" + str(pay) + " TL!", "success")

	if sude_tour_stops_done >= sude_tour_stops_total:
		reputation += 1
		EventBus.reputation_changed.emit(reputation)
		baron_dominance_pct = maxf(0.0, baron_dominance_pct - 1.5)
		sude_tour_active = false
		sude_tour_activity = ""
		_sude_tour_stop_payouts.clear()
		var total_res: int = sude_tour_earned_tl
		EventBus.sude_tour_finished.emit(total_res)
		EventBus.market_updated.emit()
		EventBus.toast_requested.emit("Sude 3 dükkan turunu tamamladı: +" + str(total_res) + " TL ve +1 İtibar!", "success")
	save_game()
	return pay

func get_sude_tour_remaining_sec() -> int:
	if not sude_tour_active:
		return 0
	var rem_stops: int = maxi(0, sude_tour_stops_total - sude_tour_stops_done - 1)
	var raw_sec: float = maxf(0.0, _sude_tour_bg_timer) + float(rem_stops) * 7.5
	return maxi(1, int(ceil(raw_sec / maxf(1.0, game_speed))))

func _step_sude_tour_bg(delta: float) -> void:
	if not sude_tour_active or not simulation_active:
		return
	_sude_tour_bg_timer -= delta * maxf(1.0, game_speed)
	if _sude_tour_bg_timer <= 0.0:
		var stops := ["Ihlamurdere Bakkalı", "Köyiçi Balıkçılar", "Çarşı Lokantası"]
		var s_name: String = stops[mini(sude_tour_stops_done, stops.size() - 1)]
		complete_sude_tour_stop(s_name)

func sell_all_direct_besiktas(district_id: String = "") -> int:
	var total_earned: int = 0
	var b2b_unlocked: bool = unlocked_districts.has("koyici") or unlocked_districts.has("akaretler") or unlocked_districts.has("ortakoy")
	var channel: String = "b2b" if (b2b_unlocked or district_id != "" and district_id != "fulya_hal") else "hal"
	if district_id == "fulya_hal":
		channel = "hal"
	var target_dist: String = district_id if district_id != "" else (get_best_direct_district() if channel == "b2b" else ("fulya_hal" if unlocked_districts.has("fulya_hal") else "ihlamurdere"))
	for m_id in inventory_kg.keys():
		var kg: float = float(inventory_kg[m_id])
		if kg <= 0.05:
			continue
		total_earned += int(round(kg * float(get_mushroom_unit_price(m_id, channel, target_dist))))
		inventory_kg[m_id] = 0.0
		inventory_age_days[m_id] = 0.0
	if total_earned > 0:
		cash += total_earned
		if channel == "b2b":
			baron_dominance_pct = maxf(0.0, baron_dominance_pct - 1.5)
		EventBus.cash_changed.emit(cash, total_earned, Vector2.ZERO)
		EventBus.inventory_changed.emit()
		EventBus.market_updated.emit()
		var d_name: String = String(GameData.district_by_id.get(target_dist, {}).get("name", "Beşiktaş"))
		EventBus.courier_dispatched.emit(target_dist, get_district_center_node(target_dist), d_name + " Sevkiyatı", total_earned)
		EventBus.toast_requested.emit("Tüm sepet satıldı (" + d_name + "): +" + str(total_earned) + " TL", "success")
		save_game()
	return total_earned

func deliver_contract(contract_id: String) -> bool:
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
	var req_kg: float = float(ct.get("kg", 0))
	var have_kg: float = float(inventory_kg.get(m_id, 0.0))
	if have_kg < req_kg:
		EventBus.toast_requested.emit("Sepette yeterli mantar yok!", "warning")
		return false
	inventory_kg[m_id] = snappedf(have_kg - req_kg, 0.1)
	var base_p: int = get_mushroom_unit_price(m_id, "b2b", dist_id)
	var mult: float = float(ct.get("price_mult", 1.5))
	var payout: int = int(round(req_kg * float(base_p) * mult))
	var rep_gain: int = int(ct.get("rep_reward", 5))
	cash += payout
	reputation += rep_gain
	baron_dominance_pct = maxf(0.0, baron_dominance_pct - 6.0)
	completed_contracts[contract_id] = int(completed_contracts.get(contract_id, 0)) + 1
	EventBus.cash_changed.emit(cash, payout, Vector2.ZERO)
	EventBus.reputation_changed.emit(reputation)
	EventBus.inventory_changed.emit()
	EventBus.market_updated.emit()
	var client_name: String = String(ct.get("client", "Şef"))
	EventBus.courier_dispatched.emit(dist_id, get_district_center_node(dist_id), client_name, payout)
	PlatformService.unlock_achievement("ACH_BESIKTAS_COURIER")
	if baron_dominance_pct < 20.0:
		PlatformService.unlock_achievement("ACH_BARON_BREAKER")
	EventBus.toast_requested.emit(client_name + " teslimatı: +" + str(payout) + " TL!", "success")
	save_game()
	return true

func assign_partner_room(char_id: String, room_id: String) -> void:
	if not team_state.has(char_id):
		return
	team_state[char_id]["room"] = room_id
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
			inventory_kg[mid] = snappedf(maxf(0.0, float(inventory_kg.get(mid, 0.0)) - float(q.get("req_kg", 0.0))), 0.1)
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

func buy_equipment(eq_id: String) -> bool:
	if owned_equipment.get(eq_id, false):
		return false
	var eq: Dictionary = GameData.equipment_by_id.get(eq_id, {})
	if eq.is_empty():
		return false
	if facility_level < int(eq.get("unlock_facility_lv", 1)):
		EventBus.toast_requested.emit("Bu ekipman için mekanı büyütmelisin!", "warning")
		return false
	var cost: int = int(eq.get("cost_tl", 0))
	if unlocked_districts.has("fulya_hal"):
		cost = int(round(cost * 0.85))
	if cash < cost:
		EventBus.toast_requested.emit("Nakit yetersiz!", "warning")
		return false
	cash -= cost
	owned_equipment[eq_id] = true
	var target_room: String = String(eq.get("room_id", "fruiting_room"))
	place_machine_in_room(eq_id, target_room)
	EventBus.cash_changed.emit(cash, -cost, Vector2.ZERO)
	EventBus.market_updated.emit()
	EventBus.toast_requested.emit(String(eq.get("ui", {}).get("name", eq_id)) + " • " + get_room_name_tr(target_room) + " odasına kuruldu!", "success")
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
	if day % 15 == 1 and day > 1:
		season_index = (season_index + 1) % 4

	var tariffs: Dictionary = GameData.crises_db.get("macro_economy_dec_2026", {}).get("epdk_electricity_tariffs_tl_per_kwh", {})
	var base_bill: float = float(get_current_facility_tier().get("daily_bill", 25 * facility_level))
	var peak_rate: float = float(tariffs.get("three_time_peak_17_22", 7.0))
	var night_rate: float = float(tariffs.get("three_time_night_22_06", 3.26))
	var agri_rate: float = float(tariffs.get("agricultural_irrigation_production", 4.92))

	if owned_equipment.get("evaporative_pet_panel", false):
		base_bill *= 0.65
	if owned_equipment.get("iot_vpd_night_tariff_panel", false):
		base_bill *= (night_rate / maxf(1.0, peak_rate))
	if owned_equipment.get("agricultural_tariff_permit", false):
		base_bill *= (agri_rate / maxf(1.0, peak_rate))

	var can_lv: int = int(team_state.get("can", {}).get("level", 1))
	base_bill *= maxf(0.65, 1.0 - 0.04 * float(can_lv - 1))

	var wages: int = 0
	for w in GameData.besiktas_db.get("hireable_workers", []):
		var wid: String = String(w.get("id", ""))
		if is_worker_hired(wid):
			wages += int(w.get("daily_wage_tl", 0))

	var bill: int = maxi(10, int(round(base_bill))) + wages
	cash = maxi(0, cash - bill)
	EventBus.cash_changed.emit(cash, -bill, Vector2.ZERO)

	_apply_daily_spoilage()
	save_game()

func _apply_daily_spoilage() -> void:
	var doga_no_spoil: bool = int(team_state.get("doga", {}).get("level", 1)) >= 3
	var processed_safe: bool = owned_equipment.get("hot_air_dehydrator", false) or owned_equipment.get("freeze_dry_lyophilizer", false)
	if doga_no_spoil or processed_safe:
		return

	var cold_mult: float = 3.5 if owned_equipment.get("modular_cold_room_2c", false) else 1.0
	var pack_days: float = 2.0 if has_packaging_bonus() else 0.0
	var spoiled_any: bool = false
	var last_spoiled_name := ""
	for m_id in inventory_kg.keys():
		var kg: float = float(inventory_kg[m_id])
		if kg <= 0.05:
			continue
		var age: float = float(inventory_age_days.get(m_id, 0.0)) + 1.0
		inventory_age_days[m_id] = age
		var m_def: Dictionary = GameData.mushroom_by_id.get(m_id, {})
		var shelf: float = float(m_def.get("sim", {}).get("shelf_life_days", 4.0)) * cold_mult + pack_days
		if age > shelf:
			inventory_kg[m_id] = snappedf(kg * 0.75, 0.1)
			spoiled_any = true
			last_spoiled_name = String(m_def.get("ui", {}).get("name", m_id))
	if spoiled_any:
		EventBus.inventory_changed.emit()
		EventBus.market_updated.emit()
		EventBus.toast_requested.emit(last_spoiled_name + " tazeliğini yitiriyor; soğuk depo veya hızlı satış şart!", "warning")

func export_save_dict() -> Dictionary:
	return {
		"updated_at": last_saved_at,
		"cash": cash,
		"rd_points": rd_points,
		"reputation": reputation,
		"raisa_score": raisa_score,
		"day": day,
		"season_index": season_index,
		"facility_level": facility_level,
		"active_room": active_room,
		"active_substrate": active_substrate,
		"selected_seed": selected_seed,
		"climate_temp_trim": climate_temp_trim,
		"climate_rh_trim": climate_rh_trim,
		"owned_equipment": owned_equipment,
		"placed_machines": placed_machines,
		"prepared_bags": prepared_bags,
		"ready_bag_mode": ready_bag_mode,
		"hired_workers": hired_workers,
		"company_founded": company_founded,
		"intro_seen": intro_seen,
		"guide_step": guide_step,
		"guide_dismissed": guide_dismissed,
		"cloud_nudge_shown": cloud_nudge_shown,
		"unlocked_districts": unlocked_districts,
		"inventory_kg": inventory_kg,
		"inventory_age_days": inventory_age_days,
		"racks": racks,
		"team_state": team_state,
		"baron_dominance_pct": baron_dominance_pct,
		"completed_contracts": completed_contracts,
		"read_codex_entries": read_codex_entries,
		"completed_quests": completed_quests,
		"mushroom_mastery": mushroom_mastery,
		"donated_mold_samples": donated_mold_samples,
		"settings": settings
	}

func save_game(skip_cloud_queue: bool = false) -> void:
	if not skip_cloud_queue or last_saved_at <= 0:
		last_saved_at = int(Time.get_unix_time_from_system())
	var payload: Dictionary = export_save_dict()
	var f := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(payload))
	if not skip_cloud_queue and get_tree() != null and get_tree().root != null and get_tree().root.has_node("CloudSaveService"):
		get_tree().root.get_node("CloudSaveService").queue_cloud_save(payload)

func apply_save_dict(parsed: Dictionary, emit_refresh: bool = true) -> bool:
	if typeof(parsed) != TYPE_DICTIONARY or parsed.is_empty():
		return false
	last_saved_at = int(parsed.get("updated_at", last_saved_at))
	cash = int(parsed.get("cash", cash))
	rd_points = int(parsed.get("rd_points", rd_points))
	reputation = int(parsed.get("reputation", reputation))
	raisa_score = int(parsed.get("raisa_score", raisa_score))
	day = int(parsed.get("day", day))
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
	ready_bag_mode = bool(parsed.get("ready_bag_mode", facility_level < 2))
	company_founded = bool(parsed.get("company_founded", false))
	intro_seen = bool(parsed.get("intro_seen", false))
	# Rehber alanı olmayan eski kayıtlar rehberi tamamlanmış sayılır (devam eden oyuncuyu rahatsız etme)
	guide_step = clampi(int(parsed.get("guide_step", 8)), 0, 8)
	guide_dismissed = bool(parsed.get("guide_dismissed", false))
	cloud_nudge_shown = bool(parsed.get("cloud_nudge_shown", false))
	baron_dominance_pct = float(parsed.get("baron_dominance_pct", baron_dominance_pct))
	donated_mold_samples = int(parsed.get("donated_mold_samples", donated_mold_samples))
	if typeof(parsed.get("owned_equipment")) == TYPE_DICTIONARY:
		owned_equipment = parsed["owned_equipment"]
	if typeof(parsed.get("placed_machines")) == TYPE_DICTIONARY:
		placed_machines = parsed["placed_machines"]
	_sync_placed_machines_from_owned()
	if typeof(parsed.get("hired_workers")) == TYPE_DICTIONARY:
		hired_workers = parsed["hired_workers"]
	if typeof(parsed.get("inventory_kg")) == TYPE_DICTIONARY:
		inventory_kg = parsed["inventory_kg"]
	if typeof(parsed.get("inventory_age_days")) == TYPE_DICTIONARY:
		inventory_age_days = parsed["inventory_age_days"]
	if typeof(parsed.get("unlocked_districts")) == TYPE_ARRAY:
		unlocked_districts.clear()
		for d in parsed["unlocked_districts"]:
			unlocked_districts.append(String(d))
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

func load_game() -> void:
	if not FileAccess.file_exists(SAVE_PATH):
		return
	var parsed = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	apply_save_dict(parsed, false)

func reset_save_for_debug() -> void:
	if FileAccess.file_exists(SAVE_PATH):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(SAVE_PATH))
	cash = 3500
	rd_points = 10
	reputation = 5
	raisa_score = 15
	day = 1
	day_progress = 0.0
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
	ready_bag_mode = true
	hired_workers = {}
	company_founded = false
	intro_seen = false
	guide_step = 0
	guide_dismissed = false
	cloud_nudge_shown = false
	last_saved_at = 0
	unlocked_districts = ["ihlamurdere"]
	inventory_kg = {"oyster": 2.5}
	inventory_age_days = {"oyster": 0.0}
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
	_worker_auto_timer = 0.0
	sude_tour_active = false
	sude_tour_stops_done = 0
	sude_tour_earned_tl = 0
	sude_tour_activity = ""
	_sude_tour_stop_payouts.clear()
	_sude_tour_bg_timer = 0.0
	_init_racks(40)
	save_game()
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

func set_guide_step(step: int) -> void:
	var nxt: int = clampi(step, 0, 8)
	if nxt == guide_step:
		return
	guide_step = nxt
	EventBus.guide_step_changed.emit(guide_step)
	save_game()

func show_guide_again() -> void:
	guide_dismissed = false
	if guide_step >= 8:
		guide_step = 0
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
	prepared_bags = maxi(prepared_bags, 16)
	save_game()
	EventBus.cash_changed.emit(cash, 0, Vector2.ZERO)
	EventBus.team_updated.emit()
	EventBus.market_updated.emit()
	EventBus.inventory_changed.emit()
	EventBus.facility_upgraded.emit(facility_level)
	EventBus.toast_requested.emit("Tüm 32 makine, 10 mantar, 5 işçi ve 6 bölge açıldı!", "success")
