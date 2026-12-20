extends Control
## Positions are world-space floor contacts. Only the controls live in the UI layer.
const Layout := preload("res://scripts/EquipmentLayout.gd")
var main
var machine := ""
var slot := -1
var picking := false
var widgets := {}
var choices := {}
var tray := PanelContainer.new()
var row := HBoxContainer.new()
var detail := Label.new()
var title := Label.new()
static var art := {}

func setup(game) -> void:
	main = game
	theme = main.map_overlay.theme
	texture_filter = TEXTURE_FILTER_NEAREST
	mouse_filter = MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	add_child(tray)
	var box := VBoxContainer.new()
	tray.add_child(box)
	for heading in [title,detail]:
		heading.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		heading.theme_type_variation = &"WoodTitleLabel"
		box.add_child(heading)
	box.add_child(row)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	tray.hide()
	EventBus.placement_requested.connect(begin)
	EventBus.placement_changed.connect(refresh)
	EventBus.facility_upgraded.connect(func(_lv): refresh())
	EventBus.progression_changed.connect(refresh)
	EventBus.world_view_toggled.connect(func(_show): cancel())
	EventBus.room_changed.connect(func(_room): cancel())
	refresh()

static func icon_for(id: String) -> Texture2D:
	if art.has(id): return art[id]
	var path := "res://assets/equipment/%s.png" % id
	if ResourceLoader.exists(path):
		art[id] = load(path)
		return art[id]
	var room: String = GameData.equipment_by_id[id].room_id
	var base: Color = {"compost_room":Color("bf6933"),"fruiting_room":Color("588773"),"incubation_room":Color("b18a49"),"packing_cold_room":Color("5e87a4"),"spawn_lab_room":Color("76ada8")}[room]
	var ink := Color("321e1a")
	var brass := Color("ffd580")
	var glass := Color("93ece0")
	var pic := Image.create(24,28,false,Image.FORMAT_RGBA8)
	for y in 5:
		var w := 10-absi(y-2)*2
		pic.fill_rect(Rect2i(12-w,23+y,w*2,1),Color(0.08,0.04,0.01,0.44))
	var tank := "barrel" in id or "drum" in id or "mixer" in id or "cooker" in id or "stirrer" in id or "reactor" in id or "humidifier" in id
	var top := 6 if tank else 3
	for x in range(2,22):
		var dy := roundi(absf(x-13)*0.34)
		var bottom := 25-dy
		pic.fill_rect(Rect2i(x,top+dy,1,bottom-top-dy+1),ink)
		if x==2 or x==21: continue
		pic.fill_rect(Rect2i(x,top+dy+1,1,7-2*dy),base.lightened(0.42))
		pic.fill_rect(Rect2i(x,top+9-dy,1,bottom-top-9+dy),base.darkened(0.32) if x>=14 else base)
		pic.set_pixel(x,bottom-2,base.darkened(0.48))
		pic.set_pixel(x,top+9-dy,brass)
	if tank:
		pic.fill_rect(Rect2i(9,3,6,7),ink)
		pic.fill_rect(Rect2i(10,4,4,5),base)
		pic.fill_rect(Rect2i(10,4,3,1),brass)
		pic.fill_rect(Rect2i(5,13,2,7),base.lightened(0.44))
		pic.fill_rect(Rect2i(9,16,4,4),ink)
		pic.fill_rect(Rect2i(10,17,2,2),brass)
	else:
		pic.fill_rect(Rect2i(5,12,8,8),ink)
		for y in range(13,20,2):
			pic.fill_rect(Rect2i(6,y,6,1),glass if room in ["spawn_lab_room","packing_cold_room"] else base)
		if "fan" in id or "filter" in id:
			for i in 6:
				pic.set_pixel(6+i,13+i,brass)
				pic.set_pixel(6+i,18-i,brass)
	pic.fill_rect(Rect2i(15,13,5,6),ink)
	pic.fill_rect(Rect2i(16,14,3,2),glass)
	pic.set_pixel(16,17,brass)
	art[id] = ImageTexture.create_from_image(pic)
	return art[id]

func _clear(container: Node) -> void:
	for child in container.get_children():
		container.remove_child(child)
		child.queue_free()

func _button(parent: Control, caption: String, cb: Callable, primary := false) -> Button:
	var button := Button.new()
	button.text = caption
	button.theme_type_variation = &"GreenButton" if primary else &"WoodButton"
	button.custom_minimum_size = Vector2(48,48)
	button.pressed.connect(cb)
	parent.add_child(button)
	return button

func refresh() -> void:
	for b in widgets:
		remove_child(b)
		b.queue_free()
	widgets.clear()
	choices.clear()
	_clear(row)
	for id in GameState.machine_placements:
		var place: Dictionary = GameState.machine_placements[id]
		if place.room != GameState.active_room: continue
		_sprite(id, Layout.position(place.room,place.slot),false)
	tray.visible = machine != ""
	if machine == "": return
	var eq: Dictionary = GameData.equipment_by_id[machine]
	title.text = eq.ui.name
	detail.text = GameState.equipment_help(machine)
	detail.visible = not picking
	var focus: Array[Button] = []
	if picking:
		var prev_slot := int(GameState.machine_placements.get(machine,{}).get("slot",-1))
		if slot < 0:
			slot = _first_available_slot(machine)
		if slot < 0:
			title.text = "Parlayan bir yer seç"
			detail.visible = false
		else:
			title.text = "%s • Önizleme" % eq.ui.name
			detail.visible = false
			_sprite(machine,Layout.position(eq.room_id,slot),true)
			focus.append(_button(row,"Kur",confirm,true))
		for index in Layout.available(machine,GameState.machine_placements):
			if index == prev_slot: continue
			var b := _button(self,"+" if index!=slot else "•",_pick.bind(index),index==slot)
			choices[index] = b
			widgets[b] = Layout.position(eq.room_id,index)
			focus.append(b)
	else:
		focus.append(_button(row,"Taşı",_move,true))
		focus.append(_button(row,"Depoya al",_store))
	focus.append(_button(row,"İptal" if picking else "Kapat",cancel))
	move_child(tray,-1)
	for i in focus.size():
		var b := focus[i]
		b.focus_neighbor_left = focus[i-1].get_path()
		b.focus_neighbor_top = b.focus_neighbor_left
		b.focus_neighbor_right = focus[(i+1)%focus.size()].get_path()
		b.focus_neighbor_bottom = b.focus_neighbor_right
	if InputHelper.is_gamepad(): focus[0].grab_focus.call_deferred()

func _sprite(id: String, pos: Vector2, preview: bool) -> void:
	var b := _button(self,"",begin.bind(id))
	for style in ["normal","hover","pressed","disabled","focus"]:
		b.add_theme_stylebox_override(style,StyleBoxEmpty.new())
	b.disabled = machine!=""
	if b.disabled: b.mouse_filter = MOUSE_FILTER_IGNORE
	b.tooltip_text = GameData.equipment_by_id[id].ui.name
	var icon := TextureRect.new()
	icon.texture = icon_for(id)
	icon.texture_filter = TEXTURE_FILTER_NEAREST
	icon.mouse_filter = MOUSE_FILTER_IGNORE
	icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon.modulate.a = 0.72 if preview else 1.0
	b.add_child(icon)
	widgets[b] = pos

func _first_available_slot(eq_id: String) -> int:
	var prev_slot := int(GameState.machine_placements.get(eq_id,{}).get("slot",-1))
	for index in Layout.available(eq_id,GameState.machine_placements):
		if index != prev_slot:
			return index
	return -1

func begin(id: String) -> void:
	if not GameState.owned_equipment.get(id,false) or id in Layout.PASSIVE or main.hud.crisis_modal.visible: return
	main.hud.close_all_modals()
	main.hud.toast_banner.hide()
	if main.showing_besiktas_map: EventBus.world_view_toggled.emit(false)
	var room: String = GameData.equipment_by_id[id].room_id
	if not GameState.set_active_room(room): return
	machine = id
	picking = not GameState.machine_placements.has(id)
	slot = _first_available_slot(id) if picking else -1
	main.actors_ysort.hide()
	main.workers_layer.hide()
	main.cam.reset_to_cover(main.floor_focus(room))
	main.cam._apply_zoom(1.12)
	main.cam.position = main.floor_focus(room)
	main.cam.clamp_now()
	main.cam.reset_smoothing()
	refresh()
	main.hud.lessons.start("install" if picking else "manage",tray)

func _pick(index: int) -> void:
	slot = index
	refresh()

func _move() -> void:
	picking = true
	slot = _first_available_slot(machine)
	main.hud.lessons.complete("manage")
	refresh()
	main.hud.lessons.start("move",tray)

func _store() -> void:
	if GameState.store_machine(machine):
		main.hud.lessons.complete("manage")
		cancel()

func confirm() -> void:
	if machine=="" or slot<0: return
	if GameState.place_machine_in_room(machine,GameData.equipment_by_id[machine].room_id,slot):
		cancel()
		EventBus.toast_requested.emit("Makine kuruldu.","success")

func cancel() -> void:
	if machine == "": return
	if main.hud.lessons.panel == tray: main.hud.lessons.stop()
	machine = ""
	slot = -1
	picking = false
	if not main.showing_besiktas_map:
		main.actors_ysort.visible = not main._previewing_locked
		main.workers_layer.visible = not main._previewing_locked
	refresh()

func _unhandled_input(event: InputEvent) -> void:
	if machine != "" and (event.is_action_pressed("ui_cancel") or event.is_action_pressed("ui_close_modal")):
		cancel()
		get_viewport().set_input_as_handled()

func _process(_delta: float) -> void:
	if main.hud.has_active_modal(): cancel()
	visible = not main.hud.has_active_modal() and not main.showing_besiktas_map and not main._previewing_locked and GameState.facility_level>=2
	if not visible: return
	var xf := get_viewport().get_canvas_transform()
	for b in widgets:
		var p: Vector2 = xf * widgets[b]
		if b.get_child_count()>0:
			var icon: TextureRect = b.get_child(0)
			icon.size = (Vector2(54,63)*main.cam.zoom).round()
			icon.position = Vector2((48-icon.size.x)*0.5,48-icon.size.y).round()
			b.position = (p-Vector2(24,48)).round()
		else:
			var side := PlatformService.touch_minimum()
			b.size = Vector2(side,side)
			b.position = (p-b.size*0.5).round()
			b.modulate.a = 0.87+0.13*sin(Time.get_ticks_msec()*0.006)
	if tray.visible:
		tray.size = Vector2(minf(630,size.x-32),0)
		tray.position = Vector2(roundf((size.x-tray.size.x)/2),main.hud.top_bar.get_global_rect().end.y+4)
		if picking and choices.values().any(func(b): return tray.get_rect().intersects(b.get_rect())):
			tray.position.x=8 if main.floor_focus(GameState.active_room).x>=main.cam.position.x else size.x-tray.size.x-8
