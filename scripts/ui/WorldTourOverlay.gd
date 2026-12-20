extends Control
## PİNSET — 8 Duraklı Sinematik Piksel Dünya Turu ("Pinset Dünyasını Keşfet").
## %100 piksel sanat (TEXTURE_FILTER_NEAREST), sıfır OS emojisi, sıfır teknik jargon.

signal closed

const TEX_CLOSE := preload("res://assets/ui/icons/icon_close_x.png")
const TEX_MAP := preload("res://assets/ui/icons/icon_map_besiktas.png")

const AUTO_INTERVAL_NO_VOICE := 5.5
const POST_VOICE_DELAY := 1.2
const FINAL_STOP_HOLD := 2.5

const CHIBI_PATHS := {
	"can": "res://assets/nano_banana_3/can_chibi_sprite_hd.png",
	"doga": "res://assets/nano_banana_3/doga_chibi_sprite_hd.png",
	"dogac": "res://assets/nano_banana_3/dogac_chibi_sprite_hd.png",
	"sude": "res://assets/nano_banana_3/sude_chibi_sprite_hd.png",
	"raisa": "res://assets/nano_banana_3/raisa_hoca_chibi_sprite_hd.png",
	"rifki_portrait": "res://assets/ui/kral_rifki_portre_pixel.png",
	"rifki_truck": "res://assets/ui/kral_rifki_truck_pixel.png",
}

const FALLBACK_BG := "res://assets/map/besiktas.png"
const BALCONY_UNDERLAY := "res://assets/nano_banana_3/workshop_scenery_backdrop.jpg"

const STOPS := [
	{
		"title": "Beşiktaş Kuş Bakışı",
		"short": "Beşiktaş",
		"bg": "res://assets/map/besiktas.png",
		"desc": "Vapur iskelesinden yokuşlara uzanan canlı Beşiktaş haritasında mahalle mahalle büyü.",
		"badges": ["6 Semt", "Canlı Harita", "Esnaf Rotaları"],
		"actors": [],
		"pan": Vector2(-28, -14),
	},
	{
		"title": "Doğaç & Sude’nin Balkonu",
		"short": "Balkon",
		"bg": "res://assets/nano_banana_3/ev_ve_balkon_cutout.png",
		"underlay": BALCONY_UNDERLAY,
		"desc": "Her şey iki raf, bir fısfıs ve komşulara giden ilk istiridye sepetiyle bu balkonda başlıyor.",
		"badges": ["Balkonun İlk 2 Rafı", "İlk Hasat", "Sıcak Başlangıç"],
		"actors": ["dogac", "sude"],
		"pan": Vector2(24, -10),
	},
	{
		"title": "Ihlamurdere & Komşu Sokağı",
		"short": "Ihlamurdere",
		"bg": "res://assets/map/ihlamurdere.webp",
		"desc": "Antrenman çıkışı uğrayan müdavimler ve ilk düzenli teslimatların sıcak mahalle sokağı.",
		"badges": ["Mahalle Büfeleri", "İlk Siftah", "Komşu Güveni"],
		"actors": ["can", "doga"],
		"pan": Vector2(-26, -12),
	},
	{
		"title": "Köyiçi Çarşısı",
		"short": "Köyiçi",
		"bg": "res://assets/map/koyici.png",
		"desc": "Esnafın sesinin yükseldiği çarşıda adını duyur, ilk büyük kasa siparişlerini kap.",
		"badges": ["Balıkçılar Çarşısı", "İlk Kontrat", "Çadır Yolu"],
		"actors": [],
		"pan": Vector2(22, -14),
	},
	{
		"title": "Akaretler & Şef Masaları",
		"short": "Akaretler",
		"bg": "res://assets/map/akaretler.webp",
		"desc": "Sıraevlerin mutfakları tazeliğe bakar; şitake ve aslan yelesi burada başköşeye oturur.",
		"badges": ["Şef Restoranları", "Kör Tadım", "Taze Hasat"],
		"actors": ["sude"],
		"pan": Vector2(-24, -10),
	},
	{
		"title": "Meydan • İskele & Sahil",
		"short": "İskele",
		"bg": "res://assets/map/meydan_iskele.webp",
		"desc": "İlk vapurun düdüğünden maç çıkışına kadar kalabalık sofralara sıcak kasa yetiştir.",
		"badges": ["Vapur İskelesi", "Maç Günü", "Karşı Yaka"],
		"actors": [],
		"pan": Vector2(24, -12),
	},
	{
		"title": "Fulya Hal — Kral Rıfkı’nın Kalesi",
		"short": "Fulya Hal",
		"bg": "res://assets/map/fulya_hal.webp",
		"desc": "Hal tekelinin merkezi! Rıfkı’nın kamyonu burada döner; fişleri topla, kendi partini kur.",
		"badges": ["Rıfkı’nın Kamyonu", "Fatura İzleri", "Büyük Rekabet"],
		"actors": ["rifki_portrait", "rifki_truck"],
		"pan": Vector2(-28, -14),
	},
	{
		"title": "Ortaköy & Büyüyen Tesisler",
		"short": "Ortaköy",
		"bg": "res://assets/map/ortakoy.png",
		"desc": "Balkondan konteynere, çadırdan modern atölyeye: Raisa Hoca rehberliğinde tüm semt sofranda.",
		"badges": ["Boğaz Terası", "Büyüyen Tesis", "Beşiktaş %100"],
		"actors": ["raisa"],
		"pan": Vector2(20, -12),
	},
]

var current_stop: int = 0
var is_open: bool = false
var _auto_play: bool = false
var _auto_elapsed: float = 0.0
var _voice_active_for_stop: bool = false
var _voice_ended_delay: float = -1.0
var _tour_finished_state: bool = false
var _voice_pulse_t: float = 0.0
var _prev_focus: Control = null
var _fade_tween: Tween = null
var _ken_tween: Tween = null
var _desc_tween: Tween = null
var _actor_tweens: Array[Tween] = []

var _bg_clip: Control
var _bg_prev: TextureRect
var _bg_curr: TextureRect
var _tint: ColorRect
var _backing: ColorRect
var _safe_margin: MarginContainer
var _step_lbl: Label
var _auto_btn: Button
var _close_btn: Button
var _auto_bar: ProgressBar
var _badges_row: HFlowContainer
var _actors_row: HBoxContainer
var _title_lbl: Label
var _desc_lbl: Label
var _dots_row: HBoxContainer
var _prev_btn: Button
var _next_btn: Button
var _card: PanelContainer
var _ui_built: bool = false
var _composited_bgs: Dictionary = {}

func _instant() -> bool:
	return DisplayServer.get_name() == "headless" or ("--isolated-test" in OS.get_cmdline_user_args()) or ("--isolated-test" in OS.get_cmdline_args())

func _full_rect(c: Control) -> void:
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	c.grow_horizontal = Control.GROW_DIRECTION_BOTH
	c.grow_vertical = Control.GROW_DIRECTION_BOTH

func _ready() -> void:
	visible = false
	top_level = true
	z_index = 100
	mouse_filter = Control.MOUSE_FILTER_STOP
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
	process_mode = Node.PROCESS_MODE_ALWAYS
	_build_ui()
	get_viewport().size_changed.connect(_apply_layout)
	if get_tree().root.has_node("AudioManager"):
		var am := get_tree().root.get_node("AudioManager")
		if am.has_signal("voice_finished") and not am.voice_finished.is_connected(_on_voice_finished):
			am.voice_finished.connect(_on_voice_finished)

func _build_ui() -> void:
	if _ui_built:
		return
	_ui_built = true

	_backing = ColorRect.new()
	_backing.color = Color(0.06, 0.035, 0.02, 1.0)
	_full_rect(_backing)
	_backing.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(_backing)

	_bg_clip = Control.new()
	_bg_clip.clip_contents = true
	_full_rect(_bg_clip)
	_bg_clip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_bg_clip)

	_bg_prev = TextureRect.new()
	_bg_prev.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_bg_prev.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_bg_prev.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_bg_prev.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bg_prev.visible = false
	_bg_clip.add_child(_bg_prev)

	_bg_curr = TextureRect.new()
	_bg_curr.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_bg_curr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_bg_curr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_bg_curr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bg_clip.add_child(_bg_curr)

	_tint = ColorRect.new()
	_tint.color = Color(0.07, 0.04, 0.02, 0.34)
	_full_rect(_tint)
	_tint.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_tint)

	_safe_margin = MarginContainer.new()
	_full_rect(_safe_margin)
	_safe_margin.mouse_filter = Control.MOUSE_FILTER_PASS
	add_child(_safe_margin)

	var layout := VBoxContainer.new()
	layout.add_theme_constant_override("separation", 10)
	layout.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	layout.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_safe_margin.add_child(layout)

	# Üst Çubuk
	var top_bar := HFlowContainer.new()
	top_bar.add_theme_constant_override("h_separation", 8)
	top_bar.add_theme_constant_override("v_separation", 6)
	layout.add_child(top_bar)

	var step_pill := PanelContainer.new()
	step_pill.theme_type_variation = &"BrassPill"
	step_pill.custom_minimum_size = Vector2(0, 48)
	step_pill.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top_bar.add_child(step_pill)
	var step_row := HBoxContainer.new()
	step_row.add_theme_constant_override("separation", 6)
	step_pill.add_child(step_row)
	var map_ico := TextureRect.new()
	map_ico.texture = TEX_MAP
	map_ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	map_ico.custom_minimum_size = Vector2(20, 20)
	map_ico.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	map_ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	map_ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	step_row.add_child(map_ico)
	_step_lbl = Label.new()
	_step_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_step_lbl.clip_text = true
	_step_lbl.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	step_row.add_child(_step_lbl)

	_auto_btn = Button.new()
	_auto_btn.name = "AutoBtn"
	_auto_btn.text = "Otomatik Tur"
	_auto_btn.theme_type_variation = &"WoodButton"
	_auto_btn.custom_minimum_size = Vector2(124, 48)
	_auto_btn.pressed.connect(_on_auto_btn_pressed)
	top_bar.add_child(_auto_btn)

	_close_btn = Button.new()
	_close_btn.name = "CloseBtn"
	_close_btn.text = "Kapat"
	_close_btn.icon = TEX_CLOSE
	_close_btn.tooltip_text = "Kapat (Esc)"
	_close_btn.theme_type_variation = &"WoodButton"
	_close_btn.custom_minimum_size = Vector2(96, 48)
	_close_btn.pressed.connect(close_tour)
	top_bar.add_child(_close_btn)

	_auto_bar = ProgressBar.new()
	_auto_bar.theme_type_variation = &"GreenProgressBar"
	_auto_bar.show_percentage = false
	_auto_bar.custom_minimum_size.y = 8
	_auto_bar.max_value = 100.0
	_auto_bar.value = 0.0
	_auto_bar.visible = false
	layout.add_child(_auto_bar)

	# Orta Sahne (karakter/kamyon vitrini + rozetler)
	var stage_spacer := VBoxContainer.new()
	stage_spacer.size_flags_vertical = Control.SIZE_EXPAND_FILL
	stage_spacer.alignment = BoxContainer.ALIGNMENT_END
	stage_spacer.add_theme_constant_override("separation", 10)
	stage_spacer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layout.add_child(stage_spacer)

	_actors_row = HBoxContainer.new()
	_actors_row.alignment = BoxContainer.ALIGNMENT_CENTER
	_actors_row.add_theme_constant_override("separation", 14)
	_actors_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	stage_spacer.add_child(_actors_row)

	_badges_row = HFlowContainer.new()
	_badges_row.alignment = FlowContainer.ALIGNMENT_CENTER
	_badges_row.add_theme_constant_override("h_separation", 8)
	_badges_row.add_theme_constant_override("v_separation", 6)
	_badges_row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	stage_spacer.add_child(_badges_row)

	# Alt Parşömen Bilgi Kartı (merkezli, okunaklı satır genişliği)
	var card_center := CenterContainer.new()
	card_center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	card_center.mouse_filter = Control.MOUSE_FILTER_PASS
	layout.add_child(card_center)

	var card := PanelContainer.new()
	card.name = "TourCard"
	card.theme_type_variation = &"ParchmentCard"
	card.custom_minimum_size = Vector2(920, 0)
	card_center.add_child(card)
	_card = card

	var cbox := VBoxContainer.new()
	cbox.add_theme_constant_override("separation", 10)
	card.add_child(cbox)

	_title_lbl = Label.new()
	_title_lbl.theme_type_variation = &"InkTitleLabel"
	_title_lbl.add_theme_color_override("font_color", Color(0.11, 0.055, 0.025, 1.0))
	_title_lbl.add_theme_font_size_override("font_size", 36)
	_title_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	cbox.add_child(_title_lbl)

	_desc_lbl = Label.new()
	_desc_lbl.theme_type_variation = &"InkLabel"
	_desc_lbl.add_theme_color_override("font_color", Color(0.14, 0.075, 0.035, 1.0))
	_desc_lbl.add_theme_constant_override("line_spacing", 6)
	_desc_lbl.add_theme_font_size_override("font_size", 26)
	_desc_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	cbox.add_child(_desc_lbl)

	_dots_row = HBoxContainer.new()
	_dots_row.alignment = BoxContainer.ALIGNMENT_CENTER
	_dots_row.add_theme_constant_override("separation", 6)
	cbox.add_child(_dots_row)
	for _i in STOPS.size():
		var dot := ColorRect.new()
		dot.custom_minimum_size = Vector2(10, 10)
		dot.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_dots_row.add_child(dot)

	var nav_row := HBoxContainer.new()
	nav_row.add_theme_constant_override("separation", 10)
	cbox.add_child(nav_row)

	_prev_btn = Button.new()
	_prev_btn.name = "PrevBtn"
	_prev_btn.text = "< Önceki"
	_prev_btn.theme_type_variation = &"WoodButton"
	_prev_btn.custom_minimum_size = Vector2(116, 48)
	_prev_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_prev_btn.pressed.connect(func():
		_tour_finished_state = false
		_auto_elapsed = 0.0
		_voice_ended_delay = -1.0
		go_to_stop(current_stop - 1))
	nav_row.add_child(_prev_btn)

	_next_btn = Button.new()
	_next_btn.name = "NextBtn"
	_next_btn.text = "Sonraki >"
	_next_btn.theme_type_variation = &"GreenButton"
	_next_btn.custom_minimum_size = Vector2(116, 48)
	_next_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_next_btn.pressed.connect(func():
		_auto_elapsed = 0.0
		_voice_ended_delay = -1.0
		if current_stop >= STOPS.size() - 1:
			close_tour()
		else:
			go_to_stop(current_stop + 1))
	nav_row.add_child(_next_btn)

	# Focus zinciri (gamepad/klavye)
	var ring: Array[Button] = [_next_btn, _prev_btn, _auto_btn, _close_btn]
	for i in ring.size():
		ring[i].focus_neighbor_left = ring[(i - 1 + ring.size()) % ring.size()].get_path()
		ring[i].focus_neighbor_right = ring[(i + 1) % ring.size()].get_path()
		ring[i].focus_neighbor_top = _close_btn.get_path() if i < 2 else _next_btn.get_path()
		ring[i].focus_neighbor_bottom = _next_btn.get_path() if i >= 2 else _auto_btn.get_path()

func _on_auto_btn_pressed() -> void:
	if _tour_finished_state:
		_tour_finished_state = false
		set_auto_play(true)
		go_to_stop(0, true)
		return
	set_auto_play(not _auto_play)

func _stop_tour_voice() -> void:
	if get_tree() and get_tree().root.has_node("AudioManager"):
		var am := get_tree().root.get_node("AudioManager")
		if String(am._current_voice).begins_with("tour_") and am.has_method("stop_voice"):
			am.stop_voice()
	_voice_active_for_stop = false
	_voice_ended_delay = -1.0

func _on_voice_finished(id: String) -> void:
	if not is_open or not _auto_play:
		return
	if id == "tour_%d" % current_stop:
		_voice_active_for_stop = false
		_voice_ended_delay = 0.0

func _enter_finished_state() -> void:
	_auto_play = false
	_tour_finished_state = true
	_voice_active_for_stop = false
	_voice_ended_delay = -1.0
	_auto_elapsed = 0.0
	if _auto_bar:
		_auto_bar.visible = false
	if _auto_btn:
		_auto_btn.text = "Turu Tekrar İzle"
		_auto_btn.theme_type_variation = &"GreenButton"
	if _next_btn:
		_next_btn.text = "Oyuna Dön"

func open_tour(start_idx: int = 0) -> void:
	_build_ui()
	if not is_open:
		_prev_focus = get_viewport().gui_get_focus_owner()
	is_open = true
	_tour_finished_state = false
	visible = true
	_apply_layout()
	move_to_front()
	set_auto_play(not _instant())
	go_to_stop(start_idx, false)
	if is_inside_tree():
		_next_btn.call_deferred("grab_focus")

func close_tour() -> void:
	if not is_open:
		return
	is_open = false
	_auto_play = false
	_tour_finished_state = false
	_stop_tour_voice()
	_kill_tweens()
	visible = false
	if is_instance_valid(_prev_focus) and _prev_focus.is_inside_tree() and _prev_focus.is_visible_in_tree():
		_prev_focus.call_deferred("grab_focus")
	_prev_focus = null
	closed.emit()

func set_auto_play(enabled: bool) -> void:
	_auto_play = enabled
	_auto_elapsed = 0.0
	_voice_ended_delay = -1.0
	if _auto_btn:
		if _tour_finished_state and not enabled:
			_auto_btn.text = "Turu Tekrar İzle"
			_auto_btn.theme_type_variation = &"GreenButton"
		else:
			_auto_btn.text = "Duraklat" if enabled else "Devam Et"
			_auto_btn.theme_type_variation = &"ActiveTabButton" if enabled else &"WoodButton"
	if _auto_bar:
		_auto_bar.visible = enabled
		_auto_bar.value = 0.0

func go_to_stop(idx: int, play_sfx: bool = true) -> void:
	_build_ui()
	_stop_tour_voice()
	var n := STOPS.size()
	current_stop = ((idx % n) + n) % n
	_auto_elapsed = 0.0
	_voice_pulse_t = 0.0
	_tour_finished_state = false
	var st: Dictionary = STOPS[current_stop]

	_step_lbl.text = "%d / %d  •  %s" % [current_stop + 1, n, str(st.short)]
	_title_lbl.text = str(st.title)
	_desc_lbl.text = str(st.desc)
	_prev_btn.disabled = current_stop == 0
	_next_btn.text = "Oyuna Dön" if current_stop == n - 1 else "Sonraki >"
	if _auto_play:
		_auto_btn.text = "Duraklat"
		_auto_btn.theme_type_variation = &"ActiveTabButton"
		_auto_bar.visible = true
		_auto_bar.value = 0.0

	if _desc_tween and _desc_tween.is_valid():
		_desc_tween.kill()
	if _instant():
		_desc_lbl.visible_ratio = 1.0
	else:
		_desc_lbl.visible_ratio = 0.0
		_desc_tween = create_tween()
		_desc_tween.tween_property(_desc_lbl, "visible_ratio", 1.0, 0.65)

	# Noktalar
	for i in _dots_row.get_child_count():
		var dot := _dots_row.get_child(i) as ColorRect
		if i == current_stop:
			dot.color = Color(0.141, 0.071, 0.031, 1.0)
			dot.custom_minimum_size = Vector2(18, 10)
		elif i < current_stop:
			dot.color = Color(0.24, 0.52, 0.16, 1.0)
			dot.custom_minimum_size = Vector2(10, 10)
		else:
			dot.color = Color(0.55, 0.42, 0.28, 0.65)
			dot.custom_minimum_size = Vector2(10, 10)

	# Rozetler
	for c in _badges_row.get_children():
		_badges_row.remove_child(c)
		c.queue_free()
	for badge_text in st.badges:
		var p := PanelContainer.new()
		p.theme_type_variation = &"BrassPill"
		p.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var lbl := Label.new()
		lbl.text = str(badge_text)
		lbl.add_theme_color_override("font_color", Color(1.0, 0.968, 0.902, 1.0))
		lbl.add_theme_font_size_override("font_size", 20)
		lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
		p.add_child(lbl)
		_badges_row.add_child(p)

	# Arka plan geçişi + Ken Burns
	var bg_path := str(st.bg)
	var underlay_path := str(st.get("underlay", ""))
	var new_tex: Texture2D = _resolve_stop_texture(bg_path, underlay_path)
	_swap_background(new_tex, st.pan)

	# Aktörler
	_rebuild_actors(st.actors)

	if play_sfx and get_tree().root.has_node("AudioManager"):
		get_tree().root.get_node("AudioManager").play_sfx("switch")

	# Durak seslendirmesi (dosya varsa savunmacı çal)
	var voice_id := "tour_%d" % current_stop
	if not _instant() and ResourceLoader.exists("res://assets/audio/voice/" + voice_id + ".mp3") and get_tree().root.has_node("AudioManager"):
		var am := get_tree().root.get_node("AudioManager")
		am.play_voice(voice_id)
		_voice_active_for_stop = true

func _resolve_stop_texture(bg_path: String, underlay_path: String) -> Texture2D:
	if underlay_path != "":
		var cache_key := underlay_path + "|" + bg_path
		if _composited_bgs.has(cache_key):
			return _composited_bgs[cache_key]
		var fg_tex: Texture2D = load(bg_path) if ResourceLoader.exists(bg_path) else null
		var bg_tex: Texture2D = load(underlay_path) if ResourceLoader.exists(underlay_path) else null
		if fg_tex != null and bg_tex != null:
			var bg_img := bg_tex.get_image()
			var fg_img := fg_tex.get_image()
			if bg_img != null and fg_img != null:
				bg_img = bg_img.duplicate()
				fg_img = fg_img.duplicate()
				if bg_img.is_compressed():
					bg_img.decompress()
				if fg_img.is_compressed():
					fg_img.decompress()
				bg_img.convert(Image.FORMAT_RGBA8)
				fg_img.convert(Image.FORMAT_RGBA8)
				var dst_size := bg_img.get_size()
				var scale := minf(float(dst_size.x) / float(fg_img.get_width()), float(dst_size.y) / float(fg_img.get_height())) * 0.96
				var fg_w := maxi(1, roundi(float(fg_img.get_width()) * scale))
				var fg_h := maxi(1, roundi(float(fg_img.get_height()) * scale))
				fg_img.resize(fg_w, fg_h, Image.INTERPOLATE_NEAREST)
				var offset := Vector2i((dst_size.x - fg_w) / 2, (dst_size.y - fg_h) / 2)
				bg_img.blend_rect(fg_img, Rect2i(Vector2i.ZERO, Vector2i(fg_w, fg_h)), offset)
				var combined := ImageTexture.create_from_image(bg_img)
				_composited_bgs[cache_key] = combined
				return combined
		if bg_tex != null:
			return bg_tex
	var tex: Texture2D = load(bg_path) if ResourceLoader.exists(bg_path) else null
	if tex == null and ResourceLoader.exists(FALLBACK_BG):
		tex = load(FALLBACK_BG)
	return tex

func _swap_background(new_tex: Texture2D, pan: Vector2) -> void:
	if _fade_tween and _fade_tween.is_valid():
		_fade_tween.kill()
	if _ken_tween and _ken_tween.is_valid():
		_ken_tween.kill()
	var vp := get_viewport().get_visible_rect().size
	if vp.x < 100.0 or vp.y < 100.0:
		vp = Vector2(1280, 720)
	var pad := Vector2(84.0, 56.0)
	var base_size := vp + pad
	var start_pos := Vector2(-pad.x * 0.5, -pad.y * 0.5) - pan * 0.5
	var end_pos := start_pos + pan

	if not _instant() and _bg_curr.texture != null and _bg_curr.texture != new_tex:
		_bg_prev.texture = _bg_curr.texture
		_bg_prev.position = _bg_curr.position
		_bg_prev.size = _bg_curr.size
		_bg_prev.modulate.a = 1.0
		_bg_prev.visible = true
		_bg_clip.move_child(_bg_prev, 1)
		_fade_tween = create_tween()
		_fade_tween.tween_property(_bg_prev, "modulate:a", 0.0, 0.38).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		_fade_tween.tween_callback(func():
			if is_instance_valid(_bg_prev):
				_bg_prev.visible = false
				_bg_clip.move_child(_bg_prev, 0))
	else:
		_bg_prev.visible = false
		_bg_clip.move_child(_bg_prev, 0)

	_bg_curr.texture = new_tex
	_bg_curr.size = base_size
	_bg_curr.position = start_pos
	if not _instant():
		_ken_tween = create_tween()
		_ken_tween.tween_property(_bg_curr, "position", end_pos, 5.2).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)

func _make_contact_shadow(sz: Vector2) -> Control:
	var wrap := Control.new()
	wrap.custom_minimum_size = sz
	wrap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	wrap.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var col := Color(0.08, 0.04, 0.02, 0.42)
	var mid := ColorRect.new()
	mid.color = col
	mid.mouse_filter = Control.MOUSE_FILTER_IGNORE
	mid.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
	mid.position = Vector2(roundf(sz.x * 0.14), roundf(sz.y * 0.25))
	mid.size = Vector2(roundf(sz.x * 0.72), maxf(2.0, roundf(sz.y * 0.5)))
	wrap.add_child(mid)
	var core := ColorRect.new()
	core.color = col
	core.mouse_filter = Control.MOUSE_FILTER_IGNORE
	core.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
	core.position = Vector2(roundf(sz.x * 0.26), 0.0)
	core.size = Vector2(roundf(sz.x * 0.48), sz.y)
	wrap.add_child(core)
	return wrap

func _rebuild_actors(actor_ids: Array) -> void:
	for tw in _actor_tweens:
		if tw and tw.is_valid():
			tw.kill()
	_actor_tweens.clear()
	for c in _actors_row.get_children():
		_actors_row.remove_child(c)
		c.queue_free()
	var vp := get_viewport().get_visible_rect().size
	var portrait := PlatformService.is_portrait(vp)
	var idx := 0
	for aid in actor_ids:
		var aid_str := str(aid)
		var path: String = CHIBI_PATHS.get(aid_str, "")
		if path == "" or not ResourceLoader.exists(path):
			continue
		var is_truck := aid_str == "rifki_truck"
		var is_portrait_card := aid_str == "rifki_portrait"
		var pic := TextureRect.new()
		pic.texture = load(path)
		pic.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		if is_truck:
			pic.custom_minimum_size = Vector2(132, 82) if portrait else Vector2(176, 108)
		else:
			pic.custom_minimum_size = Vector2(72, 82) if portrait else Vector2(96, 108)
		if is_portrait_card:
			var p_sz := Vector2(82, 82) if portrait else Vector2(104, 104)
			pic.custom_minimum_size = p_sz
			var frame := PanelContainer.new()
			frame.mouse_filter = Control.MOUSE_FILTER_IGNORE
			frame.size_flags_vertical = Control.SIZE_SHRINK_END
			frame.add_child(pic)
			_actors_row.add_child(frame)
		else:
			var stage := Control.new()
			stage.custom_minimum_size = pic.custom_minimum_size + Vector2(0, 6)
			stage.size_flags_vertical = Control.SIZE_SHRINK_END
			stage.mouse_filter = Control.MOUSE_FILTER_IGNORE
			var shadow_sz := Vector2(roundf(pic.custom_minimum_size.x * (0.78 if is_truck else 0.62)), 8.0)
			var shadow := _make_contact_shadow(shadow_sz)
			shadow.position = Vector2(roundf((stage.custom_minimum_size.x - shadow_sz.x) * 0.5), pic.custom_minimum_size.y - 3.0)
			stage.add_child(shadow)
			pic.position = Vector2.ZERO
			pic.size = pic.custom_minimum_size
			stage.add_child(pic)
			_actors_row.add_child(stage)
		if not _instant() and not is_portrait_card:
			var tw := create_tween().set_loops()
			if idx > 0:
				tw.tween_interval(0.14 * float(idx))
			tw.tween_property(pic, "position:y", -6.0, 0.34).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
			tw.tween_property(pic, "position:y", 0.0, 0.34).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN)
			tw.tween_interval(0.6)
			_actor_tweens.append(tw)
		idx += 1

func _process(delta: float) -> void:
	if not is_open or not _auto_play or _instant():
		return
	var is_last := current_stop >= STOPS.size() - 1
	if _voice_active_for_stop:
		var playing := false
		if get_tree() and get_tree().root.has_node("AudioManager"):
			var am := get_tree().root.get_node("AudioManager")
			playing = am._voice_player != null and am._voice_player.playing and String(am._current_voice) == "tour_%d" % current_stop
		if playing:
			_voice_pulse_t += delta
			_auto_bar.value = clampf(15.0 + 60.0 * absf(sin(_voice_pulse_t * 0.6)), 0.0, 80.0)
			return
		_voice_active_for_stop = false
		_voice_ended_delay = 0.0

	if _voice_ended_delay >= 0.0:
		_voice_ended_delay += delta
		var hold := FINAL_STOP_HOLD if is_last else POST_VOICE_DELAY
		_auto_bar.value = clampf((_voice_ended_delay / hold) * 100.0, 0.0, 100.0)
		if _voice_ended_delay >= hold:
			if is_last:
				_enter_finished_state()
			else:
				go_to_stop(current_stop + 1, true)
		return

	_auto_elapsed += delta
	var wait_sec := FINAL_STOP_HOLD if is_last else AUTO_INTERVAL_NO_VOICE
	_auto_bar.value = clampf((_auto_elapsed / wait_sec) * 100.0, 0.0, 100.0)
	if _auto_elapsed >= wait_sec:
		if is_last:
			_enter_finished_state()
		else:
			go_to_stop(current_stop + 1, true)

func _input(event: InputEvent) -> void:
	if not is_open:
		return
	if event.is_action_pressed("ui_cancel") or event.is_action_pressed("ui_close_modal"):
		close_tour()
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("ui_right"):
		_auto_elapsed = 0.0
		_voice_ended_delay = -1.0
		go_to_stop(current_stop + 1)
		get_viewport().set_input_as_handled()
	elif event.is_action_pressed("ui_left"):
		_auto_elapsed = 0.0
		_voice_ended_delay = -1.0
		go_to_stop(current_stop - 1)
		get_viewport().set_input_as_handled()

func _apply_layout() -> void:
	if not _ui_built:
		return
	var vp := get_viewport().get_visible_rect().size
	if vp.x < 100.0 or vp.y < 100.0:
		return
	set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
	position = Vector2.ZERO
	size = vp
	_full_rect(_backing)
	_full_rect(_bg_clip)
	_full_rect(_tint)
	_full_rect(_safe_margin)
	PlatformService.apply_safe_area_margins(_safe_margin, 14)
	var portrait := PlatformService.is_portrait(vp)
	if is_instance_valid(_card):
		_card.custom_minimum_size = Vector2(roundf(minf(vp.x - 32.0, 920.0)), 0.0)
	if is_instance_valid(_title_lbl):
		_title_lbl.add_theme_font_size_override("font_size", 30 if portrait else 40)
	if is_instance_valid(_desc_lbl):
		_desc_lbl.add_theme_font_size_override("font_size", 20 if portrait else 30)
	if is_instance_valid(_step_lbl):
		_step_lbl.add_theme_font_size_override("font_size", 20)
	for btn in [_prev_btn, _next_btn, _auto_btn, _close_btn]:
		if is_instance_valid(btn):
			btn.add_theme_font_size_override("font_size", 20)
	_bg_curr.size = vp + Vector2(84.0, 56.0)
	if _bg_prev.visible:
		_bg_prev.size = _bg_curr.size

func _exit_tree() -> void:
	_kill_tweens()
	if is_instance_valid(_bg_curr):
		_bg_curr.texture = null
	if is_instance_valid(_bg_prev):
		_bg_prev.texture = null
	_composited_bgs.clear()

func _kill_tweens() -> void:
	if _fade_tween and _fade_tween.is_valid():
		_fade_tween.kill()
	if _ken_tween and _ken_tween.is_valid():
		_ken_tween.kill()
	if _desc_tween and _desc_tween.is_valid():
		_desc_tween.kill()
	for tw in _actor_tweens:
		if tw and tw.is_valid():
			tw.kill()
	_actor_tweens.clear()
