extends SceneTree
## Launch with --script res://tests/intro_paths.gd in a temporary user directory.
const TITLE := "res://scenes/TitleScreen.tscn"
const MAIN := "res://scenes/Main.tscn"
const INTRO := "res://scenes/IntroCutscene.tscn"
var failures := 0

func _initialize():
	call_deferred("run")

func check(ok: bool, message: String):
	print("CHECK_",message," ",ok)
	if not ok: failures += 1

func run():
	if not "--isolated-test" in OS.get_cmdline_user_args():
		push_error("Use an isolated APPDATA directory and -- --isolated-test")
		quit(2)
		return
	var gs = root.get_node("GameState")
	gs.reset_save_for_debug()
	gs.cash = 3827
	change_scene_to_file(MAIN)
	await scene_changed
	await scene_changed
	check(current_scene.scene_file_path == INTRO,"direct_launch")
	var intro = current_scene
	check(intro.explore_world_btn!=null and intro.explore_world_btn.is_visible_in_tree(),"intro_explore_visible")
	intro.explore_world_btn.pressed.emit()
	await process_frame
	await process_frame
	var tour = intro._tour_overlay
	var vp = root.get_visible_rect().size
	check(tour!=null and tour.is_open and tour.current_stop==0,"tour_open_from_intro")
	check(tour.size.x>=vp.x-2.0 and tour.size.y>=vp.y-2.0 and tour.global_position.length()<=2.0,"tour_fullscreen")
	check(not tour._auto_play,"tour_auto_off_in_test")
	tour.go_to_stop(1)
	check(tour.current_stop==1,"tour_advance")
	tour.go_to_stop(7)
	check(tour.current_stop==7,"tour_last_stop")
	tour.close_tour()
	check(not tour.is_open and intro._scene_idx==0,"tour_close_preserves_intro")
	intro.skip_btn.pressed.emit()
	check(not intro._transitioning,"mandatory_no_skip")
	intro.next_btn.pressed.emit()
	intro.next_btn.pressed.emit()
	check(intro._scene_idx==0 and intro.dialogue_text.visible_ratio==1.0,"double_press")
	check(intro._speaking_bars!=null and intro._speaking_bars.get_child_count()==3,"speaking_bars_sibling")
	check(intro.hint_label.text=="Devam etmek için dokun","hint_after_finish")
	while Time.get_ticks_msec()-intro._last_press<260:
		await process_frame
	intro.next_btn.pressed.emit()
	check(intro._scene_idx==1 and not gs.intro_seen,"next")
	gs.intro_checkpoint = 0
	gs.load_game()
	change_scene_to_file(TITLE)
	await scene_changed
	await scene_changed
	check(current_scene._scene_idx==1 and gs.cash==3827,"continue_interrupted")
	intro = current_scene
	var seen := {}
	var voices := {}
	for i in 5:
		intro._show_scene(i,true)
		for j in 4: await process_frame
		seen[intro.bg_image.texture.resource_path]=true
		var clip = load("res://assets/audio/voice/"+intro.voice_id+".mp3")
		if clip and clip.get_length()>1.0: voices[intro.voice_id]=true
		intro.replay.pressed.emit()
		if i==1:
			intro._on_voice_finished("narrator_1")
			check(intro.speaker_label.text=="Raisa Hoca" and intro.dialogue_text.text.begins_with("“Çocuklar"),"teacher_handoff")
			intro.replay.pressed.emit()
			check(intro.speaker_label.text.begins_with("Anlatıcı") and intro.dialogue_text.text.begins_with("Cevabı"),"lesson_replay")
		elif i==2:
			intro._on_voice_finished("narrator_1")
			check(intro.speaker_label.text!="Raisa Hoca","late_finish_ignored")
		check(root.get_visible_rect().encloses(intro.next_btn.get_global_rect()) and root.get_visible_rect().encloses(intro.dialogue_card.get_global_rect()),"layout_"+str(i))
	check(seen.size()==5 and voices.size()==5,"unique_art_and_voice")
	intro._finish_intro()
	intro._finish_intro()
	await scene_changed
	check(current_scene.scene_file_path==MAIN and not gs.needs_intro(),"single_finish")
	current_scene.hud.open_settings()
	current_scene.hud.settings_modal.replay_intro_btn.pressed.emit()
	await scene_changed
	check(current_scene._scene_idx==0 and current_scene.skip_btn.visible,"settings_replay")
	current_scene.skip_btn.pressed.emit()
	await scene_changed
	check(gs.cash==3827 and current_scene.scene_file_path==MAIN,"skip_preserves")
	gs.intro_version = 0
	change_scene_to_file(TITLE)
	await scene_changed
	await scene_changed
	check(current_scene.scene_file_path==INTRO and current_scene.skip_btn.visible,"legacy")
	current_scene.skip_btn.pressed.emit()
	await scene_changed
	change_scene_to_file(TITLE)
	await scene_changed
	for i in 3: await process_frame
	check(current_scene.scene_file_path==TITLE and not gs.needs_intro(),"once")
	check(current_scene.explore_world_btn!=null and current_scene.explore_world_btn.is_visible_in_tree(),"title_explore_visible")
	current_scene.explore_world_btn.pressed.emit()
	await process_frame
	await process_frame
	var title_tour = current_scene._tour_overlay
	var tvp = root.get_visible_rect().size
	check(title_tour.is_open and title_tour.current_stop==0,"title_tour_open")
	check(title_tour.size.x>=tvp.x-2.0 and title_tour.size.y>=tvp.y-2.0 and title_tour.global_position.length()<=2.0,"title_tour_fullscreen")
	title_tour.go_to_stop(1)
	check(title_tour.current_stop==1,"title_tour_next")
	title_tour.close_tour()
	check(not title_tour.is_open,"title_tour_close")
	current_scene.new_game_btn.pressed.emit()
	check(not current_scene.explore_world_btn.visible,"title_explore_hidden_on_reset")
	current_scene.new_game_btn.pressed.emit()
	check(gs.cash==3827,"prevent_accidental_reset")
	current_scene.intro_btn.pressed.emit()
	await scene_changed
	check(current_scene.scene_file_path==INTRO and current_scene.skip_btn.visible,"title_replay")
	current_scene.skip_btn.pressed.emit()
	await scene_changed
	change_scene_to_file(TITLE)
	await scene_changed
	current_scene.new_game_btn.pressed.emit()
	await create_timer(5.0).timeout
	check(current_scene._reset_armed,"confirmation_stays_visible")
	current_scene.intro_btn.pressed.emit()
	await scene_changed
	check(current_scene.scene_file_path==INTRO and current_scene._scene_idx==0 and not current_scene.skip_btn.visible,"new_game")
	print("CHECK_END ",failures)
	quit(failures)
