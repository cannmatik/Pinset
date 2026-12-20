extends RefCounted
## Session-only floor and game progress. Only breaks and notes are saved.
const SYMBOLS := ["Kuzu göbeği", "İstiridye", "Şitake"]
var host: PanelContainer
var floor_id := ""
var feedback := ""
var idea := 0
var sequence: Array = []
var progress := 0

func begin(card: PanelContainer) -> void:
	host = card
	floor_id = "lounge"
	feedback = ""
	sequence.clear()

func page(id: String, message := "") -> void:
	floor_id = id
	feedback = message
	host.scroll.scroll_vertical = 0
	host.queue_update()

func back() -> bool:
	if floor_id == "lounge": return false
	page("ideas" if floor_id == "note" else "lounge")
	return true

func _break(kind: String, message: String) -> void:
	GameState.adeks.enjoy(kind)
	page("lounge",message)

func _choose(index: int) -> void:
	idea = index
	page("note")

func _save_note() -> void:
	GameState.adeks.discuss(idea)
	page("ideas","Defter > Arşiv’e yazdık.  +1 Ar-Ge")

func _start() -> void:
	progress = 0
	sequence = SYMBOLS.duplicate()
	sequence.shuffle()
	sequence.append(SYMBOLS.pick_random())
	page("watch")

func _press(symbol: String) -> void:
	if floor_id != "play": return
	if sequence[progress] != symbol:
		page("result","Sıra karıştı. Doğrusu  " + "  /  ".join(sequence))
		return
	progress += 1
	if progress == sequence.size():
		GameState.adeks.enjoy("oyun")
		page("result","Dörtte dört! Doğaç rövanş istiyor.")
	else:
		page("play","Doğru!  %d / 4" % progress)

func render() -> void:
	var cafe := GameState.adeks
	var upper := floor_id in ["watch","play","result"]
	host.heading.text = "Üst kat • Oyun salonu" if upper else "Alt kat • Restoran ve çalışma alanı"
	var layout := BoxContainer.new()
	layout.vertical = not host.wide
	layout.add_theme_constant_override("separation",14)
	host.box.add_child(layout)
	var art := TextureRect.new()
	art.texture = load("res://assets/map/adeks_upper.png" if upper else "res://assets/map/adeks_lower.png")
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	art.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	art.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	art.size_flags_stretch_ratio = 1.5
	art.custom_minimum_size.y = 360 if host.wide else minf(320,host.hud.center_stage.size.x*0.49)
	layout.add_child(art)
	preload("res://scripts/ui/AdeksSign.gd").new().attach_to(art,upper)
	var actions := VBoxContainer.new()
	actions.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	actions.add_theme_constant_override("separation",8)
	layout.add_child(actions)
	host._line(feedback if feedback!="" else "Barbaros Bulvarı 59/A   •   " + cafe.mood(), &"InkBoldLabel")
	match floor_id:
		"lounge":
			host._line("Mola boyunca saat durur. Bugün ikram bizden.")
			host._action("Masaya otur ve fikir konuş",page.bind("ideas"),true,true)
			host._action("Kahve iç",_break.bind("kahve","Kahveler geldi. İş konuşmaya beş dakika ara!"))
			host._action("Yemek ye ve dinlen",_break.bind("dinlenme","Yemeği bitirdik. Ekip biraz soluklandı."))
			host._action("Üst kata çık ve oyun oyna",_start)
		"ideas":
			for i in cafe.IDEAS.size():
				var speaker: String = cafe.IDEAS[i][0]
				host._action(speaker + "  •  " + cafe.IDEAS[i][1], _choose.bind(i))
		"note":
			var note: Array = cafe.IDEAS[idea]
			host._line(note[0] + "  •  " + note[1])
			host._line(note[2])
			if cafe.notes.has(note[0]):
				host._line("Bu fikir Arşiv’de kayıtlı.")
			else:
				host._action("Fikri deftere yaz   +1 Ar-Ge",_save_note,true,true)
			host._action("Diğer fikirler",page.bind("ideas"))
		"watch":
			host._line("Mantarları sırayla aklında tut. Hazır olunca sırayı gizle.")
			host._line("  /  ".join(sequence),&"InkBoldLabel")
			host._action("Hazırım, sırayı gizle",page.bind("play"),true,true)
		"play":
			host._line("Sıradaki mantarı seç.")
			for symbol in SYMBOLS: host._action(symbol,_press.bind(symbol))
		"result":
			host._action("Bir tur daha",_start,true,true)
	if floor_id!="lounge": host._action("Alt kata dön",page.bind("lounge"))
	for node in host.box.get_children():
		if node!=layout: node.reparent(actions,false)
