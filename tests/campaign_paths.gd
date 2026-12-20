extends SceneTree
## Isolated clean campaign. Only viewport clicks and ordinary simulation ticks.
## Never inject progress, items or funds. See docs/TEST_VE_YAYIN.md.

var g
var h
var taps = 0
var fail = false

func _initialize():
	call_deferred("run")

func frames(n=3):
	for i in n: await process_frame

func buttons(at=null):
	var list=[]
	if at==null: at=current_scene
	for b in at.find_children("*","Button",true,false):
		if b.is_visible_in_tree() and not b.disabled and not b.is_queued_for_deletion():
			list.append(b)
	return list

func find(label, at=null):
	if label=="Atölyeye Dön" and h and h.map_float_btn.is_visible_in_tree() and current_scene.showing_besiktas_map:
		return h.map_float_btn
	for b in buttons(at):
		if b.text.begins_with(label): return b
	return null

func stop(reason):
	if fail: return
	fail=true
	print("BLOCK ",reason," presses=",taps, " day=",g.day," cash=",g.cash," level=",g.facility_level," kg=",g.inventory_kg," step=",g.guide_step," lessons=",g.progression.lessons)
	print("OPTIONS ",buttons().map(func(b):return str(b.name)+":"+b.text).slice(0,48))
	quit(1)

func click(label,at=null,retry=true):
	if fail:return
	if h and h.crisis_modal.visible and at!=h.crisis_modal.choices_list:
		await frames(6)
		await click("",h.crisis_modal.choices_list)
	var b=find(label,at) if label is String else label
	if b==null or not b.is_visible_in_tree() or (b is BaseButton and b.disabled):
		stop(str(label))
		return
	var caption=b.text if b is Button else ""
	var parent=b.get_parent()
	while parent:
		if parent is ScrollContainer:
			if parent.has_meta("touch_scroll_helper"):
				var pager=parent.get_meta("touch_scroll_helper")
				pager.reveal(b)
				await frames(4)
			else:
				parent.ensure_control_visible(b)
				await frames(3)
				if not is_instance_valid(b):
					if retry and not caption.is_empty() and buttons().filter(func(next):return next.text==caption).size()==1:
						return await click(caption,null,false)
					stop("stale after scroll "+caption)
					return
				var dy=b.get_global_rect().get_center().y-parent.get_global_rect().get_center().y
				parent.scroll_vertical+=int(dy)
				await frames(2)
		parent=parent.get_parent()
	if not is_instance_valid(b):
		if retry and not caption.is_empty() and buttons().filter(func(next):return next.text==caption).size()==1:
			return await click(caption,null,false)
		stop("rebuilt "+caption)
		return
	var point=b.get_global_rect().get_center()
	var m=InputEventMouseMotion.new()
	m.position=point
	root.push_input(m,true)
	var hit=root.gui_get_hovered_control()
	if hit!=b and (not hit or not b.is_ancestor_of(hit)):
		print("MISS ",caption," rect=",b.get_global_rect()," view=",root.get_visible_rect())
		var folder=OS.get_environment("PINSET_QA_PROFILE")
		if DisplayServer.get_name()!="headless" and folder!="" and OS.get_user_data_dir().simplify_path().begins_with(folder.simplify_path()+"/"):
			root.get_texture().get_image().save_png(folder+"/miss-"+str(taps)+".png")
		if "--probe-delay" in OS.get_cmdline_user_args() and retry:
			await frames(90)
			if is_instance_valid(b):
				print("AFTER_90 ",caption," rect=",b.get_global_rect())
				return await click(b,at,false)
		var ancestor=b.get_parent()
		while ancestor:
			if ancestor is ScrollContainer:print("SCROLL ",ancestor.get_global_rect()," y=",ancestor.scroll_vertical," max=",ancestor.get_v_scroll_bar().max_value)
			ancestor=ancestor.get_parent()
		stop("miss "+b.text+" "+str(point)+" hit "+str(hit))
		return
	taps+=1
	if "--trace-clicks" in OS.get_cmdline_user_args():
		print("CLICK ",JSON.stringify([taps,g.day,str(b.get_path()),caption,point.x,point.y]))
	if taps<42 and b is Button:print("ACT ",b.text)
	for pressed in [true,false]:
		var event=InputEventMouseButton.new()
		event.position=point
		event.button_index=MOUSE_BUTTON_LEFT
		event.pressed=pressed
		root.push_input(event,true)
	await frames(6)

func close():
	if h.crisis_modal.visible:
		await frames(6)
		await click("",h.crisis_modal.choices_list)
		return
	if find("Anladım"):await click("Anladım")
	for b in buttons():
		if b.name=="CloseBtn":
			await click(b)
			return
	stop("close")

func wait_until(test):
	for n in 15000:
		if fail:return
		if h.crisis_modal.visible:
			await frames(6)
			await click("",h.crisis_modal.choices_list)
			continue
		if test.call():break
		if g.lesson_paused:
			if find("Anladım"):await click("Anladım")
			else:
				stop("paused")
				return
		g._process(0.2)
		current_scene.besiktas_map._process(0.2)
		if n%50==0:await process_frame
	await frames()
	if not test.call():stop("timeout")


func upgrade():
	await click(h.bottom_dock.btn_workshop)
	var d=h._drawers.workshop
	if d.tab_facility_btn.is_visible_in_tree():await click(d.tab_facility_btn)
	await click(d.upgrade_btn)
	if d.cancel_move.visible: await click(d.upgrade_btn)
	if d.visible:await close()
	# Bu tur tek tek elle teslimatları sınar. Otomatik anlaşmalar dispatch_paths içinde.
	if g.story.can_delegate() and g.story.state.auto_deals:
		await click(h.bottom_dock.btn_market)
		await click(h._drawers.market.delegate)
		if g.story.state.auto_deals: stop("manual sales mode")
		await close()
	print("LEVEL ",g.facility_level," ",g.cash," rep ",g.reputation)

func needs_attention():
	return g.racks.slice(0,g.get_active_rack_count()).any(func(r):return r.mushroom_id!="" and r.mold_id=="" and not r.fruiting_opened and r.progress>=55)

func finished():
	return g.racks.slice(0,g.get_active_rack_count()).all(func(r):return r.mushroom_id=="" or r.mold_id!="" or r.progress>=100)

func crop():
	await click(h.racks_float_btn)
	await click("Tümünü Aşıla")
	await click("Seçili türü ek",h.seed_wheel.wheel_grid)
	await wait_until(func():return g.racks.slice(0,g.get_active_rack_count()).all(func(r):return r.mushroom_id=="" or r.mold_id!="" or r.progress>=55))
	# A crisis can put a single bag back into incubation. Check again after each decision.
	for pass_index in 12:
		if fail:return
		await click(h.racks_float_btn)
		if find("Tümünü Şokla"):await click("Tümünü Şokla")
		await close()
		await wait_until(func():return needs_attention() or finished())
		if finished():break
	if not finished():
		stop("unfinished crop")
		return
	await click(h.racks_float_btn)
	await click("Tümünü Hasat Et")
	await close()
	print("CROP ",g.day," ",g.cash," stock ",g.inventory_kg)

func deliver():
	if find("Anladım"): await click("Anladım")
	await click("Sude ile teslim et")
	await wait_until(func():return g.partner_is_inside("sude") and not g.sude_tour_active)
	if current_scene.showing_besiktas_map:await click("Atölyeye Dön")
	if h.has_active_modal():await close()

func claim():
	await click(h.bottom_dock.btn_codex)
	for i in 6:
		if not find("Görevi tamamla"):break
		await click("Görevi tamamla")
	await close()
	print("STORY ",g.story.state.steps," ",g.story.progress()," rep=",g.reputation," Raisa=",g.raisa_score)

func earn(amount):
	for i in 70:
		if g.cash>=amount or fail:return
		await crop()
		await click(h.bottom_dock.btn_market)
		await click(h._drawers.market.sell_all_btn)
		await wait_until(func():return g.partner_is_inside("sude") and not g.sude_tour_active)
		if current_scene.showing_besiktas_map:await click("Atölyeye Dön")
		if h.has_active_modal():await close()
	stop("income")


func back():
	await wait_until(func():return g.partner_is_inside("sude") and not g.sude_tour_active)
	if current_scene.showing_besiktas_map:await click("Atölyeye Dön")
	if h.has_active_modal():await close()

func row_button(group,title):
	for card in group.get_children():
		for l in card.find_children("*","Label",true,false):
			if l.text.contains(title):
				return find("",card)
	stop("card "+title)

func shop(id):
	var s=g.story.catalog()[id]
	await click(h.bottom_dock.btn_codex)
	if find("+   Dostlar"):await click("+   Dostlar")
	await click("Mahalle esnafı")
	await click("+   "+g.story.NAMES[s.district])
	await frames(6) # Wait for new cards and drawer height before revealing the shop.
	await click(s.owner+"  •  "+s.shop)
	await deliver()

func contract(id):
	var db=root.get_node("GameData").besiktas_db.b2b_contracts
	var ct=db.filter(func(x):return x.id==id)[0]
	await click(h.bottom_dock.btn_market)
	await click("Kontratlar")
	if find("Anladım"):await click("Anladım")
	await frames(8)
	await click(row_button(h._drawers.market.contracts_grid,ct.client))
	await back()

func equipment(id):
	var item=root.get_node("GameData").equipment_by_id[id]
	if g.active_room!=item.room_id:
		if g.active_room!="fruiting_room":await click(h.rooms_float_btn)
		await click(h.rooms_float_btn)
		await click(row_button(h._rooms_list_box,g.get_room_name_tr(item.room_id)))
	await click(h.bottom_dock.btn_workshop)
	var shop_ui=h._drawers.workshop
	if find("Anladım"):await click("Anladım")
	await click(row_button(shop_ui.items_grid,item.ui.name))
	await click("Şimdi al ve yerleştir")
	await frames(32)
	for point in current_scene.machines.choices.values():
		if point.visible and not point.disabled:
			await click(point)
			break
	await click("Kur")
	await frames(8)
	print("INSTALLED ",id," ",g.is_equipment_active(id))

func unlock():
	await click(h.bottom_dock.btn_codex)
	await click("Açılış şartları")
	await click(h.district_modal.unlock_btn)
	await close()

func choose_kind(id):
	await click(h.bottom_dock.btn_workshop)
	var d=h._drawers.workshop
	await click(d.tab_mushrooms_btn)
	var select_button
	for button in d.items_grid.find_children("*","Button",true,false):
		if button.get_meta("species","")==id:
			select_button=button
			break
	if not select_button:
		stop("missing species "+id)
		return
	await click(select_button)
	await close()
	if g.selected_seed!=id:stop("selection "+id)

func serve(id,total):
	for i in total:
		if fail or g.story.visits(id)>=total:return
		var deal=g.story.offer(id)
		await supply(deal.kind,deal.kg)
		await shop(id)
		if fail:return
	print("VISITS ",id," ",g.story.visits(id))

func supply(kind,kg):
	for i in 5:
		if fail or g.inventory_kg.get(kind,0)>=kg:return
		await crop()
	if g.inventory_kg.get(kind,0)<kg:stop("low "+kind)

func test_size():
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--size="):
			var dims=arg.trim_prefix("--size=").split("x")
			return Vector2i(int(dims[0]),int(dims[1]))
	return Vector2i(1280,720)

func run():
	root.size=test_size()
	g=root.get_node("GameState")
	if not "--isolated-test" in OS.get_cmdline_user_args() or g.has_existing_save() or not g.needs_intro():
		quit(2)
		return
	change_scene_to_file("res://scenes/TitleScreen.tscn")
	await scene_changed
	await scene_changed
	await frames(6)
	for n in 12:
		if not current_scene or not current_scene.has_method("_on_advance_pressed"):break
		if fail:return
		await click(current_scene.next_btn)
		OS.delay_msec(230)
		await frames(22)
	await frames(55)
	h=current_scene.hud
	print("VIEWPORT ",root.size," logic=",root.get_visible_rect().size)
	await click(h.racks_float_btn)
	await click("Şokla")
	await close()
	await click(h.racks_float_btn)
	await click("Aşıla",h.racks_modal.grid)
	await click("",h.seed_wheel.wheel_grid)
	await click(h.racks_float_btn)
	await click(h.racks_modal.climate)
	await click("Anladım")
	await close()
	await wait_until(func():return g.racks[0].progress>=100)
	await click(h.racks_float_btn)
	await click("Hasat Et",h.racks_modal.grid)
	if not h.racks_modal.visible:await click(h.racks_float_btn)
	await click(h.racks_modal.depot)
	await click("Raflar",h.racks_modal)
	await close()
	await click(h.bottom_dock.btn_market)
	await click(h._drawers.market.sude_tour_btn)
	await wait_until(func():return g.partner_is_inside("sude") and not g.sude_tour_active)
	await click("Atölyeye Dön")
	await click(h.bottom_dock.btn_workshop)
	await close()
	await click(h.bottom_dock.btn_codex)
	await click("+   Beşiktaş")
	await click("Ihlamurdere",h.codex_drawer)
	if find("Anladım"):await click("Anladım")
	await click("<  Deftere dön")
	await click("Görevi tamamla")
	await click("Görevi tamamla")
	await close()
	await upgrade()
	await crop()
	await click(h.bottom_dock.btn_codex)
	await click("Esnafa git")
	for i in 3:
		if g.story.visits(2)>=3:break
		if i>0:
			await click(h.bottom_dock.btn_codex)
			await click("Esnafa git")
		await deliver()
	await click(h.bottom_dock.btn_codex)
	await click("Görevi tamamla")
	await click("Raisa’nın Panosu")
	if find("Anladım"):await click("Anladım")
	for i in 4:
		if i and find("Görevi Teslim Et") and "--reopen-board" in OS.get_cmdline_user_args():
			await close()
			await click(h.bottom_dock.btn_codex)
			await frames(12)
			if find("+   Dostlar"): await click("+   Dostlar")
			if find("Raisa’nın panosu"): await click("Raisa’nın panosu")
			if not find("Görevi Teslim Et"):
				stop("reopen board")
				return
		if find("Görevi Teslim Et"):await click("Görevi Teslim Et")
		if fail:return
	await close()
	await claim()
	await earn(29000)
	await click(h.bottom_dock.btn_codex)
	await click("Açılış şartları")
	await click(h.district_modal.unlock_btn)
	await close()
	await upgrade()
	await earn(9000)
	await click(h.bottom_dock.btn_workshop)
	await click(h._drawers.workshop.tab_facility_btn)
	await click(h._drawers.workshop.company_btn)
	await close()
	await claim()
	await click(h.bottom_dock.btn_codex)
	await click("+   Dostlar")
	await click("Mahalle esnafı")
	await close()
	await crop()
	for i in 4:await shop(20)
	await contract("c_balikcilar")
	await claim()
	await earn(83500)
	await equipment("industrial_cooker_120l")
	await click(h.bottom_dock.btn_workshop)
	await click(row_button(h._drawers.workshop.items_grid,"120L Sanayi Düdüklüsü"))
	await click("Taşı")
	await frames(7)
	await click("+",current_scene.machines)
	await click("Kur")
	await equipment("home_pressure_cooker_15l")
	await equipment("diy_still_air_box")
	await equipment("liquid_culture_stirrer")
	await click(h.rooms_float_btn)
	await choose_kind("king_oyster")
	await crop()
	for i in 3:
		if g.inventory_kg.get("king_oyster",0)<8:await crop()
		await contract("c_meyhaneler")
	await claim()
	await earn(98000)
	await unlock()
	await upgrade()
	await claim()
	await serve(11,7)
	await choose_kind("shiitake")
	await supply("shiitake",24)
	for i in 2:
		await contract("c_umami_ramen")
	await serve(46,12)
	await claim()
	await earn(300000)
	await upgrade()
	await unlock()
	await choose_kind("oyster")
	await serve(55,22)
	await claim()
	await earn(46000)
	await unlock()
	await click(h.bottom_dock.btn_codex)
	await click("Görevi tamamla")
	if find("Anladım"):await click("Anladım")
	await click("Hikâyeler")
	await click("Telefonu dinle")
	if find("Anladım"):await click("Anladım")
	await click("Teslimat fişlerine bak")
	if find("Bereket Tedarik’e geç"):await click("Bereket Tedarik’e geç")
	await close()
	await crop()
	await click(h.bottom_dock.btn_codex)
	if find("Tedarik defteri"):
		await click("Tedarik defteri")
		await click("Basri’nin şikâyetini dinle")
		await click("Görevler")
	await click("Görevi tamamla")
	await click("Görevi tamamla")
	await click("Mührü Raisa Hoca’ya göster")
	for i in 3:
		if g.story.state.own != i:stop("batch progress")
		await click("Kendi partini hazırla")
		if find("Üretime geç"): await click("Üretime geç")
		if find("Üretim poşeti al"): await click("Üretim poşeti al")
		await click("Üretimi başlat")
	if g.story.state.own!=3 or not find("Görevi tamamla"):stop("batch completion")
	await click("Hikâyeler")
	await click("Mühür")
	await click("Telefon")
	await click("Fulya   •")
	await click("4   •")
	await click("5   •")
	await click("Hikâyelere dön")
	await click("Görevler")
	await close()
	await claim()
	await choose_kind("king_oyster")
	await earn(1090000)
	await unlock()
	await upgrade()
	await choose_kind("oyster")
	await serve(28,20)
	await choose_kind("lions_mane")
	await serve(18,9)
	await supply("lions_mane",36)
	for i in 3:await contract("c_saray")
	await choose_kind("shiitake")
	await supply("shiitake",32)
	for i in 4:await contract("c_teras")
	await serve(23,10)
	await claim()
	await click(h.bottom_dock.btn_codex)
	await click("Evdeki buluşmayı izle")
	for i in 5:await click("Devam et")
	await click("İşletmeme dön")
	await close()
	await extras()

func extras():
	await click(h.top_bar.cash_pill)
	if find("Anladım"):await click("Anladım")
	await click("Rıfkı’yı ara")
	if find("Anladım"):await click("Anladım")
	await click("Kasaya dön")
	await click("Kapat")
	if g.ledger.loan>0:stop("unexpected loan")
	await click(h.bottom_dock.btn_team)
	await click(h.team_drawer._char_buttons["sude"])
	await click(h.team_drawer.npc_sec_btn)
	if find("Anladım"):await click("Anladım")
	await click(h.team_drawer.workers_sec_btn)
	if find("Anladım"):await click("Anladım")
	await click("İşe Al")
	await close()
	await click(h.bottom_dock.btn_workshop)
	await click(h._drawers.workshop.tab_automation_btn)
	await click("Oto Aşıla")
	await click("Oto Aşıla")
	await close()
	await click(h.bottom_dock.btn_market)
	await click("Siparişler")
	await click("",h._drawers.market.offers)
	await close()
	if fail:return
	if g.story.progress()!=100 or g.facility_level!=6 or g.story.state.end!=6:
		stop("end")
		return
	if g.guide_step!=8 or g.story.state.steps.values().any(func(count):return count!=5):
		stop("incomplete chapters")
		return
	print("SEEN ",g.progression.seen)
	print("CAMPAIGN_OK ",taps," clicks, day ",g.day," lessons ",g.progression.lessons)
	quit()
