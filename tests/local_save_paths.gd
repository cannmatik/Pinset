extends SceneTree

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	var profile := OS.get_environment("PINSET_QA_PROFILE").replace("\\","/").to_lower()
	var args := OS.get_cmdline_user_args()
	if profile=="" or not OS.get_user_data_dir().replace("\\","/").to_lower().begins_with(profile+"/") or not "--isolated-test" in args:
		quit(2)
		return
	var g = root.get_node("GameState")
	g.game_speed = 0
	g.lesson_paused = true
	if "--write" in args:
		if g.has_existing_save():
			quit(2)
			return
		g.simulation_active = true
		g._clear_rack(0)
		if not g.inoculate_rack(1,"oyster"):
			print("Unable to seed ",g.cash)
			quit(1)
			return
		g.cash = 23671
		g.inventory_kg.oyster = 7.25
		g.racks[0].progress = 51.0
		await create_timer(g.AUTOSAVE_SECONDS+1).timeout
		g.simulation_active = false
		var disk = JSON.parse_string(FileAccess.get_file_as_string(g.SAVE_PATH))
		if disk.cash==23671 and disk.racks[0].progress==51.0:
			print("PASS paused timer")
			quit(0)
			return
	elif "--read" in args and g.cash==23671 and g.racks[0].mushroom_id=="oyster" and g.racks[0].progress==51.0 and g.inventory_kg.oyster==7.25:
		print("PASS restarted cash, rack and inventory")
		quit(0)
		return
	quit(1)
