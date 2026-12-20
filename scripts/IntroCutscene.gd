extends Control
## 5 Sahneden Oluşan Piksel Sanat Başlangıç Hikayesi ("Her Şey Nereden Geldi?")

const MAIN_SCENE := "res://scenes/Main.tscn"

const BACKDROPS := ["meydan_iskele.webp","ihlamurdere.webp","koyici.png","fulya_hal.webp","atolye_yokusu.webp"]
var voice_id := ""
var replay := Button.new()
var _last_press := -1000
var _opening: Tween
const TEX_RAISA := preload("res://assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg")
const TEX_RIFKI := preload("res://assets/ui/kral_rifki_portre_pixel.png")
const TEX_TRUCK := preload("res://assets/ui/kral_rifki_truck_pixel.png")
const TEX_MAP_ICON := preload("res://assets/ui/icons/icon_map_besiktas.png")
const WORLD_TOUR_SCRIPT := preload("res://scripts/ui/WorldTourOverlay.gd")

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
		"speaker": "Anlatıcı  •  Beşiktaş",
		"text": "Beşiktaş’ta sabah ilk vapurun düdüğüyle başlar. O sabah dört arkadaşın aklında aynı kaygı vardı. Artık kendi işimizi kuralım mı? Mantar işine mi girsek? Peki… nasıl yaparız?",
		"tint": Color(0.08, 0.05, 0.03, 0.14),
		"bgm": "bgm_title_theme"
	},
	{
		"id": "raisa_course",
		"step_title": "Raisa Hoca • Abbasağa Kursu",
		"speaker": "Anlatıcı  •  İlk ders",
		"text": "Cevabı Raisa Hoca’nın dersinde buldular. Hoca eline küçük bir mantar aldı. “Çocuklar, bu iş sabır ister. Acele eden, ancak küf toplar!”",
		"tint": Color(0.10, 0.06, 0.02, 0.22),
		"bgm": "bgm_title_theme"
	},
	{
		"id": "four_partners",
		"step_title": "Dört Ortak Bir Arada",
		"speaker": "Anlatıcı  •  Dört ortak",
		"text": "Can atölyeyi kurdu, Doğa hasadı planladı, Doğaç miseli hazırladı. Sude ilk siparişi bile almıştı. Ama her şey güllük gülistanlık değildi. Haber Fulya Hali’ne çoktan ulaşmıştı.",
		"tint": Color(0.10, 0.06, 0.02, 0.24),
		"bgm": "bgm_title_theme"
	},
	{
		"id": "fulya_rifki",
		"step_title": "Fulya Hal • Kral Rıfkı",
		"speaker": "Kral Rıfkı • Fulya Hal Patronu",
		"text": "“İki raf kurdunuz diye bana rakip mi oldunuz siz? Ben Mantar Kralı Rıfkı! Beşiktaş’ta mantar kaç para, biliyor musun? Daha ben söylemedim ki nereden bileceksin!”",
		"tint": Color(0.10, 0.05, 0.03, 0.22),
		"bgm": "bgm_rifki_rival"
	},
	{
		"id": "balcony_start",
		"step_title": "Doğaç & Sude’nin Evi",
		"speaker": "Anlatıcı  •  Balkon",
		"text": "Doğaç’la Sude’nin balkonunda iki raf ve tek bir poşet vardı. Şimdi sıra sende. Raflar’a dokun, ilk poşeti birlikte açalım.",
		"tint": Color(0.10, 0.06, 0.02, 0.16),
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
var _bg_fade_tween: Tween = null
var _card_tween: Tween = null
var _stage_tweens: Array[Tween] = []
var _truck_sprite: Sprite2D
var _bg_prev: TextureRect = null
var _speaking_bars: HBoxContainer = null
var _speaking_t: float = 0.0
var explore_world_btn: Button = null
var _tour_overlay: Control = null

func _instant_transitions() -> bool:
	return DisplayServer.get_name() == "headless" or ("--isolated-test" in OS.get_cmdline_user_args()) or ("--isolated-test" in OS.get_cmdline_args())

func _ready() -> void:
	GameState.simulation_active = false
	_mandatory_first_run = not GameState.intro_seen
	skip_btn.visible = not _mandatory_first_run
	skip_btn.pressed.connect(func():
		if not _mandatory_first_run: _finish_intro())
	next_btn.pressed.connect(_on_advance_pressed)
	_setup_bg_prev_and_speaking_bars()
	_setup_world_tour()

	replay.text = "Tekrar dinle"
	replay.theme_type_variation = &"WoodButton"
	replay.custom_minimum_size = Vector2(144,48)
	next_btn.get_parent().add_child(replay)
	next_btn.get_parent().move_child(replay,0)
	AudioManager.voice_finished.connect(_on_voice_finished)
	replay.pressed.connect(_replay_scene)
	replay.focus_neighbor_right = next_btn.get_path()
	replay.focus_neighbor_top = skip_btn.get_path() if skip_btn.visible else next_btn.get_path()
	next_btn.focus_neighbor_top = skip_btn.get_path() if skip_btn.visible else replay.get_path()
	next_btn.focus_neighbor_left = replay.get_path()
	skip_btn.focus_neighbor_bottom = next_btn.get_path()
	skip_btn.focus_neighbor_right = next_btn.get_path()

	get_viewport().size_changed.connect(_on_resized)
	_build_dots()
	_apply_responsive_layout()

	fade_rect.visible = true
	if _instant_transitions():
		fade_rect.modulate = Color(1, 1, 1, 0)
		fade_rect.visible = false
	else:
		fade_rect.modulate = Color(1, 1, 1, 1)
		_opening = create_tween()
		_opening.tween_property(fade_rect, "modulate:a", 0.0, 0.35)
		_opening.tween_callback(func(): fade_rect.visible = false)

	_show_scene(GameState.intro_checkpoint if _mandatory_first_run else 0, false)
	call_deferred("_focus_next")
	_check_verify_intro_shots()

func _setup_world_tour() -> void:
	var top_bar := $SafeMargin/LayoutVBox/TopBar
	explore_world_btn = Button.new()
	explore_world_btn.name = "ExploreWorldBtn"
	explore_world_btn.text = "Pinset Dünyasını Keşfet"
	explore_world_btn.icon = TEX_MAP_ICON
	explore_world_btn.theme_type_variation = &"WoodButton"
	explore_world_btn.custom_minimum_size = Vector2(48, 48)
	explore_world_btn.pressed.connect(func():
		if _tour_overlay != null and not _transitioning:
			_tour_overlay.open_tour(0))
	top_bar.add_child(explore_world_btn)
	top_bar.move_child(explore_world_btn, 1)
	_tour_overlay = WORLD_TOUR_SCRIPT.new()
	_tour_overlay.name = "WorldTourOverlay"
	add_child(_tour_overlay)

func _setup_bg_prev_and_speaking_bars() -> void:
	_bg_prev = TextureRect.new()
	_bg_prev.name = "BgPrev"
	_bg_prev.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_bg_prev.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_bg_prev.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_bg_prev.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bg_prev.visible = false
	$BgClip.add_child(_bg_prev)
	$BgClip.move_child(_bg_prev, 0)

	var hdr := $SafeMargin/LayoutVBox/DialogueCenter/DialogueCard/VBox/HeaderRow
	_speaking_bars = HBoxContainer.new()
	_speaking_bars.name = "SpeakingBars"
	_speaking_bars.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_speaking_bars.alignment = BoxContainer.ALIGNMENT_CENTER
	_speaking_bars.add_theme_constant_override("separation", 3)
	_speaking_bars.custom_minimum_size = Vector2(20, 18)
	_speaking_bars.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	for i in 3:
		var bar := ColorRect.new()
		bar.custom_minimum_size = Vector2(4, 6 + i * 2)
		bar.size_flags_vertical = Control.SIZE_SHRINK_END
		bar.color = Color(0.24, 0.52, 0.16, 1.0)
		bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_speaking_bars.add_child(bar)
	hdr.add_child(_speaking_bars)
	hdr.move_child(_speaking_bars, 1)

func _sync_hint_label() -> void:
	if dialogue_text.visible_ratio < 0.99:
		hint_label.text = "Hızlandırmak için dokun"
	elif _scene_idx == SCENES.size() - 1:
		hint_label.text = "Atölyeye girmek için dokun"
	else:
		hint_label.text = "Devam etmek için dokun"

func _process(delta: float) -> void:
	if _speaking_bars == null:
		return
	var playing := AudioManager._voice_player != null and AudioManager._voice_player.playing
	_speaking_bars.modulate.a = 1.0 if playing else 0.25
	if playing and not _instant_transitions():
		_speaking_t += delta * 10.0
		for i in _speaking_bars.get_child_count():
			var bar := _speaking_bars.get_child(i) as ColorRect
			if bar != null:
				bar.custom_minimum_size.y = roundf(6.0 + 10.0 * absf(sin(_speaking_t + float(i) * 1.15)))

func _caption() -> String:
	var text := String(SCENES[_scene_idx].text)
	if voice_id == "narrator_1" and AudioManager._voice_player and AudioManager._voice_player.playing:
		return text.get_slice("“",0).strip_edges()
	return text

func _replay_scene() -> void:
	if _transitioning: return
	if _type_tween and _type_tween.is_valid(): _type_tween.kill()
	speaker_label.text = SCENES[_scene_idx].speaker
	AudioManager.play_voice(voice_id)
	dialogue_text.text = _caption()
	dialogue_text.visible_ratio = 1.0
	_sync_hint_label()

func _on_voice_finished(id: String) -> void:
	if _transitioning or not is_inside_tree() or id != "narrator_1" or voice_id != id: return
	speaker_label.text = "Raisa Hoca"
	dialogue_text.text = "“" + String(SCENES[_scene_idx].text).get_slice("“",1)
	dialogue_text.visible_ratio = 1.0
	_sync_hint_label()
	AudioManager.play_voice("raisa_intro")

func _focus_next() -> void:
	if is_instance_valid(next_btn) and next_btn.is_inside_tree():
		next_btn.grab_focus()

func _build_dots() -> void:
	dots_row.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	for c in dots_row.get_children():
		dots_row.remove_child(c)
		c.queue_free()
	for i in range(SCENES.size()):
		var dot := ColorRect.new()
		dot.custom_minimum_size = Vector2(10, 10)
		dot.size_flags_vertical = Control.SIZE_SHRINK_CENTER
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
	_start_bg_motion(_scene_idx)
	_rebuild_showcase(false)

func _apply_responsive_layout() -> void:
	PlatformService.sync_responsive_viewport_scale(get_window())
	var vp: Vector2 = get_viewport().get_visible_rect().size
	if vp.x < 100.0 or vp.y < 100.0:
		return
	PlatformService.apply_safe_area_margins(safe_margin, 14)

	var portrait: bool = PlatformService.is_portrait(vp)
	var card_w := minf(vp.x - 48.0,940.0)
	step_label.clip_text = true
	step_label.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	var step_pill := $SafeMargin/LayoutVBox/TopBar/StepPill
	step_pill.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	$SafeMargin/LayoutVBox/TopBar/Spacer.visible = false
	if explore_world_btn != null:
		explore_world_btn.text = "Keşfet" if portrait else "Pinset Dünyasını Keşfet"
		step_label.custom_minimum_size.x = 0.0 if portrait else clampf(vp.x - 470.0, 140.0, 380.0)
	else:
		step_label.custom_minimum_size.x = minf(400.0,vp.x-200.0)
	dialogue_card.custom_minimum_size = Vector2(card_w, 0.0)
	_sync_hint_label()

func _show_scene(idx: int, instant_text: bool) -> void:
	_scene_idx = clampi(idx, 0, SCENES.size() - 1)
	var sc: Dictionary = SCENES[_scene_idx]

	step_label.text = "Sahne " + str(_scene_idx + 1) + " / " + str(SCENES.size()) + " • " + String(sc["step_title"])
	speaker_label.text = String(sc["speaker"])
	stage_tint.color = sc["tint"]
	next_btn.text = "Atölyeye Gir!" if _scene_idx == SCENES.size() - 1 else "Devam Et >"
	_update_dots()

	var new_tex := load("res://assets/map/" + BACKDROPS[_scene_idx]) as Texture2D
	if _bg_fade_tween and _bg_fade_tween.is_valid():
		_bg_fade_tween.kill()
	if _bg_prev != null and bg_image.texture != null and bg_image.texture != new_tex and not instant_text and not _instant_transitions():
		_bg_prev.texture = bg_image.texture
		_bg_prev.position = bg_image.position
		_bg_prev.size = bg_image.size
		_bg_prev.modulate.a = 1.0
		_bg_prev.visible = true
		$BgClip.move_child(_bg_prev, 1)
		_bg_fade_tween = create_tween()
		_bg_fade_tween.tween_property(_bg_prev, "modulate:a", 0.0, 0.35).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		_bg_fade_tween.tween_callback(func():
			if is_instance_valid(_bg_prev):
				_bg_prev.visible = false
				$BgClip.move_child(_bg_prev, 0))
	elif _bg_prev != null:
		_bg_prev.visible = false
		$BgClip.move_child(_bg_prev, 0)
	bg_image.texture = new_tex
	if _mandatory_first_run and not instant_text and GameState.intro_checkpoint != _scene_idx:
		GameState.intro_checkpoint = _scene_idx
		GameState.intro_version = GameState.INTRO_VERSION
		GameState.save_game(true)
	_start_bg_motion(_scene_idx)

	if get_tree().root.has_node("AudioManager"):
		var am = get_tree().root.get_node("AudioManager")
		var bgm_id: String = String(sc.get("bgm", "bgm_title_theme"))
		am.play_bgm(bgm_id, 0.7)
		voice_id = "rifki_intro" if sc.id == "fulya_rifki" else "narrator_%d" % _scene_idx
		am.stop_voice()
		am.play_voice(voice_id)

	_rebuild_showcase(not instant_text and not _instant_transitions())

	if _card_tween and _card_tween.is_valid():
		_card_tween.kill()
	if not instant_text and not _instant_transitions():
		dialogue_card.modulate.a = 0.0
		_card_tween = create_tween()
		_card_tween.tween_property(dialogue_card, "modulate:a", 1.0, 0.24).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	else:
		dialogue_card.modulate.a = 1.0

	if _type_tween and _type_tween.is_valid():
		_type_tween.kill()
	dialogue_text.text = _caption()
	if instant_text:
		dialogue_text.visible_ratio = 1.0
		_sync_hint_label()
	else:
		dialogue_text.visible_ratio = 0.0
		_sync_hint_label()
		_type_tween = create_tween()
		_type_tween.tween_property(dialogue_text, "visible_ratio", 1.0, 1.55)
		_type_tween.tween_callback(_sync_hint_label)

func _start_bg_motion(idx: int) -> void:
	if _bg_tween and _bg_tween.is_valid():
		_bg_tween.kill()
	if _instant_transitions():
		return
	var vp: Vector2 = get_viewport().get_visible_rect().size
	if vp.x < 100.0:
		vp = Vector2(1280, 720)
	if SCENES[idx]["id"] == "fulya_rifki":
		return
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
	if is_instance_valid(_truck_sprite):
		_truck_sprite.queue_free()
		_truck_sprite = null
	for c in stage_showcase.get_children():
		stage_showcase.remove_child(c)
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
			t.add_theme_font_size_override("font_size", 27 if portrait else 36)
			t.text = "Beşiktaş'ta Yeni Bir Başlangıç"
			t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			vb.add_child(t)
			var sub := Label.new()
			sub.theme_type_variation = &"WoodTitleLabel"
			sub.add_theme_font_size_override("font_size", 18)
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
			# Portre solda (telefonda üstte), kamyon harita dokusuyla aynı uzayda.
			var card := _make_portrait_card(TEX_RIFKI, "Kral Rıfkı", "Fulya Hal Patronu", Vector2(124, 124) if portrait else Vector2(168, 168))
			var holder := Control.new()
			holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
			holder.add_child(card)
			card.size = card.get_combined_minimum_size()
			var offset := Vector2(0, -vp.y * 0.13) if portrait else Vector2(-vp.x * 0.28, 0)
			card.position = (offset - card.size * 0.5).round()
			stage_showcase.add_child(holder)
			_show_hal_truck(vp, portrait, animate)

		"balcony_start":
			var frame := PanelContainer.new()
			frame.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			var wrap := VBoxContainer.new()
			wrap.add_theme_constant_override("separation", 8)
			frame.add_child(wrap)

			var blbl := Label.new()
			blbl.theme_type_variation = &"WoodTitleLabel"
			blbl.add_theme_font_size_override("font_size", 18)
			blbl.text = "İki raf, bir poşet, dört ortak"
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

func _show_hal_truck(vp: Vector2, portrait: bool, animate: bool) -> void:
	if bg_image.texture == null:
		return
	var size_px := bg_image.texture.get_size()
	var zoom := maxf(vp.x / size_px.x, vp.y / size_px.y) * (1.04 if portrait else 1.16)
	bg_image.size = (size_px * zoom).ceil()
	var focus := Vector2(0.45, 0.55) if portrait else Vector2(0.46, 0.58)
	bg_image.position = (vp * Vector2(0.5, 0.52) - bg_image.size * focus).clamp(vp - bg_image.size, Vector2.ZERO).round()
	_truck_sprite = Sprite2D.new()
	_truck_sprite.texture = TEX_TRUCK
	_truck_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_truck_sprite.scale = Vector2.ONE * (size_px.x * zoom * 0.105 / TEX_TRUCK.get_width())
	bg_image.add_child(_truck_sprite)
	var wheel_offset := Vector2(0, TEX_TRUCK.get_height() * _truck_sprite.scale.y * 0.34)
	var start := Vector2(0.379, 0.665) * bg_image.size - wheel_offset
	var stop := (Vector2(0.473, 0.583) if portrait else Vector2(0.611, 0.456)) * bg_image.size - wheel_offset
	_truck_sprite.flip_h = true
	_truck_sprite.position = start if animate else stop
	if animate:
		var tw := create_tween()
		tw.tween_property(_truck_sprite, "position", stop, 4.0).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
		_stage_tweens.append(tw)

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
	if _transitioning or (_tour_overlay != null and _tour_overlay.is_open):
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
		_on_advance_pressed()
		accept_event()
	elif event is InputEventScreenTouch and event.pressed:
		_on_advance_pressed()
		accept_event()

func _unhandled_input(event: InputEvent) -> void:
	if _transitioning or (_tour_overlay != null and _tour_overlay.is_open):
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
	var now := Time.get_ticks_msec()
	if now - _last_press < 220:
		return
	_last_press = now
	if dialogue_text.visible_ratio < 0.99:
		if _type_tween and _type_tween.is_valid():
			_type_tween.kill()
		dialogue_text.visible_ratio = 1.0
		_sync_hint_label()
		return
	if _scene_idx < SCENES.size() - 1:
		_show_scene(_scene_idx + 1, false)
	else:
		_finish_intro()

func _finish_intro() -> void:
	if _transitioning:
		return
	_transitioning = true
	if _opening and _opening.is_valid():
		_opening.kill()
	next_btn.disabled = true
	skip_btn.disabled = true
	if get_tree().root.has_node("AudioManager"):
		var am = get_tree().root.get_node("AudioManager")
		if am.has_method("stop_voice"):
			am.stop_voice()
	if _instant_transitions():
		GameState.mark_intro_seen()
		get_tree().change_scene_to_file(MAIN_SCENE)
		return
	fade_rect.visible = true
	fade_rect.modulate = Color(1, 1, 1, 0)
	var tw := create_tween()
	tw.tween_property(fade_rect, "modulate:a", 1.0, 0.35)
	tw.tween_callback(func():
		GameState.mark_intro_seen()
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
