extends SceneTree
# Defter'de kesik/delik ipucu + Raisa Hoca ses düğmesi ekran görüntüsü (pencereli çalıştır, headless değil).
func _initialize():
	call_deferred("check")
func check():
	if not "--isolated-test" in OS.get_cmdline_user_args():
		quit(2)
		return
	var gs = root.get_node("GameState")
	gs.reset_save_for_debug()
	gs.mark_intro_seen()
	gs.facility_level = 4
	gs.guide_step = 8
	gs.guide_dismissed = true
	change_scene_to_file("res://scenes/Main.tscn")
	await scene_changed
	for n in 10: await process_frame
	var hud = current_scene.hud
	var codex = hud.codex_drawer
	DirAccess.make_dir_recursive_absolute("res://.godot/qa_shots")
	var ids := ["shiitake", "king_oyster", "oyster"]
	var ok := true
	for id in ids:
		gs.read_codex_entries["m_" + id] = true
		if not codex.visible:
			hud.open_drawer("codex")
		await create_timer(.4).timeout
		codex.open_entry("mushrooms", "m_" + id)
		await create_timer(.5).timeout
		var btns: Array = codex.find_children("*", "Button", true, false).filter(func(b): return b.text == "Raisa Hoca'yı Dinle")
		print("CHECK_btn ", id, " ", btns.size())
		ok = ok and btns.size() == 1
		if btns.size() == 1:
			var am = root.get_node("AudioManager")
			am.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
			btns[0].pressed.emit()
			await process_frame
			print("CHECK_voice ", id, " ", am._current_voice)
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png("res://.godot/qa_shots/defter_delik_" + id + ".png")
	print("CHECK_HOLE ", ok)
	quit(0 if ok else 1)
