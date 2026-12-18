extends "res://tests/campaign_paths.gd"
## Isolated desktop input replay, long-term save checks and layout probes.
## Run via Run-UXAudit.ps1. No writes to a standard user profile.

var faults := 0
var events := []
var phase := ""
var folder := ""

func check(ok, reason):
	if not ok:
		faults += 1
		print("FINDING ", reason)

func run():
	var args=OS.get_cmdline_user_args()
	g=root.get_node("GameState")
	for arg in args:
		if arg.begins_with("--phase="): phase=arg.trim_prefix("--phase=")
	var base=OS.get_environment("PINSET_QA_PROFILE").simplify_path()
	if not "--isolated-test" in args or base.is_empty() or not OS.get_user_data_dir().simplify_path().begins_with(base+"/"):
		print("REFUSED missing isolated profile")
		quit(2)
		return
	if g.has_existing_save() != (phase=="reload"):
		print("REFUSED unexpected save")
		quit(2)
		return
	root.size=test_size()
	folder=base+"/"
	if phase=="soak":
		soak()
	elif phase=="cycles":
		cycles()
	else:
		if phase!="reload":
			g.mark_intro_seen()
		if phase=="layout":
			g.unlock_everything_for_debug()
			g.company_founded=true
			g.guide_dismissed=true
			g.progression.mark("installed")
		# The same signal fires on sowing. Count only the opening transition.
		root.get_node("EventBus").rack_conditioned.connect(func(id):
			if g.racks[id-1].fruiting_opened: events.append(id))
		if phase=="reload":
			change_scene_to_file("res://scenes/TitleScreen.tscn")
			await scene_changed
			await frames(35)
			await click(current_scene.primary_btn)
			for i in 160:
				if current_scene and current_scene.has_node("MainHUD"): break
				await process_frame
		else:
			change_scene_to_file("res://scenes/Main.tscn")
			await scene_changed
		await frames(55)
		h=current_scene.hud
		print("VIEWPORT ",root.size," logic=",root.get_visible_rect().size)
		if phase=="layout":
			g.simulation_active=false
			await layout()
		elif phase=="seed":
			await seed_check()
		elif phase in ["first","reload","double","direct","hold","anchor"]:
			await rack()
		else: check(false,"unknown phase")
	print("AUDIT_END ",phase," faults=",faults," clicks=",taps)
	quit(1 if faults or fail else 0)

func photo(tag):
	if DisplayServer.get_name()=="headless": return
	await RenderingServer.frame_post_draw
	check(root.get_texture().get_image().save_png(folder+phase+"-"+tag+".png")==OK,"image failed")

func state(tag):
	var disk=JSON.parse_string(FileAccess.get_file_as_string(g.SAVE_PATH))
	var row=g.racks[0]
	var labels=[]
	for b in h.racks_modal.grid.find_children("*","Button",true,false):
		if b.is_visible_in_tree() and not b.is_queued_for_deletion():
			labels.append(b.text)
			if b.text.begins_with("Şokla"):
				print("SHOCK_RECT ",tag," ",b.get_global_rect())
	print("RACK ",JSON.stringify([tag,row.progress,row.fruiting_opened,disk.racks[0].fruiting_opened,g.guide_step,g.lesson_paused,g.cash,g.mushroom_mastery,events,labels]))
	check(bool(disk.racks[0].fruiting_opened)==row.fruiting_opened,tag+" disk")
	if row.fruiting_opened:
		check(not labels.has("Şokla (Çiz)"),tag+" stale shock")
	await photo(tag)

func rack():
	var panel=h.racks_modal
	await click(h.racks_float_btn)
	await state("01-start")
	if phase=="reload":
		check(g.racks[0].fruiting_opened and g.guide_step>=2,"reloaded first rack")
		return
	var initial=find("Şokla",panel.grid)
	if not initial:
		check(false,"missing initial target")
		return
	var rect=initial.get_global_rect()
	var anchor=rect.position+rect.size*Vector2(0.5,0.85)
	if phase!="direct":
		await click(panel.close_btn)
		await click(h.racks_float_btn)
		await state("02-reopen")
	var button=find("Şokla",panel.grid)
	if not button:
		check(false,"no shock button")
		return
	if phase=="anchor":
		# Keep the finger in the lower part of the former target after the guide reflows.
		var motion=InputEventMouseMotion.new()
		motion.position=anchor
		root.push_input(motion,true)
		print("ANCHOR ",anchor," hit=",root.gui_get_hovered_control())
		for down in [true,false]:
			var e=InputEventMouseButton.new()
			e.position=anchor
			e.button_index=MOUSE_BUTTON_LEFT
			e.pressed=down
			root.push_input(e,true)
		taps+=1
		await frames(6)
		check(g.racks[0].fruiting_opened,"old target lower edge no longer active")
		if not g.racks[0].fruiting_opened:
			await state("02b-edge")
			await click("Şokla",panel.grid)
	elif phase in ["double","hold"]:
		var point=button.get_global_rect().get_center()
		for n in (2 if phase=="double" else 1):
			var motion=InputEventMouseMotion.new()
			motion.position=point
			root.push_input(motion,true)
			print("HIT ",root.gui_get_hovered_control())
			taps+=1
			for down in [true,false]:
				var e=InputEventMouseButton.new()
				e.position=point
				e.button_index=MOUSE_BUTTON_LEFT
				e.pressed=down
				e.double_click=n==1 and down
				root.push_input(e,true)
				if down and phase=="hold":await frames(90)
			await frames(3)
	else:
		await click(button)
	await frames(8)
	await state("03-after")
	check(events==[1] and g.racks[0].fruiting_opened and g.guide_step>=2,"expected one shock on rack 1")
	if panel.visible: await click(panel.close_btn)
	await click(h.racks_float_btn)
	await state("04-return")
	check(g.racks[0].fruiting_opened and events==[1],"lost after reopen")

func seed_check():
	# Rack 1 starts full. Rack 2 is the first bag chosen by the player.
	var panel=h.racks_modal
	await click(h.racks_float_btn)
	await click("Şokla",panel.grid)
	await close()
	await click(h.racks_float_btn)
	await click("Aşıla",panel.grid)
	await frames(8)
	var wheel=h.seed_wheel
	var hit=find("",wheel.wheel_grid)
	check(wheel.find_children("*","ScrollContainer",true,false).is_empty(),"scrolling seed")
	check(hit and hit.size.y>=48 and wheel.get_global_rect().encloses(hit.get_global_rect()),"seed action clipped")
	check(root.get_visible_rect().encloses(wheel.get_global_rect()),"seed outside viewport")
	await photo("plant")
	await click("",wheel.wheel_grid)
	await click(h.racks_float_btn)
	await click(panel.climate)
	await click("Anladım")
	await close()
	await wait_until(func():return g.racks[0].progress>=100)
	await click(h.racks_float_btn)
	await click("Hasat Et",panel.grid)
	if panel.visible:await close()
	await wait_until(func():return g.racks[1].progress>=55)
	if fail:return
	await click(h.racks_float_btn)
	await photo("ready")
	await click(panel.close_btn)
	await click(h.racks_float_btn)
	await photo("return")
	var shock=find("Şokla",panel.grid)
	if not shock:
		check(false,"missing rack 2 shock "+str(g.racks[1]))
		return
	await click(shock)
	await frames(8)
	await photo("after")
	await click(panel.close_btn)
	await click(h.racks_float_btn)
	var disk=JSON.parse_string(FileAccess.get_file_as_string(g.SAVE_PATH))
	print("SEED ",events," second=",g.racks[1]," saved=",disk.racks[1].fruiting_opened)
	check(events==[1,2] and g.racks[1].fruiting_opened and disk.racks[1].fruiting_opened and not find("Şokla",panel.grid),"player seeded rack")

func soak():
	g.simulation_active=false
	var initial=g.day
	var first_closed=-1
	var sizes=[]
	var reloads=0
	for n in range(1,731):
		g._advance_day()
		if first_closed<0 and g.ledger.closed(): first_closed=g.day
		check(g.day==initial+n and g.season_index==floori((g.day-1)/15.0)%4,"calendar "+str(n))
		check(g.cash>=0 and g.ledger.arrears>=0 and g.ledger.loan>=0,"ledger "+str(n))
		for kg in g.inventory_kg.values(): check(kg>=0 and is_finite(float(kg)),"stock "+str(n))
		var ids=[]
		for order in g.story.orders():
			check(not ids.has(int(order.id)) and g.story.can_trade(order.id),"duplicate/locked shop")
			ids.append(int(order.id))
		check(ids.size() in [1,2,3],"daily order count")
		if n%15==0 or n==730:
			g.save_game()
			var data=FileAccess.get_file_as_string(g.SAVE_PATH)
			sizes.append(data.to_utf8_buffer().size())
			var before=[g.day,g.season_index,g.cash,g.inventory_kg.duplicate(true),g.ledger.snapshot()]
			check(g.apply_save_dict(JSON.parse_string(data),false),"read save")
			check(before==[g.day,g.season_index,g.cash,g.inventory_kg,g.ledger.snapshot()],"roundtrip "+str(n))
			check(ids==g.story.orders().map(func(order):return int(order.id)),"order changed after reload")
			reloads+=1
	print("SOAK ",[initial,g.day,first_closed,g.cash,g.inventory_kg,g.ledger.snapshot(),sizes.min(),sizes.max(),reloads])

func cycles():
	# A model-level stress case, independent of clean click campaigns.
	var closures=0
	var loans=0
	var sales=0
	var largest=0
	var store=g.storehouse
	var ledger=g.ledger
	for n in 365:
		check(not ledger.closed(),"still closed "+str(n))
		var expected=g.day+1
		var cost=g.daily_costs().total
		var before=g.cash-ledger.arrears-ledger.loan
		g._advance_day()
		check(g.day==expected and before-cost==g.cash-ledger.arrears-ledger.loan,"daily expense "+str(n))
		if ledger.closed():
			closures+=1
			g.simulation_active=true
			g._process(240.0)
			g.simulation_active=false
			check(g.day==expected,"clock while bankrupt")
			if ledger.loan==0 and closures%2:
				var offer=ledger.offer()
				check(ledger.accept(offer) and not ledger.accept(offer),"credit duplicate")
				loans+=1
			else:
				ledger.reopen()
				var saved=[g.reputation,g.prepared_bags,ledger.loan]
				ledger.reopen()
				check(saved==[g.reputation,g.prepared_bags,ledger.loan],"reopen duplicate")
		store.add("oyster",0.8)
		var qty=g.inventory_kg.oyster
		check(not store.take("oyster",qty+0.1) and g.inventory_kg.oyster==qty,"oversell")
		if n%3==0:
			check(store.take("oyster",0.5) and is_equal_approx(g.inventory_kg.oyster,qty-0.5),"stock debit")
			var debt=ledger.arrears+ledger.loan
			var net=ledger.settle(16)
			check(net+debt-ledger.loan-ledger.arrears==16 and net>=0,"settlement")
			g.cash+=net
			sales+=1
		var total=0.0
		var age=1000
		for lot in store.lots.oyster:
			check(lot.age<=age and lot.kg>0,"lot order")
			age=lot.age
			total+=lot.kg
		check(is_equal_approx(total,g.inventory_kg.oyster),"lot total")
		largest=maxi(largest,store.lots.oyster.size())
		var snapshot=[g.cash,ledger.snapshot(),store.lots.oyster.duplicate(true)]
		g.save_game()
		g.load_game()
		check(snapshot==[g.cash,ledger.snapshot(),store.lots.oyster],"save changed on "+str(expected))
	print("CYCLES ",[g.day,closures,loans,sales,largest,ledger.snapshot()])

func layout():
	for group in ["workshop","market","team","codex"]:
		var tabs={"workshop":["equipment","facility","mushrooms","automation"],"market":["market","orders","contracts"],"team":["team","workers","npcs"],"codex":["home","history","library","shops","supply","raisa","mushrooms","substrates","crises"]}
		h.close_all_modals()
		h.open_drawer(group)
		await frames(10)
		var drawer=h._drawers[group]
		for tab in tabs[group]:
			match group:
				"workshop":drawer._set_main_tab(tab)
				"market":drawer._select(tab)
				"team":drawer.set_section(tab)
				"codex":
					match tab:
						"home":drawer.open_story(-1)
						"history":drawer.open_story(-6)
						"library":drawer.open_story(-7)
						"shops":drawer.open_story(-3)
						"supply":drawer.open_story(-2)
						_:drawer.set_subtab(tab)
			await measure(group+"-"+tab,drawer)
	for tag in ["racks","depot","climate","settings","rooms","cash","phone"]:
		h.close_all_modals()
		match tag:
			"racks","depot":
				h.open_racks_modal("all" if tag=="racks" else tag)
				await measure(tag,h.racks_modal)
			"climate":
				h.open_climate_modal()
				await measure(tag,h.climate_modal)
			"settings":
				h.open_settings()
				await measure(tag,h.settings_modal)
			"rooms":
				h.open_rooms_modal()
				await measure(tag,h._rooms_modal)
			"cash","phone":
				h.cashbook.open(tag=="phone")
				await measure(tag,h.cashbook)

func measure(tag,panel):
	await frames(18)
	if not panel or not panel.is_visible_in_tree():
		check(false,tag+" panel missing")
		return
	var view=root.get_visible_rect()
	var bounds=panel.get_global_rect()
	check(view.grow(1).encloses(bounds),tag+" panel outside viewport "+str(bounds))
	var factor=Vector2(root.size)/view.size
	var pages=1.0
	var scrolls=panel.find_children("*","ScrollContainer",true,false)
	for sc in scrolls:
		if not sc.is_visible_in_tree():continue
		sc.scroll_vertical=0
		var bar=sc.get_v_scroll_bar()
		if bar.page>0:pages=maxf(pages,bar.max_value/bar.page)
	await frames(4)
	await photo(tag)
	var actions=[]
	for b in panel.find_children("*","BaseButton",true,false):
		if not b.is_visible_in_tree() or b.disabled or b.is_queued_for_deletion():continue
		var r=b.get_global_rect()
		var parents=[]
		var p=b.get_parent()
		var clip=view
		while p:
			if p is ScrollContainer:parents.append(p)
			if p is Control and p.clip_contents:clip=clip.intersection(p.get_global_rect())
			p=p.get_parent()
		actions.append([b,parents,r,clip.has_point(r.get_center())])
	var misses=0
	var count=0
	for action in actions:
		var b=action[0]
		if not is_instance_valid(b):
			check(false,tag+" rebuilt while probing")
			continue
		for sc in action[1]:
			sc.ensure_control_visible(b)
		if not action[1].is_empty():await frames(2)
		if not is_instance_valid(b):
			check(false,tag+" stale target")
			continue
		var m=InputEventMouseMotion.new()
		m.position=b.get_global_rect().get_center()
		root.push_input(m,true)
		var hit=root.gui_get_hovered_control()
		var ok=hit==b or (hit and b.is_ancestor_of(hit))
		if not ok: misses+=1
		count+=1
		var r=action[2]
		print("TARGET ",JSON.stringify([tag,b.text if b is Button else str(b.name),int(r.size.x),int(r.size.y),action[3],ok,roundi(r.size.x*factor.x),roundi(r.size.y*factor.y),str(m.position),str(hit.name) if hit else "none"]))
	print("SCREEN ",JSON.stringify([tag,count,misses,snappedf(pages,0.01),str(panel.get_global_rect())]))
	check(misses==0,tag+" unreachable centers "+str(misses))
