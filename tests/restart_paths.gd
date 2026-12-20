extends "res://tests/campaign_paths.gd"
## Local disposable profiles only. Send synthetic responses directly to the
## disabled cloud service to exercise ordering without a Firebase connection.
var errors := 0

func expect(condition, label):
	if not condition:
		print("FAILED ",label)
		errors+=1

func respond(cs, data, stamp):
	var doc={"updateTime":"qa-revision","fields":{"payload_json":{"stringValue":JSON.stringify(data)},"updated_at":{"integerValue":str(stamp)}}}
	cs._on_pull_completed(0,200,PackedStringArray(),JSON.stringify(doc).to_utf8_buffer())

func run():
	var folder=OS.get_environment("PINSET_QA_PROFILE").simplify_path()
	var cs=root.get_node("CloudSaveService")
	g=root.get_node("GameState")
	if not "--isolated-test" in OS.get_cmdline_user_args() or folder=="" or not OS.get_user_data_dir().simplify_path().begins_with(folder+"/") or cs.enabled or g.has_existing_save():
		quit(2)
		return
	root.size=test_size()
	cs.uid="test-a"
	g.unlock_everything_for_debug()
	g.day=134
	g.company_founded=true
	g.story.state.steps.ihlamurdere=5
	g.story.state.trust["1"]=4
	g.progression.record("sale")
	g.progression.lessons.climate=true
	g.progression.deferred_lessons.racks=true
	g.guide_step=8
	g.guide_dismissed=true
	g.ledger.loan=4200
	g.adeks.notes["Can"]=true
	g.mark_intro_seen()
	var old=g.export_save_dict().duplicate(true)
	change_scene_to_file("res://scenes/TitleScreen.tscn")
	await scene_changed
	await frames(45)
	var title=current_scene
	for b in [title.primary_btn,title.new_game_btn,title.intro_btn,title.auth_btn]:
		if b.is_visible_in_tree():expect(root.get_visible_rect().grow(1).encloses(b.get_global_rect()),"title clipped "+str(b.name)+str(b.get_global_rect()))
	await click(title.new_game_btn)
	await click(title.new_game_btn)
	expect(not title._reset_armed and g.day==134,"double tap cancels")
	await click(title.new_game_btn)
	await frames(285)
	expect(title._reset_armed and title.intro_btn.text=="Kaydı silip başlat","confirmation timeout")
	if DisplayServer.get_name()!="headless":
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png(folder+"/reset.png")
	cs._pull_force_apply=true
	await click(title.intro_btn)
	var stamp=g.restart_ms
	expect(stamp>0 and not cs._pull_force_apply,"in-flight pull")
	expect(g.day==1 and g.cash==3500 and g.facility_level==1 and g.get_active_rack_count()==2 and not g.company_founded and g.ledger.loan==0,"new workshop")
	expect(not g.guide_dismissed and g.guide_step==0 and g.guide_reward_step==0 and not g.first_harvest_done and g.needs_intro(),"intro and guide")
	expect(g.adeks.notes.is_empty() and g.progression.lessons.is_empty() and g.progression.deferred_lessons.is_empty() and not g.progression.flags.has("sale"),"lessons and activities")
	expect(g.hired_workers.is_empty() and g.owned_equipment.size()==1 and g.story.progress()==0,"equipment and history")
	respond(cs,old,g.last_saved_at+20)
	expect(g.day==1 and g.restart_ms==stamp and JSON.parse_string(cs._pending_payload_json).day==1,"late cloud")
	g.day=99
	expect(g.load_game() and g.day==1 and g.restart_ms==stamp and g.local_profile==cs.uid.sha256_text(),"disk reload")
	respond(cs,old,g.last_saved_at)
	expect(g.day==1 and g.facility_level==1,"older cloud after reload")
	var fresh=g.export_save_dict().duplicate(true)
	expect(not fresh.has("local_profile"),"no profile key uploaded")
	fresh.day=3
	respond(cs,fresh,g.last_saved_at+5)
	expect(g.day==3,"same campaign progress")
	cs.uid="test-b"
	respond(cs,old,g.last_saved_at-50)
	expect(g.day==134 and g.restart_ms==0,"other account untouched")
	respond(cs,fresh,g.last_saved_at-90)
	expect(g.day==3 and g.restart_ms==stamp,"restart from another device")
	cs._pull_force_apply=true
	respond(cs,old,g.last_saved_at-10)
	expect(g.day==134,"explicit restore")
	print("RESTART_END ",errors)
	quit(1 if errors or fail else 0)
