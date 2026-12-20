extends RefCounted

func run(map: BesiktasMapLayer, check: Callable) -> void:
	var gs := GameState
	var backup := gs.export_save_dict().duplicate(true)
	var speed := gs.game_speed
	var story = gs.story
	map._reset_courier()
	var plans: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/neighborhoods.json"))
	var nodes: Array = GameData.besiktas_db.besiktas_street_network.nodes
	check.call(plans.size()==10 and plans.has("barbaros") and ResourceLoader.exists("res://assets/map/"+plans.barbaros.texture) and story.catalog().size()==35, "Ten map areas, 35 merchants")
	var valid := true
	for n in nodes:
		var spec: Dictionary = plans[n.area]
		valid = valid and ResourceLoader.exists("res://assets/map/"+spec.texture)
		var index := float(spec.stop.get(str(int(n.id)),-1))
		valid = valid and index >= 0 and index <= spec.road.size()-1
		valid = valid and not map.astar_full.get_id_path(0,int(n.id)).is_empty()
	check.call(valid,"Every street and merchant connects to a walkable local road")
	gs.company_founded = true
	story.restore({})
	gs.unlocked_districts.erase("ortakoy")
	map.refresh_districts_state()
	check.call(not map.get_street_path_ids(0,18).is_empty() and story.offer(18).is_empty() and not story.deliver(18),"May walk into locked area, cannot sell there")
	var orders: Array = story.orders().duplicate(true)
	story.restore(JSON.parse_string(JSON.stringify(story.state)))
	check.call(orders.size()==3 and int(story.orders()[0].id)==int(orders[0].id), "Daily orders survive save")
	gs.unlocked_districts.append("ortakoy")
	map.refresh_districts_state()
	gs.storehouse.add("lions_mane",15)
	check.call(not gs.deliver_contract("c_saray"),"Palace requires a relationship")
	for i in 3:
		story.credit(18)
	check.call(story.relationship(18)==2 and gs.deliver_contract("c_saray"),"Regular deliveries unlock the palace")
	map._reset_courier()
	gs.inventory_kg = {"oyster":4.0}
	gs.inventory_age_days = {"oyster":2}
	gs.storehouse.restore({})
	gs.storehouse.add("oyster",3)
	check.call(gs.storehouse.rows()[0].lots.size()==2 and gs.inventory_age_days.oyster==2, "Legacy stock retains age on harvest")
	gs.storehouse.take("oyster",4.5)
	check.call(is_equal_approx(gs.inventory_kg.oyster,2.5) and gs.inventory_age_days.oyster==0, "Oldest lots go first")
	gs.owned_equipment.clear()
	gs.team_state.doga.level = 1
	gs.inventory_age_days.oyster = gs.storehouse.shelf_days("oyster")
	gs.storehouse.restore({})
	gs.storehouse.add("oyster",1)
	var save: Dictionary = JSON.parse_string(JSON.stringify(gs.export_save_dict()))
	gs.apply_save_dict(save,false)
	check.call(gs.storehouse.rows()[0].lots.size()==2,"Lot-level stock survives save")
	gs.storehouse.age_day()
	check.call(gs.inventory_kg.oyster < 3.5 and gs.storehouse.rows()[0].lots.back().kg==1.0,"Only old stock spoils")
	gs.first_harvest_done = true
	gs.start_sude_sales_tour()
	var route := gs.export_save_dict().duplicate(true)
	var distances := []
	for rate in [1.0,2.0,3.0,0.0]:
		gs.apply_save_dict(route.duplicate(true),false)
		gs.set_game_speed(rate)
		var start := map.courier_root.position
		for frame in 3:
			map._process(1.0/60)
		distances.append(start.distance_to(map.courier_root.position))
	check.call(distances[0]>0 and abs(distances[0]*2-distances[1])<0.01 and abs(distances[0]*3-distances[2])<0.01 and distances[3]==0,"Courier follows 1x, 2x, 3x and pause after restoring a tour")
	gs.set_game_speed(speed)
	gs._restore_sude_tour(null)
	story.restore({})
	var clean := true
	for i in 3:
		clean = clean and not story.register_bag(false).bad
	var fourth: Dictionary = story.register_bag(false)
	check.call(clean and fourth.bad and is_equal_approx(story.quality_factor({"receipt":fourth}),0.8),"Supplier leaves proof on fourth purchase")
	gs.raisa_score = 39
	story.state.steps.fulya_hal = 3
	check.call(not story.claim("fulya_hal") and not story.revealed(),"Raisa trust gates investigation")
	gs.raisa_score = 40
	check.call(story.claim("fulya_hal") and story.revealed() and not story.state.supplier,"Raisa uncovers Muhittin")
	story.restore({})
	gs.facility_level = 6
	gs.raisa_score = 100
	story.state.proof = true
	story.state.own = 3
	for contract in GameData.besiktas_db.b2b_contracts:
		gs.completed_contracts[contract.id] = 50
	for id in story.catalog():
		story.state.trust[str(id)] = 50
	story.state.sales = 500
	var count := 0
	for key in story.NAMES:
		for i in 5:
			if story.claim(key):
				count += 1
	check.call(count==30 and story.progress()==100 and story.state.end==0,"Six regions and thirty completed chapters")
	check.call(not story.claim("koyici") and not story.offer(5).is_empty(),"No repeat rewards, trade continues after 100%")
	gs.cash = 0
	gs.ledger.restore({})
	var costs := gs.daily_costs()
	gs.ledger.close_day()
	check.call(gs.ledger.missed == 1 and gs.ledger.arrears == costs.total and gs.cash == 0,"Unpaid portion is recorded")
	gs.ledger.close_day()
	check.call(not gs.ledger.closed() and gs.ledger.missed == 2,"Two days leave recovery time")
	gs.ledger.close_day()
	var debt := gs.ledger.arrears
	gs.ledger.close_day()
	check.call(gs.ledger.closed() and gs.ledger.arrears == debt,"Third day halts operations without running up more bills")
	var offer := gs.ledger.offer()
	check.call(gs.ledger.accept(offer) and gs.cash == offer.cash and not gs.ledger.closed(),"Only the accepted advance clears arrears")
	check.call(not gs.ledger.accept(offer) and gs.ledger.loan == offer.total,"Cannot take a second advance")
	var receipt := gs.receive_sale(200)
	check.call(receipt == 150 and gs.ledger.loan == offer.total - 50,"Repayment withheld once at 25 percent")
	var loaded := JSON.parse_string(JSON.stringify(gs.export_save_dict())) as Dictionary
	gs.apply_save_dict(loaded,false)
	check.call(gs.ledger.met and gs.ledger.loan == offer.total - 50,"Rıfkı agreement survives load")
	var last := gs.ledger.loan
	check.call(gs.receive_sale(last*5) == last*4 and gs.ledger.loan == 0,"Last payment capped at balance")
	gs.cash = 0
	for i in 3:
		gs.ledger.close_day()
	var rep := gs.reputation
	gs.ledger.reopen()
	gs.ledger.reopen()
	check.call(gs.reputation == maxi(0,rep-5) and not gs.ledger.closed() and gs.prepared_bags >= 2,"Neighborhood help reopens once")
	gs.apply_save_dict(backup,false)
