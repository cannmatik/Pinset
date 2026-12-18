extends "res://tests/campaign_paths.gd"

var checks := 0

func check(ok,reason):
	checks += 1
	if not ok: stop(reason)

func capture(id):
	await frames(10)
	if fail:return
	var vp = root.get_visible_rect()
	if h.seed_wheel.visible:
		check(vp.encloses(h.seed_wheel.get_global_rect()),id+" popup bounds "+str(h.seed_wheel.get_global_rect()))
	if h.station.visible and h.station.mode=="batch":
		var bar=h.station.scroll.get_v_scroll_bar()
		check(bar.max_value<=bar.page+1,id+" batch overflow "+str([bar.max_value,bar.page]))
	for node in current_scene.find_children("*","Control",true,false):
		if not node.is_visible_in_tree():continue
		if not (h.station.is_ancestor_of(node) or h.codex_drawer.is_ancestor_of(node) or h._drawers.workshop.is_ancestor_of(node) or h._drawers.market.is_ancestor_of(node) or node==h.toast_label):continue
		if node is Label or node is Button:
			var rect=node.get_global_rect()
			check(rect.position.x>=-1 and rect.end.x<=vp.size.x+1,id+" overflow "+str(node.name)+" "+str(rect))
	if DisplayServer.get_name()!="headless":
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png(OS.get_environment("PINSET_QA_PROFILE")+"/"+id+".png")

func run():
	var Floor = load("res://scripts/world/WorkshopFloor.gd")
	root.size=test_size()
	g=root.get_node("GameState")
	var profile=OS.get_environment("PINSET_QA_PROFILE")
	if profile=="" or not OS.get_user_data_dir().replace("\\","/").to_lower().begins_with(profile.replace("\\","/").to_lower()+"/") or not "--isolated-test" in OS.get_cmdline_user_args() or g.has_existing_save():
		print("REFUSED ",OS.get_user_data_dir()," ",profile)
		quit(2)
		return
	g.intro_seen=true
	g.intro_version=g.INTRO_VERSION
	g.facility_level=3
	g.first_harvest_done=true
	g.company_founded=true
	g.cash=24757
	g.reputation=25
	g.game_speed=0
	g.guide_dismissed=true
	g.cloud_nudge_shown=true
	change_scene_to_file("res://scenes/Main.tscn")
	await scene_changed
	await frames(10)
	h=current_scene.hud
	var map=current_scene.besiktas_map
	await capture("shortcuts")
	var rooms=h.rooms_float_btn.get_global_rect()
	var racks=h.racks_float_btn.get_global_rect()
	check(rooms.position.x==racks.position.x and rooms.size.x==racks.size.x and rooms.end.y<racks.position.y,"stacked shortcuts")
	check(rooms.size.y>=48 and racks.size.y>=48 and root.get_visible_rect().encloses(racks),"shortcut targets")
	if h.map_float_btn.is_visible_in_tree():
		check(not racks.intersects(h.map_float_btn.get_global_rect()) and h.map_float_btn.size.y==racks.size.y,"map clearance")
	h.open_drawer("workshop")
	var ws=h._drawers.workshop
	ws._set_main_tab("facility")
	h._show_toast("Şirketimiz resmen kuruldu! Market ve şef kontratları açıldı. Rıfkı artık peşimizde!","success")
	await capture("facility")
	check("60.243" in ws.req_flow.get_child(0).text and "10 itibar" in ws.req_flow.get_child(1).text,"requirements")
	h.toast_banner.hide()
	h.close_all_modals()
	h.open_drawer("team")
	await capture("team")
	var team=h._drawers.team
	team.set_section("workers")
	await capture("workers")
	check(not team.get_node("VBox/Scroll").get_v_scroll_bar().visible,"workers no scrollbar")
	h.close_all_modals()
	g.set_active_room("packing_cold_room")
	await frames(20)
	await capture("cold_room")
	await click("Hasadı paketle")
	await capture("packing")
	check(g.storehouse.pack_fresh()==0,"needs supplies")
	await click("3 set satın al")
	await click("-",h.station)
	await click("+",h.station)
	var days=g.storehouse.rows()[0].days
	await click("Taze stoğu paketle")
	check(g.storehouse.rows()[0].days==days+1 and g.storehouse.pack_fresh()==0,"pack once")
	g.save_game()
	g.load_game()
	check(g.storehouse.rows()[0].days==days+1,"packed save")
	g.storehouse.add("oyster",1.5)
	check(g.storehouse.packable_kg()==1.5,"fresh lot isolated")
	h.close_all_modals()
	g.set_active_room("compost_room")
	await frames(20)
	await capture("prep_room")
	check(not h.toast_banner.visible or not h.toast_banner.get_global_rect().intersects(h.rooms_float_btn.get_global_rect()),"toast above rooms")
	await click("Ekim için hazırla",current_scene.room_stations_overlay)
	await capture("batch")
	var original_keys=h.station.blend.keys()
	await click("Buğday samanı",h.station)
	await click("Meşe talaşı",h.station)
	check(h.station.blend.has("oak_sawdust_bran"),"swap ingredient")
	await click("-",h.station)
	check(g.supplies.valid_blend("oyster",h.station.blend) and h.station.blend.oak_sawdust_bran==90,"transfer shares")
	var sample=h.station.blend.duplicate()
	var info=g.supplies.blend_stats("oyster",sample)
	var fee_base=g.cash
	await click("Raisa Hoca ve analiz")
	await click("Raisa Hoca’ya sun")
	await click("Analize gönder")
	await capture("reports")
	check(g.cash==fee_base-90,"two paid reports")
	var estimate=g.supplies.estimate(info,"raisa")
	g.save_game()
	g.load_game()
	check(g.supplies.draft("oyster")==sample and g.supplies.request_report("oyster",sample,"lab") and g.cash==fee_base-90,"saved report")
	g.raisa_score=80
	check(estimate!=g.supplies.estimate(info,"raisa") and g.supplies.estimate(info,"lab")==str(info.score),"relationship precision")
	await click("Karışımı düzenle")
	await click("+",h.station)
	check(g.supplies.estimate(g.supplies.blend_stats("oyster",h.station.blend),"lab")=="","report scope")
	await click("Meşe talaşı",h.station)
	await click("Buğday samanı",h.station)
	check(h.station.blend.keys()==original_keys,"restore material")
	var q=g.batch_quote(1,"oyster",[],"",h.station.blend)
	var before=g.cash
	if find("Üretime geç"):await click("Üretime geç")
	await click("Parti")
	await capture("production")
	if find("Karışıma dön"):
		var retained=h.station.blend.duplicate()
		await click("Karışıma dön")
		check(h.station.blend==retained,"preserved recipe")
		await click("Üretime geç")
	check(g.produce_own_compost_batch(1,q,"oyster",[],"",h.station.blend)==0 and g.cash==before,"no empty liners")
	check(g.batch_quote(0,"oyster",[],"",{"wheat_straw":110}).is_empty(),"bad blend")
	check(not g.supplies.request_report("oyster",{"wheat_straw":50},"lab") and g.cash==before,"invalid report")
	await click("Üretim poşeti al")
	check(g.produce_own_compost_batch(1,q,"oyster",[],"",sample)==0,"stale mix blocked")
	await click("Üretimi başlat")
	check(g.prepared_bags==q.bags and g.cash==before-q.cost-q.bags*g.supplies.LINER_PRICES[q.liner],"recipe and rent")
	check(g.supplies.count("oyster")==q.bags and g.supplies.count("white_button")==0,"separate batches")
	h.open_racks_modal("depot")
	await capture("depot")
	var cap=g.supplies.capacity()
	await click("Depoyu büyüt")
	check(g.supplies.capacity()==cap+50,"capacity")
	h.close_all_modals()
	g.cash=200000
	h.open_drawer("workshop")
	ws._set_main_tab("equipment")
	await frames(12)
	await capture("equipment")
	await click("Alım seçenekleri",ws.items_grid)
	await capture("buyer")
	var item=h.station.subject
	await click("Can gitsin")
	check(g.errands.has("can") and not g.buy_equipment(item,"doga") and not g.buy_equipment(item),"single reservation")
	check(not g.buy_equipment("modular_cold_room_2c","can"),"buyer busy")
	check(g.buy_equipment("modular_cold_room_2c","doga") and g.buy_equipment("commercial_split_chiller","dogac"),"three errands")
	var paid=g.cash
	h.close_all_modals()
	g.save_game()
	g.load_game()
	check(g.errands.size()==3 and g.cash==paid,"resume errands")
	for i in 800: map._step_team(0.25,0.25)
	check(g.errands.is_empty() and g.owned_equipment.get(item,false) and not g.is_equipment_active(item) and g.cash==paid,"return with equipment")
	for cid in g.BUYERS:check(g.partner_is_inside(cid),"return "+cid)
	g.owned_equipment.compost_mixer=true
	check(g.place_machine_in_room("compost_mixer","compost_room",3),"place")
	var p=Floor.machine("compost_room",3)
	var room="compost_room"
	var barriers=Floor.obstacles(room)
	var from=p-Vector2(100,0)
	var to=p+Vector2(100,0)
	var path=Floor.route(from,to,room)
	check(path.size()>1 and path[-1]==to,"detour")
	for dest in path:
		check(Floor.clear_path(from,dest,barriers),"clear segment")
		from=dest
	for actor in current_scene._partner_actors.values():
		if not actor.visible: continue
		for point in actor._waypoints:check(Floor.clear_path(point,point,barriers),"patrol")
	current_scene.machines.begin("compost_mixer")
	await capture("machine")
	current_scene.machines.cancel()
	h.open_drawer("workshop")
	ws._set_main_tab("automation")
	await frames(10)
	await capture("hire")
	await click("İşe Al ve başlat")
	check(g._is_worker_auto("harvest_worker"),"immediate worker")
	await capture("automation")
	await click("Durdur")
	check(not g._is_worker_auto("harvest_worker"),"stop worker")
	await click("Yeniden başlat")
	await click("Döngüyü başlat")
	check(g.cycle_count()==3 and not g.auto_buy_bags,"full rack cycle")
	await capture("cycle")
	await click("Döngüyü durdur")
	check(g.cycle_count()==0,"all stopped")
	await click("Yeniden başlat")
	await click("Raf ayarları ve bakım")
	await click("Oto Aşıla")
	h.close_all_modals()
	h.open_drawer("market")
	await capture("market")
	var qty=g.inventory_kg.duplicate()
	var money=g.cash
	var sales=g.story.state.sales
	await click(h._drawers.market.research)
	check(g.sude_research and not g.start_sude_sales_tour().ok,"exclusive research")
	g.complete_sude_tour_stop(g.next_sude_stop())
	g.save_game()
	g.load_game()
	check(g.sude_research and g.sude_tour_stops_done==1,"research save")
	for i in 500: map._step_courier(0.5)
	check(not g.sude_tour_active and g.partner_is_inside("sude"),"research returned")
	check(g.cash==money and g.inventory_kg==qty and g.story.state.sales==sales,"research no sale")
	check(g.story.orders().filter(func(o):return o.get("researched",false)).size()==3,"three offers")
	check(not g.start_sude_sales_tour(true).ok,"one tour daily")
	root.get_node("EventBus").world_view_toggled.emit(false)
	h.close_all_modals()
	h.open_drawer("market")
	h._drawers.market._select("orders")
	await capture("orders")
	h.close_all_modals()
	g.guide_dismissed=false
	g.story.state.steps.ihlamurdere=5
	g.story.state.steps.koyici=3
	if not g.is_district_unlocked("koyici"): g.unlocked_districts.append("koyici")
	h.open_drawer("codex")
	await capture("task")
	check(not g.lesson_paused and not find("Anladım"),"inline help")
	await click("Kontrata git")
	var market=h._drawers.market
	await capture("target")
	check(market.contract_target=="c_balikcilar" and market.visible and not h.codex_drawer.visible,"quest route")
	var ct=root.get_node("GameData").besiktas_db.b2b_contracts.filter(func(c):return c.id=="c_balikcilar")[0]
	g.inventory_kg[ct.mushroom]=ct.kg-0.04
	market.refresh()
	check(market.contracts_grid.get_node("c_balikcilar/Body/Deliver").text.contains("eksik"),"no rounded delivery")
	g.inventory_kg[ct.mushroom]=ct.kg
	await click("Tüm kontratlar")
	await capture("contracts")
	check(market.contracts_grid.get_node("c_balikcilar/Body/Deliver").text.contains("teslim"),"delivery ready")
	await click("Kilitli kontratlar")
	check(market.show_locked and market.contracts_grid.get_node("c_saray").visible,"locked")
	await capture("allcontracts")
	var pager=market.get_node("VBox/Scroll").get_meta("touch_scroll_helper")
	check(pager.footer.visible and pager.pages.size()>1,"contract pagination")
	await click(pager.forward)
	await capture("contracts2")
	check(pager.page==1 and pager.scroll.scroll_vertical==pager.pages[1],"page advance")
	await click(pager.prev)
	check(pager.page==0 and pager.scroll.scroll_vertical==0,"page return")
	h.close_all_modals()
	h.open_drawer("codex")
	await click("Hikâyeler")
	await click("+   Köyiçi")
	await capture("story")
	check(not find("+   Ihlamurdere"),"focused story")
	h.close_all_modals()
	var stock=g.supplies
	var old=stock.count("oyster")
	var grade=g.batch_quote(0,"white_button",[6,6,6])
	check(stock.buy_liners(grade.liner,grade.bags),"stock empty bags")
	check(grade.grade==0 and g.batch_quote(0,"white_button").grade==2,"mix result")
	check(g.produce_own_compost_batch(0,grade,"white_button",[6,6,6])>0,"specific recipe")
	check(g.produce_own_compost_batch(0,grade,"oyster",[6,6,6])==0,"changed quote")
	g.save_game()
	g.load_game()
	check(stock.capacity()==cap+50 and stock.count("white_button")==grade.bags,"save typed stock")
	g._clear_rack(1)
	check(g.inoculate_rack(2,"white_button") and stock.count("oyster")==old and g.racks[1].quality<1,"consume own type and grade")
	g.racks[1].progress=100.0
	g.inventory_kg.oyster=stock.capacity()
	check(g.harvest_rack(2)==0 and g.racks[1].progress==100,"full warehouse retains crop")
	g.inventory_kg.oyster=0.0
	check(g.harvest_rack(2)>0,"harvest after space")
	g.storehouse.add("oyster",3.0)
	check(stock.buy_pack(1,2) and g.storehouse.pack_fresh(1,1)==1.0 and stock.wipes==1,"partial packing")
	var amount=stock.used()
	g.save_game()
	g.load_game()
	check(stock.packaging[1]==1 and stock.used()==amount,"package restore")
	check(g.hire_worker("packaging_clerk"),"hire packaging")
	g._step_worker_automation(13.0)
	check(stock.wipes==0 and stock.packaging[1]==0,"auto packing")
	var old_liners=stock.liners.duplicate()
	var wrong=g.batch_quote(0,"oyster",[],"oak_sawdust_bran")
	check(wrong.liner==1 and stock.buy_liners(0,wrong.bags) and g.produce_own_compost_batch(0,wrong,"oyster",[],"oak_sawdust_bran")==0,"incompatible liner blocked")
	check(stock.liners[0]==old_liners[0]+wrong.bags,"wrong bag not consumed")
	var risk=g.disease_factor()
	var loss=g.automation_loss_factor()
	check(g.upgrade_partner("can") and g.automation_loss_factor()<loss,"training quality")
	check(g.upgrade_partner("dogac") and g.disease_factor()<risk,"training disease")
	g.cash=50000
	g.selected_seed="oyster"
	g._clear_rack(1)
	g.racks[2].mold_id="green"
	var original=g.racks[0].mushroom_id
	h.open_racks_modal("all")
	await frames(10)
	await click("Tümünü Aşıla")
	var wheel=h.seed_wheel
	await capture("sow")
	await click("Liste",wheel)
	await capture("species")
	await click("Sonraki",wheel)
	await capture("locks")
	check(wheel.find_children("*","Label",true,false).any(func(l):return l.is_visible_in_tree() and l.text.begins_with("Kilitli")),"locked labels")
	await click(wheel.close_btn)
	check(g.cash==50000 and g.racks[1].mushroom_id=="","cancel bulk")
	h.open_racks_modal("all")
	await frames(10)
	await click("Tümünü Aşıla")
	await click(wheel.following)
	var mid=wheel._species[wheel._selected]
	var quote=g.sow_quote(mid)
	await click("Seçili türü ek",wheel)
	check(not wheel.visible and mid!="oyster" and g.racks[1].mushroom_id==mid and g.cash==50000-quote.cost,"chosen bulk")
	check(g.racks[2].mold_id=="green" and g.racks[0].mushroom_id==original and g.selected_seed=="oyster","preserve racks and defaults")
	h.close_all_modals()
	g.set_active_room("incubation_room")
	await frames(15)
	await click("Kuluçka takibi",current_scene.room_stations_overlay)
	await capture("incubation")
	await click("Döngüyü yönet")
	check(ws.visible and ws._main_tab=="automation","incubation routing")
	h.close_all_modals()
	h.open_drawer("market")
	market._select("market")
	# Exclude the one-time guide bonus from the net sale amount.
	g.guide_reward_step=8
	g.storehouse.add("oyster",1.5)
	market.refresh()
	await frames(12)
	var due=g.pickup_net()
	var balance=g.cash
	await click(market.sell_all_btn)
	check(due>0 and g.cash==balance+due and g.supplies.used()==0,"immediate net pickup "+str([balance,due,g.cash,g.supplies.used()]))
	check(g.partner_is_inside("sude") and not g.sude_tour_active and not current_scene.showing_besiktas_map,"no courier or map")
	check(g.sell_all_direct_besiktas()==0 and g.cash==balance+due,"no double payment")
	await capture("pickup")
	g.storehouse.add("oyster",3.0)
	check(g.start_sude_sales_tour().ok,"tour starts")
	var cargo=g.tour_cargo.duplicate()
	g.storehouse.add("oyster",1.0)
	balance=g.cash
	due=g.pickup_net()
	check(g.sell_all_direct_besiktas()>0 and g.cash==balance+due and g.sude_tour_active and g.tour_cargo==cargo and g.supplies.used()==0,"pickup during tour")
	for key in ["pack","install","reward","batch","switch","arrival","note"]:
		check(root.get_node("AudioManager").get_sfx_stream(key).get_length()>0,key+" sound")
	if not fail:print("STATION_OK ",checks," checks ",taps," clicks")
	quit(1 if fail else 0)
