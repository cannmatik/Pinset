extends Control
## PİNSET Açılış Ekranı (Başlık Menüsü): %100 piksel sanat, tüm çözünürlüklere ve gamepad'e uyumlu.

const INTRO_SCENE := "res://scenes/IntroCutscene.tscn"
const MAIN_SCENE := "res://scenes/Main.tscn"
const WORLD_TOUR_SCRIPT := preload("res://scripts/ui/WorldTourOverlay.gd")

@onready var bg_image: TextureRect = $BgClip/BgImage
@onready var safe_margin: MarginContainer = $SafeMargin
@onready var main_frame: PanelContainer = $SafeMargin/CenterWrap/MainFrame
@onready var title_label: Label = $SafeMargin/CenterWrap/MainFrame/VBox/TitleLabel
@onready var subtitle_label: Label = $SafeMargin/CenterWrap/MainFrame/VBox/SubtitleLabel
@onready var chibi_row: HBoxContainer = $SafeMargin/CenterWrap/MainFrame/VBox/ShowcaseCard/VBox/ChibiRow
@onready var primary_btn: Button = $SafeMargin/CenterWrap/MainFrame/VBox/ButtonsVBox/PrimaryBtn
@onready var explore_world_btn: Button = $SafeMargin/CenterWrap/MainFrame/VBox/ButtonsVBox/ExploreWorldBtn
@onready var intro_btn: Button = $SafeMargin/CenterWrap/MainFrame/VBox/ButtonsVBox/IntroBtn
@onready var new_game_btn: Button = $SafeMargin/CenterWrap/MainFrame/VBox/ButtonsVBox/NewGameBtn
@onready var account_row: BoxContainer = $SafeMargin/CenterWrap/MainFrame/VBox/AccountBox/AccountRow
@onready var account_name_lbl: Label = $SafeMargin/CenterWrap/MainFrame/VBox/AccountBox/AccountRow/InfoCol/NameLabel
@onready var account_email_lbl: Label = $SafeMargin/CenterWrap/MainFrame/VBox/AccountBox/AccountRow/InfoCol/EmailLabel
@onready var auth_btn: Button = $SafeMargin/CenterWrap/MainFrame/VBox/AccountBox/AccountRow/AuthBtn
@onready var fade_rect: ColorRect = $FadeRect

var _is_google_signed_in: bool = false
var _tour_overlay: Control = null

var _transitioning: bool = false
var _bg_tween: Tween = null
var _hop_tweens: Array[Tween] = []

func _ready() -> void:
	GameState.simulation_active = false
	if get_tree().root.has_node("AudioManager"):
		get_tree().root.get_node("AudioManager").play_bgm("bgm_title_theme", 0.5)

	primary_btn.pressed.connect(_on_primary_pressed)
	explore_world_btn.pressed.connect(_on_explore_world_pressed)
	intro_btn.pressed.connect(_on_intro_pressed)
	new_game_btn.pressed.connect(_on_new_game_pressed)
	auth_btn.pressed.connect(_on_auth_pressed)
	_tour_overlay = WORLD_TOUR_SCRIPT.new()
	_tour_overlay.name = "WorldTourOverlay"
	add_child(_tour_overlay)
	if EventBus.has_signal("cloud_auth_changed"):
		EventBus.connect("cloud_auth_changed", func(_info): _refresh_account_box())
	if EventBus.has_signal("cloud_save_loaded"):
		EventBus.connect("cloud_save_loaded", func(_src): _cancel_restart())

	get_viewport().size_changed.connect(_apply_responsive)
	_refresh_account_box()
	_refresh_buttons()
	_apply_responsive()
	_start_animations()
	call_deferred("_focus_default")
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--verify-intro-shots="):
			_check_verify_intro_shots()
			return
	if GameState.needs_intro():
		call_deferred("_start_mandatory_intro")

func _start_mandatory_intro() -> void:
	if _transitioning:
		return
	_transitioning = true
	get_tree().change_scene_to_file(INTRO_SCENE)

func _refresh_buttons() -> void:
	var has_save: bool = GameState.has_existing_save()
	var seen: bool = GameState.intro_seen
	if seen:
		primary_btn.text = "Atölyeye Devam Et"
	else:
		primary_btn.text = "Oyuna Başla"
	new_game_btn.visible = has_save
	new_game_btn.text = "Vazgeç" if _reset_armed else "Yeni Oyun"
	explore_world_btn.visible = not _reset_armed
	intro_btn.text = "Kaydı silip başlat" if _reset_armed else "Hikayeyi İzle (İntro)"
	if _reset_armed:
		primary_btn.text = "Gün %d  •  Tüm ilerleme silinecek" % GameState.day
	primary_btn.disabled = _reset_armed

	var visible_btns: Array[Button] = [primary_btn, explore_world_btn, intro_btn]
	if _reset_armed:
		visible_btns.erase(primary_btn)
		visible_btns.erase(explore_world_btn)
	if new_game_btn.visible:
		visible_btns.append(new_game_btn)
	if is_instance_valid(auth_btn) and auth_btn.visible and not _reset_armed:
		visible_btns.append(auth_btn)
	for i in range(visible_btns.size()):
		var prev_b: Button = visible_btns[(i - 1 + visible_btns.size()) % visible_btns.size()]
		var next_b: Button = visible_btns[(i + 1) % visible_btns.size()]
		visible_btns[i].focus_neighbor_top = prev_b.get_path()
		visible_btns[i].focus_neighbor_bottom = next_b.get_path()

func _get_cloud_service() -> Node:
	if is_inside_tree():
		return get_tree().root.get_node_or_null("CloudSaveService")
	return null

func _refresh_account_box() -> void:
	if not is_inside_tree():
		return
	var cs: Node = _get_cloud_service()
	var info: Dictionary = {}
	if cs != null and cs.has_method("get_user_info"):
		var raw: Variant = cs.call("get_user_info")
		if typeof(raw) == TYPE_DICTIONARY:
			info = raw
	var is_google: bool = bool(info.get("is_google", false))
	var busy: bool = bool(info.get("busy", false))
	var dname: String = String(info.get("display_name", ""))
	var email: String = String(info.get("email", ""))
	_is_google_signed_in = is_google

	if is_google:
		account_name_lbl.theme_type_variation = &"InkBoldLabel"
		account_name_lbl.text = dname if dname != "" else "Google Hesabı"
		account_email_lbl.text = email
		account_email_lbl.visible = email != ""
		auth_btn.custom_minimum_size = Vector2(96, 48)
		auth_btn.text = "Bekle..." if busy else "Çıkış Yap"
		auth_btn.disabled = busy
	else:
		account_name_lbl.theme_type_variation = &"InkMutedLabel"
		account_name_lbl.text = "Misafir Hesap"
		account_email_lbl.visible = false
		auth_btn.custom_minimum_size = Vector2(180, 48)
		auth_btn.text = "Bağlanıyor..." if busy else "Google ile Giriş Yap"
		auth_btn.disabled = busy
	if _reset_armed:
		if str(info.get("uid",""))!=_reset_uid:
			_cancel_restart()
		else: auth_btn.disabled=true

func _on_auth_pressed() -> void:
	var cs: Node = _get_cloud_service()
	if cs == null:
		EventBus.toast_requested.emit("Bulut hesap servisi henüz hazır değil.", "info")
		return
	if _is_google_signed_in:
		if cs.has_method("sign_out"):
			cs.call("sign_out")
	else:
		if cs.has_method("sign_in_with_google"):
			cs.call("sign_in_with_google")

func _focus_default() -> void:
	if is_instance_valid(primary_btn):
		primary_btn.grab_focus()

func _apply_responsive() -> void:
	PlatformService.sync_responsive_viewport_scale(get_window())
	var vp: Vector2 = get_viewport().get_visible_rect().size
	if vp.x < 100.0 or vp.y < 100.0:
		return
	PlatformService.apply_safe_area_margins(safe_margin, 14)

	var portrait: bool = PlatformService.is_portrait(vp)
	account_row.vertical = portrait
	var card_w: float = roundf(minf(vp.x - 32.0, 480.0 if portrait else 640.0))
	main_frame.custom_minimum_size = Vector2(card_w, 0.0)
	title_label.add_theme_font_size_override("font_size", 40 if portrait else 60)
	subtitle_label.add_theme_font_size_override("font_size", 20 if portrait else 30)

	var slot_sz: Vector2 = Vector2(48, 52) if portrait else Vector2(64, 68)
	chibi_row.add_theme_constant_override("separation", 8 if portrait else 16)
	for slot in chibi_row.get_children():
		if slot is Control:
			(slot as Control).custom_minimum_size = slot_sz

	_reset_bg_pan(vp)

func _reset_bg_pan(vp: Vector2) -> void:
	if _bg_tween and _bg_tween.is_valid():
		_bg_tween.kill()
	bg_image.size = vp + Vector2(84.0, 60.0)
	bg_image.position = Vector2(-12.0, -18.0)
	_bg_tween = create_tween()
	_bg_tween.set_loops()
	_bg_tween.tween_property(bg_image, "position", Vector2(-68.0, -34.0), 18.0).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	_bg_tween.tween_property(bg_image, "position", Vector2(-12.0, -18.0), 18.0).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)

func _start_animations() -> void:
	for tw in _hop_tweens:
		if tw and tw.is_valid():
			tw.kill()
	_hop_tweens.clear()

	fade_rect.visible = true
	fade_rect.modulate = Color(1, 1, 1, 1)
	var ft := create_tween()
	ft.tween_property(fade_rect, "modulate:a", 0.0, 0.35)
	ft.tween_callback(func(): fade_rect.visible = false)

	var idx: int = 0
	for slot in chibi_row.get_children():
		if slot.get_child_count() == 0:
			continue
		var sp := slot.get_child(0) as Control
		if sp == null:
			continue
		sp.position.y = 0.0
		var tw := create_tween()
		tw.set_loops()
		if idx > 0:
			tw.tween_interval(0.14 * float(idx))
		tw.tween_property(sp, "position:y", -5.0, 0.35).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_OUT)
		tw.tween_property(sp, "position:y", 0.0, 0.35).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN)
		tw.tween_interval(0.65)
		_hop_tweens.append(tw)
		idx += 1

func _on_explore_world_pressed() -> void:
	if _transitioning or _reset_armed or _tour_overlay == null:
		return
	_tour_overlay.open_tour(0)

func _on_primary_pressed() -> void:
	if _reset_armed or (_tour_overlay != null and _tour_overlay.is_open): return
	if not GameState.needs_intro():
		_change_scene(MAIN_SCENE)
	else:
		_change_scene(INTRO_SCENE)

var _reset_armed := false
var _reset_uid := ""

func _on_intro_pressed() -> void:
	if _transitioning: return
	if _reset_armed:
		if _reset_uid != CloudSaveService.uid:
			_cancel_restart()
			return
		if not GameState.start_new_game():
			_cancel_restart()
			new_game_btn.text = "Kayıt yazılamadı • Tekrar dene"
			return
	_change_scene(INTRO_SCENE)

func _cancel_restart() -> void:
	_reset_armed = false
	_refresh_account_box()
	_refresh_buttons()
	if new_game_btn.visible: new_game_btn.grab_focus()

func _unhandled_input(event: InputEvent) -> void:
	if _tour_overlay != null and _tour_overlay.is_open:
		return
	if _reset_armed and event.is_action_pressed("ui_cancel"):
		_cancel_restart()
		get_viewport().set_input_as_handled()

func _on_new_game_pressed() -> void:
	if _transitioning: return
	if _reset_armed:
		_cancel_restart()
		return
	_reset_uid = CloudSaveService.uid
	_reset_armed = true
	_refresh_account_box()
	_refresh_buttons()
	# The same double tap safely cancels. Confirm on a separate button.
	new_game_btn.grab_focus()

func _change_scene(target_path: String) -> void:
	if _transitioning:
		return
	_transitioning = true
	fade_rect.visible = true
	fade_rect.modulate = Color(1, 1, 1, 0)
	var tw := create_tween()
	tw.tween_property(fade_rect, "modulate:a", 1.0, 0.35)
	tw.tween_callback(func():
		get_tree().change_scene_to_file(target_path)
	)

func _check_verify_intro_shots() -> void:
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--verify-intro-shots="):
			var out_dir: String = arg.substr("--verify-intro-shots=".length())
			_capture_and_forward(out_dir)
			return

func _capture_and_forward(out_dir: String) -> void:
	DirAccess.make_dir_recursive_absolute(out_dir)
	var vp: Vector2i = DisplayServer.window_get_size()
	var prefix := "9x16" if vp.x < 700 else ("16x10" if vp.y == 800 else "16x9")
	for _i in range(18):
		await get_tree().process_frame
	fade_rect.visible = false
	var img: Image = get_viewport().get_texture().get_image()
	if img != null:
		img.save_png(out_dir.path_join(prefix + "_title.png"))
	get_tree().change_scene_to_file(INTRO_SCENE)
