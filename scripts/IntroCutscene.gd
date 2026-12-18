extends Control
## 5 Sahneden Oluşan Piksel Sanat Başlangıç Hikayesi ("Her Şey Nereden Geldi?")

const MAIN_SCENE := "res://scenes/Main.tscn"

const TEX_BESIKTAS := preload("res://assets/nano_banana_3/besiktas_harita_izometrik_2k.jpg")
const TEX_HOME := preload("res://assets/nano_banana_3/ev_ve_balkon_izometrik_hd.png")
const TEX_RAISA := preload("res://assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg")
const TEX_RIFKI := preload("res://assets/ui/kral_rifki_portre_pixel.png")
const TEX_TRUCK := preload("res://assets/ui/kral_rifki_truck_pixel.png")

const FOUNDERS := [
	{"id": "can", "name": "Can", "role": "İklim & Sistem", "portrait": preload("res://assets/nano_banana_3/can_buyuk_model_2k.png"), "chibi": preload("res://assets/nano_banana_3/can_chibi_sprite_hd.png")},
	{"id": "doga", "name": "Doğa", "role": "Verim & Düzen", "portrait": preload("res://assets/nano_banana_3/doga_buyuk_model_2k.png"), "chibi": preload("res://assets/nano_banana_3/doga_chibi_sprite_hd.png")},
	{"id": "dogac", "name": "Doğaç", "role": "Steril Kültür", "portrait": preload("res://assets/nano_banana_3/dogac_buyuk_model_2k.png"), "chibi": preload("res://assets/nano_banana_3/dogac_chibi_sprite_hd.png")},
	{"id": "sude", "name": "Sude", "role": "Beşiktaş Satış", "portrait": preload("res://assets/nano_banana_3/sude_buyuk_model_2k.png"), "chibi": preload("res://assets/nano_banana_3/sude_chibi_sprite_hd.png")}
]

const SCENES := [
	{
		"id": "besiktas_dawn",
		"step_title": "Beşiktaş • Bir Bahar Sabahı",
		"speaker": "Hikaye • Başlangıç",
		"text": "Beşiktaş'ın arka sokakları... Kurumsal plazalardan ve bitmeyen toplantılardan bunalan dört eski dostun bambaşka bir hayali vardı: Kendi elleriyle tertemiz, yaşayan bir iş kurmak.",
		"bg": "besiktas",
		"tint": Color(0.08, 0.05, 0.03, 0.34),
		"bgm": "bgm_title_theme"
	},
	{
		"id": "raisa_course",
		"step_title": "Raisa Hoca • Abbasağa Serası",
		"speaker": "Raisa Hoca • Mikoloji Mentoru",
		"text": "Her şey Yüksek Ziraat Mühendisi Raisa Hoca'nın mikoloji kursunda başladı: 'Çocuklar, gerçek mantar sabır, taze hava ve sevgi ister; acele eden sadece küf toplar!'",
		"bg": "home",
		"tint": Color(0.06, 0.04, 0.02, 0.56),
		"bgm": "bgm_title_theme"
	},
	{
		"id": "four_partners",
		"step_title": "Dört Ortak Bir Arada",
		"speaker": "Kurucu Ekip",
		"text": "Can iklimi dengeleyecek, Doğa verimi katlayacak, Doğaç steril miseli koruyacak, Sude ise taze mantarları Beşiktaş şeflerine taşıyacaktı!",
		"bg": "home",
		"tint": Color(0.06, 0.04, 0.02, 0.58),
		"bgm": "bgm_title_theme"
	},
	{
		"id": "fulya_rifki",
		"step_title": "Fulya Hal • Kral Rıfkı",
		"speaker": "Fulya Hal • Eski Mavi Kamyon",
		"text": "Ama piyasa boş değildi! Eski mavi kamyonuyla Fulya Hal'i elinde tutan Kral Rıfkı şimdilik balkondaki iki rafı ciddiye almıyor... Ta ki çadırları kurup şirketimizi açana kadar!",
		"bg": "besiktas",
		"tint": Color(0.10, 0.05, 0.03, 0.44),
		"bgm": "bgm_rifki_rival"
	},
	{
		"id": "balcony_start",
		"step_title": "Kendi Evimiz • Balkon (Sv.1)",
		"speaker": "Can, Doğa, Doğaç & Sude",
		"text": "Henüz şirketimiz yok, dev tesisimiz yok... Sadece kendi evimiz, balkonda 2 raf ve ilk hazır kompost poşetlerimiz. Haydi, ilk poşeti rafa dizip Beşiktaş'a açılalım!",
		"bg": "home",
		"tint": Color(0.06, 0.04, 0.02, 0.24),
		"bgm": "bgm_workshop_cozy"
	}
]

@onready var bg_image: TextureRect = $BgClip/BgImage
@onready var stage_tint: ColorRect = $StageTint
@onready var safe_margin: MarginContainer = $SafeMargin
@onready var step_label: Label = $SafeMargin/LayoutVBox/TopBar/StepPill/StepLabel
@onready var skip_btn: Button = $SafeMargin/LayoutVBox/TopBar/SkipBtn
@onready var stage_showcase: CenterContainer = $SafeMargin/LayoutVBox/StageShowcase
@onready var dialogue_card: PanelContainer = $SafeMargin/LayoutVBox/DialogueCenter/DialogueCard
@onready var speaker_label: Label = $SafeMargin/LayoutVBox/DialogueCenter/DialogueCard/VBox/HeaderRow/SpeakerPill/SpeakerLabel
@onready var dots_row: HBoxContainer = $SafeMargin/LayoutVBox/DialogueCenter/DialogueCard/VBox/HeaderRow/DotsRow
@onready var dialogue_text: Label = $SafeMargin/LayoutVBox/DialogueCenter/DialogueCard/VBox/DialogueText
@onready var hint_label: Label = $SafeMargin/LayoutVBox/DialogueCenter/DialogueCard/VBox/ActionRow/HintLabel
@onready var next_btn: Button = $SafeMargin/LayoutVBox/DialogueCenter/DialogueCard/VBox/ActionRow/NextBtn
@onready var fade_rect: ColorRect = $FadeRect

var _scene_idx: int = 0
var _mandatory_first_run: bool = false
var _transitioning: bool = false
var _type_tween: Tween = null
var _bg_tween: Tween = null
var _stage_tweens: Array[Tween] = []
var _truck_sprite: TextureRect = null
var _truck_lane: Control = null

func _ready() -> void:
	GameState.simulation_active = false
	_mandatory_first_run = not GameState.intro_seen
	skip_btn.visible = not _mandatory_first_run
	skip_btn.pressed.connect(_finish_intro)
	next_btn.pressed.connect(_on_advance_pressed)

	next_btn.focus_neighbor_top = skip_btn.get_path()
	next_btn.focus_neighbor_left = skip_btn.get_path()
	skip_btn.focus_neighbor_bottom = next_btn.get_path()
	skip_btn.focus_neighbor_right = next_btn.get_path()

	get_viewport().size_changed.connect(_on_resized)
	_build_dots()
	_apply_responsive_layout()

	fade_rect.visible = true
	fade_rect.modulate = Color(1, 1, 1, 1)
	var ft := create_tween()
	ft.tween_property(fade_rect, "modulate:a", 0.0, 0.35)
	ft.tween_callback(func(): fade_rect.visible = false)

	_show_scene(0, false)
	call_deferred("_focus_next")
	_check_verify_intro_shots()

func _focus_next() -> void:
	if is_instance_valid(next_btn):
		next_btn.grab_focus()

func _build_dots() -> void:
	for c in dots_row.get_children():
		c.queue_free()
	for i in range(SCENES.size()):
		var dot := ColorRect.new()
		dot.custom_minimum_size = Vector2(10, 10)
		dot.mouse_filter = Control.MOUSE_FILTER_IGNORE
		dots_row.add_child(dot)

func _update_dots() -> void:
	for i in range(dots_row.get_child_count()):
		var dot := dots_row.get_child(i) as ColorRect
		if dot == null:
			continue
		if i == _scene_idx:
			dot.color = Color(0.141, 0.071, 0.031, 1.0)
			dot.custom_minimum_size = Vector2(16, 10)
		elif i < _scene_idx:
			dot.color = Color(0.24, 0.52, 0.16, 1.0)
			dot.custom_minimum_size = Vector2(10, 10)
		else:
			dot.color = Color(0.55, 0.42, 0.28, 0.65)
			dot.custom_minimum_size = Vector2(10, 10)

func _on_resized() -> void:
	_apply_responsive_layout()
	_rebuild_showcase(false)

func _apply_responsive_layout() -> void:
	PlatformService.sync_responsive_viewport_scale(get_window())
	var vp: Vector2 = get_viewport().get_visible_rect().size
	if vp.x < 100.0 or vp.y < 100.0:
		return
	PlatformService.apply_safe_area_margins(safe_margin, 14)

	var portrait: bool = PlatformService.is_portrait(vp)
	var card_w: float = roundf(minf(vp.x - 24.0, vp.x - 24.0 if portrait else 940.0))
	dialogue_card.custom_minimum_size = Vector2(card_w, 0.0)
	hint_label.text = "İlerlemek için dokun" if portrait else "İlerlemek için tıkla veya Boşluk'a bas"

func _show_scene(idx: int, instant_text: bool) -> void:
	_scene_idx = clampi(idx, 0, SCENES.size() - 1)
	var sc: Dictionary = SCENES[_scene_idx]

	step_label.text = "Sahne " + str(_scene_idx + 1) + " / " + str(SCENES.size()) + " • " + String(sc["step_title"])
	speaker_label.text = String(sc["speaker"])
	stage_tint.color = sc["tint"]
	next_btn.text = "Atölyeye Gir!" if _scene_idx == SCENES.size() - 1 else "Devam Et >"
	_update_dots()

	var bg_kind: String = String(sc.get("bg", "besiktas"))
	bg_image.texture = TEX_BESIKTAS if bg_kind == "besiktas" else TEX_HOME
	_start_bg_motion(_scene_idx)

	if get_tree().root.has_node("AudioManager"):
		var bgm_id: String = String(sc.get("bgm", "bgm_title_theme"))
		get_tree().root.get_node("AudioManager").play_bgm(bgm_id, 0.7)

	_rebuild_showcase(not instant_text)

	if _type_tween and _type_tween.is_valid():
		_type_tween.kill()
	dialogue_text.text = String(sc["text"])
	if instant_text:
		dialogue_text.visible_ratio = 1.0
	else:
		dialogue_text.visible_ratio = 0.0
		_type_tween = create_tween()
		_type_tween.tween_property(dialogue_text, "visible_ratio", 1.0, 1.55)

func _start_bg_motion(idx: int) -> void:
	if _bg_tween and _bg_tween.is_valid():
		_bg_tween.kill()
	var vp: Vector2 = get_viewport().get_visible_rect().size
	if vp.x < 100.0:
		vp = Vector2(1280, 720)
	bg_image.size = vp + Vector2(96.0, 64.0)
	var start_pos := Vector2(-8.0, -16.0) if (idx % 2 == 0) else Vector2(-78.0, -32.0)
	var end_pos := Vector2(-78.0, -32.0) if (idx % 2 == 0) else Vector2(-8.0, -16.0)
	bg_image.position = start_pos
	_bg_tween = create_tween()
	_bg_tween.tween_property(bg_image, "position", end_pos, 10.0).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)

func _kill_stage_tweens() -> void:
	for tw in _stage_tweens:
		if tw and tw.is_valid():
			tw.kill()
	_stage_tweens.clear()

func _rebuild_showcase(animate: bool) -> void:
	_kill_stage_tweens()
	_truck_sprite = null
	_truck_lane = null
	for c in stage_showcase.get_children():
		c.queue_free()

	var vp: Vector2 = get_viewport().get_visible_rect().size
	if vp.x < 100.0:
		vp = Vector2(1280, 720)
	var portrait: bool = PlatformService.is_portrait(vp)
	var sc_id: String = String(SCENES[_scene_idx]["id"])

	match sc_id:
		"besiktas_dawn":
			var card := PanelContainer.new()
			var vb := VBoxContainer.new()
			vb.add_theme_constant_override("separation", 6)
			card.add_child(vb)
			var t := Label.new()
			t.theme_type_variation = &"BigStatLabel"
			t.add_theme_font_size_override("font_size", 30 if portrait else 40)
			t.text = "Beşiktaş'ta Yeni Bir Başlangıç"
			t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			vb.add_child(t)
			var sub := Label.new()
			sub.theme_type_variation = &"WoodTitleLabel"
			sub.add_theme_font_size_override("font_size", 20)
			sub.text = "4 Ortak • 1 Mikoloji Hocası • 2 Balkon Rafı"
			sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			vb.add_child(sub)
			stage_showcase.add_child(card)
			if animate:
				card.modulate.a = 0.0
				var tw := create_tween()
				tw.tween_property(card, "modulate:a", 1.0, 0.45)
				_stage_tweens.append(tw)

		"raisa_course":
			var frame := _make_portrait_card(TEX_RAISA, "Raisa Hoca", "Yüksek Ziraat Müh. & Mentor", Vector2(156, 156) if portrait else Vector2(210, 210))
			stage_showcase.add_child(frame)
			if animate:
				frame.scale = Vector2(0.84, 0.84)
				frame.modulate.a = 0.0
				frame.pivot_offset = frame.custom_minimum_size * 0.5
				var tw := create_tween().set_parallel(true)
				tw.tween_property(frame, "scale", Vector2.ONE, 0.42).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
				tw.tween_property(frame, "modulate:a", 1.0, 0.3)
				_stage_tweens.append(tw)

		"four_partners":
			var grid := GridContainer.new()
			grid.columns = 2 if portrait else 4
			grid.add_theme_constant_override("h_separation", 10 if portrait else 16)
			grid.add_theme_constant_override("v_separation", 10 if portrait else 14)
			var img_sz := Vector2(108, 108) if portrait else Vector2(152, 152)
			for i in range(FOUNDERS.size()):
				var fd: Dictionary = FOUNDERS[i]
				var card := _make_portrait_card(fd["portrait"], String(fd["name"]), String(fd["role"]), img_sz)
				grid.add_child(card)
				if animate:
					card.modulate.a = 0.0
					var tw := create_tween()
					tw.tween_interval(0.11 * float(i))
					tw.tween_property(card, "modulate:a", 1.0, 0.32)
					_stage_tweens.append(tw)
			stage_showcase.add_child(grid)

		"fulya_rifki":
			var vb := VBoxContainer.new()
			vb.add_theme_constant_override("separation", 10)
			vb.alignment = BoxContainer.ALIGNMENT_CENTER
			var p_sz := Vector2(124, 124) if portrait else Vector2(168, 168)
			var r_card := _make_portrait_card(TEX_RIFKI, "Kral Rıfkı", "Fulya Hal Patronu", p_sz)
			var center_card := CenterContainer.new()
			center_card.add_child(r_card)
			vb.add_child(center_card)

			var lane_w: float = minf(vp.x - 48.0, 440.0 if portrait else 740.0)
			var lane_h: float = 98.0 if portrait else 128.0
			var lane := Control.new()
			lane.custom_minimum_size = Vector2(lane_w, lane_h)
			lane.clip_contents = true
			lane.mouse_filter = Control.MOUSE_FILTER_IGNORE
			_truck_lane = lane

			var truck := TextureRect.new()
			truck.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			truck.texture = TEX_TRUCK
			truck.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			truck.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
			var t_sz := Vector2(138, 108) if portrait else Vector2(176, 138)
			truck.size = t_sz
			truck.position = Vector2(20.0, maxf(0.0, (lane_h - t_sz.y) * 0.5))
			truck.mouse_filter = Control.MOUSE_FILTER_IGNORE
			lane.add_child(truck)
			_truck_sprite = truck
			vb.add_child(lane)
			stage_showcase.add_child(vb)

			if animate:
				truck.position.x = -t_sz.x
				var tw := create_tween()
				tw.tween_property(truck, "position:x", lane_w - t_sz.x - 16.0, 3.8).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
				_stage_tweens.append(tw)
			else:
				truck.position.x = roundf((lane_w - t_sz.x) * 0.5)

		"balcony_start":
			var frame := PanelContainer.new()
			frame.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			var wrap := VBoxContainer.new()
			wrap.add_theme_constant_override("separation", 8)
			frame.add_child(wrap)

			var blbl := Label.new()
			blbl.theme_type_variation = &"WoodTitleLabel"
			blbl.add_theme_font_size_override("font_size", 20)
			blbl.text = "Kendi Evimiz • Balkonda 2 Raf + İlk Hazır Kompost"
			blbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			blbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			wrap.add_child(blbl)

			var card := PanelContainer.new()
			card.theme_type_variation = &"ParchmentCard"
			wrap.add_child(card)

			var row := HBoxContainer.new()
			row.alignment = BoxContainer.ALIGNMENT_CENTER
			row.add_theme_constant_override("separation", 12 if portrait else 24)
			var c_sz := Vector2(68, 84) if portrait else Vector2(96, 118)
			for i in range(FOUNDERS.size()):
				var fd: Dictionary = FOUNDERS[i]
				var slot := Control.new()
				slot.custom_minimum_size = c_sz
				var sp := TextureRect.new()
				sp.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
				sp.texture = fd["chibi"]
				sp.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
				sp.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
				sp.set_anchors_preset(Control.PRESET_FULL_RECT)
				slot.add_child(sp)
				row.add_child(slot)
				if animate:
					var tw := create_tween()
					tw.set_loops()
					if i > 0:
						tw.tween_interval(0.12 * float(i))
					tw.tween_property(sp, "position:y", -6.0, 0.3).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
					tw.tween_property(sp, "position:y", 0.0, 0.3).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN)
					tw.tween_interval(0.55)
					_stage_tweens.append(tw)
			card.add_child(row)
			stage_showcase.add_child(frame)

func _make_portrait_card(tex: Texture2D, title_txt: String, sub_txt: String, img_size: Vector2) -> PanelContainer:
	var card := PanelContainer.new()
	card.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 5)
	card.add_child(vb)

	var tr := TextureRect.new()
	tr.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	tr.texture = tex
	tr.custom_minimum_size = img_size
	tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	vb.add_child(tr)

	var pill := PanelContainer.new()
	pill.theme_type_variation = &"ParchmentCard"
	var pvb := VBoxContainer.new()
	pvb.add_theme_constant_override("separation", 1)
	pill.add_child(pvb)

	var n_lbl := Label.new()
	n_lbl.theme_type_variation = &"InkBoldLabel"
	n_lbl.text = title_txt
	n_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pvb.add_child(n_lbl)

	var r_lbl := Label.new()
	r_lbl.theme_type_variation = &"InkMutedLabel"
	r_lbl.text = sub_txt
	r_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pvb.add_child(r_lbl)

	vb.add_child(pill)
	return card

func _gui_input(event: InputEvent) -> void:
	if _transitioning:
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
		_on_advance_pressed()
		accept_event()
	elif event is InputEventScreenTouch and event.pressed:
		_on_advance_pressed()
		accept_event()

func _unhandled_input(event: InputEvent) -> void:
	if _transitioning:
		return
	if event.is_action_pressed("ui_cancel") or event.is_action_pressed("ui_close_modal"):
		if not _mandatory_first_run:
			_finish_intro()
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("ui_accept") or event.is_action_pressed("toggle_pause"):
		_on_advance_pressed()
		get_viewport().set_input_as_handled()

func _on_advance_pressed() -> void:
	if _transitioning:
		return
	if dialogue_text.visible_ratio < 0.99:
		if _type_tween and _type_tween.is_valid():
			_type_tween.kill()
		dialogue_text.visible_ratio = 1.0
		return
	if _scene_idx < SCENES.size() - 1:
		_show_scene(_scene_idx + 1, false)
	else:
		_finish_intro()

func _finish_intro() -> void:
	if _transitioning:
		return
	_transitioning = true
	GameState.mark_intro_seen()
	fade_rect.visible = true
	fade_rect.modulate = Color(1, 1, 1, 0)
	var tw := create_tween()
	tw.tween_property(fade_rect, "modulate:a", 1.0, 0.35)
	tw.tween_callback(func():
		get_tree().change_scene_to_file(MAIN_SCENE)
	)

func _check_verify_intro_shots() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--verify-intro-shots="):
			var out_dir: String = arg.substr("--verify-intro-shots=".length())
			_capture_all_scenes(out_dir)
			return

func _capture_all_scenes(out_dir: String) -> void:
	DirAccess.make_dir_recursive_absolute(out_dir)
	var vp: Vector2i = DisplayServer.window_get_size()
	var prefix := "9x16" if vp.x < 700 else ("16x10" if vp.y == 800 else "16x9")
	fade_rect.visible = false
	for i in range(SCENES.size()):
		_show_scene(i, true)
		for _f in range(10):
			await get_tree().process_frame
		var img: Image = get_viewport().get_texture().get_image()
		if img != null:
			img.save_png(out_dir.path_join(prefix + "_intro_" + str(i + 1) + ".png"))
	get_tree().quit(0)
