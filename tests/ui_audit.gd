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
		if phase in ["layout","swipe"]:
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
		if phase=="starter":
			await starter()
		elif phase=="lesson":
			await climate_checkpoint()
		elif phase in ["layout","swipe"]:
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
	check(wheel.list_scroll.get_meta("touch_scroll_helper").extent()<=1 and wheel.list_scroll.scroll_vertical==0,"single seed needs no scrolling")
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

func g_entry_label(tab,entry):
	var data=root.get_node("GameData")
	var entries={"mushrooms":data.mushrooms_db.list,"substrates":data.substrates_db.list,"crises":data.crises_db.molds_pests_and_crises}
	for item in entries[tab]:
		if item.id==entry.substr(2):return item.get("ui_title",item.get("ui",{}).get("name",item.id))
	return ""

func starter():
	g.simulation_active=false
	g.guide_dismissed=true
	g.first_harvest_done=true
	g.inventory_kg.clear()
	g.storehouse.lots.clear()
	g.progression.record("sale")
	h.open_racks_modal("depot")
	await measure("empty-depot",h.racks_modal)
	h.close_all_modals()
	h.open_drawer("market")
	await measure("empty-market",h._drawers.market)
	h.close_all_modals()
	h.open_drawer("workshop")
	var ws=h._drawers.workshop
	ws._set_main_tab("facility")
	await measure("balcony-move",ws)
	h.close_all_modals()
	g.cash=6000
	g.reputation=50
	check(g.upgrade_facility() and g.cash==0,"move for 6000")
	await frames(15)
	h.close_all_modals()
	h.open_drawer("workshop")
	ws._set_main_tab("automation")
	await measure("first-hire",ws)
	h.close_all_modals()
	h.open_drawer("team")
	h.team_drawer.set_section("workers")
	await measure("first-workers",h.team_drawer)
	h.close_all_modals()
	g.company_founded=true
	g.facility_level=4
	h.open_drawer("market")
	var market=h._drawers.market
	market._select("contracts")
	await measure("waiting-contracts",market)
	if market.more_contracts.is_visible_in_tree():
		await click(market.more_contracts)
		await measure("locked-contracts",market)
	h.close_all_modals()
	h.open_drawer("codex")
	h.codex_drawer.open_story(-7)
	await measure("first-archive",h.codex_drawer)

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
						"mushrooms","substrates","crises":
							var data=root.get_node("GameData")
							var entry={"mushrooms":"m_oyster","substrates":"s_wheat_straw","crises":"c_"+str(data.crises_db.molds_pests_and_crises[0].id)}[tab]
							g.progression.discovered[entry]=true
							drawer.open_story(-7)
							drawer.expand(tab)
							await frames(10)
							var link=buttons(drawer.content).filter(func(b):return b.text==g_entry_label(tab,entry))
							check(link.size()==1,tab+" archive entry")
							if link.size()==1:await click(link[0])
							check(drawer.entry_key_filter==entry and drawer.content.find_children("*","PanelContainer",true,false).size()>0,tab+" empty entry")
						_:drawer.set_subtab(tab)
			await measure(group+"-"+tab,drawer)
			if group=="codex" and tab in ["mushrooms","substrates","crises"]:
				await click("<  Arşive dön",drawer)
				await frames(8)
				check(drawer._story_id==-7 and drawer.expanded_group==tab,tab+" archive return")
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

func check_scroll(tag,sc):
	var helper=sc.get_meta("touch_scroll_helper")
	var bar=sc.get_v_scroll_bar()
	helper.reset()
	await frames(3)
	check(not sc.get_parent().has_node("PageNavigation"),tag+" obsolete paging")
	if bar.max_value<=bar.page+1: return
	check(bar.is_visible_in_tree()!=root.get_node("PlatformService").mobile_ui,tag+" scrollbar policy")
	# A card may cross the viewport during a gesture. Every card that fits
	# must be revealable as a whole, including the very last row.
	for item in sc.find_children("*","PanelContainer",true,false):
		if not item.is_visible_in_tree() or item.is_queued_for_deletion() or item.size.y>sc.size.y: continue
		helper.reveal(item)
		await frames(3)
		check(sc.get_global_rect().grow(1).encloses(item.get_global_rect()),tag+" cannot reveal "+str(item.get_path()))
	sc.scroll_vertical=ceili(bar.max_value)
	await frames(3)
	check(abs(sc.scroll_vertical-(bar.max_value-bar.page))<=1,tag+" unreachable end")
	await photo(tag+"-end")
	helper.reset()
	await frames(3)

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
		check(sc.has_meta("touch_scroll_helper"),tag+" missing gesture support")
		if phase=="swipe":
			await swipe_test(tag,sc)
		else: await check_scroll(tag,sc)
		sc.scroll_vertical=0
		var bar=sc.get_v_scroll_bar()
		if bar.page>0:pages=maxf(pages,bar.max_value/bar.page)
	await frames(4)
	await photo(tag)
	if phase=="swipe": return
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
			if sc.has_meta("touch_scroll_helper"):
				sc.get_meta("touch_scroll_helper").reveal(b)
			else:
				sc.ensure_control_visible(b)
		if not action[1].is_empty():await frames(5)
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
		check(roundi(r.size.x*factor.x)>=48 and roundi(r.size.y*factor.y)>=48,tag+" small touch target "+str(b.name)+" "+str(r.size*factor))
		print("TARGET ",JSON.stringify([tag,b.text if b is Button else str(b.name),int(r.size.x),int(r.size.y),action[3],ok,roundi(r.size.x*factor.x),roundi(r.size.y*factor.y),str(m.position),str(hit.name) if hit else "none"]))
	print("SCREEN ",JSON.stringify([tag,count,misses,snappedf(pages,0.01),str(panel.get_global_rect())]))
	check(misses==0,tag+" unreachable centers "+str(misses))

# Exercise the viewport's native touch dispatch, including button cancellation.
func finger(point,down):
	var e=InputEventScreenTouch.new()
	e.position=point
	e.index=0
	e.pressed=down
	root.push_input(e,true)

func emulate_mouse(point,down):
	var e=InputEventMouseButton.new()
	e.device=InputEvent.DEVICE_ID_EMULATION
	e.position=point
	e.button_index=MOUSE_BUTTON_LEFT
	e.pressed=down
	root.push_input(e,true)

func cancel_press(sc,button):
	var offset=sc.scroll_vertical
	var point=button.get_global_rect().get_center()
	finger(point,true)
	emulate_mouse(point,true)
	await frames(1)
	check(button.is_pressed(),"button not held "+str(button.name))
	for dy in [-24,0]:
		var drag=InputEventScreenDrag.new()
		drag.relative=Vector2(0,-24 if dy else 24)
		drag.position=point+Vector2(0,dy)
		drag.index=0
		root.push_input(drag,true)
		await frames(1)
	finger(point,false)
	emulate_mouse(point,false)
	await frames(3)
	check(sc.scroll_vertical==offset,"return drag")

func rotate_test(sc):
	var original=root.size
	var helper=sc.get_meta("touch_scroll_helper")
	var has_offset=false
	for shape in [Vector2i(original.y,original.x),original]:
		var previous=helper.extent()
		if previous>2:has_offset=true
		sc.scroll_vertical=roundi(previous*0.61)
		await frames(4)
		root.size=shape
		await frames(24)
		var after=helper.extent()
		check(h._drawers.workshop.visible and h._drawers.workshop._main_tab=="equipment","rotation lost tab")
		check(root.get_visible_rect().grow(1).encloses(h._drawers.workshop.get_global_rect()),"rotated bounds")
		if has_offset and after>2:
			check(absf(sc.scroll_vertical-0.61*after)<3,"rotation lost position "+str([previous,after,sc.scroll_vertical]))
		print("ROTATE ",shape," ",previous," ",after," ",sc.scroll_vertical)
	helper.reset()
	await frames(5)

func swipe(sc,direction):
	var rect=sc.get_global_rect()
	var point=rect.position+rect.size*Vector2(0.45,0.82 if direction<0 else 0.18)
	finger(point,true)
	await frames(1)
	for i in 8:
		var drag=InputEventScreenDrag.new()
		drag.relative=Vector2(0,rect.size.y*direction*0.08)
		point+=drag.relative
		drag.position=point
		drag.index=0
		root.push_input(drag,true)
		await frames(1)
	finger(point,false)
	await frames(3)

func swipe_test(tag,sc):
	var helper=sc.get_meta("touch_scroll_helper")
	helper.reset()
	await frames(4)
	var end=helper.extent()
	var mobile=root.get_node("PlatformService").mobile_ui
	if end<2:
		if mobile and tag=="workshop-equipment":await rotate_test(sc)
		return
	check(sc.get_v_scroll_bar().is_visible_in_tree()!=mobile,tag+" scroll policy")
	if mobile:check(helper.hint.visible,tag+" missing scroll hint")
	else:
		for code in [KEY_END,KEY_HOME]:
			var key=InputEventKey.new()
			key.keycode=code
			key.pressed=true
			root.push_input(key,true)
			await frames(4)
			check(abs(sc.scroll_vertical-(end if code==KEY_END else 0))<=1,tag+" keyboard "+str(code))
	var before=[g.cash,g.inventory_kg.duplicate(true),g.hired_workers.duplicate(true),current_scene.cam.position]
	var actions=[]
	var observe=func(): actions.append(true)
	for b in buttons(sc): b.pressed.connect(observe)
	if mobile and tag=="workshop-equipment":
		var found=false
		for b in buttons(sc):
			if b.toggle_mode or b.disabled:continue
			helper.reveal(b)
			await frames(5)
			if sc.get_global_rect().encloses(b.get_global_rect()):
				await cancel_press(sc,b)
				found=true
				break
		check(found,"no button for drag")
	for direction in [-1,1]:
		var goal=end if direction<0 else 0
		for i in 30:
			if abs(sc.scroll_vertical-goal)<=1:break
			var y=sc.scroll_vertical
			await swipe(sc,direction)
			if sc.scroll_vertical==y:break
		check(abs(sc.scroll_vertical-goal)<=1,tag+" unreachable by touch "+str([direction,sc.scroll_vertical,end]))
	if mobile:check(not helper.hint.visible,tag+" stale scroll hint")
	for b in buttons(sc):
		if b.pressed.is_connected(observe):b.pressed.disconnect(observe)
	check(actions.is_empty() and sc.is_visible_in_tree(),tag+" pressed during drag")
	check(before==[g.cash,g.inventory_kg,g.hired_workers,current_scene.cam.position],tag+" side effect during drag")
	print("SWIPE ",tag," ",end)
	if mobile and tag=="workshop-equipment":await rotate_test(sc)

func climate_checkpoint():
	g.set_game_speed(3)
	var bus=root.get_node("EventBus")
	await click(h.racks_float_btn)
	await click("Şokla")
	await close()
	# Finish the first crop before even selecting the second bag.
	g.racks[0].progress=100
	g.racks[0].stage="harvest_ready"
	check(g.harvest_rack(1)>0 and g.guide_step==2,"early harvest held")
	await frames(5)
	await click(h.racks_float_btn)
	check(h.lessons.rack_action==h.racks_modal.grid.get_child(1).get_meta("guide_action"),"seed guidance")
	var second=h.racks_modal.grid.get_child(1).get_meta("guide_action")
	await click(second)
	await click("",h.seed_wheel.wheel_grid)
	check(g.climate_lesson_due() and g.lesson_paused,"pending climate")
	var saved=g.export_save_dict().duplicate(true)
	var before=[g.day_progress,g.racks[1].progress]
	g._process(20.0)
	check(before==[g.day_progress,g.racks[1].progress],"time frozen")
	await click(h.racks_float_btn)
	check(h.lessons.current_line=="help_4","climate cue before harvest")
	var audio=root.get_node("AudioManager")
	if DisplayServer.get_name()!="headless":
		audio.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
		await frames(3)
		check(audio._current_voice=="help_4" and audio._voice_player.playing,"spoken climate cue")
		audio.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
		await frames(8)
		check(audio._voice_player.stream_paused and not g.progression.seen.has("help_4"),"background interrupted")
		audio.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
		await frames(3)
		check(not audio._voice_player.stream_paused and audio._voice_player.playing,"foreground resume")
	await photo("target")
	await click(h.racks_modal.climate)
	await photo("climate")
	await click(h.climate_modal.close_btn)
	check(g.guide_step==5 and not g.lesson_paused and g.progression.lessons.has("climate") and g.progression.flags.has("climate"),"close completes climate step and credits queued harvest")
	g.apply_save_dict(saved.duplicate(true),true)
	await frames(8)
	check(g.climate_lesson_due(),"restore pending")
	g.progression.deferred_lessons.climate=true # Interrupted older guide.
	g.settings.sfx_vol=0
	await click(h.racks_float_btn)
	await click(h.racks_modal.climate)
	check(audio._current_voice!="help_4","silent text")
	await click("Anladım")
	check(not g.progression.deferred_lessons.has("climate"),"old skip cleared")
	check(g.guide_step==5 and not g.lesson_paused and g.progression.lessons.has("climate"),"silent acknowledgement and queued harvest")
	var paid=g.cash
	bus.lesson_action.emit("climate_reviewed")
	check(g.cash==paid,"no duplicate")
	await close()
	await click(h.depot_float_btn)
	check(g.progression.flags.has("depot_seen"),"depot visit")
	h.close_all_modals()
	g.apply_save_dict(saved.duplicate(true),true)
	await frames(6)
	await click(h.racks_float_btn)
	await click(h.racks_modal.climate)
	await click("Geç",h.climate_modal)
	check(not g.lesson_paused and g.progression.deferred_lessons.has("climate") and not g.progression.lessons.has("climate"),"explicit skip")
