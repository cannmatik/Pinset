extends "res://tests/campaign_paths.gd"
## Existing advanced save in a private QA profile only.

func mouse(point, down):
	var ev=InputEventMouseButton.new()
	ev.position=point
	ev.button_index=MOUSE_BUTTON_LEFT
	ev.pressed=down
	ev.button_mask=MOUSE_BUTTON_MASK_LEFT if down else 0
	root.push_input(ev,true)

func drag(point):
	mouse(point,true)
	for n in range(1,6):
		var motion=InputEventMouseMotion.new()
		motion.position=point-Vector2(0,n*22)
		motion.relative=Vector2(0,-22)
		motion.button_mask=MOUSE_BUTTON_MASK_LEFT
		root.push_input(motion,true)
		await frames(1)
	mouse(point-Vector2(0,110),false)
	await frames(4)

func interrupt_drag(sc):
	var point=sc.get_global_rect().get_center()
	var down=InputEventScreenTouch.new()
	down.position=point
	down.pressed=true
	root.push_input(down,true)
	var motion=InputEventScreenDrag.new()
	motion.position=point-Vector2(0,40)
	motion.relative=Vector2(0,-40)
	root.push_input(motion,true)

func run():
	root.size=test_size()
	g=root.get_node("GameState")
	var folder=OS.get_environment("PINSET_QA_PROFILE")
	if not "--isolated-test" in OS.get_cmdline_user_args() or folder=="" or not OS.get_user_data_dir().simplify_path().begins_with(folder.simplify_path()+"/") or not g.has_existing_save():
		quit(2)
		return
	change_scene_to_file("res://scenes/Main.tscn")
	await scene_changed
	await frames(15)
	h=current_scene.hud
	print("ROOM ",g.active_room," day ",g.day)
	if g.active_room!=h._active_room_id:return stop("wrong restored room")
	if g.active_room!="fruiting_room":await click(h.rooms_float_btn)
	await click(h.rooms_float_btn)
	if find("Anladım"):await click("Anladım")
	if g.active_room!="packing_cold_room":
		await click(h._rooms_list_box.get_child(2).find_children("*","Button",true,false)[0])
	else: await click('',h._rooms_modal)
	if g.active_room!="packing_cold_room":return stop("room")
	await click("Hasadı paketle")
	if not h.station.visible or h.station.mode!="pack":return stop("packing")
	await close()
	await click(h.bottom_dock.btn_codex)
	if find("Anladım"): await click("Anladım")
	await click("Hikâyeler")
	if h.codex_drawer._story_id!=-6:return stop("history")
	await drag(h.codex_drawer.get_node("VBox/Scroll").get_global_rect().get_center())
	var sc=h.codex_drawer.get_node("VBox/Scroll")
	interrupt_drag(sc)
	# Switching away during a drag can lose the matching release.
	root.propagate_notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	root.propagate_notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	await frames(3)
	if sc.scroll_vertical<0 or sc.scroll_vertical>sc.get_v_scroll_bar().max_value:return stop("invalid scroll after interrupted drag")
	await click("Arşiv")
	await click("Tedarik")
	await click("Görevler")
	if h.codex_drawer._story_id!=-1:return stop("tasks")
	await click(h.codex_drawer.close_btn)
	if h.has_active_modal():return stop("close after drag")
	for id in h.bottom_dock.TAB_ORDER:
		await click(h.bottom_dock._buttons[id])
		if not h._drawers[id].visible:return stop("open "+id)
		for scroller in h._drawers[id].find_children("*","ScrollContainer",true,false):
			if not scroller.is_visible_in_tree() or not scroller.has_meta("touch_scroll_helper"):continue
			interrupt_drag(scroller)
			var esc=InputEventAction.new()
			esc.action="ui_close_modal"
			esc.pressed=true
			root.push_input(esc,true)
			await frames(2)
			if scroller.scroll_vertical!=0:return stop("hidden drag "+id)
			break
		if h.has_active_modal():await close()
		if h.has_active_modal():return stop("close "+id)
	await click(h.racks_float_btn)
	if not h.racks_modal.visible:return stop("racks")
	await close()
	await click(h.top_bar.settings_btn)
	if not h.settings_modal.visible:return stop("settings")
	await close()
	var map=h.map_float_btn if h.map_float_btn.is_visible_in_tree() else h.top_bar.scene_switch_btn
	await click(map)
	if not current_scene.showing_besiktas_map:return stop("map")
	await click(map)
	if current_scene.showing_besiktas_map:return stop("return")
	for room in [0,1,2,3,4,0]:
		if g.active_room==h.ROOM_STRIP_DEFS[room].id:continue
		if g.active_room!="fruiting_room":await click(h.rooms_float_btn)
		if room==0:continue
		await click(h.rooms_float_btn)
		await click(h._rooms_list_box.get_child(room).find_children("*","Button",true,false)[0])
		if g.active_room!=h.ROOM_STRIP_DEFS[room].id:return stop("room "+str(room))
	var rate=g.game_speed
	await click(h.top_bar.speed_btn)
	if rate==g.game_speed:return stop("speed")
	print("INTERACTION_OK ",taps)
	quit(0)
