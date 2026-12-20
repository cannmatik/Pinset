extends SceneTree
var errors := 0
var checks := 0

func _initialize():
	call_deferred("run")

func verify(ok, label):
	checks += 1
	if not ok:
		errors += 1
		print("CHECK_",label," false")

func shot(label):
	for i in 8: await process_frame
	if DisplayServer.get_name() == "headless": return
	await RenderingServer.frame_post_draw
	var prefix = "narrow_" if root.size.x < root.size.y else "wide_"
	root.get_texture().get_image().save_png("res://.godot/qa_shots/"+prefix+label+".png")

func run():
	if not "--isolated-test" in OS.get_cmdline_user_args():
		quit(2)
		return
	DirAccess.make_dir_recursive_absolute("res://.godot/qa_shots")
	var gs = root.get_node("GameState")
	var bus = root.get_node("EventBus")
	gs.reset_save_for_debug()
	gs.mark_intro_seen()
	change_scene_to_file("res://scenes/Main.tscn")
	await scene_changed
	var game = current_scene
	var h = game.hud
	var p = gs.progression
	var floor_plan = load("res://scripts/world/WorkshopFloor.gd")
	gs.set_game_speed(3.0)
	h.open_drawer("team")
	verify(not h.has_active_modal(),"locked")
	h.open_racks_modal()
	h.racks_modal.get_node("VBox/Header/TitleLabel").pressed.emit()
	verify(gs.lesson_paused and not p.lessons.has("racks"),"wrong_action")
	h.close_all_modals()
	verify(not gs.lesson_paused and not p.lessons.has("racks") and gs.game_speed==3.0,"resume")
	h.open_racks_modal()
	verify(not gs.lesson_paused and h.lessons.topic=="racks","reopen")
	h.lessons.row.get_child(1).pressed.emit()
	verify(p.deferred_lessons.has("racks") and not p.lessons.has("racks"),"skip")
	h.close_all_modals()
	var save = p.snapshot().duplicate(true)
	p.restore(save)
	verify(p.deferred_lessons.has("racks"),"remember")
	p.restore({"flags":{"opened":true},"lessons":{"market":true}})
	verify(not p.lessons.has("market") and p.flags.has("opened"),"legacy")
	gs.show_guide_again()
	h.open_racks_modal()
	verify(gs.lesson_paused,"reset")
	h.close_all_modals()
	gs.set_game_speed(0.0)
	# Regression: an old save can contain a spotted, fully grown rack
	# without a pending crisis card, next to a healthy harvest.
	for i in 2:
		gs.racks[i].mushroom_id = "oyster"
		gs.racks[i].progress = 100.0
		gs.racks[i].fruiting_opened = true
	gs.racks[0].mold_id = "pseudomonas_blotch"
	h.open_racks_modal()
	var racks = h.racks_modal
	var actions = racks.grid.find_children("*","Button",true,false)
	verify(h.lessons.topic=="quarantine" and h.lessons.row.get_child(0).text.contains("#1"),"spot_number")
	verify(actions.size()==2 and actions[0].text=="Karantina" and actions[1].text=="Hasat Et","spot_buttons")
	verify(racks.harvest_all_btn.text.ends_with("(1)"),"spot_batch")
	await shot("spot")
	var stock = gs.inventory_kg.get("oyster",0)
	actions[1].pressed.emit()
	verify(gs.inventory_kg.oyster>stock and gs.racks[0].mold_id!="" and gs.racks[1].mushroom_id=="","healthy_neighbor")
	racks.grid.find_children("*","Button",true,false)[0].pressed.emit()
	verify(h.crisis_modal.visible and not racks.visible and gs.active_crisis.rack_id==1,"spot_recover")
	for b in h.crisis_modal.choices_list.find_children("*","Button",true,false):
		if not b.disabled:
			b.pressed.emit()
			break
	h.open_racks_modal()
	verify(gs.racks[0].mold_id=="" and h.lessons.topic!="quarantine","spot_resolved")
	h.close_all_modals()
	gs.show_guide_again()
	gs.set_game_speed(0.0)
	gs.trigger_crisis_by_id(gs.RACK_CRISES[0],1)
	gs.resolve_crisis("no_such_choice")
	verify(not gs.active_crisis.is_empty() and h.crisis_modal.visible,"invalid_resolution")
	await shot("crisis")
	for b in h.crisis_modal.choices_list.find_children("*","Button",true,false):
		if not b.disabled:
			b.pressed.emit()
			break
	verify(not h.crisis_modal.visible and not gs.lesson_paused and gs.game_speed==0 and p.lessons.has("crisis"),"resolved")
	gs.first_harvest_done = true
	gs.guide_step = 5
	gs.receive_sale(0)
	bus.inventory_changed.emit()
	bus.cash_changed.emit(gs.cash,500,Vector2.ZERO)
	verify(gs.guide_step==5 and not p.flags.has("sale"),"no_fake_sale")
	gs.receive_sale(500)
	verify(gs.guide_step==7,"real_sale")
	p.mark("merchant")
	h.open_drawer("team")
	var team = h.team_drawer
	team.npc_sec_btn.pressed.emit()
	await shot("raisa")
	verify(team.raisa_section.is_visible_in_tree() and not team._char_buttons.has("kral_rifki"),"mentor")
	for b in team.raisa_section.get_children():
		if b is Button and b.text.contains("Panosu"): b.pressed.emit()
	verify(h.codex_drawer.visible and h.codex_drawer._active_subtab=="raisa","board")
	h.close_all_modals()
	h.open_drawer("codex")
	h.codex_drawer.expand("guide")
	verify(not gs.lesson_paused and p.lessons.has("codex"),"index")
	await shot("learned")
	h.close_all_modals()
	h.open_racks_modal("depot")
	h.racks_modal.get_node("VBox/Header/TitleLabel").pressed.emit()
	verify(p.lessons.has("depot"),"depot_return")
	h.close_all_modals()
	h.cashbook.open(true)
	h.close_all_modals()
	verify(not gs.lesson_paused and gs.ledger.loan==0,"decline")
	gs.guide_step = 8
	var images := {}
	var counts := [2,4,8,14,24,40]
	for lv in range(1,7):
		gs.facility_level = lv
		bus.facility_upgraded.emit(lv)
		verify(gs.get_active_rack_count()==counts[lv-1],"racks_"+str(lv))
		images[game.world_bg.texture.resource_path] = true
		for cid in game._partner_actors:
			var a = game._partner_actors[cid]
			var r = gs.partner_room(cid)
			verify(gs.is_room_unlocked(r),"valid_"+cid)
			for node in a._waypoints:
				verify(Geometry2D.is_point_in_polygon(node,floor_plan.area(r)),"patrol_"+cid+"_"+str(lv))
			var point = floor_plan.nearest(Vector2(-500,-900),r)
			verify(Geometry2D.is_point_in_polygon(point,floor_plan.area(r)),"roof_"+cid)
		gs.set_game_speed(1.0)
		await shot("tier"+str(lv))
		if lv==2:
			h.open_rooms_modal()
			await shot("zones")
			var locked = h._rooms_list_box.find_children("*","Button",true,false).filter(func(b):return b.text=="Kilitli" and b.disabled)
			verify(locked.size()==2 and not gs.set_active_room("spawn_lab_room"),"room_lock")
			gs.assign_partner_room("dogac","spawn_lab_room")
			verify(gs.partner_room("dogac")=="compost_room","assignment_lock")
			h.close_all_modals()
	verify(images.size()==6,"distinct_art")
	# Regression: map/return/rack practice prompts stop after 1 round-trip.
	gs.facility_level = 2
	gs.guide_step = 8
	gs.first_harvest_done = true
	p.mark("sale")
	gs.show_guide_again()
	h.close_all_modals()
	verify(p.needs_practice("map") and p.needs_practice("return") and p.needs_practice("rack"),"practice_initial")
	p.practiced("rack")
	verify(not p.needs_practice("rack"),"rack_practiced_once")
	bus.world_view_toggled.emit(true)
	await process_frame
	verify(not p.needs_practice("map") and int(p.practice.get("map",0))==1,"map_practiced_once")
	verify(p.needs_practice("return"),"return_still_due")
	gs.sude_tour_active = true
	var prev_pending_return: bool = h.get_node("OnboardingGuide")._pending_map_return
	h.get_node("OnboardingGuide")._pending_map_return = false
	verify(h.lessons._navigation_target(h,0.5)==null,"no_return_hint_during_sude_tour")
	gs.sude_tour_active = false
	h.get_node("OnboardingGuide")._pending_map_return = prev_pending_return
	verify(h.lessons._navigation_target(h,0.5)==h.map_float_btn,"return_hint_active")
	h.lessons._process(0.05)
	verify(h.lessons.highlight.shade==0.0,"return_hint_no_dark_overlay")
	verify(h.lessons._navigation_target(h,5.0)==null,"return_hint_stops_after_once")
	verify(h.lessons._navigation_target(h,6.0)==null,"return_hint_no_repeat_loop")
	bus.world_view_toggled.emit(false)
	await process_frame
	verify(not p.needs_practice("return") and int(p.practice.get("return",0))==1,"return_practiced_once")
	verify(h.lessons._navigation_target(h,0.5)==null,"no_repeat_map_nudge")
	h._on_map_float_pressed()
	h._on_map_float_pressed()
	verify(int(p.practice.get("map",0))==1 and int(p.practice.get("return",0))==1,"map_practice_capped_at_1")
	# Icon accuracy checks & fixed RacksFloatBtn + badge.
	verify(h.racks_float_btn.icon.resource_path.ends_with("icon_act_seed.png"),"racks_icon_distinct")
	verify(h.top_bar.COMFORT_TEX.too_humid.resource_path.ends_with("icon_act_spray.png"),"humid_icon_spray")
	gs.racks[0].mushroom_id = "oyster"
	gs.racks[0].fruiting_opened = true
	gs.racks[0].mold_id = ""
	gs.racks[0].progress = 100.0
	h._refresh_thumb_buttons()
	verify(h.racks_float_btn.text=="Raflar" and h._racks_badge.visible and h._racks_badge_label.text=="1","racks_badge_ready")
	# GoalPill collapse/expand support.
	var guide = h.get_node("OnboardingGuide")
	guide._goal_collapsed = false
	guide.refresh()
	verify(guide.goal_hide_btn.visible and guide.goal_btn.visible,"goal_expanded")
	guide.goal_hide_btn.pressed.emit()
	verify(guide._goal_collapsed and not guide.goal_btn.visible and guide.goal_hide_btn.text=="Hedef","goal_collapsed")
	guide.goal_hide_btn.pressed.emit()
	verify(not guide._goal_collapsed and guide.goal_btn.visible,"goal_reexpanded")
	# AnalyticsBridge safe no-op & instant transitions under test.
	verify(is_instance_valid(h.analytics) and h._instant_transitions() and game._instant_transitions(),"bridge_and_instant_tx")
	h.analytics.track("test_event", {"ok": true})
	# Climate exit guidance shows after completing an action during onboarding.
	gs.facility_level = 1
	gs.guide_step = 3
	gs.guide_dismissed = false
	gs.progression.reset_lessons()
	h.open_climate_modal()
	await process_frame
	h.climate_modal.cool_btn.pressed.emit()
	await process_frame
	verify(h.climate_modal.exit_btn.visible and h.climate_modal.close_btn.theme_type_variation==&"GreenButton","climate_exit_cta")
	h.climate_modal.exit_btn.pressed.emit()
	verify(not h.climate_modal.visible,"climate_exit_closes")
	# Climate step completes without pressing Havalandır/trim.
	var prev_harvest: bool = gs.first_harvest_done
	var prev_sale: bool = gs.progression.flags.has("sale")
	gs.first_harvest_done = false
	gs.progression.flags.erase("sale")
	gs.facility_level = 1
	gs.guide_step = 3
	gs.guide_dismissed = false
	gs.progression.reset_lessons()
	gs.progression.flags.erase("climate")
	h.open_climate_modal()
	await process_frame
	verify(h.climate_modal.exit_btn.visible,"climate_exit_visible_on_open")
	h.climate_modal.close_btn.pressed.emit()
	await process_frame
	verify(gs.guide_step==4 and not gs.lesson_paused and gs.progression.lessons.has("climate") and gs.progression.flags.has("climate"),"climate_close_completes_step")
	gs.first_harvest_done = prev_harvest
	if prev_sale:
		gs.progression.flags["sale"] = true
	# Every modal/drawer has a visible >=48x48 CloseBtn with icon + "Kapat" that closes cleanly.
	gs.facility_level = 3
	gs.guide_step = 8
	p.mark("sale")
	p.mark("merchant")
	gs.company_founded = true
	var modal_checks := [
		["workshop", func(): h.open_drawer("workshop"), h.workshop_drawer],
		["team", func(): h.open_drawer("team"), h.team_drawer],
		["market", func(): h.open_drawer("market"), h.market_drawer],
		["codex", func(): h.open_drawer("codex"), h.codex_drawer],
		["settings", func(): h.open_settings(), h.settings_modal],
		["climate", func(): h.open_climate_modal(), h.climate_modal],
		["district", func(): h.open_district_modal("ihlamurdere"), h.district_modal],
		["racks", func(): h.open_racks_modal("all"), h.racks_modal],
		["rooms", func(): h.open_rooms_modal(), h._rooms_modal],
		["cashbook", func(): h.cashbook.open(false), h.cashbook],
		["station", func(): h.station.open("pack",""), h.station],
		["radial", func(): h.radial_menu.open_for_rack(1,Vector2(200,200)), h.radial_menu],
		["seed_wheel", func(): h.seed_wheel.open_for_rack(1,Vector2(200,200)), h.seed_wheel],
	]
	for entry in modal_checks:
		var mname: String = entry[0]
		entry[1].call()
		await process_frame
		await process_frame
		var mnode: Control = entry[2]
		var cb := mnode.find_child("CloseBtn",true,false) as Button
		verify(cb!=null and cb.is_visible_in_tree(),"close_visible_"+mname)
		if cb!=null:
			verify(cb.size.x>=48.0 and cb.size.y>=48.0 and cb.text=="Kapat" and cb.icon!=null,"close_spec_"+mname)
			cb.pressed.emit()
			await process_frame
			verify(not mnode.visible,"close_works_"+mname)
	# CloudBackupNudgeModal close button.
	if game.cloud_nudge_modal!=null:
		game.cloud_nudge_modal.open_nudge()
		await process_frame
		var ccb := game.cloud_nudge_modal.close_btn as Button
		verify(ccb!=null and ccb.size.x>=48.0 and ccb.size.y>=48.0 and ccb.text=="Kapat" and ccb.icon!=null,"close_spec_nudge")
		ccb.pressed.emit()
		verify(not game.cloud_nudge_modal.visible,"close_works_nudge")
	# Backdrop closes normal modal but keeps crisis modal locked.
	h.open_settings()
	await process_frame
	var tap := InputEventMouseButton.new()
	tap.button_index = MOUSE_BUTTON_LEFT
	tap.pressed = true
	h._on_backdrop_input(tap)
	verify(not h.settings_modal.visible,"backdrop_closes_normal")
	gs.trigger_crisis_by_id(gs.RACK_CRISES[0],1)
	await process_frame
	h._on_backdrop_input(tap)
	verify(h.crisis_modal.visible,"backdrop_keeps_crisis_locked")
	for b in h.crisis_modal.choices_list.find_children("*","Button",true,false):
		if not b.disabled:
			b.pressed.emit()
			break
	verify(not h.crisis_modal.visible,"crisis_closed_by_choice")
	# Stage-2 P0: Sude returns while player is still on map (even after practiced("return") == 1).
	h.close_all_modals()
	gs.guide_step = 8
	bus.world_view_toggled.emit(true)
	await process_frame
	gs.sude_tour_active = true
	gs.sude_research = false
	guide._was_sude_tour_active = true
	gs.sude_tour_active = false
	bus.sude_tour_finished.emit(310)
	await process_frame
	verify(guide._pending_map_return and guide.goal_pill.is_visible_in_tree() and guide.goal_btn.text.contains("Atölyeye Dön") and guide.goal_btn.text.contains("310"),"sude_return_banner_on_map")
	verify(h.map_float_btn.theme_type_variation==&"GreenButton" and h.lessons._navigation_target(h,0.5)==h.map_float_btn,"sude_return_arrow_on_map")
	guide.goal_btn.pressed.emit()
	await process_frame
	verify(not h._is_map_view and not guide._pending_map_return,"sude_return_cta_returns_workshop")
	# Research tour finish (no sude_tour_finished signal) also triggers return banner.
	bus.world_view_toggled.emit(true)
	await process_frame
	gs.sude_research = true
	gs.sude_tour_active = true
	guide._was_sude_tour_active = true
	gs.sude_tour_active = false
	guide._check_sude_return()
	await process_frame
	verify(guide._pending_map_return and guide._pending_map_return_research and guide.goal_btn.text.contains("Teklifler hazır"),"research_return_banner_on_map")
	bus.world_view_toggled.emit(false)
	gs.sude_research = false
	await process_frame
	# Stage-2 P1: step 4 growing rack hints SpeedBtn; MarketDrawer Sude TL; SeedWheel cost TL.
	gs.facility_level = 1
	gs.guide_step = 4
	gs.guide_dismissed = false
	gs.set_game_speed(1.0)
	gs.racks[0].mushroom_id = "oyster"
	gs.racks[0].fruiting_opened = true
	gs.racks[0].mold_id = ""
	gs.racks[0].progress = 70.0
	guide.refresh()
	await process_frame
	verify(guide._resolve_step_target_rect(4).is_equal_approx(h.top_bar.speed_btn.get_global_rect()),"step4_hints_speed_btn")
	gs.inventory_kg["oyster"] = 2.0
	gs.first_harvest_done = true
	p.mark("sale")
	gs.guide_step = 8
	gs.set_game_speed(0.0)
	h.open_drawer("market")
	await process_frame
	verify(h.market_drawer.sude_tour_btn.text.contains("TL") and h.market_drawer.sude_tour_btn.text.contains("~"),"market_sude_shows_tl")
	h.close_all_modals()
	gs.racks[0].mushroom_id = ""
	gs.racks[0].progress = 0.0
	h.seed_wheel.open_for_rack(1, Vector2(200, 200))
	await process_frame
	verify(h.seed_wheel.sow_action!=null and h.seed_wheel.sow_action.text.contains("TL"),"seed_wheel_shows_cost_tl")
	h.close_all_modals()
	# Stage-2 P2: BottomDock fits 360x740 without overflow & Cashbook has exactly 1 "Kapat" button.
	var prev_vp: Vector2 = h.get_viewport().get_visible_rect().size
	h.bottom_dock.apply_responsive(Vector2(360.0, 740.0))
	var b_ws: float = h.bottom_dock.btn_workshop.custom_minimum_size.x
	verify(b_ws * 4.0 + 12.0 <= 360.0,"bottom_dock_fits_360")
	h.bottom_dock.apply_responsive(prev_vp)
	h.cashbook.open(false)
	await process_frame
	var close_cnt: int = h.cashbook.find_children("*","Button",true,false).filter(func(b): return b.text=="Kapat").size()
	verify(close_cnt==1,"cashbook_single_close")
	h.close_all_modals()
	# Faz-4: TopResourceBar WoodButton contrast, Day-1 codex, unlocks+roadmap, Sv.2 5-step guide, SFX keys.
	verify(h.top_bar.speed_btn.theme_type_variation==&"WoodButton" and h.top_bar.settings_btn.theme_type_variation==&"WoodButton","topbar_wood_contrast")
	var saved_lv: int = gs.facility_level
	gs.facility_level = 1
	p.flags.erase("sale")
	verify(p.allows("codex"),"codex_open_day1")
	p.mark("sale")
	gs.facility_level = 1
	h.open_drawer("workshop")
	h.workshop_drawer._set_main_tab("facility")
	await process_frame
	verify(h.workshop_drawer._unlocks_box.visible and h.workshop_drawer.roadmap_grid.visible and h.workshop_drawer.roadmap_grid.get_child_count()==6,"workshop_unlocks_and_roadmap")
	h.close_all_modals()
	gs.facility_level = 2
	gs.guide_dismissed = false
	gs.machine_placements = {"hand_sprayer":{"room":"fruiting_room","slot":0}}
	p.flags.erase("room_compost_room")
	p.flags.erase("room_packing_cold_room")
	p.flags.erase("installed")
	p.flags.erase("batch")
	gs.story.state.own = 0
	gs.hired_workers.clear()
	gs.unlocked_districts.erase("koyici")
	gs.cash = 10000
	gs.ledger.arrears = 0
	gs.ledger.missed = 0
	guide._goal_collapsed = false
	guide.refresh()
	verify(guide.goal_btn.text.contains("Sv.2 Adım 1/6") and guide.goal_route=="sv2_rooms","sv2_step1_compost")
	bus.room_changed.emit("compost_room")
	await process_frame
	guide.refresh()
	verify(p.flags.has("room_compost_room") and guide.goal_btn.text.contains("Sv.2 Adım 2/6") and guide.goal_route=="sv2_rooms","sv2_step2_packing")
	bus.room_changed.emit("packing_cold_room")
	await process_frame
	guide.refresh()
	verify(p.flags.has("room_packing_cold_room") and guide.goal_btn.text.contains("Sv.2 Adım 3/6") and guide.goal_route=="sv2_equipment","sv2_step3_equipment")
	p.flags["installed"] = true
	guide.refresh()
	verify(guide.goal_btn.text.contains("Sv.2 Adım 4/6") and guide.goal_route=="sv2_batch","sv2_step4_batch")
	p.flags["batch"] = true
	guide.refresh()
	verify(guide.goal_btn.text.contains("Sv.2 Adım 5/6") and guide.goal_route=="sv2_automation","sv2_step5_automation")
	gs.hired_workers["harvest_worker"] = {"hired": true, "auto": true, "room": "fruiting_room"}
	guide.refresh()
	verify(guide.goal_btn.text.contains("Sv.2 Adım 6/6") and guide.goal_route=="sv2_koyici","sv2_step6_koyici")
	gs.unlocked_districts.append("koyici")
	guide.refresh()
	verify(guide.goal_btn.text.contains("Sv.2") and guide.goal_route=="facility","sv2_done_facility")
	# Faz-4.5: With 4 racks (Sv.2), redundant filter row is hidden to avoid unnecessary scroll.
	h.open_racks_modal("all")
	await process_frame
	verify(not h.racks_modal.filter_row.visible,"four_racks_no_filter_row")
	h.close_all_modals()
	gs.guide_dismissed = true
	guide.refresh()
	verify(guide.goal_route=="facility","skipped_guide_shows_facility_goal")
	gs.facility_level = saved_lv
	var am = root.get_node("AudioManager")
	for skey in ["click","switch","open","close","shock","sow","harvest","coin","reward","upgrade","install","pack","batch","arrival","note","alert","action"]:
		verify(am.get_sfx_stream(skey)!=null,"sfx_"+skey)
	# Faz-4 Emergency (#72): CrisisCardModal _show_outcome displays Raisa's answer + single OK button.
	var meta_cr: Dictionary = {}
	for c_item in root.get_node("GameData").crises_db.get("molds_pests_and_crises", []):
		if String(c_item.get("id","")) == "false_alarm_metabolites":
			meta_cr = c_item
			break
	verify(not meta_cr.is_empty(),"metabolites_crisis_found")
	if not meta_cr.is_empty():
		var ask_ch: Dictionary = meta_cr.choices[0]
		h.crisis_modal.visible = true
		h.crisis_modal._show_outcome(meta_cr, ask_ch)
		verify(h.crisis_modal.portrait.texture==h.crisis_modal.TEX_RAISA,"outcome_raisa_portrait")
		verify(h.crisis_modal.dialogue_label.text.contains("Korkmayın çocuklar"),"outcome_raisa_text")
		verify(h.crisis_modal.choices_list.get_child_count()==1 and h.crisis_modal.choices_list.get_child(0).text=="Tamam • Devam Et","outcome_single_ok_btn")
		# Faz-5: pre-choice risk/effect hint, real delta badges in _show_outcome, and map-workshop crisis deferral.
		h.crisis_modal.populate({"crisis": meta_cr, "rack_id": 1})
		var hint_node := h.crisis_modal.choices_list.find_child("Hint_ask_raisa", true, false) as Label
		verify(hint_node != null and hint_node.text.contains("Ar-Ge") and hint_node.theme_type_variation == &"WoodSuccessLabel","crisis_prechoice_hint_ask_raisa")
		h.crisis_modal._show_outcome(meta_cr, ask_ch, {"cash": 280, "rd": 18, "rep": 4, "raisa": 8, "spread": 0, "rack_status": "Raf #1 Kurtuldu", "rack_tone": "success"})
		var delta_texts := ""
		for p_node in h.crisis_modal.outcome_deltas.get_children():
			for lbl in p_node.find_children("*", "Label", true, false):
				delta_texts += lbl.text + "|"
		verify(h.crisis_modal.outcome_deltas.visible and delta_texts.contains("+280 TL") and delta_texts.contains("Ar-Ge +18") and delta_texts.contains("İtibar +4") and delta_texts.contains("Gönül +8") and delta_texts.contains("Raf #1 Kurtuldu"),"crisis_outcome_delta_badges")
		h.crisis_modal.visible = false
		# Map-workshop crisis deferral check (with pixel curtain shader verified present).
		verify(game._curtain_mat != null and game._curtain_badge != null,"pixel_curtain_shader_ready")
		bus.world_view_toggled.emit(true)
		await process_frame
		gs.active_crisis = {"crisis": meta_cr, "rack_id": 1}
		h.open_crisis(gs.active_crisis, true)
		verify(not h.crisis_modal.visible and not h._pending_workshop_crisis.is_empty() and h.map_float_btn.text == "Atölyeye Dön • Olay!","workshop_crisis_deferred_on_map")
		bus.world_view_toggled.emit(false)
		await process_frame
		verify(h.crisis_modal.visible and h._pending_workshop_crisis.is_empty() and h.crisis_modal.choices_list.get_child_count() > 0 and h.crisis_modal.event_title.text != "Atölye Olayı","workshop_crisis_flushed_on_return")
		gs.active_crisis.clear()
		h._on_crisis_resolved()
		h.crisis_modal.visible = false
	# Regression: GoalPill vs < Harita / Sude'yi izle overlap check on map street view.
	var rg_prev_harvest: bool = gs.first_harvest_done
	var rg_prev_oyster: float = float(gs.inventory_kg.get("oyster", 0.0))
	var rg_prev_tour_active: bool = bool(gs.sude_tour_active)
	var rg_prev_research: bool = bool(gs.sude_research)
	var rg_prev_sude_place: String = String(gs.partner_places.get("sude", "workshop"))
	var rg_prev_guide_step: int = int(gs.guide_step)
	var rg_prev_dismissed: bool = bool(gs.guide_dismissed)
	var rg_prev_pending_ret: bool = bool(guide._pending_map_return)
	var rg_prev_pending_tl: int = int(guide._pending_map_return_tl)
	var rg_prev_pending_res: bool = bool(guide._pending_map_return_research)
	var rg_prev_collapsed: bool = bool(guide._goal_collapsed)
	var rg_prev_was_tour: bool = bool(guide._was_sude_tour_active)
	var rg_prev_stops_done: int = int(gs.sude_tour_stops_done)
	var rg_prev_stops_total: int = int(gs.sude_tour_stops_total)
	var rg_prev_earned_tl: int = int(gs.sude_tour_earned_tl)
	var rg_prev_cargo: Dictionary = gs.tour_cargo.duplicate(true)
	var rg_prev_stop_ids: Array = gs._sude_stop_ids.duplicate()
	var rg_prev_stop_payouts: Array = gs._sude_tour_stop_payouts.duplicate()
	var rg_prev_dispatch_period: String = String(gs.dispatch_period)
	h.close_all_modals()
	gs.guide_step = 8
	gs.guide_dismissed = false
	gs.set_partner_place("sude", "street")
	bus.world_view_toggled.emit(true)
	await process_frame
	game.atlas._select("ihlamurdere")
	game.cam.stop_following()
	guide._is_world_map = true
	guide._pending_map_return = true
	guide._pending_map_return_tl = 240
	guide._pending_map_return_research = false
	guide._goal_collapsed = false
	guide.refresh()
	await process_frame
	await process_frame
	game.atlas._process(0.016)
	game.atlas._layout()
	verify(guide.goal_pill.is_visible_in_tree() and game.atlas.buttons.size() > 0,"goal_pill_and_harita_visible")
	if guide.goal_pill.is_visible_in_tree() and game.atlas.buttons.size() > 0:
		verify(not guide.goal_pill.get_global_rect().intersects(game.atlas.buttons[0].get_global_rect()),"goal_pill_no_overlap_harita")
	if game.atlas.resume.visible:
		verify(not guide.goal_pill.get_global_rect().intersects(game.atlas.resume.get_global_rect()),"goal_pill_no_overlap_resume")
	# Regression: Reliable Sude camera follow from workshop and while already on map.
	bus.world_view_toggled.emit(false)
	await process_frame
	gs.first_harvest_done = true
	p.mark("sale")
	gs.inventory_kg["oyster"] = 2.0
	gs.sude_tour_active = false
	gs.sude_research = false
	gs.set_partner_place("sude", "workshop")
	game.cam.stop_following()
	h.open_drawer("market")
	await process_frame
	verify(h.market_drawer.visible and not h.market_drawer.sude_tour_btn.disabled,"sude_dispatch_btn_ready_workshop")
	h.market_drawer.sude_tour_btn.pressed.emit()
	await process_frame
	await process_frame
	verify(not h.market_drawer.visible,"sude_dispatch_closes_market_workshop")
	verify(game.showing_besiktas_map,"sude_dispatch_opens_map")
	verify(game.cam._follow_target == game.atlas.sude,"sude_dispatch_follows_actor_workshop")
	verify(game.atlas.sude.visible,"sude_dispatch_actor_visible_workshop")
	# Re-dispatch/follow while ALREADY on the map with MarketDrawer open.
	game.cam.stop_following()
	h.open_drawer("market")
	await process_frame
	verify(h.market_drawer.visible and game.showing_besiktas_map,"sude_refollow_setup_on_map")
	bus.follow_sude_requested.emit()
	await process_frame
	await process_frame
	verify(not h.market_drawer.visible,"sude_refollow_closes_market_on_map")
	verify(game.cam._follow_target == game.atlas.sude,"sude_refollow_follows_actor_on_map")
	verify(game.atlas.sude.visible,"sude_refollow_actor_visible_on_map")
	# Restore modified state cleanly.
	h.close_all_modals()
	bus.world_view_toggled.emit(false)
	await process_frame
	gs.sude_tour_active = rg_prev_tour_active
	gs.sude_research = rg_prev_research
	gs.sude_tour_stops_done = rg_prev_stops_done
	gs.sude_tour_stops_total = rg_prev_stops_total
	gs.sude_tour_earned_tl = rg_prev_earned_tl
	gs.tour_cargo = rg_prev_cargo
	gs._sude_stop_ids.assign(rg_prev_stop_ids)
	gs._sude_tour_stop_payouts.assign(rg_prev_stop_payouts)
	gs.set_partner_place("sude", rg_prev_sude_place)
	gs.dispatch_period = rg_prev_dispatch_period
	gs.inventory_kg["oyster"] = rg_prev_oyster
	gs.first_harvest_done = rg_prev_harvest
	gs.guide_step = rg_prev_guide_step
	gs.guide_dismissed = rg_prev_dismissed
	guide._pending_map_return = rg_prev_pending_ret
	guide._pending_map_return_tl = rg_prev_pending_tl
	guide._pending_map_return_research = rg_prev_pending_res
	guide._goal_collapsed = rg_prev_collapsed
	guide._was_sude_tour_active = rg_prev_was_tour
	guide.refresh()
	print("CHECK_END ",checks," failures ",errors)
	quit(errors)
