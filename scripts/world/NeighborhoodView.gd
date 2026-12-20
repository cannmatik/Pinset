extends Node
## The city graph owns the simulation. Street views only project its actors and stops.
const GRID := Vector2(480, 270)
const PLANS := "res://data/neighborhoods.json"
const FUTURE := {"gayrettepe":"Gayrettepe", "nisantasi":"Nişantaşı"}
var areas: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(PLANS))
var area := ""
var main
var city: BesiktasMapLayer
var cam: WorkshopCamera
var size: Vector2
var resume := Button.new()
var ui := Control.new()
var controls := Control.new()
var street := Node2D.new()
var backdrop := Sprite2D.new()
var facade := preload("res://scripts/ui/AdeksSign.gd").new()
var actors := {}
var sude: Node2D
var mehmet: Node2D
var pins := {}
var buttons: Array[Button] = []
var options: Array[Button] = []
var road_points := {}
var node_area := {}
var tiles := {}
var pending := {}
var roads := {}
var extra: Sprite2D
var boss: Sprite2D
var clock := 0.0
var cafe := Button.new()
var _pending_area := ""

func setup(game) -> void:
	main = game
	city = main.besiktas_map
	cam = main.cam
	size = city._map_size
	for key in areas:
		var spec: Dictionary = areas[key]
		var road := Curve2D.new()
		road.bake_interval = 3.0
		for p in spec.road:
			road.add_point(_world(Vector2(p[0],p[1])))
		roads[key] = road
		for id in spec.stop:
			node_area[int(id)] = key
			road_points[int(id)] = road.get_closest_offset(_road(key,spec.stop[id]))
	# One duration for both views. The denser street drawing determines the minimum walk time.
	for edge in GameData.besiktas_db.besiktas_street_network.edges:
		var a := int(edge[0])
		var b := int(edge[1])
		var points := PackedVector2Array([city._node_positions[a]])
		points.append_array(city._street_bends[Vector2i(a,b)])
		points.append(city._node_positions[b])
		var length := 0.0
		for i in range(1,points.size()):
			length += points[i].distance_to(points[i-1])
		var local_length := absf(road_points[a]-road_points[b]) if node_area[a] == node_area[b] else 75.0
		var weight := maxf(1.0,local_length / maxf(0.01,length))
		for i in range(1,points.size()):
			city.set_walk_weight(points[i-1],points[i],weight)
	if GameState.sude_tour_active:
		city._on_sude_tour_started(0,0)
	main.world_bg.add_child(backdrop)
	backdrop.add_child(facade)
	facade.hide()
	city.get_parent().add_child(street)
	street.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	street.y_sort_enabled = true
	street.hide()
	sude = city.courier_root.duplicate(0)
	street.add_child(sude)
	mehmet = city.mehmet.duplicate(0)
	street.add_child(mehmet)
	city.add_mehmet_voice(mehmet)
	for rm in city._roamers:
		var actor: Node2D = rm.root.duplicate(0)
		street.add_child(actor)
		actors[rm.id] = actor
	extra = Sprite2D.new()
	street.add_child(extra)
	boss = Sprite2D.new()
	street.add_child(boss)
	ui.theme = main.map_overlay.theme
	ui.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	main.map_overlay.get_parent().add_child(ui)
	ui.add_child(controls)
	resume.text = "Sude’yi izle"
	resume.theme_type_variation = &"GreenButton"
	resume.custom_minimum_size = Vector2(142,48)
	resume.pressed.connect(EventBus.follow_sude_requested.emit)
	resume.hide()
	ui.add_child(resume)
	cafe.name = "BarbarosEntrance"
	cafe.theme_type_variation = &"WoodButton"
	cafe.pressed.connect(func():
		if not main.hud.has_active_modal() and not cam.is_dragging_or_recent():
			if area=="": visit("barbaros")
			elif area=="barbaros": EventBus.station_requested.emit("adeks","map"))
	ui.add_child(cafe)
	cafe.hide()
	for layer in [ui,controls]:
		layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for box in [city._courier_tag_panel, city._sude_bubble_panel, city._sude_hit_btn]:
		box.reparent(ui, false)
	EventBus.visit_area.connect(visit)
	EventBus.district_unlocked.connect(_on_unlock)
	apply_map_view(false)

func _on_unlock(district: String) -> void:
	if area != "" and areas[area].district == district:
		_select(area)

func apply_map_view(enabled: bool) -> void:
	ui.visible = enabled
	set_process(enabled or not pending.is_empty())
	if enabled:
		if _pending_area != "":
			var target := _pending_area
			_pending_area = ""
			_select(target)
			cam.reset_to_cover()
			cam.reset_smoothing()
			_sync_actors()
			if InputHelper.is_gamepad():
				if buttons.is_empty():
					city.focus_first_district_pin()
				else:
					buttons[0].grab_focus()
		elif not GameState.partner_is_inside("sude"):
			track_sude()
		else:
			_select("")
	else:
		_pending_area = ""
		_select("")

func _toggle(enabled: bool) -> void:
	apply_map_view(enabled)

func _clear_tiles() -> void:
	for sprite in tiles.values():
		sprite.queue_free()
	tiles.clear()
	_drain_finished_tiles()
	set_process(ui.visible or not pending.is_empty())

func _drain_finished_tiles() -> void:
	for key in pending.keys():
		var status := ResourceLoader.load_threaded_get_status(key)
		if status == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			continue
		pending.erase(key)
		if status == ResourceLoader.THREAD_LOAD_LOADED:
			ResourceLoader.load_threaded_get(key)

func _exit_tree() -> void:
	_drain_finished_tiles()
	pending.clear()

func _update_tiles() -> void:
	var vp := get_viewport().get_visible_rect().size
	var view := Rect2(cam.position - vp * 0.5 / cam.zoom, vp / cam.zoom).grow(24)
	var span := size / Vector2(3,2)
	for y in 2:
		for x in 3:
			var key := "res://assets/map/tiles/%d_%d.webp" % [x,y]
			var origin := Vector2(x,y) * span - size * 0.5
			if not view.intersects(Rect2(origin,span)):
				if tiles.has(key):
					tiles[key].queue_free()
					tiles.erase(key)
				continue
			if not tiles.has(key):
				var tile := Sprite2D.new()
				tile.centered = false
				tile.position = origin / main.world_bg.scale
				main.world_bg.add_child(tile)
				tiles[key] = tile
				if not pending.has(key) and ResourceLoader.load_threaded_request(key,"Texture2D") == OK:
					pending[key] = true

func _finish_tiles() -> void:
	for key in pending.keys():
		var status := ResourceLoader.load_threaded_get_status(key)
		if status == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			continue
		pending.erase(key)
		if status != ResourceLoader.THREAD_LOAD_LOADED:
			continue
		var tex: Texture2D = ResourceLoader.load_threaded_get(key)
		if tiles.has(key) and is_instance_valid(tiles[key]) and tex:
			var sp: Sprite2D = tiles[key]
			sp.texture = tex
			sp.scale = size / Vector2(3,2) / main.world_bg.scale / tex.get_size()

func visit(key: String) -> void:
	if FUTURE.has(key):
		EventBus.toast_requested.emit(FUTURE[key] + " yolu İstanbul güncellemesinde açılacak.", "info")
		return
	if not areas.has(key) and key != "":
		return
	var was_on_map: bool = main.showing_besiktas_map
	if not was_on_map:
		_pending_area = key
		EventBus.world_view_toggled.emit(true)
		main.hud.close_all_modals()
		return
	main.hud.close_all_modals()
	var apply_street := func():
		_select(key)
		cam.reset_to_cover()
		cam.reset_smoothing()
		_sync_actors()
		if InputHelper.is_gamepad():
			if buttons.is_empty():
				city.focus_first_district_pin()
			else:
				buttons[0].grab_focus()
	if was_on_map and key != area and main.has_method("play_pixel_transition") and not main._instant_transitions():
		var dest_title := String(areas[key].title) if areas.has(key) else "BEŞİKTAŞ HARİTASI"
		main.play_pixel_transition(dest_title, apply_street, 0.10, 0.12, 0.96)
	else:
		apply_street.call()

func _button(caption: String, action: Callable, style := &"WoodButton") -> Button:
	var b := Button.new()
	b.text = caption
	b.theme_type_variation = style
	b.custom_minimum_size = Vector2(48,48)
	b.pressed.connect(func():
		if not cam.is_dragging_or_recent() and not main.hud.has_active_modal():
			action.call()
	)
	controls.add_child(b)
	buttons.append(b)
	b.reset_size()
	return b

func _select(key: String) -> void:
	area = key
	var local := area != ""
	city.visible = main.showing_besiktas_map and not local
	main.map_overlay.visible = city.visible
	street.visible = local
	city.street_courier = sude if local else null
	cam.map_zoom_limit = 2.0
	facade.hide()
	backdrop.texture = null
	extra.texture = null
	boss.texture = null
	_clear_tiles()
	for button in buttons:
		if button==cafe: continue
		button.hide()
		button.queue_free()
	buttons.clear()
	options.clear()
	pins.clear()
	if not main.showing_besiktas_map:
		return
	cafe.visible = area in ["","barbaros"]
	cafe.icon = preload("res://assets/map/adeks_logo.png") if local else null
	cafe.text = "59/A   •   Gir" if local else "Barbaros Bulvarı"
	if not local:
		return
	var spec: Dictionary = areas[area]
	backdrop.texture = load("res://assets/map/" + spec.texture)
	backdrop.scale = main.tex_besiktas.get_size() / backdrop.texture.get_size()
	if area=="barbaros":
		facade.position = -backdrop.texture.get_size()*0.5
		facade.scale = Vector2.ONE*backdrop.texture.get_width()/850.0
		facade.show()
	cam.map_zoom_limit = backdrop.texture.get_width() / size.x
	_button("< Harita",visit.bind(""))
	var unlocked := GameState.is_district_unlocked(spec.district)
	var title := str(spec.title) if unlocked else str(spec.title) + " • Kilitli"
	if area=="barbaros":
		_button(spec.title,cam.reset_to_cover,&"ActiveTabButton")
		buttons.append(cafe)
	else:
		_button(title,EventBus.district_selected.emit.bind(spec.district),&"ActiveTabButton")
	for link in spec.links:
		var name_tr: String = FUTURE[link] + " • Yakında" if FUTURE.has(link) else areas[link].title
		options.append(_button(name_tr + " >",visit.bind(link)))
	for id in GameState.story.catalog():
		var shop: Dictionary = GameState.story.shops[id]
		if shop.area == area:
			var b := _button(shop.shop,EventBus.story_requested.emit.bind(id),&"ActiveTabButton" if GameState.story.can_trade(id) else &"WoodButton")
			pins[id] = b
	if area == "meydan_iskele":
		extra.texture = city.TEX_VAPUR
		extra.scale = Vector2.ONE * 206.0 / extra.texture.get_width()
	if area == "fulya_hal":
		extra.texture = city.rifki_truck_sprite.texture
		extra.scale = Vector2.ONE * 164.0 / extra.texture.get_width()
		extra.flip_h = true
		if GameState.story.revealed():
			boss.texture = load("res://assets/map/muhittin.png")
			boss.scale = Vector2.ONE * 72.0 / boss.texture.get_height()
	for i in buttons.size():
		var prev := buttons[i-1].get_path()
		var next := buttons[(i+1)%buttons.size()].get_path()
		var b := buttons[i]
		b.focus_neighbor_left = prev
		b.focus_neighbor_top = prev
		b.focus_neighbor_right = next
		b.focus_neighbor_bottom = next

func _world(p: Vector2) -> Vector2:
	return (p / GRID - Vector2.ONE * 0.5) * size

func _road(key: String, t: float) -> Vector2:
	var points: Array = areas[key].road
	var i := clampi(floori(t),0,points.size()-2)
	var a := Vector2(points[i][0],points[i][1])
	var b := Vector2(points[i+1][0],points[i+1][1])
	return _world(a.lerp(b,t-i))

func _cross_edge_sample(near_id: int, frac: float) -> Dictionary:
	var key: String = node_area[near_id]
	var curve: Curve2D = roads[key]
	var baked_len: float = curve.get_baked_length()
	var t0: float = road_points[near_id]
	var go_end: bool = t0 >= baked_len * 0.5
	var edge_t: float = baked_len if go_end else 0.0
	var travel: float = minf(160.0, absf(edge_t - t0))
	var step_dist: float = frac * 160.0
	if step_dist <= travel:
		var t_pos: float = t0 + (step_dist if go_end else -step_dist)
		return {"key": key, "t": clampf(t_pos, 0.0, baked_len), "offset": Vector2.ZERO}
	var edge_pt: Vector2 = curve.sample_baked(edge_t)
	var back_t: float = maxf(0.0, edge_t - 24.0) if go_end else minf(baked_len, edge_t + 24.0)
	var out_dir: Vector2 = (edge_pt - curve.sample_baked(back_t)).normalized()
	if out_dir.length_squared() < 0.01:
		out_dir = Vector2.RIGHT if go_end else Vector2.LEFT
	return {"key": key, "t": edge_t, "offset": out_dir * (step_dist - travel)}

# Follow actual graph edges, including intermediate bends, without jumping across buildings.
func _project(pos: Vector2, path, idx: int, idle: int) -> Dictionary:
	if path.is_empty() or idx <= 0 or idx >= path.size():
		return {"key":node_area[idle],"t":road_points[idle],"offset":Vector2.ZERO}
	var left := idx-1
	var right := idx
	var walked := pos.distance_to(path[left])
	var remaining := pos.distance_to(path[right])
	while left > 0 and city._node_positions.find_key(path[left]) == null:
		walked += path[left].distance_to(path[left-1])
		left -= 1
	while right < path.size()-1 and city._node_positions.find_key(path[right]) == null:
		remaining += path[right].distance_to(path[right+1])
		right += 1
	var a = city._node_positions.find_key(path[left])
	var b = city._node_positions.find_key(path[right])
	if a == null or b == null:
		return {"key":node_area[idle],"t":road_points[idle],"offset":Vector2.ZERO}
	var f := walked / maxf(0.001, walked + remaining)
	if node_area[a] != node_area[b]:
		if f < 0.5:
			return _cross_edge_sample(int(a), f * 2.0)
		return _cross_edge_sample(int(b), (1.0 - f) * 2.0)
	return {"key":node_area[a],"t":lerpf(road_points[a],road_points[b],f),"offset":Vector2.ZERO}

func _sude_location() -> Dictionary:
	return _project(city.courier_root.position,city._courier_path,city._courier_idx,city._courier_node_id)

func _hud_top_y() -> float:
	var top: float = main.hud.top_bar.get_global_rect().end.y + 8.0
	var gp: Control = main.hud.get_node_or_null("OnboardingGuide/GoalPill")
	if is_instance_valid(gp) and gp.is_visible_in_tree() and gp.size.y > 4.0:
		top = maxf(top, gp.get_global_rect().end.y + 8.0)
	return top

func track_sude() -> void:
	city.courier_root.visible = true
	var loc := _sude_location()
	_select(loc.key)
	street.visible = true
	sude.visible = true
	_sync_actors()
	cam.follow_actor(sude)

func _sync_actors() -> void:
	if area == "":
		return
	if cam._follow_target == sude and not city.courier_root.visible:
		cam.reset_to_cover()
	var loc := _sude_location()
	var changed: bool = cam._follow_target == sude and city.courier_root.visible and area != loc.key
	if changed:
		_select(loc.key)
		cam.zoom = Vector2.ONE * maxf(cam._compute_min_cover_zoom(),minf(1.2,cam.map_zoom_limit))
	sude.visible = city.courier_root.visible and loc.key == area
	mehmet.hide()
	if city.mehmet.visible:
		var stop := _project(city.mehmet.position,city.helper_path,city.helper_idx,city.helper_start)
		if stop.key == area:
			mehmet.show()
			mehmet.position = roads[area].sample_baked(stop.t) + stop.get("offset", Vector2.ZERO) + Vector2(0,16)
			var worker: Sprite2D = mehmet.get_node("SalesHelper")
			worker.flip_h = city.helper.flip_h
			worker.position = city.helper.position
	if sude.visible:
		var dest: Vector2 = roads[area].sample_baked(loc.t) + loc.get("offset", Vector2.ZERO)
		var image: Sprite2D = sude.get_node("CourierSprite")
		if absf(dest.x-sude.position.x)>0.1:
			image.flip_h = dest.x < sude.position.x
		sude.position = dest
		if changed:
			cam.follow_actor(sude)
		image.position = city.courier_sprite.position
		var basket: Sprite2D = sude.get_node("BasketSprite")
		basket.visible = city.courier_basket.visible
		basket.position = Vector2(-14 if image.flip_h else 14,city.courier_basket.position.y)
	for rm in city._roamers:
		var actor: Node2D = actors[rm.id]
		actor.visible = rm.root.visible
		if not actor.visible:
			continue
		var place := _project(rm.root.position,rm.path,rm.idx,rm.node_id)
		actor.visible = place.key == area
		if actor.visible:
			var dest: Vector2 = roads[area].sample_baked(place.t) + place.get("offset", Vector2.ZERO)
			var sprite: Sprite2D = actor.get_child(1)
			if absf(dest.x - actor.position.x) > 0.1:
				sprite.flip_h = dest.x < actor.position.x
			sprite.position = rm.sprite.position
			actor.position = dest
	if area == "meydan_iskele":
		extra.position = _world(Vector2(264+170*pingpong(clock/19.0,1),241))
		extra.flip_h = fmod(clock,38.0)>19.0
	if area == "fulya_hal":
		extra.position = _road(area,3.4) - Vector2(0,extra.texture.get_height()*extra.scale.y*0.34)
		boss.position = _road(area,1.0+pingpong(clock/5,1.4)) - Vector2(0,34)

func _layout() -> void:
	var vp := get_viewport().get_visible_rect().size
	var xf := get_viewport().get_canvas_transform()
	var used: Array[Rect2] = []
	if resume.visible: used.append(resume.get_rect())
	if cafe.visible: used.append(cafe.get_rect())
	if main.hud.map_float_btn.is_visible_in_tree(): used.append(main.hud.map_float_btn.get_global_rect())
	var gp: Control = main.hud.get_node_or_null("OnboardingGuide/GoalPill")
	if is_instance_valid(gp) and gp.is_visible_in_tree() and gp.size.y > 4.0:
		used.append(gp.get_global_rect())
	var x := 12.0
	var side := PlatformService.touch_minimum()
	for b in buttons:
		if b.custom_minimum_size.y!=side:
			b.custom_minimum_size.y=side
			b.reset_size()
	var top: float = _hud_top_y()
	for b in buttons.slice(0,2):
		b.position = Vector2(x,top)
		x += b.size.x + 6
		used.append(b.get_rect())
	var y := top+buttons[0].size.y+6
	for b in options:
		b.position = Vector2(12,y)
		y += b.size.y+5
		b.visible = cam._follow_target != sude
		if b.visible:
			used.append(b.get_rect())
	if mehmet.visible:
		used.append(Rect2(xf * mehmet.position - Vector2(36,70),Vector2(72,84)))
	if sude.visible:
		used.append(Rect2(xf * sude.position - Vector2(42,86),Vector2(84,96)))
	for id in pins:
		var b: Button = pins[id]
		var p: Vector2 = xf * roads[area].sample_baked(road_points[id])
		b.visible = false
		for dy in [-106,18,-164]:
			b.position = (p+Vector2(-b.size.x/2,dy)).round()
			if not Rect2(6,66,vp.x-12,vp.y-164).encloses(b.get_rect()):
				continue
			if used.any(func(rect): return rect.grow(5).intersects(b.get_rect())):
				continue
			b.show()
			used.append(b.get_rect())
			break
	city.sync_delivery_ui(sude,used)

func _place_boulevard(vp: Vector2, top: float) -> void:
	var occupied: Array[Rect2] = []
	var home: Button = city._district_pins.get("ihlamurdere")
	if is_instance_valid(home) and home.visible:
		home.focus_neighbor_bottom = cafe.get_path()
		cafe.focus_neighbor_top = home.get_path()
		cafe.focus_neighbor_bottom = home.get_path()
	for pin in city._district_pins.values()+[city._home_pin_btn,city._can_home_pin_btn]:
		if is_instance_valid(pin) and pin.visible: occupied.append(pin.get_global_rect().grow(6))
	for merchant in city._merchant_btns:
		if is_instance_valid(merchant.btn) and merchant.btn.visible: occupied.append(merchant.btn.get_global_rect().grow(6))
	var anchor := get_viewport().get_canvas_transform() * _world(Vector2(238,86))
	var x := clampf(anchor.x-cafe.size.x*0.5,12,vp.x-cafe.size.x-12)
	for i in 10:
		var offset := ceili(i/2.0)*(1 if i%2 else -1)*(cafe.size.y+6)
		cafe.position=Vector2(x,clampf(anchor.y+offset,top,vp.y-210-cafe.size.y)).round()
		if not occupied.any(func(rect): return rect.intersects(cafe.get_rect())): break

func _process(delta: float) -> void:
	if not pending.is_empty():
		_finish_tiles()
	if not ui.visible:
		set_process(not pending.is_empty())
		return
	resume.visible = not main.hud.has_active_modal() and not GameState.partner_is_inside("sude") and cam._follow_target != sude
	cafe.visible = area in ["","barbaros"] and not main.hud.has_active_modal() and cam._follow_target!=sude
	var vp := get_viewport().get_visible_rect().size
	var top: float = _hud_top_y()
	resume.custom_minimum_size.y = PlatformService.touch_minimum()
	resume.reset_size()
	if cafe.visible:
		cafe.custom_minimum_size.y = PlatformService.touch_minimum()
		cafe.reset_size()
		if area=="":
			_place_boulevard(vp,top)
		if area=="barbaros":
			var door: Array = areas.barbaros.adeks_door
			var p := get_viewport().get_canvas_transform() * _world(Vector2(door[0],door[1]))
			cafe.position.x = clampf(p.x-cafe.size.x*0.5,12,vp.x-cafe.size.x-12)
			cafe.position.y = clampf(p.y+12,top+4*(PlatformService.touch_minimum()+6),vp.y-cafe.size.y-112)
			cafe.position = cafe.position.round()
	resume.position = Vector2(vp.x-resume.size.x-12,top+PlatformService.touch_minimum()+8)
	if area == "":
		_update_tiles()
		return
	if GameState.simulation_active and not GameState.lesson_paused and not GameState.adeks.visiting:
		clock += delta if GameState.game_speed > 0 else 0.0
	_sync_actors()
	_layout()
