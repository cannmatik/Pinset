extends SceneTree
func _initialize():
	call_deferred("check")
func check():
	if not "--isolated-test" in OS.get_cmdline_user_args():
		quit(2)
		return
	var gs=root.get_node("GameState")
	gs.reset_save_for_debug()
	gs.mark_intro_seen()
	gs.facility_level=2
	gs.guide_step=8
	gs.guide_dismissed=true # Isolate character speech from the next navigation hint.
	change_scene_to_file("res://scenes/Main.tscn")
	await scene_changed
	for n in 10: await process_frame
	var hud=current_scene.hud
	var team=hud.team_drawer
	hud.open_drawer("team")
	await create_timer(.4).timeout
	team.workers_sec_btn.pressed.emit()
	await create_timer(.4).timeout
	team.npc_sec_btn.pressed.emit()
	await create_timer(.55).timeout
	var img=team.model_preview
	var scroll=team.get_node("VBox/Scroll")
	var ok=team.is_visible_in_tree() and img.texture != null and scroll.get_global_rect().encloses(img.get_global_rect())
	ok=ok and img.texture.resource_path.ends_with("raisa_hoca_stardew_portre_2k.jpg")
	print("CHECK_teacher_visible ",ok)
	await RenderingServer.frame_post_draw
	DirAccess.make_dir_recursive_absolute("res://.godot/qa_shots")
	root.get_texture().get_image().save_png("res://.godot/qa_shots/mentor_"+str(root.size.x)+".png")
	var views=[]
	for n in 5:
		views.append(img.texture.resource_path)
		team.rot_right_btn.pressed.emit()
		await process_frame
	ok=ok and views[0]==img.texture.resource_path
	for view in views:
		ok=ok and views.count(view)==1 and view.contains("raisa_hoca")
	print("CHECK_angles ",ok)
	var speaker=root.get_node("AudioManager")
	print("CHECK_focus muted=",speaker._bg_muted)
	# A hidden test window can lose focus while screenshots are saved.
	speaker.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	for key in ["raisa_intro","raisa_note","raisa_first"]:
		team.quote_btn.pressed.emit()
		await process_frame
		ok=ok and speaker._current_voice==key and speaker._voice_player.playing
		print("CHECK_voice ",key," ",speaker._current_voice)
	team.team_sec_btn.pressed.emit()
	await process_frame
	ok=ok and speaker._current_voice=="" and not img.texture.resource_path.contains("raisa")
	team.npc_sec_btn.pressed.emit()
	await process_frame
	team.quote_btn.pressed.emit()
	hud.close_all_modals()
	await process_frame
	ok=ok and speaker._current_voice==""
	print("CHECK_MENTOR ",ok)
	quit(0 if ok else 1)
