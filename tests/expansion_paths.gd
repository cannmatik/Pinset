extends "res://tests/station_paths.gd"

func run():
	root.size=test_size()
	g=root.get_node("GameState")
	var profile=OS.get_environment("PINSET_QA_PROFILE")
	if profile=="" or not OS.get_user_data_dir().replace("\\","/").to_lower().begins_with(profile.replace("\\","/").to_lower()+"/") or not "--isolated-test" in OS.get_cmdline_user_args() or g.has_existing_save():
		quit(2)
		return
	g.guide_dismissed=true
	g.first_harvest_done=true
	g.reputation=8
	g.cash=5999
	check(not g.upgrade_facility() and g.facility_level==1,"5999 rejected")
	g.cash=6000
	g.reputation=7
	check(not g.upgrade_facility(),"reputation gate")
	g.reputation=8
	var start
	for level in range(2,7):
		var q=g.facility_quote()
		if level==3: check(q.region>0,"district budget")
		if level==4: check(q.company==6500,"company budget")
		if q.district!="" and q.district not in g.unlocked_districts:g.unlocked_districts.append(q.district)
		if level==4:g.company_founded=true
		g.cash=q.price
		g.reputation=q.rep
		q=g.facility_quote()
		check(q.ready and q.after==0 and g.upgrade_facility(q),"exact price "+str(level))
		check(not g.upgrade_facility(q),"stale confirmation")
		check(g.cash==0 and g.ledger.move_bags==q.bags and g.ledger.covered_days==2,"one round")
		check(g.ledger.bag_offer().is_empty(),"no bag debt")
		for i in q.bags:g._clear_rack(i)
		if level==2:start=g.export_save_dict().duplicate(true)
		for i in q.bags:check(g.inoculate_rack(i+1,"oyster"),"free rack "+str(i))
		check(g.ledger.move_bags==0 and g.cash==0,"no cost")
		for i in 2:g.ledger.close_day()
		check(g.ledger.due_today()==q.bill and g.ledger.arrears==0 and g.ledger.loan==0,"two covered days")
		g.cash=q.bill
		g.ledger.close_day()
		check(g.cash==0 and g.ledger.arrears==0,"day three normal")
	check(g.facility_quote().is_empty(),"no seventh facility")
	var old=start.duplicate(true)
	old.ledger={"loan":1250}
	g.apply_save_dict(old,false)
	check(g.ledger.move_bags==4 and g.ledger.loan==1250,"legacy help keeps loan")
	g.ledger.move_bags=1
	g.ledger.close_day()
	g.apply_save_dict(JSON.parse_string(JSON.stringify(g.export_save_dict())),false)
	check(g.ledger.move_bags==1 and g.ledger.covered_days==1 and g.ledger.loan==1250,"no repeat")
	old.cash=100000
	g.apply_save_dict(old,false)
	check(g.ledger.move_bags==0,"solvent legacy")
	g.apply_save_dict(start.duplicate(true),false)
	g.cash=15000
	g.hire_worker("harvest_worker")
	var cash=g.cash
	var wages=g.daily_costs().wages
	g.ledger.close_day()
	check(wages>0 and g.cash==cash-wages,"wages outside package")
	g.apply_save_dict(start.duplicate(true),false)
	g.intro_seen=true
	g.intro_version=g.INTRO_VERSION
	g.cash=15000
	g.game_speed=0
	g.guide_dismissed=true
	g.cloud_nudge_shown=true
	change_scene_to_file("res://scenes/Main.tscn")
	await scene_changed
	await frames(12)
	h=current_scene.hud
	var guide=h.get_node("OnboardingGuide")
	check(guide.goal_pill.is_visible_in_tree() and guide.goal_route=="facility","goal despite skipped guide")
	var prior=g.cash
	g.cash=25000
	g.reputation=18
	g.unlocked_districts.append("koyici")
	guide.refresh()
	await frames(5)
	check(g.progression.flags.has("announced_3"),"first ready notification")
	await capture("goal")
	await click(guide.goal_btn)
	check(h.workshop_drawer.visible and not guide.goal_pill.is_visible_in_tree(),"single focus")
	await click(h.workshop_drawer.upgrade_btn)
	await capture("preview")
	await click(h.workshop_drawer.cancel_move)
	check(g.cash==25000 and g.facility_level==2,"cancel move")
	h.close_all_modals()
	g.cash=prior
	g.unlocked_districts.erase("koyici")
	g.reputation=8
	var atlas=current_scene.atlas
	root.get_node("EventBus").world_view_toggled.emit(true)
	await frames(12)
	await capture("map")
	await click("Barbaros Bulvarı")
	check(atlas.area=="barbaros","boulevard")
	await capture("barbaros")
	await click(atlas.cafe)
	check(g.adeks.visiting,"entered")
	var before=g.day_progress
	g.game_speed=1
	g._process(12)
	check(g.day_progress==before,"paused during break")
	g.game_speed=0
	await capture("lounge")
	check(h.center_stage.get_global_rect().encloses(h.station.get_global_rect()),"station within stage")
	await click("Kahve iç")
	check(g.adeks.last_kind=="kahve","coffee")
	await click("Yemek ye")
	check(g.adeks.last_kind=="dinlenme","rest")
	await click("Masaya otur")
	var rd=g.rd_points
	await click("Can  •")
	await click("Fikri deftere")
	check(g.rd_points==rd+1 and g.adeks.notes.has("Can"),"recorded")
	await click("Can  •")
	check(not find("Fikri deftere"),"no repeat")
	await click("Alt kata dön")
	await click("Üst kata")
	await capture("gaming")
	var sequence=h.station.cafe.sequence.duplicate()
	await click("Hazırım")
	for symbol in sequence:await click(symbol)
	check(g.adeks.last_kind=="oyun","win")
	await click("Kapat")
	check(not g.adeks.visiting and atlas.area=="barbaros","exit at boulevard")
	root.get_node("EventBus").world_view_toggled.emit(false)
	await frames(8)
	root.get_node("EventBus").story_requested.emit(-10)
	await capture("jobs")
	await click("Otomasyon nasıl")
	var ws=h.workshop_drawer
	var panel=ws.worker_panel
	check(panel.lesson_open and panel.lesson_target=="hire","guide entry")
	await click(panel.lesson_action)
	await click(panel.action)
	await capture("guide")
	check(panel.lesson_target=="type","choose type")
	await click(panel.lesson_action)
	for b in buttons(ws._rack_auto_flow):
		if b.get_meta("species","")=="oyster":await click(b)
	check(g.racks[0].auto_seed=="oyster","type selected")
	if panel.lesson_target=="loop":await click(panel.lesson_action)
	check(panel.lesson_target=="supply" and g.cycle_count()==3,"full cycle")
	await click(panel.lesson_action)
	check(not g.auto_buy_bags and g.progression.flags.has("auto_supply_seen"),"no auto spending")
	h._back()
	await frames(8)
	check(h.codex_drawer.visible and h.codex_drawer._story_id==-10,"return to tasks")
	h.close_all_modals()
	for i in 4:g._step_worker_automation(2)
	check(g.ledger.move_bags==0 and g.progression.job_done("four"),"worker uses starter stock")
	g.racks[0].progress=100
	g.racks[0].fruiting_opened=true
	g._step_worker_automation(12)
	check(g.progression.job_done("auto_harvest"),"automatic harvest")
	g.save_game()
	check(g.load_game() and g.adeks.notes.has("Can") and g.progression.job_done("four"),"persisted")
	root.get_node("EventBus").story_requested.emit(-7)
	await frames(8)
	await click("+   Adeks")
	await click("Otomasyon rehberi")
	h._back()
	await frames(6)
	check(h.codex_drawer._story_id==-7 and h.codex_drawer.expanded_group=="ideas","back to ideas")
	h.close_all_modals()
	g.company_founded=true
	g.story.state.case_line=15
	root.get_node("EventBus").story_requested.emit(-9)
	await frames(8)
	var book=h.codex_drawer
	var story=book.content.get_node("VoiceStory").get_child(0)
	var teacher=book.TEX_RAISA_STARDEW
	check(teacher.get_width()>=160 and story.face.texture==teacher and story.subtitle.text.begins_with("Önce fişler"),"Pazarlık portrait")
	await capture("raisa")
	for index in [6,21]:
		story._show_line(index)
		check(story.face.texture==teacher,"Raisa "+str(index))
	g.story.state.steps.fulya_hal=4
	book.open_story(-6)
	await frames(8)
	check(book.content.find_children("*","TextureRect",true,false).any(func(pic): return pic.texture==teacher),"Mührün sırrı portrait")
	await capture("seal")
	h.close_all_modals()
	if not fail:print("EXPANSION_OK ",checks," checks ",taps," clicks")
	quit(1 if fail else 0)
