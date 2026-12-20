extends "res://tests/campaign_paths.gd"

var checks := 0

func check(ok,reason):
	checks += 1
	if not ok: stop(reason)

func capture(id):
	await frames(10)
	if fail:return
	var vp = root.get_visible_rect()
	if h.seed_wheel.visible:
		check(vp.encloses(h.seed_wheel.get_global_rect()),id+" popup bounds "+str(h.seed_wheel.get_global_rect()))
	if h.station.visible and h.station.mode=="batch":
		var bar=h.station.scroll.get_v_scroll_bar()
		check(bar.max_value<=bar.page+1,id+" batch overflow "+str([bar.max_value,bar.page]))
	for node in current_scene.find_children("*","Control",true,false):
		if not node.is_visible_in_tree():continue
		if not (h.station.is_ancestor_of(node) or h.codex_drawer.is_ancestor_of(node) or h._drawers.workshop.is_ancestor_of(node) or h._drawers.market.is_ancestor_of(node) or node==h.toast_label):continue
		if node is Label or node is Button:
			var rect=node.get_global_rect()
			check(rect.position.x>=-1 and rect.end.x<=vp.size.x+1,id+" overflow "+str(node.name)+" "+str(rect))
	if DisplayServer.get_name()!="headless":
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png(OS.get_environment("PINSET_QA_PROFILE")+"/"+id+".png")

func run():
	root.size=test_size()
	g=root.get_node("GameState")
	var profile=OS.get_environment("PINSET_QA_PROFILE")
	if profile=="" or not OS.get_user_data_dir().replace("\\","/").to_lower().begins_with(profile.replace("\\","/").to_lower()+"/") or not "--isolated-test" in OS.get_cmdline_user_args() or g.has_existing_save():
		print("REFUSED ",OS.get_user_data_dir()," ",profile)
		quit(2)
		return
	g.intro_seen=true
	g.intro_version=g.INTRO_VERSION
	g.facility_level=3
	g.first_harvest_done=true
	g.company_founded=true
	g.cash=24757
	g.reputation=25
	g.game_speed=0
	g.guide_dismissed=true
	g.cloud_nudge_shown=true
	change_scene_to_file("res://scenes/Main.tscn")
	await scene_changed
	await frames(10)
	h=current_scene.hud
	var map=current_scene.besiktas_map
	if DisplayServer.get_name()!="headless":
		var audio=root.get_node("AudioManager")
		var rack_sounds=func():return audio._sfx_pool.filter(func(player):return player.playing and player.stream in [audio.get_sfx_stream("sow"),audio.get_sfx_stream("shock"),audio.get_sfx_stream("harvest")])
		audio._set_background(false)
		audio.play_sfx("sow")
		check(not rack_sounds.call().is_empty(),"sowing in production")
		for room in ["compost_room","spawn_lab_room","packing_cold_room","incubation_room","fruiting_room"]:
			audio.sync_rack_audio(room,room=="fruiting_room")
			for sound in audio.RACK_EFFECTS: audio.play_sfx(sound)
			check(rack_sounds.call().is_empty(),"quiet "+room)
		audio.sync_rack_audio("fruiting_room",false)
		for worker in g.hired_workers.keys()+["harvest_worker","compost_master","lab_technician","incubation_keeper","packaging_clerk","sales_helper"]:
			audio.worker_line(worker)
			check(audio._voice_player.playing,"worker voice "+worker)
	var initial=g.daily_costs().facility
	var amount=g.harvest_amount(g.racks[0])
	check(g.start_shift("can") and not g.start_shift("can") and g.daily_costs().facility<initial,"energy")
	check(g.start_shift("doga") and g.harvest_amount(g.racks[0])>amount,"harvest")
	var chosen=g.selected_seed
	var bags=g.supplies.count(chosen)
	check(g.start_shift("dogac") and not g.partner_is_inside("dogac"),"ride out")
	g.save_game()
	g.load_game()
	for tick in 600: map._step_team(0.3,0.3)
	check(g.partner_is_inside("dogac") and g.supplies.count(chosen)==bags+2 and not g.start_shift("dogac"),"ride save return")
	g.unlocked_districts.append("koyici")
	g.call_from_shop(20)
	root.get_node("EventBus").world_view_toggled.emit(true)
	await frames(15)
	check(h.rooms_float_btn.visible and h.racks_float_btn.visible and g.shop_call==20,"phone and racks")
	await capture("call")
	await click(h.rooms_float_btn)
	if find("Anladım"): await click("Anladım")
	await capture("shop")
	check(find("Esnafı dinle"),"fishmonger")
	await click("Raf 2  •  Ek")
	await frames(8)
	check(g.racks[1].mushroom_id=="oyster" and g.shop_plan.get("node")==20,"one rack for contract")
	if fail:return
	g.hire_worker("sales_helper")
	check(not g.start_auto_sale(),"reserved stock")
	g.storehouse.add("oyster",6.0)
	g.save_game()
	g.load_game()
	check(g.reserved_for_shop("oyster")==6.0,"saved plan")
	check(g.start_auto_sale() and g.inventory_kg.oyster>=6.0,"only excess sells")
	await frames(10)
	await capture("supply_ready")
	await click("Kontratı teslim et")
	check(g.completed_contracts.has("c_balikcilar") and g.shop_plan.is_empty(),"delivery and release")
	for tick in 800: map._step_courier(0.4)
	g.mehmet_trip.clear()
	g.auto_sales=false
	g.facility_level=5
	g.storehouse.add("oyster",8.0)
	check(not g.story.arrange_deal(),"no early delegation")
	g.facility_level=6
	g.story.state.steps.koyici=3
	g.completed_contracts.clear()
	g.story.state.order_day=g.day
	g.story.state.orders=[{"id":20,"done":false}]
	g.reserve_order(20,"oyster",6,"c_balikcilar")
	check(not g.story.arrange_deal(),"Can's plan takes precedence")
	g.release_order(20,"c_balikcilar")
	var initial_cash=g.cash
	var price=g.contract_payout(g.shop_contract(20))
	h.close_all_modals()
	g._step_worker_automation(12.1)
	await frames(10)
	check(g.story.state.deal_call and g.cash-initial_cash==roundi(price*0.9) and not g.partner_is_inside("sude"),"automatic contract")
	check(g.story.state.steps.koyici==4 and g.story.state.deal_tasks>=1,"trade task collected")
	check(not g.story.arrange_deal() and h.rooms_float_btn.visible,"one trip and call")
	await click(h.rooms_float_btn)
	await capture("deals")
	check(h._drawers.market.visible and not g.story.state.deal_call and h._drawers.market.phone.visible,"Can answers")
	for tick in 800: map._step_courier(0.4)
	g.save_game()
	g.load_game()
	check(not g.story.arrange_deal() and not g.story.state.deal_call,"no double payment on reload")
	await click(h._drawers.market.delegate)
	g.day+=1
	g.storehouse.add("oyster",10.0)
	check(not g.story.arrange_deal(),"Sude disabled")
	await click(h._drawers.market.delegate)
	check(g.story.arrange_deal() and g.story.state.deal_call,"next day")
	for tick in 800: map._step_courier(0.4)
	g.storehouse.add("oyster",12.0)
	check(g.story.arrange_deal() and g.completed_contracts.has("c_karakoy"),"district delivery without shop id")
	check(not g.story.state.deal_call or g.story.state.deal_shops.size()==2,"one summary for two deals")
	h.close_all_modals()
	g.season_index=1
	g.day_progress=55
	g.climate_temp_trim=0
	g.guide_dismissed=false
	for r in g.racks:
		r.mushroom_id="oyster"
		r.substrate_id="cotton_waste"
	g.team_state.can.room="fruiting_room"
	var full=g.get_current_room_climate().temp_c
	g.facility_level=1
	check(absf(full-g.get_current_room_climate().temp_c)<0.01 and full<30,"heat scales with room capacity")
	g.facility_level=6
	g.team_state.can.room="compost_room"
	h.open_climate_modal()
	await frames(10)
	check(not g.lesson_paused and h.lessons.topic=="","late climate help")
	await click(h.climate_modal.auto_climate_btn)
	check(g.auto_settings.climate and g.get_current_room_climate().temp_c<full,"Can cools immediately")
	await capture("can")
	var previous=g.climate_temp_trim
	g._balance_room()
	check(previous==g.climate_temp_trim,"stable controller")
	g.owned_equipment.commercial_split_chiller=true
	g.machine_placements.commercial_split_chiller={"room":"fruiting_room","slot":0}
	g._balance_room()
	check(g.get_current_room_climate().temp_c<=22,"chiller covers full room")
	g.season_index=3
	g.day_progress=95
	g._balance_room()
	check(g.get_current_room_climate().temp_c>=15,"winter recovery")
	await click(h.climate_modal.auto_climate_btn)
	check(not g.auto_settings.climate and not h.climate_modal.cool_btn.disabled,"manual control")
	h.close_all_modals()
	g.facility_level=5
	g.day=134
	g.cash=90000
	g.raisa_score=70
	g.story.state.proof=true
	g.story.state.source="Bereket Tedarik • Fiş 134"
	h.open_drawer("codex")
	await capture("secret")
	await click("Fulya Hal’i aç")
	check(g.cash==55000 and g.is_district_unlocked("fulya_hal"),"unlock on request")
	var rd=g.rd_points
	await click("Rıfkı’nın telefonunu dinle")
	check(g.story.state.steps.fulya_hal==3 and not g.story.revealed(),"ready for Raisa")
	await click("Mührü Raisa Hoca’ya göster")
	check(g.story.revealed() and g.rd_points==rd+20 and find("Muhittin’i dinle"),"reveal at 134")
	await click("Muhittin’i dinle")
	await capture("reveal")
	await click("Mühür")
	await capture("raisa")
	await click("Patron")
	await click("Çözüm")
	g.save_game()
	g.load_game()
	check(g.story.revealed() and not g.story.state.supplier,"reveal persists")
	h.close_all_modals()
	h.open_drawer("codex")
	var book=h.codex_drawer
	await frames(5)
	await click("Sude arıyor   •   On Üçüncü Kasa")
	await capture("case")
	var page=book.content.get_child(0).get_child(0)
	if fail:return
	for i in 16:
		check(page.index==i,"voice index")
		if DisplayServer.get_name()!="headless":check(root.get_node("AudioManager")._current_voice=="kasa_"+str(i),"episode voice")
		page._heard("kasa_"+str(i))
	await capture("choice")
	var long_route=root.size.x>600
	if long_route:
		await click("Kasayı tekrar aç")
		for i in range(18,22): page._heard("kasa_"+str(i))
	else:
		await click("Masrafı paylaş")
	var prize=18000 if long_route else 12000
	var money=g.cash
	await click("Hesabı kapat")
	check(g.cash==money+prize and g.story.state.case_paid,"episode payout")
	await click("Hikâyelere dön")
	g.save_game()
	g.load_game()
	check(g.story.finish_case(22 if long_route else 17)==0 and g.cash==money+prize,"no replay payout")
	h.close_all_modals()
	g.set_active_room("incubation_room")
	g.cash=200000
	g.facility_level=6
	h.open_drawer("workshop")
	var ws=h._drawers.workshop
	await frames(8)
	await click("Tümü",ws.category_tabs)
	check(ws.items_grid.get_child_count()==root.get_node("GameData").equipment_db.items.size(),"all equipment")
	await capture("all")
	if ws.filter_toggle.is_visible_in_tree(): await click(ws.filter_toggle)
	await click("İklim ve enerji",ws.category_tabs)
	var candidate=null
	for c in ws.items_grid.get_children():
		var mid=c.get_meta("equipment")
		var eq=root.get_node("GameData").equipment_by_id[mid]
		check(eq.category=="climate_energy","only selected category")
		if mid=="evaporative_pet_panel": candidate=c.find_child("*",true,false)
	await capture("filter")
	check(g.active_room=="incubation_room" and candidate!=null,"remote listing")
	await click(candidate.find_children("*","Button",true,false)[0])
	await click("Şimdi al ve yerleştir")
	check(g.active_room=="fruiting_room" and current_scene.machines.machine=="evaporative_pet_panel","remote buy and route")
	if not fail:print("STATION_OK ",checks," checks ",taps," clicks")
	quit(1 if fail else 0)
