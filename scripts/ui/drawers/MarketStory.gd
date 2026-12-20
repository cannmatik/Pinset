extends PanelContainer
## Defter içindeki sesli bölüm. Otomatik geçiş karar noktasında bekler.
const FACES := {
	"Selçuk":"map/selcuk.png", "Nihat":"map/nihat.png",
	"Kral Rıfkı":"ui/kral_rifki_portre_pixel.png",
	"Can":"nano_banana_3/can_buyuk_model_2k.png",
	"Doğa":"nano_banana_3/doga_buyuk_model_2k.png",
	"Sude":"nano_banana_3/sude_portre.png"
}
const BACKDROP_PATH := "res://assets/map/koyici.png"
var lines: Array = JSON.parse_string(FileAccess.get_file_as_string("res://data/on_ucuncu_kasa.json"))
var index := 0
var story = GameState.story
var title := Label.new()
var part_pill_lbl := Label.new()
var face := TextureRect.new()
var teacher: Texture2D
var who := Label.new()
var subtitle := Label.new()
var replay := Button.new()
var advance := Button.new()
var other := Button.new()
var leave := Button.new()
var meter := ProgressBar.new()
var finished := false

func start(book: Control) -> void:
	teacher = book.TEX_RAISA_STARDEW
	theme_type_variation = &"ParchmentCard"
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation",8)
	add_child(column)
	if ResourceLoader.exists(BACKDROP_PATH):
		var banner := TextureRect.new()
		banner.texture = load(BACKDROP_PATH)
		banner.texture_filter = TEXTURE_FILTER_NEAREST
		banner.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		banner.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		banner.custom_minimum_size.y = 76 if book._compact else 104
		column.add_child(banner)
	var header := HFlowContainer.new()
	header.add_theme_constant_override("h_separation",8)
	header.add_theme_constant_override("v_separation",4)
	column.add_child(header)
	var badge := PanelContainer.new()
	badge.theme_type_variation = &"BrassPill"
	header.add_child(badge)
	part_pill_lbl.text = "ÖZEL BÖLÜM"
	badge.add_child(part_pill_lbl)
	title.theme_type_variation = &"InkBoldLabel"
	title.size_flags_horizontal = SIZE_EXPAND_FILL
	title.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	header.add_child(title)
	meter.show_percentage = false
	meter.custom_minimum_size.y = 14
	meter.theme_type_variation = &"GreenProgressBar"
	column.add_child(meter)
	var stage := BoxContainer.new()
	stage.vertical = book._compact
	stage.add_theme_constant_override("separation",12)
	column.add_child(stage)
	var portrait_frame := PanelContainer.new()
	portrait_frame.theme_type_variation = &"BrassPill"
	portrait_frame.size_flags_vertical = SIZE_SHRINK_CENTER
	portrait_frame.size_flags_horizontal = SIZE_SHRINK_CENTER if book._compact else SIZE_SHRINK_BEGIN
	stage.add_child(portrait_frame)
	face.custom_minimum_size = Vector2(116,128) if book._compact else Vector2(138,152)
	face.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	face.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	face.texture_filter = TEXTURE_FILTER_NEAREST
	portrait_frame.add_child(face)
	var speech_card := PanelContainer.new()
	speech_card.theme_type_variation = &"ParchmentCard"
	speech_card.size_flags_horizontal = SIZE_EXPAND_FILL
	stage.add_child(speech_card)
	var script_box := VBoxContainer.new()
	script_box.alignment = BoxContainer.ALIGNMENT_CENTER
	script_box.size_flags_horizontal = SIZE_EXPAND_FILL
	script_box.add_theme_constant_override("separation",6)
	speech_card.add_child(script_box)
	var who_pill := PanelContainer.new()
	who_pill.theme_type_variation = &"BrassPill"
	who_pill.size_flags_horizontal = SIZE_SHRINK_BEGIN
	script_box.add_child(who_pill)
	who_pill.add_child(who)
	subtitle.theme_type_variation = &"InkLabel"
	subtitle.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	subtitle.custom_minimum_size.y = 72
	script_box.add_child(subtitle)
	for button in [advance,other,replay,leave]:
		button.theme_type_variation = &"WoodButton"
		button.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		button.custom_minimum_size.y = 48
		column.add_child(button)
	advance.theme_type_variation = &"GreenButton"
	advance.pressed.connect(_next)
	other.text = "Kasayı tekrar aç   •   18.000 TL ve 2 itibar"
	other.pressed.connect(_show_line.bind(18))
	replay.text = "Repliği tekrar dinle"
	replay.pressed.connect(_play)
	leave.text = "Hikâyelere dön"
	leave.pressed.connect(book.open_story.bind(-6))
	AudioManager.voice_finished.connect(_heard)
	_show_line(0 if story.state.case_paid else clampi(story.state.case_line,0,lines.size()-1))

func _show_line(number: int) -> void:
	index = number
	if not story.state.case_paid: story.state.case_line = index
	var part := "1/3   •   Fazla kasa" if index < 6 else ("2/3   •   Mavi fiş" if index < 12 else "3/3   •   Pazarlık")
	part_pill_lbl.text = "1/3" if index < 6 else ("2/3" if index < 12 else "3/3")
	title.text = "On Üçüncü Kasa   •   " + part
	meter.value = 100.0*(index+1)/lines.size()
	who.text = lines[index][0]
	face.texture = teacher if who.text=="Raisa Hoca" else load("res://assets/"+FACES[who.text])
	subtitle.text = lines[index][1]
	other.visible = index == 16
	advance.text = "Devam et"
	if index == 16: advance.text = "Masrafı paylaş   •   12.000 TL ve 4 itibar"
	elif index in [17,22]: advance.text = "Finali gör" if story.state.case_paid else "Hesabı kapat"
	_wire()
	_play()

func _wire() -> void:
	var list: Array[Button] = []
	for b in [advance,other,replay,leave]:
		if b.visible: list.append(b)
	for i in list.size():
		list[i].focus_neighbor_top = list[i-1].get_path()
		list[i].focus_neighbor_bottom = list[(i+1)%list.size()].get_path()
	if InputHelper.is_gamepad(): list[0].grab_focus.call_deferred()

func _play() -> void:
	AudioManager.play_voice("kasa_"+str(index))

func _heard(id: String) -> void:
	if is_visible_in_tree() and not finished and id == "kasa_"+str(index) and index not in [16,17,22]:
		_next()

func _next() -> void:
	if finished: return
	if index not in [17,22]:
		_show_line(index+1)
		return
	finished = true
	AudioManager.stop_voice()
	var seen := bool(story.state.case_paid)
	var net: int = story.finish_case(index)
	meter.value = 100
	title.text = "On Üçüncü Kasa   •   Son"
	who.text = "Çarşı hesabı"
	subtitle.text = "Tekrar gösterimi  •  İlk ödülün zaten kasada." if seen else "Kasaya giren %d TL   •   +%d itibar" % [net,4 if index==17 else 2]
	advance.hide()
	replay.hide()
	_wire()

func _exit_tree() -> void:
	if AudioManager._current_voice.begins_with("kasa_"): AudioManager.stop_voice()
	if not story.state.case_paid and GameState.simulation_active: GameState.save_game()
