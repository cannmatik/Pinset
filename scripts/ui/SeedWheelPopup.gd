extends PanelContainer


@onready var title_label: Label = $VBox/Header/Title
@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var prev_sub_btn: Button = $VBox/SubBar/HBox/PrevSubBtn
@onready var sub_icon: TextureRect = $VBox/SubBar/HBox/SubIcon
@onready var sub_label: Label = $VBox/SubBar/HBox/SubLabel
@onready var next_sub_btn: Button = $VBox/SubBar/HBox/NextSubBtn
@onready var wheel_grid: GridContainer = $VBox/Species/WheelGrid

var _rack_id: int = 1
var _species: Array[String] = []
var _selected := 0
@onready var previous: Button = $VBox/Species/Previous
@onready var following: Button = $VBox/Species/Next

var mentor_active := false
var sow_action: Button
var bulk := false
var listing := false
var base := ""
var toggle := Button.new()
var cards := []
var list_scroll := ScrollContainer.new()

func _ready() -> void:
	visibility_changed.connect(func():
		if not visible: _stop_mentor())
	previous.pressed.connect(_cycle_type.bind(-1))
	following.pressed.connect(_cycle_type.bind(1))
	get_viewport().size_changed.connect(_resize)
	minimum_size_changed.connect(_fit)
	close_btn.pressed.connect(close_popup)
	prev_sub_btn.pressed.connect(_cycle_substrate.bind(-1))
	next_sub_btn.pressed.connect(_cycle_substrate.bind(1))
	title_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	$VBox/Header.add_child(toggle)
	$VBox/Header.move_child(toggle,1)
	toggle.pressed.connect(_toggle_list)
	toggle.theme_type_variation = &"WoodButton"
	toggle.custom_minimum_size = Vector2(92,48)
	list_scroll.size_flags_horizontal = SIZE_EXPAND_FILL
	list_scroll.size_flags_vertical = SIZE_EXPAND_FILL
	$VBox/Species.add_child(list_scroll)
	$VBox/Species.move_child(list_scroll,1)
	wheel_grid.reparent(list_scroll,false)
	TouchScrollHelper.attach(list_scroll)

func open_for_rack(rack_id: int, _center_pos: Vector2) -> void:
	_rack_id = rack_id
	bulk = rack_id==0
	_species.clear()
	var locked := []
	for m in GameData.mushrooms_db.list:
		if GameState.is_mushroom_unlocked(m.id): _species.append(m.id)
		else: locked.append(m.id)
	cards = _species.duplicate()
	cards.append_array(locked)
	_selected = maxi(0,_species.find(GameState.selected_seed))
	if GameState.ledger.move_bags>0 and GameState.cash<GameState.get_bag_cost_tl() and GameState.available_bags(_species[_selected])==0: _selected = _species.find("oyster")
	_prepare(_species[_selected])
	listing = false
	show()
	_rebuild_grid()

func _resize() -> void:
	if visible: _rebuild_grid()

func _fit() -> void:
	if not visible or not is_node_ready(): return
	var vp := get_viewport_rect().size
	var width := minf(940 if listing and vp.x>=940 else 580,vp.x-32)
	# Measure after the label has its final width. Never retain a tall first wrap.
	size.x = width
	size.y = get_combined_minimum_size().y
	position = ((vp-size)*0.5).round()

func _stop_mentor() -> void:
	if AudioManager._current_voice in ["raisa_oyster","raisa_pink_yellow_oyster","raisa_king_oyster"]:
		AudioManager.stop_voice()

func _prepare(mid: String) -> void:
	_stop_mentor()
	mentor_active = not bulk and GameState.supplies.mentor_available(mid,false) and GameState.available_bags(mid)==0
	base = GameState.supplies.mentor_base(mid) if mentor_active else GameState.base_for(mid)

func _cycle_type(step: int) -> void:
	_choose(_species[posmod(_selected+step,_species.size())])

func _choose(mid: String) -> void:
	if not _species.has(mid): return
	_selected = _species.find(mid)
	_prepare(mid)
	listing = false
	_rebuild_grid()

func _toggle_list() -> void:
	_stop_mentor()
	listing = not listing
	_rebuild_grid()

func close_popup() -> void:
	hide()

func _cycle_substrate(step: int) -> void:
	mentor_active = false
	_stop_mentor()
	var ids := GameState.supplies.MATERIALS.keys().filter(func(id):return GameState.base_allowed(_species[_selected],id))
	base = ids[posmod(ids.find(base)+step,ids.size())]
	_rebuild_grid()

func _benefit(mid: String) -> String:
	for ct in GameData.besiktas_db.b2b_contracts:
		if ct.mushroom==mid:
			return "Kontrat   •   "+ct.client
	for shop in GameState.story.catalog().values():
		if shop.favorite==mid: return "Müşteri   •   "+shop.shop
	var m: Dictionary = GameData.mushroom_by_id[mid]
	return "Pazar satışı   •   %d TL/kg" % int(m.sim.get("hal_gross_tl",0))

func _note(box: Control, text: String, style := &"InkLabel") -> Label:
	var l := Label.new()
	l.theme_type_variation = style
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.text = text
	box.add_child(l)
	return l

func _confirm(quote: Dictionary) -> void:
	if GameState.confirm_sowing(quote,_rack_id):
		if quote.mid in GameState.supplies.INTRO_TYPES:
			GameState.progression.lessons["bag_"+quote.mid] = true
			GameState.save_game()
		close_popup()
	else:
		_rebuild_grid()
		EventBus.toast_requested.emit("Stok veya raf değişti. Yeni tutarı kontrol et.","info")

func _fmt_tl(val: int) -> String:
	var s := str(abs(val))
	var out := ""
	var cnt := 0
	for i in range(s.length() - 1, -1, -1):
		if cnt > 0 and cnt % 3 == 0:
			out = "." + out
		out = s[i] + out
		cnt += 1
	return (("-" + out) if val < 0 else out) + " TL"

func _rebuild_grid() -> void:
	sow_action = null
	for c in wheel_grid.get_children():
		wheel_grid.remove_child(c)
		c.queue_free()
	var mid := _species[_selected]
	var quote := GameState.sow_quote(mid,_rack_id,base)
	toggle.text = "Karta dön" if listing else "Liste"
	list_scroll.scroll_vertical = 0
	TouchScrollHelper.attach(list_scroll).set_enabled(listing)
	list_scroll.custom_minimum_size.y = minf(600,get_viewport_rect().size.y-170) if listing else 0
	previous.visible = not listing and _species.size()>1
	following.visible = previous.visible
	title_label.text = "Mantar listesi" if listing else ("Toplu ekim" if bulk else "Raf %d   •   Ekim" % _rack_id)
	$VBox/SubBar.visible = not listing and GameState.facility_level>=2 and not quote.is_empty() and quote.free<quote.ids.size()
	if $VBox/SubBar.visible:
		sub_label.text = "Kompost   •   "+GameState.supplies.MATERIALS[base]
		var path := "res://assets/ui/substrates/"+base+".png"
		sub_icon.texture = load(path) if ResourceLoader.exists(path) else null
	var controls: Array[Button] = [toggle,close_btn]
	if $VBox/SubBar.visible: controls.append_array([prev_sub_btn,next_sub_btn])
	if previous.visible: controls.append(previous)
	wheel_grid.columns = 2 if listing and get_viewport_rect().size.x>=940 else 1
	var current := cards if listing else [mid]
	var primary: Button
	for id in current:
		var card := PanelContainer.new()
		card.theme_type_variation = &"ParchmentCard"
		card.size_flags_horizontal = SIZE_EXPAND_FILL
		wheel_grid.add_child(card)
		var box := VBoxContainer.new()
		card.add_child(box)
		var row := HBoxContainer.new()
		box.add_child(row)
		var icon := TextureRect.new()
		icon.custom_minimum_size = Vector2(32,32)
		icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		var icon_path := GameData.mushroom_icon_path(id)
		if ResourceLoader.exists(icon_path): icon.texture = load(icon_path)
		row.add_child(icon)
		var locked := not _species.has(id)
		var name_text := str(GameData.mushroom_by_id[id].ui.name)
		var label := _note(row,("Kilitli   •   " if locked else "")+name_text,&"DangerLabel" if locked else &"InkBoldLabel")
		label.size_flags_horizontal = SIZE_EXPAND_FILL
		if not listing and mentor_active and quote.get("count",0)>0 and quote.get("free",0)==0:
			_note(box,"Raisa Hoca   •   "+GameState.supplies.MATERIALS[base],&"SuccessLabel")
			_note(box,{"oyster":"Kompost, poşetin içindeki karışım. İlkini ben seçtim.",
				"pink_yellow_oyster":"Her türün poşeti ayrı. Varsa önce depodan alırız.",
				"king_oyster":"Kompostu seçtim. Yeni poşetin fiyatına bakıp karar ver."}[id])
			var cue := "raisa_"+str(id)
			if not GameState.progression.seen.has(cue):
				GameState.progression.seen[cue] = true
				AudioManager.play_voice(cue)
		else:
			_note(box,_benefit(id))
		if locked:
			var req := GameState.get_mushroom_requirements(id)
			var need := PackedStringArray()
			if GameState.facility_level<req.facility_lv: need.append("Tesis %d" % req.facility_lv)
			for eid in req.equipment_ids:
				if not GameState.is_equipment_active(eid): need.append(GameData.equipment_by_id[eid].ui.name)
			_note(box,"Gerekli   •   "+", ".join(need),&"InkMutedLabel")
			continue
		var b := Button.new()
		b.custom_minimum_size.y = 48
		b.theme_type_variation = &"WoodButton" if listing else &"GreenButton"
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		if listing:
			b.text = "Seç   •   %d hazır poşet" % GameState.available_bags(id)
			b.pressed.connect(_choose.bind(id))
		elif quote.is_empty() or quote.ids.is_empty():
			b.text = "Boş raf yok"
			b.disabled = true
		else:
			if bulk:
				_note(box,"%d boş raf   •   %d ekilecek" % [quote.ids.size(),quote.count],&"InkBoldLabel")
				_note(box,"Depodan %d poşet   •   Satın al %d" % [quote.free,quote.buy])
				if quote.count<quote.ids.size(): _note(box,"Bütçe kalan raflara yetmiyor.",&"DangerLabel")
			else:
				_note(box,"Depodan 1 uygun poşet" if quote.free else "Hazır poşet   •   %d TL" % GameState.get_bag_cost_tl(base))
			if quote.count==0:
				b.text = "Kasayı aç"
				b.pressed.connect(func(): close_popup(); EventBus.cashbook_requested.emit(false))
			else:
				var cost_str := _fmt_tl(int(quote.cost))
				b.text = ("Seçili türü ek • %s" % cost_str) if bulk else (("Aşıla • Depodan (0 TL)" if quote.free > 0 else "Aşıla • %s" % cost_str))
				if not bulk: sow_action = b
				b.pressed.connect(_confirm.bind(quote))
		box.add_child(b)
		if not b.disabled:
			controls.append(b)
			if not primary: primary=b
	if following.visible: controls.append(following)
	for i in controls.size():
		var b := controls[i]
		b.focus_neighbor_top = controls[i-1].get_path()
		b.focus_neighbor_bottom = controls[(i+1)%controls.size()].get_path()
		b.focus_neighbor_left = b.focus_neighbor_top
		b.focus_neighbor_right = b.focus_neighbor_bottom
	_fit()
	_fit.call_deferred()
	if InputHelper.is_gamepad(): (primary if primary else toggle).grab_focus.call_deferred()
