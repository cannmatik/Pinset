extends SceneTree
# Movie Maker ile çalıştır: PINSET_SHOT_ID=oyster|king_oyster|shiitake godot --path . --write-movie out.avi --fixed-fps 30 -s tests/codex_hole_video.gd -- --isolated-test
func _initialize():
	call_deferred("check")
func check():
	if not "--isolated-test" in OS.get_cmdline_user_args():
		quit(2)
		return
	var mid := OS.get_environment("PINSET_SHOT_ID")
	if mid == "":
		mid = "oyster"
	var gs = root.get_node("GameState")
	gs.reset_save_for_debug()
	gs.mark_intro_seen()
	gs.facility_level = 4
	gs.guide_step = 8
	gs.guide_dismissed = true
	gs.read_codex_entries["m_" + mid] = true
	change_scene_to_file("res://scenes/Main.tscn")
	await scene_changed
	for n in 10: await process_frame
	var hud = current_scene.hud
	var codex = hud.codex_drawer
	var am = root.get_node("AudioManager")
	am.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	await create_timer(0.6).timeout
	hud.open_drawer("codex")
	await create_timer(0.8).timeout
	codex.open_entry("mushrooms", "m_" + mid)
	await create_timer(1.8).timeout
	var btns: Array = []
	for i in 90:
		btns = codex.find_children("*", "Button", true, false).filter(func(b): return b.text == "Raisa Hoca'yı Dinle")
		if btns.size() == 1:
			break
		await process_frame
	if btns.size() == 1:
		btns[0].pressed.emit()
	print("VOICE ", am._current_voice)
	await create_timer(1.0).timeout
	var sc = codex.get_node("VBox/Scroll")
	var lbl: Control = null
	for l in codex.find_children("*", "Label", true, false):
		if String(l.text).contains("Kesik / delik"):
			lbl = l
	print("LBL ", lbl != null, " max ", sc.get_v_scroll_bar().max_value)
	if lbl:
		sc.ensure_control_visible(lbl)
	await process_frame
	sc.scroll_vertical = int(sc.get_v_scroll_bar().max_value)
	print("SCROLL ", sc.scroll_vertical)
	await create_timer(6.5).timeout
	quit(0)
