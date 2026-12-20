extends PanelContainer

signal sell_requested
signal layout_changed
signal close_requested
signal seed_select_requested(rack_id: int, screen_pos: Vector2)

const ICON_EMPTY := preload("res://assets/ui/icons/icon_act_seed.png")
const ICON_HOME := preload("res://assets/ui/icons/icon_workshop_home.png")

const ZONES := [
	{"id": "all", "label": "Tümü", "start": 1, "end": 40},
	{"id": "production", "label": "Üretim", "start": 1, "end": 2},
	{"id": "container", "label": "Konteyner", "start": 3, "end": 4},
	{"id": "greenhouse", "label": "Sera", "start": 5, "end": 14},
	{"id": "biolab", "label": "Biyo Üs", "start": 15, "end": 40},
]

@onready var depot: Button = $VBox/Header/DepotBtn
@onready var summary_label: Label = $VBox/Header/SummaryLabel
@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var inoculate_all_btn: Button = $VBox/BatchRow/InoculateAllBtn
@onready var shock_all_btn: Button = $VBox/BatchRow/ShockAllBtn
@onready var harvest_all_btn: Button = $VBox/BatchRow/HarvestAllBtn
@onready var filter_row: HBoxContainer = $VBox/FilterRow
@onready var scroll: ScrollContainer = $VBox/Scroll
@onready var grid: GridContainer = $VBox/Scroll/Grid

var climate := Button.new()
var exit_btn := Button.new()
var _zone_filter: String = "all"
var _status_filter := -1
var _refresh_pending := false
var _icon_cache: Dictionary = {}

signal edit_rack_type(rack_id: int)

func _ready() -> void:
	TouchScrollHelper.attach(scroll)
	climate.text = "İklim"
	climate.theme_type_variation = &"WoodButton"
	climate.custom_minimum_size = Vector2(96,48)
	climate.pressed.connect(EventBus.climate_controls_requested.emit)
	$VBox/Header.add_child(climate)
	$VBox/Header.move_child(climate,2)
	exit_btn.name = "ExitGuidanceBtn"
	exit_btn.text = "Atölyeye Dön"
	exit_btn.icon = ICON_HOME
	exit_btn.theme_type_variation = &"GreenButton"
	exit_btn.custom_minimum_size = Vector2(0, 48)
	exit_btn.visible = false
	exit_btn.pressed.connect(func(): close_requested.emit())
	$VBox.add_child(exit_btn)
	visibility_changed.connect(func():
		if not visible: _reset_exit_guidance())
	$VBox/Header/TitleLabel.pressed.connect(func():
		if _zone_filter == "depot": EventBus.lesson_action.emit("depot")
		open_with_filter("all")
		EventBus.lesson_requested.emit("racks"))
	depot.pressed.connect(func():
		open_with_filter("depot")
		EventBus.lesson_requested.emit("depot")
	)
	EventBus.sude_tour_progress.connect(func(_i,_n,_tl,_shop):
		if visible and _zone_filter == "depot": _queue_refresh())
	EventBus.inventory_changed.connect(func():
		if visible and _zone_filter == "depot":
			_queue_refresh()
	)
	close_btn.pressed.connect(func(): close_requested.emit())
	inoculate_all_btn.pressed.connect(func(): seed_select_requested.emit(0,Vector2.ZERO))
	shock_all_btn.pressed.connect(func():
		if GameState.has_method("batch_shock_all_ready"):
			GameState.call("batch_shock_all_ready")
		refresh()
	)
	harvest_all_btn.pressed.connect(func():
		if GameState.has_method("batch_harvest_all_ready"):
			GameState.call("batch_harvest_all_ready")
		refresh()
	)
	if EventBus.has_signal("rack_state_updated"):
		EventBus.rack_state_updated.connect(func(_rid): if visible and _zone_filter != "depot": _queue_refresh())
	if EventBus.has_signal("rack_harvested"):
		EventBus.rack_harvested.connect(func(_rid, _mid, _kg): if visible and _zone_filter != "depot": _queue_refresh())
	if EventBus.has_signal("facility_upgraded"):
		EventBus.facility_upgraded.connect(func(_lv): if visible and _zone_filter != "depot": _queue_refresh())

func _queue_refresh() -> void:
	if _refresh_pending:
		return
	_refresh_pending = true
	call_deferred("_flush_refresh")

func _flush_refresh() -> void:
	if _refresh_pending and visible:
		# Do not replace a button between touch-down and release.
		if Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) or grid.find_children("*","Button",true,false).any(func(b): return b.is_pressed()):
			get_tree().process_frame.connect(_flush_refresh,CONNECT_ONE_SHOT)
			return
		refresh()
	_refresh_pending = false

func _reset_exit_guidance() -> void:
	exit_btn.visible = false
	close_btn.theme_type_variation = &"WoodButton"
	close_btn.tooltip_text = "Kapat (Esc)"

func show_exit_cta(label_text := "Atölyeye Dön") -> void:
	exit_btn.text = label_text
	exit_btn.visible = true
	close_btn.theme_type_variation = &"GreenButton"
	close_btn.tooltip_text = "Kapat ve Devam Et (Esc)"
	layout_changed.emit()

func apply_responsive(vp_size: Vector2) -> void:
	if is_instance_valid(grid):
		grid.columns = 1 if vp_size.x < 760.0 else 2
	var header := $VBox/Header as HBoxContainer
	var narrow := vp_size.x < 560.0
	var min_t := float(PlatformService.touch_minimum())
	header.add_theme_constant_override("separation", 4 if narrow else 8)
	$VBox/Header/TitleLabel.custom_minimum_size = Vector2(maxf(min_t, 88.0 if narrow else 104.0), min_t)
	depot.custom_minimum_size = Vector2(maxf(min_t, 76.0 if narrow else 104.0), min_t)
	climate.custom_minimum_size = Vector2(maxf(min_t, 76.0 if narrow else 96.0), min_t)
	close_btn.custom_minimum_size = Vector2(maxf(min_t, 92.0), min_t)
	summary_label.visible = (not narrow) and (not climate.visible or vp_size.x >= 760.0)

func open_with_filter(zone_id: String = "all") -> void:
	scroll.scroll_vertical = 0
	_zone_filter = zone_id if zone_id != "" else "all"
	_status_filter = -1
	_reset_exit_guidance()
	apply_responsive(get_viewport_rect().size)
	refresh()

func refresh() -> void:
	_refresh_pending = false
	depot.visible = GameState.progression.allows("depot")
	if not depot.visible and _zone_filter == "depot": _zone_filter = "all"
	var storage := _zone_filter == "depot"
	climate.visible = not storage and (GameState.first_harvest_done or GameState.progression.flags.has("opened") or GameState.racks.any(func(r): return r.fruiting_opened))
	summary_label.visible = not climate.visible or get_viewport_rect().size.x >= 760
	$VBox/Header/TitleLabel.theme_type_variation = &"WoodButton" if storage else &"ActiveTabButton"
	depot.theme_type_variation = &"ActiveTabButton" if storage else &"WoodButton"
	filter_row.visible = not storage and GameState.get_active_rack_count() > 4
	$VBox/BatchRow.visible = not storage and GameState.progression.allows("batch")
	depot.focus_neighbor_bottom = NodePath()
	if storage:
		_show_stock()
		layout_changed.emit()
		return
	var active_count: int = GameState.get_active_rack_count() if GameState.has_method("get_active_rack_count") else GameState.racks.size()
	active_count = mini(active_count, GameState.racks.size())
	_rebuild_filters(active_count)

	var z_start := 1
	var z_end := active_count
	for z in ZONES:
		if String(z["id"]) == _zone_filter:
			z_start = int(z["start"])
			z_end = mini(int(z["end"]), active_count)
			break
	if z_start > active_count:
		_zone_filter = "all"
		z_start = 1
		z_end = active_count

	for c in grid.get_children():
		grid.remove_child(c)
		c.queue_free()

	var filled := 0
	var empty_cnt := 0
	var shock_cnt := 0
	var harvest_cnt := 0
	for i in range(active_count):
		var r: Dictionary = GameState.racks[i]
		var st_id := String(SimTranslator.get_rack_stage(r).get("id", "empty"))
		if st_id == "empty":
			empty_cnt += 1
		else:
			filled += 1
			if st_id == "ready_to_fruit":
				shock_cnt += 1
			elif st_id == "harvest_ready":
				harvest_cnt += 1

	summary_label.text = "%d / %d dolu" % [filled,active_count]
	var very_narrow := size.x < 460.0 or PlatformService.is_compact_width(get_viewport_rect().size)
	inoculate_all_btn.disabled = empty_cnt == 0
	var inoc_lbl := "Aşıla" if very_narrow else "Tümünü Aşıla"
	inoculate_all_btn.text = "%s (%d)" % [inoc_lbl, empty_cnt] if empty_cnt > 0 else inoc_lbl
	shock_all_btn.disabled = shock_cnt == 0
	var shock_lbl := "Şokla" if very_narrow else "Tümünü Şokla"
	shock_all_btn.text = "%s (%d)" % [shock_lbl, shock_cnt] if shock_cnt > 0 else shock_lbl
	harvest_all_btn.disabled = harvest_cnt == 0
	var harv_lbl := "Hasat Et" if very_narrow else "Tümünü Hasat Et"
	harvest_all_btn.text = "%s (%d)" % [harv_lbl, harvest_cnt] if harvest_cnt > 0 else harv_lbl

	var indices := range(z_start - 1, z_end)
	var priority := {"mold":0,"harvest_ready":1,"ready_to_fruit":2,"empty":4}
	var ranks := {}
	for idx in indices:
		ranks[idx] = priority.get(SimTranslator.get_rack_stage(GameState.racks[idx]).id,3)
	indices.sort_custom(func(a,b): return ranks[a] < ranks[b] or (ranks[a]==ranks[b] and a<b))
	if active_count > 4 and _zone_filter=="all":
		var shown := {}
		var state_titles := ["Karantina","Hasat","Şokla","Büyüyor","Boş"]
		for rank in state_titles.size():
			var group := indices.filter(func(i):return ranks[i]==rank)
			if group.is_empty(): continue
			var button := Button.new()
			button.text = "%s   •   %d" % [state_titles[rank],group.size()]
			button.custom_minimum_size.y = 48
			button.theme_type_variation = &"ActiveTabButton" if rank==_status_filter else &"WoodButton"
			button.pressed.connect(func():
				_status_filter = -1 if rank==_status_filter else rank
				refresh())
			grid.add_child(button)
		if _status_filter not in ranks.values(): _status_filter = -1
		for idx in indices:
			var rank: int = ranks[idx]
			if _status_filter>=0 and rank!=_status_filter: continue
			if _status_filter<0 and (rank==3 or shown.has(rank)): continue
			shown[rank] = true
			grid.add_child(_build_rack_card(idx+1,GameState.racks[idx]))
		if is_visible_in_tree(): EventBus.lesson_requested.emit("racks_refresh")
		layout_changed.emit()
		return
	for idx in indices:
		if idx < 0 or idx >= GameState.racks.size():
			continue
		grid.add_child(_build_rack_card(idx + 1, GameState.racks[idx]))
	if is_visible_in_tree():
		EventBus.lesson_requested.emit("racks_refresh")
	layout_changed.emit()

func _show_stock() -> void:
	for c in grid.get_children():
		grid.remove_child(c)
		c.queue_free()
	var total := 0.0
	var rows := GameState.storehouse.rows()
	var stock := GameState.supplies
	var capacity := stock.capacity()
	var used := stock.used()
	var info := VBoxContainer.new()
	info.size_flags_horizontal = SIZE_EXPAND_FILL
	grid.add_child(info)
	var capacity_label := Label.new()
	capacity_label.theme_type_variation = &"WoodTitleLabel"
	capacity_label.text = ("%.1f / %d kg   •   %%%d dolu" % [used,capacity,floori(100*used/capacity)]).replace(".",",")
	info.add_child(capacity_label)
	var meter := ProgressBar.new()
	meter.theme_type_variation = &"GreenProgressBar"
	meter.custom_minimum_size.y = 18
	meter.show_percentage = false
	meter.max_value = capacity
	meter.value = used
	info.add_child(meter)
	var remaining := Label.new()
	var shortage := GameState.harvest_space_needed()
	remaining.name = "RemainingSpace"
	remaining.theme_type_variation = &"WoodMutedLabel"
	remaining.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	remaining.text = ("%.1f kg boş" % maxf(0,capacity-used)).replace(".",",")
	if shortage > 0:
		remaining.text += ("   •   Hasat için %.1f kg daha yer aç" % shortage).replace(".",",")
	info.add_child(remaining)
	if used > 0 and GameState.progression.allows("market"):
		var sell := Button.new()
		sell.name = "OpenMarket"
		sell.theme_type_variation = &"GreenButton"
		sell.text = "Satış için pazara git"
		sell.custom_minimum_size.y = 48
		sell.pressed.connect(sell_requested.emit)
		info.add_child(sell)
		sell.focus_neighbor_top = depot.get_path()
		depot.focus_neighbor_bottom = sell.get_path()
	else:
		depot.focus_neighbor_bottom = NodePath()
	var expand := Button.new()
	var price := stock.expansion_cost()
	expand.theme_type_variation = &"WoodButton"
	expand.text = "Depoyu büyüt   •   +50 kg   •   %d TL" % price
	expand.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	expand.custom_minimum_size.y = 48
	expand.disabled = GameState.cash<price
	expand.pressed.connect(stock.expand.bind(price))
	info.add_child(expand)
	if info.has_node("OpenMarket"):
		info.get_node("OpenMarket").focus_neighbor_bottom = expand.get_path()
		expand.focus_neighbor_top = info.get_node("OpenMarket").get_path()
	var bags_title := Label.new()
	bags_title.theme_type_variation = &"WoodMutedLabel"
	bags_title.text = "Ekim poşetleri   •   Depoda yer kaplamaz"
	bags_title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	for mid in stock.bags:
		if GameState.available_bags(mid)==0: continue
		if not bags_title.get_parent(): info.add_child(bags_title)
		var line := Label.new()
		line.theme_type_variation = &"WoodTitleLabel"
		line.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		line.text = "%s   •   %d poşet" % [GameData.mushroom_by_id[mid].ui.name,GameState.available_bags(mid)]
		info.add_child(line)
	if not bags_title.get_parent(): bags_title.free()
	for row in rows:
		total += row.kg
		var panel := PanelContainer.new()
		panel.theme_type_variation = &"ParchmentCard"
		panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		grid.add_child(panel)
		var box := VBoxContainer.new()
		panel.add_child(box)
		var headline := HBoxContainer.new()
		box.add_child(headline)
		var icon := TextureRect.new()
		icon.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		icon.custom_minimum_size = Vector2(36,36)
		icon.texture = _get_mushroom_icon(row.id)
		headline.add_child(icon)
		var title := Label.new()
		title.theme_type_variation = &"InkBoldLabel"
		title.text = row.name + ("   •   %.1f kg" % row.kg).replace(".",",")
		title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		headline.add_child(title)
		for lot in row.lots:
			var left := GameState.storehouse.days_left(row.id,lot)
			var line := Label.new()
			var urgent: bool = row.safe == "" and left <= 1
			line.theme_type_variation = &"DangerLabel" if urgent else &"InkLabel"
			var note := "%d gün kaldı" % left
			if left == 0:
				note = "Bugün sat"
			elif left < 0:
				note = "Fire başladı"
			if row.safe != "":
				note = row.safe
			line.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			line.text = ("%.1f kg   •   " % lot.kg).replace(".",",") + ("Paketli   •   " if lot.get("packed",false) else "") + note
			box.add_child(line)
	if GameState.auto_destination() >= 0:
		var consignment := Label.new()
		consignment.theme_type_variation = &"WoodTitleLabel"
		consignment.text = ("Mehmet’te  •  %.1f kg" % GameState.mehmet_trip.kg).replace(".",",")
		grid.add_child(consignment)
	if not GameState.tour_cargo.is_empty():
		var kg := 0.0
		for qty in GameState.tour_cargo.values(): kg += float(qty)
		kg *= 1.0 - float(GameState.sude_tour_stops_done)/GameState.sude_tour_stops_total
		var cargo := Label.new()
		cargo.theme_type_variation = &"WoodTitleLabel"
		cargo.text = ("Sude’de  •  %.1f kg" % kg).replace(".",",")
		grid.add_child(cargo)
	elif rows.is_empty():
		var empty := Label.new()
		empty.theme_type_variation = &"WoodMutedLabel"
		empty.text = "Depo boş. Yeni hasatlar burada görünecek."
		empty.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		empty.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		grid.add_child(empty)
	summary_label.text = "%d tür" % rows.size() if get_viewport_rect().size.x < 760 else ("Hasat   •   %d tür   •   %.1f kg" % [rows.size(),total]).replace(".",",")

func _rebuild_filters(active_count: int) -> void:
	for c in filter_row.get_children():
		filter_row.remove_child(c)
		c.queue_free()
	for z in ZONES:
		var zid := String(z["id"])
		var zstart := int(z["start"])
		if (active_count <= 2 and zid != "all") or (zid != "all" and zstart > active_count):
			continue
		var btn := Button.new()
		btn.custom_minimum_size = Vector2(48, 48)
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn.text = String(z["label"])
		btn.theme_type_variation = &"ActiveTabButton" if zid == _zone_filter else &"WoodButton"
		btn.pressed.connect(func():
			_zone_filter = zid
			_status_filter = -1
			refresh()
		)
		filter_row.add_child(btn)

func _build_rack_card(rack_id: int, r: Dictionary) -> PanelContainer:
	var card := PanelContainer.new()
	card.set_meta("rack_id",rack_id)
	card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	card.theme_type_variation = &"ParchmentCard"

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 6)
	card.add_child(row)

	var mid := String(r.get("mushroom_id", ""))
	var st_info: Dictionary = SimTranslator.get_rack_stage(r)
	var st_id := String(st_info.get("id", "empty"))
	var prog := float(r.get("progress", 0.0))

	var ico := TextureRect.new()
	ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	ico.custom_minimum_size = Vector2(36, 36)
	ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	ico.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	ico.texture = _get_mushroom_icon(mid)
	row.add_child(ico)

	var info := VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info.add_theme_constant_override("separation", 1)

	var m_name := "Boş"
	if mid != "" and GameData.mushroom_by_id.has(mid):
		var m_def: Dictionary = GameData.mushroom_by_id[mid]
		m_name = String(m_def.get("ui", {}).get("name", m_def.get("name", mid)))

	var title_lbl := Label.new()
	title_lbl.theme_type_variation = &"InkBoldLabel"
	title_lbl.text = "Raf #%d • %s" % [rack_id, m_name]
	title_lbl.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	info.add_child(title_lbl)

	var stage_lbl := Label.new()
	match st_id:
		"empty":
			stage_lbl.text = "Ekime hazır"
			stage_lbl.theme_type_variation = &"InkMutedLabel"
		"mold":
			stage_lbl.text = st_info.name + " • Hasat kapalı"
			stage_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			stage_lbl.theme_type_variation = &"DangerLabel"
		"ready_to_fruit":
			stage_lbl.text = "Şoklamaya Hazır!"
			stage_lbl.theme_type_variation = &"SuccessLabel"
		"harvest_ready":
			stage_lbl.text = "HASAT HAZIR!"
			stage_lbl.theme_type_variation = &"SuccessLabel"
		"fruiting", "fruiting_pin", "fruiting_cap":
			stage_lbl.text = "Büyüyor %%%d" % int(round(prog))
			stage_lbl.theme_type_variation = &"InkLabel"
		_:
			stage_lbl.text = "Kuluçka %%%d" % int(round(prog))
			stage_lbl.theme_type_variation = &"InkLabel"
	info.add_child(stage_lbl)

	var bar := ProgressBar.new()
	bar.custom_minimum_size = Vector2(0, 8)
	bar.max_value = 100.0
	bar.show_percentage = false
	bar.value = 0.0 if st_id == "empty" else clampf(prog, 0.0, 100.0)
	bar.visible = st_id != "mold"
	info.add_child(bar)
	if GameState.progression.allows("automation"):
		var plan := Button.new()
		plan.name = "RackPlan"
		plan.custom_minimum_size = Vector2(120,48)
		plan.theme_type_variation = &"WoodButton"
		plan.clip_text = true
		var target := GameState.get_rack_auto_seed(rack_id)
		plan.text = "Oto tür  •  " + str(GameData.mushroom_by_id[target].ui.name)
		plan.pressed.connect(edit_rack_type.emit.bind(rack_id))
		info.add_child(plan)
	row.add_child(info)

	var act_btn := Button.new()
	card.set_meta("guide_action",act_btn)
	act_btn.custom_minimum_size = Vector2(104, 48)
	act_btn.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	match st_id:
		"empty":
			act_btn.text = "Aşıla"
			act_btn.theme_type_variation = &"WoodButton"
			act_btn.pressed.connect(func():
				GameState.progression.practiced("seed")
				seed_select_requested.emit(rack_id, act_btn.get_global_rect().get_center())
			)
		"ready_to_fruit":
			act_btn.text = "Şokla (Çiz)"
			act_btn.theme_type_variation = &"GreenButton"
			act_btn.pressed.connect(func():
				GameState.open_rack_for_fruiting(rack_id, true)
				if GameState.racks[rack_id-1].fruiting_opened: GameState.progression.practiced("racks")
				refresh()
			)
		"harvest_ready":
			act_btn.text = "Hasat Et"
			act_btn.theme_type_variation = &"GreenButton"
			act_btn.pressed.connect(func():
				GameState.harvest_rack(rack_id, true)
				if GameState.racks[rack_id-1].mushroom_id == "":
					GameState.progression.practiced("harvest")
					if not GameState.guide_dismissed and GameState.guide_step == 5 and GameState.first_harvest_done:
						show_exit_cta("Atölyeye Dön")
				refresh()
			)
		"mold":
			act_btn.text = "Karantina"
			act_btn.theme_type_variation = &"WoodButton"
			act_btn.pressed.connect(func():
				GameState.quarantine_rack(rack_id)
				refresh()
			)
		_:
			act_btn.text = "%%%d" % int(round(prog))
			act_btn.disabled = true
			act_btn.theme_type_variation = &"WoodButton"
	row.add_child(act_btn)
	return card

func _get_mushroom_icon(mid: String) -> Texture2D:
	if mid == "":
		return ICON_EMPTY
	if _icon_cache.has(mid):
		return _icon_cache[mid]
	var path := GameData.mushroom_icon_path(mid)
	if ResourceLoader.exists(path):
		var tex := load(path) as Texture2D
		if tex != null:
			_icon_cache[mid] = tex
			return tex
	return ICON_EMPTY
