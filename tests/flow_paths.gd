extends SceneTree
var errors:=0
func _initialize():
	call_deferred("check")
func verify(ok,label):
	if not ok: errors+=1
	print("CHECK_",label," ",ok)
func check():
	if not "--isolated-test" in OS.get_cmdline_user_args():
		push_error("Run with isolated APPDATA and -- --isolated-test")
		quit(2)
		return
	DirAccess.make_dir_recursive_absolute("res://.godot/qa_shots")
	var gs = root.get_node("GameState")
	var bus = root.get_node("EventBus")
	gs.reset_save_for_debug()
	gs.intro_seen=false
	change_scene_to_file("res://scenes/TitleScreen.tscn")
	await scene_changed
	await scene_changed
	print("CHECK_intro ",current_scene.scene_file_path)
	for i in 5:
		await process_frame
		await create_timer(0.8).timeout
		while Time.get_ticks_msec()-current_scene._last_press<260: await process_frame
		current_scene.dialogue_text.visible_ratio=1.0
		if current_scene._type_tween: current_scene._type_tween.kill()
		await shot("intro"+str(i))
		current_scene.dialogue_text.visible_ratio=1.0
		current_scene._on_advance_pressed()
	await scene_changed
	for i in 8: await process_frame
	print("CHECK_main ",current_scene.scene_file_path)
	var main=current_scene
	var m=main.besiktas_map
	var hud=main.hud
	var cam=main.cam
	await shot("guide")
	hud.racks_float_btn.pressed.emit()
	verify(gs.guide_step==1 and hud.racks_modal.visible,"rack_guide")
	verify(gs.lesson_paused and not hud.bottom_dock.btn_workshop.visible and not hud.bottom_dock.btn_market.visible and not hud.bottom_dock.btn_team.visible and hud.bottom_dock.btn_codex.visible,"first_pause")
	await shot("lesson")
	var open_button = hud.racks_modal.grid.find_children("*","Button",true,false).filter(func(b):return b.text.begins_with("Şokla"))[0]
	open_button.pressed.emit()
	await process_frame
	verify(not gs.lesson_paused and gs.racks[0].fruiting_opened,"unpause")
	var seed_button = hud.racks_modal.grid.find_children("*","Button",true,false).filter(func(b):return b.text=="Aşıla")[0]
	seed_button.pressed.emit()
	await create_timer(0.35).timeout
	await shot("seed")
	verify(hud.seed_wheel.wheel_grid.get_child_count()==1 and not hud.racks_modal.visible,"first_seed")
	hud.seed_wheel.wheel_grid.find_children("*","Button",true,false)[0].pressed.emit()
	verify(gs.guide_step==3,"seeded")
	hud.racks_float_btn.pressed.emit()
	await shot("before_climate")
	verify(hud.racks_modal.climate.is_visible_in_tree(),"climate_entry")
	hud.racks_modal.climate.pressed.emit()
	await shot("climate")
	hud.lessons.row.get_child(1).pressed.emit()
	verify(hud.climate_modal.visible and not hud.racks_modal.visible,"climate")

	hud.close_all_modals()
	gs.racks[0].progress=100.0
	gs.harvest_rack(1)
	hud.close_all_modals()
	await process_frame
	verify(hud.racks_float_btn.is_visible_in_tree() and gs.guide_step==5,"racks")
	hud.racks_float_btn.pressed.emit()
	await shot("racks2")
	hud.racks_modal.depot.pressed.emit()
	await shot("depot")
	verify(hud.racks_modal.grid.get_child_count()>0,"depot")
	hud.close_all_modals()
	bus.drawer_requested.emit("market")
	await shot("market")
	hud._drawers.market.sude_tour_btn.pressed.emit()
	await process_frame
	verify(cam._follow_target==main.atlas.sude and main.showing_besiktas_map and not hud.has_active_modal() and gs.guide_step==6,"follow")
	verify(main.atlas.street.visible and not main.besiktas_map.visible and not main.map_overlay.visible,"sude_street_no_fog")
	main._refresh_world_visuals()
	main.atlas.apply_map_view(true)
	verify(cam._follow_target==main.atlas.sude and main.atlas.street.visible and not main.besiktas_map.visible and not main.map_overlay.visible,"sude_transition_order")
	verify(not main._partner_actors.sude.visible and m.courier_root.visible,"outside")
	await shot("tracking")
	var baseline=0.0
	for rate in [1,2,3,0]:
		m._on_sude_tour_started(0,0)
		var origin=m.courier_root.position
		var left=gs.sude_route_seconds
		gs.set_game_speed(rate)
		m._process(0.02)
		var moved=origin.distance_to(m.courier_root.position)
		if rate==1:baseline=moved
		verify(baseline>0 and abs(moved-baseline*rate)<0.01 and abs(left-gs.sude_route_seconds-0.02*rate)<0.001,"sude_speed_"+str(rate))
	gs.day_progress=45.99
	gs.set_game_speed(3)
	var tint=gs.street_period()
	gs._process(2)
	verify(gs.day_progress<46.2 and gs.street_period()==tint,"lighting")
	gs.set_game_speed(1)
	m._step_team(170.0,170.0)
	verify(gs.partner_is_inside("can") and gs.partner_is_inside("doga") and gs.partner_is_inside("dogac"),"partners_stay")
	for i in 800:
		m._process(0.05)
		if gs.guide_step==7:break
	cam._process(0.01)
	cam.reset_smoothing()
	await shot("sale")
	var evt=InputEventMouseButton.new()
	evt.pressed=true
	evt.button_index=MOUSE_BUTTON_WHEEL_UP
	cam._unhandled_input(evt)
	verify(cam._follow_target==null,"manual")
	bus.follow_sude_requested.emit()
	verify(cam._follow_target==main.atlas.sude,"resume")
	bus.world_view_toggled.emit(false)
	bus.world_view_toggled.emit(true)
	verify(cam._follow_target==main.atlas.sude,"reentry")
	bus.world_view_toggled.emit(false)
	m.set_process(false)
	for i in 12000:
		m._process(0.05)
		if gs.partner_is_inside("sude"):break
	verify(gs.partner_is_inside("sude") and main._partner_actors.sude.visible and not m.courier_root.visible and gs.guide_step==7,"return")
	bus.drawer_requested.emit("workshop")
	verify(gs.guide_step==8,"tutorial")
	hud.close_all_modals()
	bus.drawer_requested.emit("codex")
	await shot("book")
	var book=hud._drawers.codex
	var home_bars=book.content.find_children("*","ProgressBar",true,false)
	var home_lbls=book.content.find_children("*","Label",true,false)
	verify(home_bars.size()>=2 and home_lbls.any(func(l):return l.text.contains("Atölye İşletme Görevleri")),"quest_hero_ui")
	book.expand("districts")
	var dist_bars=book.content.find_children("*","ProgressBar",true,false)
	verify(dist_bars.size()>=8,"district_bars")
	book.open_story(-10)
	var biz_lbls=book.content.find_children("*","Label",true,false)
	verify(biz_lbls.any(func(l):return l.text.contains("Atölye İşletme Özeti")) and book.content.find_children("*","ProgressBar",true,false).size()>=2,"business_ui")
	book.open_story(-7)
	book.expand("mushrooms")
	await shot("accordion")
	book.open_entry("mushrooms","m_oyster")
	await shot("entry")
	hud.close_all_modals()
	bus.drawer_requested.emit("market")
	hud._drawers.market._select("orders")
	await shot("orders")
	hud.close_all_modals()
	gs.facility_level=3
	gs.company_founded=true
	bus.facility_upgraded.emit(3)
	gs.unlocked_districts.assign(["ihlamurdere","koyici","akaretler","meydan_iskele","fulya_hal","ortakoy"])
	bus.world_view_toggled.emit(true)
	cam.position=Vector2.ZERO
	cam.reset_smoothing()
	m.set_process(true)
	await shot("map")
	for i in 180:
		if main.atlas.pending.is_empty():break
		await process_frame
	verify(main.atlas.tiles.size()>0 and main.atlas.tiles.values().all(func(tile):return tile.texture!=null),"tiles")
	await shot("map")
	cam._apply_zoom(2.0)
	cam.position=m._node_positions[8]
	cam.reset_smoothing()
	await shot("zoom")
	for key in main.atlas.areas:
		bus.visit_area.emit(key)
		await shot(key)
	bus.story_requested.emit(18)
	await shot("saray")
	hud.close_all_modals()
	bus.world_view_toggled.emit(true)
	bus.shop_selected.emit("koyici",20)
	await shot("balik")
	hud.close_all_modals()
	bus.world_view_toggled.emit(false)
	hud.racks_float_btn.pressed.emit()
	await shot("racks6")
	# The summary intentionally previews only the next actionable rack per status.
	var grid=hud.racks_modal.grid
	var ids={}
	var groups=grid.get_children().filter(func(c): return c is Button).size()
	for i in groups:
		grid.get_child(i).pressed.emit()
		await process_frame
		for card in grid.get_children():
			if card.has_meta("rack_id"):
				var id=int(card.get_meta("rack_id"))
				verify(not ids.has(id) and id>0 and id<=gs.get_active_rack_count(),"rack_"+str(id))
				ids[id]=true
	verify(ids.size()==gs.get_active_rack_count(),"all")
	hud.close_all_modals()
	bus.drawer_requested.emit("codex")
	book.open_area("fulya_hal")
	book.content.get_child(0)._claim("fulya_hal")
	book.open_story(-5)
	hud.toast_banner.hide()
	await shot("secret")
	var lines=book.content.find_children("*","Label",true,false)
	var images=book.content.find_children("*","TextureRect",true,false)
	verify(images.size()==1 and images[0].self_modulate==Color.BLACK and lines.all(func(l):return not l.text.contains("Muhittin")),"anonymous")
	gs.story.witness()
	book.content.get_child(0)._claim("fulya_hal")
	gs.raisa_score=40
	book.content.get_child(0)._claim("fulya_hal")
	book.open_story(-5)
	hud.toast_banner.hide()
	await shot("phonecall")
	verify(not gs.story.revealed(),"still_hidden")
	book.content.get_child(0)._claim("fulya_hal")
	await shot("next-task")
	book.open_story(-6)
	await shot("revealed")
	verify(gs.story.revealed(),"exposed")
	var seal_pics=book.content.find_children("*","TextureRect",true,false)
	verify(seal_pics.any(func(p):return p.texture==book.TEX_RAISA_STARDEW) and book.content.find_child("Recording4",true,false)!=null,"seal_story_ui")
	var hist_lbls=book.content.find_children("*","Label",true,false)
	verify(hist_lbls.any(func(l):return l.text=="Turgut") and hist_lbls.any(func(l):return l.text=="Kamil"),"sidekick_story_ui")
	book.open_story(-2)
	var sup_lbls=book.content.find_children("*","Label",true,false)
	verify(sup_lbls.any(func(l):return l.text=="Turgut") and sup_lbls.any(func(l):return l.text=="Kamil"),"sidekick_supply_ui")
	hud.close_all_modals()
	gs.cash=150000
	gs.set_active_room("compost_room")
	bus.drawer_requested.emit("workshop")
	await shot("equipment")
	gs.buy_equipment("compost_mixer")
	main.machines.cancel()
	verify(not gs.is_equipment_active("compost_mixer"),"cancel_into_storage")
	bus.placement_requested.emit("compost_mixer")
	var machines=main.machines
	await shot("placing")
	verify(machines.choices.size()==10 and not gs.is_equipment_active("compost_mixer"),"available")
	machines.choices[2].pressed.emit()
	await shot("preview")
	machines.confirm()
	await shot("installed")
	verify(gs.is_equipment_active("compost_mixer"),"installed")
	machines.begin("compost_mixer")
	machines._move()
	machines.choices[4].pressed.emit()
	machines.confirm()
	verify(gs.machine_placements.compost_mixer.slot==4,"moved")
	machines.begin("compost_mixer")
	machines._store()
	verify(not gs.is_equipment_active("compost_mixer"),"stored")
	gs.cash=0
	gs.inventory_kg.clear()
	gs.prepared_bags=0
	gs.ledger.restore({})
	bus.cash_changed.emit(0,0,Vector2.ZERO)
	await shot("empty")
	main.cloud_nudge_modal.open_nudge()
	bus.cashbook_requested.emit(false)
	await shot("cash")
	verify(not main.cloud_nudge_modal.visible and hud.cashbook.visible,"one_modal")
	bus.cashbook_requested.emit(true)
	await shot("rifki")
	verify(hud.cashbook.visible and gs.ledger.met and gs.cash==0,"offer_only")
	var bag=gs.ledger.bag_offer()
	hud.cashbook.actions[0].pressed.emit()
	verify(gs.cash==0 and gs.ledger.loan==bag.total and gs.racks[bag.rack-1].receipt.source=="Kral Rıfkı" and gs.racks[bag.rack-1].progress==35,"credit_bag")
	hud.close_all_modals()
	gs.ledger.restore({})
	bus.cashbook_requested.emit(true)
	hud.cashbook._accept()
	verify(gs.cash>0 and gs.ledger.loan>0 and not hud.cashbook.visible,"credit")
	gs.cash=0
	gs.ledger.close_day()
	bus.cashbook_requested.emit(false)
	await shot("arrears")
	verify(hud.lessons.topic=="arrears" and gs.lesson_paused and gs.ledger.arrears>0,"arrears")
	for topic in [hud.lessons.row.get_child(1),hud.cashbook.actions.back()]:
		var bounds:Rect2=topic.get_global_rect()
		verify(root.get_visible_rect().encloses(bounds),"ledger_bounds")
	hud.lessons.row.get_child(1).pressed.emit()
	hud.close_all_modals()
	for i in 2:gs.ledger.close_day()
	await shot("closed")
	verify(hud.cashbook.visible and gs.ledger.closed() and hud.lessons.topic=="bankruptcy","closed")
	hud.cashbook._restart()
	verify(not gs.ledger.closed() and hud.racks_modal.visible,"reopen")
	print("CHECK_END ",errors)
	quit(errors)
func shot(title):
	for i in 5: await process_frame
	if DisplayServer.get_name() == "headless": return
	await RenderingServer.frame_post_draw
	var prefix = "phone_" if root.size.x < root.size.y else "test_"
	root.get_texture().get_image().save_png("res://.godot/qa_shots/"+prefix+title+".png")