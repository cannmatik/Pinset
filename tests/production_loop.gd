extends SceneTree
## Synthetic inventory, only normal rack ticks and worker actions advance the crop.
func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	var dir := OS.get_environment("PINSET_QA_PROFILE").replace("\\","/").to_lower()
	var g = root.get_node("GameState")
	if dir=="" or not OS.get_user_data_dir().replace("\\","/").to_lower().begins_with(dir+"/") or not "--isolated-test" in OS.get_cmdline_user_args() or g.has_existing_save():
		quit(2)
		return
	g.simulation_active=false
	g.facility_level=2
	g.cash=25000
	g.mushroom_mastery.oyster=10000
	g.hire_worker("harvest_worker")
	for i in 90:
		g._step_racks(1.0)
		g._step_worker_automation(1.0)
		g._step_automation(1.0)
	print("HARVEST_ONLY ",g.racks[0].stage," ",g.racks[1].stage)
	if g.racks[0].stage!="ready_to_fruit" or g.racks[1].mushroom_id!="":
		quit(1)
		return
	# The harvest worker fills one slot at a time with the selected crop.
	g.supplies.add("oyster",3,2)
	g.prepared_bags+=3
	var balance=g.cash
	for slot in [1,2,3]:
		g._step_worker_automation(1.5)
		if g.racks[slot].mushroom_id!="oyster" or (slot<3 and g.racks[slot+1].mushroom_id!="") or g.cash!=balance:
			quit(1)
			return
		g._clear_rack(slot)
	g.set_rack_cycle(true)
	g.hired_workers.harvest_worker.auto=false
	g.save_game()
	g.load_game()
	if not g.hired_workers.harvest_worker.auto or g.cycle_count()!=3 or g.can_auto_sow("oyster") or g.auto_buy_bags:
		quit(1)
		return
	g.toggle_bag_supply()
	var start=g.supplies.used()
	var initial=g.cash
	for i in 110:
		g._step_racks(1.0)
		g._step_worker_automation(1.0)
		g._step_automation(1.0)
	print("LOOP ",g.racks[0].stage," ",g.racks[1].stage," stock ",start," -> ",g.supplies.used()," purchase ",initial-g.cash)
	if g.supplies.used()<=start or g.racks[0].mushroom_id!="oyster":
		quit(1)
		return
	g.set_rack_cycle(false)
	if g.cycle_count()!=1 or not g.rack_step_active("harvest"):
		quit(1)
		return
	g.facility_level=3
	g.hire_worker("lab_technician")
	g.hire_worker("incubation_keeper")
	g.set_rack_cycle(true)
	g.toggle_bag_supply()
	g._clear_rack(0)
	g.racks[0].auto_seed="white_button"
	var cash=g.cash
	g._step_worker_automation(13.0)
	if not g.racks[0].mushroom_id.is_empty() or g.cash!=cash:
		quit(1)
		return
	g.supplies.add("white_button",1,2)
	g.prepared_bags+=1
	g._step_worker_automation(13.0)
	if g.racks[0].mushroom_id!="white_button" or g.selected_seed!="oyster" or g.cash!=cash:
		quit(1)
		return
	print("PASS saved cycle, stop, stock only, per-rack species and worker handoff")
	quit(0)
