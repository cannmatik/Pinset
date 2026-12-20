extends Node
## Headless Doğrulama Test Paketi (Faz 1–4):
## 1) 4 Aşamalı Gerçek Mikoloji Yaşam Döngüsü + Gerçek Biyoloji Gün Süreleri (120sn/gün) + Sakin Saat
## 2) Goldilocks ("Ne Az Ne Çok") Sıcaklık / Nem / Hava Simülasyonu & 3-Bölge Bar Kontrolleri
## 3) 5 Ayrı Oda + 32 Ekipman/Makine Yerleşimi + Hazır Kompost (%35) vs Kendi Kompostu + Paketleme Bonusu
## 4) 5 İşçi Alımı & Otomasyon Döngüsü + Günlük Maaş
## 5) Şirket Kuruluşu (Sv.3 + 6.500 TL), Kontrat Kilidi, Resmi Denetimler & Kral Rıfkı Müdahale Eşiği
## 6) Terminoloji & Katman-2 Denetimi + Faz 3 Beşiktaş 6 Bölge + 70 Kavşak AStar2D + Save/Load Roundtrip

var _failures: Array[String] = []
var _passed: int = 0

func _assert_true(cond: bool, msg: String) -> void:
	if cond:
		_passed += 1
	else:
		_failures.append("FAIL: " + msg)
		printerr("FAIL: ", msg)

func _ready() -> void:
	call_deferred("_run_all")

func _run_all() -> void:
	await get_tree().process_frame
	await get_tree().process_frame

	var gs := GameState
	var gd := GameData
	var st := SimTranslator
	var eb := EventBus

	var save_path := ProjectSettings.globalize_path(gs.SAVE_PATH)
	var had_save := FileAccess.file_exists(gs.SAVE_PATH)
	var prev_save_txt := FileAccess.get_file_as_string(gs.SAVE_PATH) if had_save else ""

	gs.reset_save_for_debug()

	# 0. EVENTBUS SİNYAL SÖZLEŞMESİ TESTİ (Faz 3 + Faz 4)
	for sig_name in [
		"partner_quote_requested",
		"district_selected",
		"district_unlocked",
		"courier_dispatched",
		"courier_arrived",
		"climate_popup_requested",
		"climate_controls_requested",
		"climate_adjusted",
		"room_changed",
		"machine_placed",
		"worker_hired",
		"company_founded_changed"
	]:
		_assert_true(eb.has_signal(sig_name), "EventBus has signal: " + sig_name)

	var clim_fwd := {"count": 0}
	var fwd_cb := func(): clim_fwd["count"] = int(clim_fwd["count"]) + 1
	eb.climate_controls_requested.connect(fwd_cb)
	eb.climate_popup_requested.emit()
	_assert_true(int(clim_fwd["count"]) == 1, "climate_popup_requested forwards to climate_controls_requested")
	eb.climate_controls_requested.disconnect(fwd_cb)

	# 1. SAKİN ZAMAN & GERÇEK BİYOLOJİ SÜRELERİ + 4 AŞAMALI MİKOLOJİ YAŞAM DÖNGÜSÜ
	_assert_true(absf(gs.SECONDS_PER_GAME_DAY - 120.0) < 0.01, "SECONDS_PER_GAME_DAY is 120.0")
	gs.day_progress = 0.0
	_assert_true(gs.get_clock_text_tr() == "06:00", "Clock starts at 06:00")
	gs.day_progress = 50.0
	_assert_true(gs.get_clock_text_tr() == "15:00", "Clock at 50% day is 15:00")
	gs.day_progress = 99.5
	_assert_true(gs.get_clock_text_tr() == "23:45", "Clock at end of day is 23:45")
	gs.day_progress = 0.0

	_assert_true(String(st.get_rack_stage({"mushroom_id": "", "progress": 0.0}).get("id")) == "empty", "Empty rack returns empty stage")
	_assert_true(String(st.get_growth_stage(0.0, false).get("id")) == "compost", "0% -> compost")
	_assert_true(String(st.get_growth_stage(19.9, false).get("id")) == "compost", "19.9% -> compost")
	_assert_true(String(st.get_growth_stage(20.0, false).get("id")) == "incubation", "20% -> incubation")
	_assert_true(String(st.get_growth_stage(54.9, false).get("id")) == "incubation", "54.9% -> incubation")
	_assert_true(String(st.get_growth_stage(55.0, false).get("id")) == "ready_to_fruit", "55% unopened -> ready_to_fruit")
	_assert_true(String(st.get_growth_stage(55.0, false).get("short")) == "Şokla!", "ready_to_fruit uses natural Turkish 'Şokla!' label")
	_assert_true(String(st.get_growth_stage(55.0, true).get("id")) == "fruiting", "55% opened -> fruiting")
	_assert_true(String(st.get_growth_stage(65.0, true).get("short")) == "Pinleme", "Early fruiting shows 'Pinleme'")
	_assert_true(String(st.get_growth_stage(85.0, true).get("short")) == "Şapka Büyüyor", "Late fruiting shows 'Şapka Büyüyor'")
	_assert_true(String(st.get_growth_stage(99.9, true).get("id")) == "fruiting", "99.9% opened -> fruiting")
	_assert_true(String(st.get_growth_stage(100.0, true).get("id")) == "harvest_ready", "100% -> harvest_ready")

	# Her mantar türünde temp_c, incubation_temp_c, rh_pct, incubation_days ve fruiting_days tanımlı olmalı
	var m_list: Array = gd.mushrooms_db.get("list", [])
	_assert_true(m_list.size() == 11 and gd.mushroom_by_id.has("white_button"), "11 market varieties with white button")
	for m in m_list:
		var m_id := String(m.get("id", ""))
		var sim_d: Dictionary = m.get("sim", {})
		_assert_true(sim_d.has("temp_c") and sim_d.has("rh_pct") and sim_d.has("incubation_temp_c"), "Species has full climate profile: " + m_id)
		_assert_true(sim_d.has("incubation_days") and sim_d.has("fruiting_days"), "Species has incubation_days & fruiting_days: " + m_id)

	# Lv.1 Hazır Aşılanmış Kompost Poşeti -> %35 kuluçka ile başlar!
	_assert_true(gs.inoculate_rack(2, "oyster"), "Inoculate rack 2 (Lv.1 ready bag) succeeds")
	_assert_true(absf(float(gs.racks[1].get("progress")) - 35.0) < 0.01, "Lv.1 ready bag starts at 35% incubation")
	_assert_true(String(gs.racks[1].get("stage")) == "incubation", "Lv.1 ready bag starts in incubation stage")
	gs._step_racks(180.0) # 1.5 gün -> %35'ten %55 ready_to_fruit'e ulaşır ve bekler
	_assert_true(String(gs.racks[1].get("stage")) == "ready_to_fruit", "Incubation pauses at ready_to_fruit until shocked")
	_assert_true(absf(float(gs.racks[1].get("progress")) - 55.0) < 0.01, "Progress holds at 55% in ready_to_fruit")
	_assert_true(gs.harvest_rack(2) == 0.0, "Cannot harvest before fruiting")
	_assert_true(gs.open_rack_for_fruiting(2), "open_rack_for_fruiting transitions rack 2 to fruiting")
	_assert_true(String(gs.racks[1].get("stage")) == "fruiting", "Opened rack enters fruiting stage")
	gs._step_racks(200.0) # >1.5 gün fruiting -> 100% harvest_ready
	_assert_true(String(gs.racks[1].get("stage")) == "harvest_ready", "Fruiting completes into harvest_ready")
	var harvested_kg: float = gs.harvest_rack(2)
	_assert_true(harvested_kg > 2.5, "Harvest yields realistic kg (" + str(harvested_kg) + ")")
	_assert_true(String(gs.racks[1].get("stage")) == "empty", "Harvested rack resets to empty")

	# 2. GOLDILOCKS ("NE AZ NE ÇOK") SICAKLIK, NEM & HAVA SİMÜLASYONU
	var m_cozy: Dictionary = st.evaluate_room_comfort(18.5, 86.0, 750.0)
	_assert_true(String(m_cozy.get("id")) == "cozy" and int(m_cozy.get("severity")) == 0 and float(m_cozy.get("quality_delta")) > 0.0, "Ideal climate is cozy with positive quality")

	var m_cold: Dictionary = st.evaluate_room_comfort(10.0, 86.0, 750.0)
	_assert_true(String(m_cold.get("id")) == "too_cold" and float(m_cold.get("growth_mult")) < 0.75, "Too cold slows growth")

	var m_hot: Dictionary = st.evaluate_room_comfort(28.0, 86.0, 750.0)
	_assert_true(String(m_hot.get("id")) == "too_hot" and float(m_hot.get("mold_mult")) > 1.5 and float(m_hot.get("quality_delta")) < 0.0, "Too hot raises mold risk & hurts quality")

	var m_dry: Dictionary = st.evaluate_room_comfort(18.5, 72.0, 750.0)
	_assert_true(String(m_dry.get("id")) == "dry" and float(m_dry.get("growth_mult")) < 0.75, "Too dry slows growth")

	var m_wet: Dictionary = st.evaluate_room_comfort(18.5, 97.0, 750.0)
	_assert_true(String(m_wet.get("id")) == "too_humid" and float(m_wet.get("mold_mult")) > 1.6 and float(m_wet.get("quality_delta")) < 0.0, "Too humid raises blotch/cobweb/mold risk & hurts quality")

	var m_stuffy: Dictionary = st.evaluate_room_comfort(18.5, 86.0, 1250.0)
	_assert_true(String(m_stuffy.get("id")) == "stuffy", "High CO2 triggers stuffy")

	_assert_true(String(st.get_temp_level_info(10.0).get("zone")) == "low", "Low temp maps to low zone")
	_assert_true(String(st.get_temp_level_info(18.5).get("zone")) == "ideal", "Ideal temp maps to ideal zone")
	_assert_true(String(st.get_temp_level_info(28.0).get("zone")) == "high", "High temp maps to high zone")
	_assert_true(String(st.get_rh_level_info(70.0).get("zone")) == "low", "Low RH maps to low zone")
	_assert_true(String(st.get_rh_level_info(86.0).get("zone")) == "ideal", "Ideal RH maps to ideal zone")
	_assert_true(String(st.get_rh_level_info(97.0).get("zone")) == "high", "High RH maps to high zone")

	for _i in range(5):
		gs.adjust_room_temp(1)
	_assert_true(gs.climate_temp_trim == 3, "Temp trim clamps at +3")
	for _i in range(10):
		gs.adjust_room_temp(-1)
	_assert_true(gs.climate_temp_trim == -3, "Temp trim clamps at -3")
	for _i in range(5):
		gs.adjust_room_rh(1)
	_assert_true(gs.climate_rh_trim == 3, "RH trim clamps at +3")
	var clim_high_rh: Dictionary = gs.get_current_room_climate()
	_assert_true(float(clim_high_rh.get("rh_pct")) > 94.0, "High RH trim pushes room into too-humid band")
	gs.climate_temp_trim = 0
	gs.climate_rh_trim = 0

	# 3. 6 AŞAMALI MEKAN, 5 ODA, 32 EKİPMAN & KENDİ KOMPOSTU BORU HATTI
	var f_tiers: Array = gd.besiktas_db.get("facility_tiers", [])
	_assert_true(f_tiers.size() == 6, "Exactly 6 facility progression tiers loaded")
	_assert_true(String(f_tiers[0].get("name")) == "Kendi Evimiz (Balkon)" and int(f_tiers[0].get("racks")) == 2, "Lv.1 is Kendi Evimiz (Balkon) with 2 racks")
	_assert_true(String(f_tiers[1].get("name")) == "Külüstür Kiralık Konteyner" and int(f_tiers[1].get("racks")) == 4, "Lv.2 is Külüstür Kiralık Konteyner with 4 racks")
	_assert_true(String(f_tiers[2].get("name")) == "Kendi Mantar Çadırımız" and int(f_tiers[2].get("racks")) == 8, "Lv.3 is Kendi Mantar Çadırımız with 8 racks")

	var all_eq: Array = gd.equipment_db.get("items", [])
	_assert_true(all_eq.size() == 32, "Exactly 32 equipment items loaded (28 + 4 Faz 4 machines)")
	for eq in all_eq:
		_assert_true(eq.has("room_id") and String(eq.get("room_id", "")) != "", "Equipment has room_id: " + String(eq.get("id", "")))

	_assert_true(gs.is_room_unlocked("fruiting_room"), "Lv.1 fruiting_room unlocked")
	_assert_true(not gs.is_room_unlocked("compost_room"), "Lv.1 compost_room locked")
	_assert_true(gs.produce_own_compost_batch() == 0, "Cannot produce own compost at Lv.1")

	gs.cash = 100000
	gs.reputation = 8
	_assert_true(gs.upgrade_facility() and gs.facility_level == 2 and gs.get_active_rack_count() == 4, "Upgrade Lv.1 -> Lv.2 expands to 4 racks")
	_assert_true(gs.is_room_unlocked("compost_room") and gs.is_room_unlocked("packing_cold_room"), "Lv.2 unlocks compost_room & packing_cold_room")
	_assert_true(not gs.is_room_unlocked("spawn_lab_room"), "Lv.2 spawn_lab_room still locked")

	# Makine satın alma + odaya yerleşim + kendi kompost üretimi + paketleme bonusu
	_assert_true(gs.buy_equipment("compost_mixer"), "Buy compost_mixer succeeds at Lv.2")
	_assert_true(not gs.is_equipment_active("compost_mixer"),"Purchase waits for installation")
	_assert_true(not gs.place_machine_in_room("compost_mixer","fruiting_room",0),"Reject wrong room")
	_assert_true(gs.place_machine_in_room("compost_mixer","compost_room",0),"Install mixer")
	_assert_true(gs.place_machine_in_room("compost_mixer","compost_room",1),"Move mixer")
	_assert_true(gs.store_machine("compost_mixer") and not gs.is_equipment_active("compost_mixer"),"Stored mixer inactive")
	_assert_true(gs.place_machine_in_room("compost_mixer","compost_room",1),"Reinstall mixer")
	_assert_true(gs.get_machines_in_room("compost_room").has("compost_mixer"), "compost_mixer placed in compost_room")
	_assert_true(gs.produce_own_compost_batch()==0 and gs.supplies.buy_liners(0,6),"Production needs empty bags")
	var made_bags: int = gs.produce_own_compost_batch()
	_assert_true(made_bags == 6 and gs.prepared_bags == 6, "Own compost batch produces 4+2=6 bags with mixer")
	_assert_true(gs.inoculate_rack(3, "oyster"), "Inoculate rack 3 uses own prepared bag")
	_assert_true(gs.prepared_bags == 5 and absf(float(gs.racks[2].get("progress"))) < 0.01 and String(gs.racks[2].get("stage")) == "compost", "Own bag starts at 0% compost and decrements stock")

	var price_before_pack: int = gs.get_mushroom_unit_price("oyster", "b2b")
	_assert_true(gs.buy_equipment("auto_packaging_line"), "Buy auto_packaging_line succeeds at Lv.2")
	_assert_true(gs.get_mushroom_unit_price("oyster","b2b") == price_before_pack,"Stored packaging line has no bonus")
	_assert_true(gs.place_machine_in_room("auto_packaging_line","packing_cold_room",0),"Install packaging line")
	_assert_true(gs.get_machines_in_room("packing_cold_room").has("auto_packaging_line"), "auto_packaging_line placed in packing_cold_room")
	var price_after_pack: int = gs.get_mushroom_unit_price("oyster", "b2b")
	_assert_true(price_after_pack > price_before_pack, "auto_packaging_line boosts direct sell price (+18%): " + str(price_after_pack) + " vs " + str(price_before_pack))

	# 4. İŞÇİ ALIMI & OTOMASYON + ŞİRKET KURULUŞU & KRAL RIFKI EŞİĞİ
	var workers_list: Array = gd.besiktas_db.get("hireable_workers", [])
	_assert_true(workers_list.size() == 6, "Exactly 6 hireable workers defined")
	_assert_true(not gs.can_found_company().get("ok"), "Cannot found company at Lv.2")
	_assert_true(not gs._get_eligible_crisis_pool("cozy").has("baron_rifki_dumping"), "Kral Rifki does NOT intervene before company_founded")
	_assert_true(not gs._get_eligible_crisis_pool("cozy").has("official_hygiene_inspection"), "Official inspections do NOT fire before company_founded")

	_assert_true(gs.hire_worker("harvest_worker"), "Hire harvest_worker succeeds at Lv.2")
	_assert_true(gs.is_worker_hired("harvest_worker"), "harvest_worker marked hired")
	gs.set_rack_cycle(false)
	_assert_true(gs._is_worker_auto("harvest_worker") and gs.cycle_count()==1, "Hired workers stay active")
	_assert_true(not gs.hire_worker("harvest_worker"), "No duplicate hire")

	# Sv.3 Mantar Çadırı + Şirket Kuruluşu (Koşullar: 25.000 TL, 18 İtibar, Köyiçi açık)
	gs.reputation = 18
	gs.unlock_district("koyici")
	_assert_true(gs.upgrade_facility() and gs.facility_level == 3 and gs.get_active_rack_count() == 8, "Upgrade Lv.2 -> Lv.3 expands to 8 racks")
	_assert_true(gs.is_room_unlocked("spawn_lab_room") and gs.is_room_unlocked("incubation_room"), "Lv.3 unlocks spawn_lab_room & incubation_room")
	_assert_true(gs.hire_worker("incubation_keeper"), "Hire incubation_keeper succeeds at Lv.3")

	# Otomasyon testi: ready_to_fruit rafı incubation_keeper otomatik şoklamalı!
	gs.racks[3]["mushroom_id"] = "oyster"
	gs.racks[3]["progress"] = 55.0
	gs.racks[3]["fruiting_opened"] = false
	gs.racks[3]["stage"] = "ready_to_fruit"
	gs._step_worker_automation(13.0)
	_assert_true(bool(gs.racks[3].get("fruiting_opened", false)) and String(gs.racks[3].get("stage")) == "fruiting", "incubation_keeper auto-shocks ready_to_fruit rack")

	# Şirket kurulmadan kontrat reddedilmeli (Köyiçi açık olsa bile!)
	gs.reputation = 20
	gs.inventory_kg["oyster"] = 12.0
	_assert_true(not gs.deliver_contract("c_karakoy"), "B2B contract blocked until company_founded == true")

	# Şirket kurulsun -> Kral Rıfkı + Resmi Denetimler + B2B kontratlar açılsın!
	_assert_true(bool(gs.can_found_company().get("ok")), "can_found_company OK at Lv.3 with enough cash")
	_assert_true(gs.found_company() and gs.company_founded, "found_company succeeds and sets company_founded = true")
	_assert_true(gs._get_eligible_crisis_pool("cozy").has("baron_rifki_dumping"), "Kral Rifki activates once company_founded == true")
	_assert_true(gs._get_eligible_crisis_pool("cozy").has("official_hygiene_inspection"), "Hygiene inspection activates once company_founded == true")
	_assert_true(gs._get_eligible_crisis_pool("cozy").has("cold_chain_audit"), "Cold chain audit activates once company_founded == true")

	# 5. TERMİNOLOJİ & KATMAN-2 DENETİMİ
	var forbidden_all := ["tohum", "fısfıs", "pinset", "mercedes"]
	var forbidden_layer2 := ["15 psi", "co2 ppm", "%be", "%rh", "kwh", "sap ", "wasm"]
	var json_files := [
		"res://data/besiktas_characters_and_quests.json",
		"res://data/equipment_catalog.json",
		"res://data/mushrooms_and_substrates.json",
		"res://data/crises_pests_and_economy.json"
	]
	for jf in json_files:
		var raw: String = FileAccess.get_file_as_string(jf)
		var parsed = JSON.parse_string(raw)
		_assert_true(typeof(parsed) == TYPE_DICTIONARY, "Valid JSON: " + jf)
		_scan_ui_strings(parsed, jf, forbidden_all, forbidden_layer2, false)

	# 6. FAZ 3: 6 BEŞİKTAŞ BÖLGESİ, SİS AÇILIMI, TADIM TURU & TİCARET EKONOMİSİ
	var districts: Array = gd.besiktas_db.get("besiktas_districts", [])
	_assert_true(districts.size() == 6, "Exactly 6 Besiktas districts loaded")
	_assert_true(gs.is_district_unlocked("ihlamurdere"), "Ihlamurdere unlocked at start")
	_assert_true(not gs.is_district_unlocked("ortakoy"), "Ortakoy locked at start")
	_assert_true(not gs.dispatch_tasting_tour("ortakoy"), "Tasting tour blocked on locked district")

	var tour_hit := {"count": 0, "dist": ""}
	var tour_cb := func(d_id: String, _node: int, _lbl: String, _pay: int):
		tour_hit["count"] = int(tour_hit["count"]) + 1
		tour_hit["dist"] = d_id
	eb.courier_dispatched.connect(tour_cb)
	_assert_true(gs.dispatch_tasting_tour("koyici"), "Tasting tour succeeds on unlocked Koyici")
	_assert_true(int(tour_hit["count"]) == 1 and String(tour_hit["dist"]) == "koyici", "Tasting tour emits courier_dispatched for koyici")
	eb.courier_dispatched.disconnect(tour_cb)

	gs.reputation = 5
	_assert_true(not bool(gs.can_unlock_district("akaretler").get("ok")), "Akaretler blocked when reputation < 15")
	gs.reputation = 20
	_assert_true(gs.unlock_district("akaretler"), "Akaretler unlocks when rep >= 15 and cash enough")

	var hal_oyster: int = gs.get_mushroom_unit_price("oyster", "hal")
	var b2b_akaretler: int = gs.get_mushroom_unit_price("oyster", "b2b", "akaretler")
	var b2b_ortakoy: int = gs.get_mushroom_unit_price("oyster", "b2b", "ortakoy")
	_assert_true(hal_oyster == 140, "Hal oyster net price reflects 12.6% deduction (~140 TL), got " + str(hal_oyster))
	_assert_true(b2b_akaretler > hal_oyster * 1.5, "Akaretler B2B oyster beats Hal (" + str(b2b_akaretler) + " vs " + str(hal_oyster) + ")")
	_assert_true(b2b_ortakoy > b2b_akaretler, "Ortakoy export bonus beats Akaretler (" + str(b2b_ortakoy) + " vs " + str(b2b_akaretler) + ")")

	gs.inventory_kg["lions_mane"] = 20.0
	_assert_true(not gs.deliver_contract("c_nordic_bio"), "Locked Ortakoy contract blocked until district unlocked")

	var dispatched := {"count": 0, "dist": ""}
	var cb := func(d_id: String, _node: int, _lbl: String, _pay: int):
		dispatched["count"] = int(dispatched["count"]) + 1
		dispatched["dist"] = d_id
	eb.courier_dispatched.connect(cb)
	gs.inventory_kg["oyster"] = 12.0
	_assert_true(gs.deliver_contract("c_karakoy"), "Unlocked Koyici contract delivers successfully when company founded")
	_assert_true(int(dispatched["count"]) == 1 and String(dispatched["dist"]) == "koyici", "Contract delivery dispatches courier to koyici")
	eb.courier_dispatched.disconnect(cb)

	# 7. FAZ 3: 70 DURAK AStar2D SOKAK AĞI TESTİ
	var map_scene := load("res://scenes/world/BesiktasMapLayer.tscn") as PackedScene
	_assert_true(map_scene != null, "BesiktasMapLayer.tscn loads cleanly")
	var map_inst := map_scene.instantiate() as BesiktasMapLayer
	var dummy_ui := Control.new()
	add_child(dummy_ui)
	add_child(map_inst)
	map_inst.setup(Vector2(1795.2, 1009.8), dummy_ui)

	_assert_true(map_inst.astar.get_point_count() == 70, "AStar2D includes Köyiçi and Ortaköy contract stops")
	var path_ak: PackedInt64Array = map_inst.get_street_path_ids(0, 11)
	_assert_true(path_ak.size() >= 3 and path_ak[0] == 0 and path_ak[path_ak.size() - 1] == 11, "AStar2D finds valid multi-hop path 0 -> 11 (" + str(path_ak) + ")")

	for did in ["meydan_iskele", "fulya_hal", "ortakoy"]:
		gs.cash = 500000
		_assert_true(gs.unlock_district(did), "Unlock district: " + did)
	map_inst.refresh_districts_state()
	for did in ["ihlamurdere", "koyici", "akaretler", "meydan_iskele", "fulya_hal", "ortakoy"]:
		var cid: int = gs.get_district_center_node(did)
		var p: PackedInt64Array = map_inst.astar.get_id_path(0, cid)
		_assert_true(p.size() >= 2 and p[0] == 0 and p[p.size() - 1] == cid, "Unlocked AStar2D connects Home (0) -> " + did + " (node " + str(cid) + "): " + str(p))

	var pts: PackedVector2Array = map_inst.dispatch_courier_to_district("ortakoy", "İhracat Testi", 15000)
	_assert_true(pts.size() >= 2, "dispatch_courier_to_district produces valid world polyline")

	preload("res://tests/CheckNeighborhoods.gd").new().run(map_inst, _assert_true)
	map_inst.queue_free()
	dummy_ui.queue_free()

	# 8. SAVE / LOAD ROUNDTRIP TESTİ (Faz 1-4 Tam Durum)
	gs.climate_temp_trim = 2
	gs.climate_rh_trim = -1
	gs.racks[0]["fruiting_opened"] = true
	gs.racks[0]["progress"] = 72.0
	gs.racks[0]["stage"] = "fruiting"
	gs.save_game()
	gs.climate_temp_trim = 0
	gs.climate_rh_trim = 0
	gs.unlocked_districts = ["ihlamurdere"]
	gs.company_founded = false
	gs.prepared_bags = 0
	gs.hired_workers = {}
	gs.racks[0]["fruiting_opened"] = false
	gs.load_game()
	_assert_true(gs.climate_temp_trim == 2 and gs.climate_rh_trim == -1, "Save/load preserves climate trims")
	_assert_true(gs.is_district_unlocked("ortakoy"), "Save/load preserves unlocked districts")
	_assert_true(gs.company_founded, "Save/load preserves company_founded")
	_assert_true(gs.prepared_bags == 5, "Save/load preserves prepared_bags")
	_assert_true(gs.is_worker_hired("harvest_worker") and gs.is_worker_hired("incubation_keeper"), "Save/load preserves hired_workers")
	_assert_true(gs.get_machines_in_room("compost_room").has("compost_mixer"), "Save/load preserves placed_machines")
	_assert_true(bool(gs.racks[0].get("fruiting_opened", false)) and String(gs.racks[0].get("stage")) == "fruiting", "Save/load preserves rack fruiting_opened & stage")

	# 9. TITLE SCREEN & ORIGIN INTRO CUTSCENE TESTLERİ
	gs.simulation_active = false
	var prog_before: float = gs.day_progress
	gs._process(5.0)
	_assert_true(absf(gs.day_progress - prog_before) < 0.001, "simulation_active=false pauses day progression")
	gs.simulation_active = true

	gs.mark_intro_seen()
	_assert_true(gs.intro_seen, "mark_intro_seen sets intro_seen = true")
	gs.intro_seen = false
	gs.load_game()
	_assert_true(gs.intro_seen, "Save/load preserves intro_seen")

	var title_scene := load("res://scenes/TitleScreen.tscn") as PackedScene
	var intro_scene := load("res://scenes/IntroCutscene.tscn") as PackedScene
	_assert_true(title_scene != null, "TitleScreen.tscn loads cleanly")
	_assert_true(intro_scene != null, "IntroCutscene.tscn loads cleanly")
	if title_scene != null:
		var t_inst := title_scene.instantiate()
		_assert_true(t_inst != null and t_inst.get_script() != null, "TitleScreen instantiates with valid script")
		t_inst.queue_free()
	if intro_scene != null:
		gs.intro_seen = false
		var i_inst := intro_scene.instantiate()
		add_child(i_inst)
		await get_tree().process_frame
		_assert_true(i_inst.get_script() != null, "IntroCutscene instantiates with valid script")
		_assert_true(bool(i_inst.get("_mandatory_first_run")) == true, "First-run intro sets _mandatory_first_run = true")
		_assert_true(not i_inst.skip_btn.visible, "Mandatory first-run intro hides skip button")
		i_inst.queue_free()

		gs.intro_seen = true
		var i_replay := intro_scene.instantiate()
		add_child(i_replay)
		await get_tree().process_frame
		_assert_true(bool(i_replay.get("_mandatory_first_run")) == false, "Replay intro sets _mandatory_first_run = false")
		_assert_true(i_replay.skip_btn.visible, "Replay intro shows skip button")
		i_replay.queue_free()

	# 10. WORKSHOP DRAWER (BU ODA + MANTARLAR) VE EVRE GEZGİNİ TESTİ
	_assert_true(gs.get_mushroom_requirements("oyster").get("unlocked") == true, "Oyster requirements unlocked at Sv.1")
	var truffle_req: Dictionary = gs.get_mushroom_requirements("truffle_isolate")
	_assert_true(int(truffle_req.get("facility_lv", 0)) == 6 and not bool(truffle_req.get("unlocked", true)), "Truffle requires Sv.6 and bioreactor")
	var ws_scene := load("res://scenes/ui/drawers/WorkshopDrawer.tscn") as PackedScene
	_assert_true(ws_scene != null, "WorkshopDrawer.tscn loads cleanly")
	if ws_scene != null:
		var ws := ws_scene.instantiate()
		add_child(ws)
		await get_tree().process_frame
		_assert_true(String(ws.get("_selected_category")) == "current_room", "WorkshopDrawer defaults to current_room instead of Tümü")
		_assert_true(ws._tab_ids.has("current_room") and ws._tab_ids.has("storage"),"Workshop separates room items from stored machines")
		_assert_true(not ws.roadmap_grid.visible and ws._tab_ids.has("all"),"All rooms available without the roadmap")
		for category in gd.equipment_db.meta.categories:
			_assert_true(ws._tab_ids.has(category.id),"Equipment filter "+str(category.id))
		ws.queue_free()

	gs.apply_showcase_tier(3)
	_assert_true(gs.facility_level == 3 and gs.company_founded, "apply_showcase_tier(3) unlocks Sv.3 & company")
	gs.set_rack_stage_for_debug(1, "harvest_ready")
	_assert_true(String(gs.racks[0].get("stage", "")) == "harvest_ready", "set_rack_stage_for_debug sets harvest_ready")
	gs.reset_save_for_debug()

	for script_path in ["res://scripts/TitleScreen.gd", "res://scripts/IntroCutscene.gd"]:
		var src_low: String = FileAccess.get_file_as_string(script_path).to_lower()
		for w in ["mercedes", "tohum", "fısfıs", "meyveye aç", "meyveleme"]:
			_assert_true(src_low.find(w) < 0, script_path + " contains no forbidden term: " + w)

	_check_business_rules(gs)
	# Eski save'i geri yükle
	if had_save:
		var f := FileAccess.open(gs.SAVE_PATH, FileAccess.WRITE)
		if f:
			f.store_string(prev_save_txt)
	elif FileAccess.file_exists(gs.SAVE_PATH):
		DirAccess.remove_absolute(save_path)

	print("=== TEST SUMMARY: PASSED=", _passed, " FAILED=", _failures.size(), " ===")
	for fail_msg in _failures:
		printerr(fail_msg)
	get_tree().quit(0 if _failures.is_empty() else 1)

func _scan_ui_strings(node: Variant, path: String, forbidden_all: Array, forbidden_layer2: Array, in_codex: bool) -> void:
	if typeof(node) == TYPE_DICTIONARY:
		for k in node.keys():
			var ks := String(k)
			if ks == "id" or ks == "req" or ks == "assets" or ks == "turnaround_dir" or ks == "icon" or ks == "sim" or ks == "meta" or ks == "macro_economy_dec_2026" or ks == "room_id":
				continue
			var child_codex: bool = in_codex or ks == "codex_note" or ks == "codex_science"
			_scan_ui_strings(node[k], path + "." + ks, forbidden_all, forbidden_layer2, child_codex)
	elif typeof(node) == TYPE_ARRAY:
		for i in range(node.size()):
			_scan_ui_strings(node[i], path + "[" + str(i) + "]", forbidden_all, forbidden_layer2, in_codex)
	elif typeof(node) == TYPE_STRING:
		var low: String = String(node).to_lower()
		for w in forbidden_all:
			if low.find(String(w)) >= 0:
				_assert_true(false, "Forbidden term '" + String(w) + "' found at " + path + ": " + String(node))
		if not in_codex:
			for w2 in forbidden_layer2:
				if low.find(String(w2)) >= 0:
					_assert_true(false, "Layer-2 engineering jargon '" + String(w2) + "' found at " + path + ": " + String(node))

func _check_business_rules(gs) -> void:
	gs.reset_save_for_debug()
	gs.guide_dismissed = true
	_assert_true(not gs.progression.allows("market") and not gs.progression.allows("workshop"),"Dismissal does not grant features")
	gs.cash = 0
	gs.inventory_kg.clear()
	gs.prepared_bags = 0
	var quote: Dictionary = gs.ledger.bag_offer()
	_assert_true(not quote.is_empty() and gs.ledger.loan==0, "Offer incurs no debt")
	gs.cash = 400
	_assert_true(not gs.inoculate_rack(2,"oyster",true,quote) and gs.ledger.loan==0,"Stale credit refused")
	gs.cash = 0
	_assert_true(gs.inoculate_rack(2,"oyster",true,quote) and gs.ledger.loan==quote.total and gs.cash==0,"One credit purchase")
	_assert_true(gs.racks[1].progress==35.0 and gs.racks[1].receipt.source=="Kral Rıfkı","Miselli bag has rack progress and source")
	_assert_true(gs.ledger.bag_offer().is_empty() and not gs.inoculate_rack(2,"oyster",true,quote),"Duplicate credit refused")
	gs.load_game()
	_assert_true(gs.ledger.loan==quote.total and gs.racks[1].progress==35.0,"Loan and rack persist atomically")
	_assert_true(gs.ledger.settle(40)==30 and gs.ledger.loan==quote.total-10,"Quarter of a sale pays down the debt")
	gs.reset_save_for_debug()
	gs.facility_level = 6
	gs.company_founded = true
	gs.cash = 500000
	gs.unlocked_districts.append("fulya_hal")
	for id in GameData.equipment_by_id: gs.owned_equipment[id]=true
	var legacy: Dictionary = gs.export_save_dict().duplicate(true)
	legacy.erase("machine_placements")
	legacy.erase("progression")
	legacy.erase("intro_version")
	legacy.intro_seen = true
	gs.apply_save_dict(legacy,false)
	_assert_true(gs.needs_intro() and gs.intro_seen,"Older revision shows skippable story")
	_assert_true(gs.machine_placements.size()==GameData.equipment_by_id.size()-gs.Layout.PASSIVE.size(),"All legacy machines fit")
	for id in gs.machine_placements:
		_assert_true(gs.Layout.available(id,gs.machine_placements).size()>=2,"Spare position for "+id)
	var occupied: int = gs.machine_placements.auto_bagger_machine.slot
	_assert_true(not gs.place_machine_in_room("compost_mixer","compost_room",occupied),"Occupied position refused")
	gs.store_machine("compost_mixer")
	gs.load_game()
	_assert_true(gs.owned_equipment.compost_mixer and not gs.is_equipment_active("compost_mixer"),"Storage survives reload")
	var plot = gs.story
	plot.restore({})
	_assert_true(plot.claim("fulya_hal") and plot.phone_available() and not plot.revealed(),"Anonymous caller after company")
	var bad := []
	for i in range(1,9):
		var receipt: Dictionary = plot.register_bag(false)
		if receipt.bad: bad.append(i)
		if i==4: _assert_true(is_equal_approx(plot.quality_factor({"receipt":receipt}),0.8),"Bad receipt becomes evidence")
	_assert_true(bad==[4,7] and plot.claim("fulya_hal"),"Two bad deliveries and evidence")
	gs.raisa_score=39
	_assert_true(not plot.claim("fulya_hal") and not plot.revealed(),"39 trust keeps the name hidden")
	gs.raisa_score=40
	_assert_true(plot.claim("fulya_hal") and not plot.revealed(),"Trust alone never reveals the caller")
	_assert_true(plot.claim("fulya_hal") and plot.revealed() and not plot.phone_available() and not plot.state.supplier,"Investigating the seal reveals the caller")
	gs.supplies.buy_liners(gs.batch_quote().liner,3*gs.get_compost_batch_size())
	for i in 3: gs.produce_own_compost_batch()
	_assert_true(plot.claim("fulya_hal") and plot.independent(),"Three independent batches after reveal")
	gs.reset_save_for_debug()
