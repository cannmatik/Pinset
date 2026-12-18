extends SceneTree

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var port := OS.get_environment("PINSET_TEST_PORT").to_int()
	var profile := OS.get_environment("PINSET_QA_PROFILE")
	var cloud = root.get_node("CloudSaveService")
	var game = root.get_node("GameState")
	if not "--isolated-test" in OS.get_cmdline_user_args() or cloud.enabled or cloud._http_presence != null or port <= 0 or profile.is_empty() or OS.get_environment("APPDATA") != profile:
		quit(2)
		return
	# Only the loopback heartbeat is enabled. Firebase and all other network paths stay off.
	game.simulation_active = false
	cloud.uid = "desktop"
	cloud.id_token = OS.get_environment("PINSET_TEST_JWT")
	cloud._setup_presence("http://127.0.0.1:" + str(port))
	await create_timer(0.8).timeout
	if cloud._next_presence_ms != 0:
		quit(3)
		return
	game.intro_seen = true
	game.intro_version = game.INTRO_VERSION
	change_scene_to_file("res://scenes/Main.tscn")
	await scene_changed
	var deadline := Time.get_ticks_msec() + 15000
	while cloud._next_presence_ms < Time.get_ticks_msec() + 55000:
		if Time.get_ticks_msec() > deadline:
			quit(4)
			return
		await process_frame
	var platform = root.get_node("PlatformService")
	platform.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	await create_timer(0.9).timeout
	if cloud._next_presence_ms != 0:
		quit(5)
		return
	platform.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	await create_timer(1.2).timeout
	if cloud._next_presence_ms < Time.get_ticks_msec() + 55000:
		quit(6)
		return
	print("PRESENCE_OK")
	quit(0)
