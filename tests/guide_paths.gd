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
	for b in h.crisis_modal.choices_list.get_children():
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
	for b in h.crisis_modal.choices_list.get_children():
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
	print("CHECK_END ",checks," failures ",errors)
	quit(errors)
