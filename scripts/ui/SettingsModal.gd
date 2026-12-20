extends PanelContainer

signal close_requested

@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var master_slider: HSlider = $VBox/AudioCard/VBox/MasterRow/Slider
@onready var sfx_slider: HSlider = $VBox/AudioCard/VBox/SfxRow/Slider
@onready var music_slider: HSlider = $VBox/AudioCard/VBox/MusicRow/Slider
@onready var account_status_lbl: Label = $VBox/AccountCard/VBox/TopRow/StatusLabel
@onready var sign_in_btn: Button = $VBox/AccountCard/VBox/BtnRow/SignInBtn
@onready var pull_btn: Button = $VBox/AccountCard/VBox/BtnRow/PullBtn
@onready var sign_out_btn: Button = $VBox/AccountCard/VBox/BtnRow/SignOutBtn
@onready var replay_intro_btn: Button = $VBox/ActionRow/ReplayIntroBtn
@onready var guide_btn: Button = $VBox/GuideRow/GuideToggleBtn
@onready var guide_reset_btn: Button = $VBox/GuideRow/GuideResetBtn
@onready var save_btn: Button = $VBox/ActionRow/SaveBtn

func _ready() -> void:
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = SIZE_EXPAND_FILL
	var content := VBoxContainer.new()
	content.size_flags_horizontal = SIZE_EXPAND_FILL
	content.add_theme_constant_override("separation",6)
	var parts := $VBox.get_children()
	$VBox.add_child(scroll)
	scroll.add_child(content)
	for part in parts:
		if part.name!="Header": part.reparent(content,false)
	preload("res://scripts/ui/components/TouchScrollHelper.gd").attach(scroll)
	const TEX_GRAB := preload("res://assets/ui/scroll_grabber_brass.png")
	const TEX_GRAB_HI := preload("res://assets/ui/scroll_grabber_brass_hover.png")
	for sl in [master_slider, sfx_slider, music_slider]:
		sl.custom_minimum_size.y = maxf(sl.custom_minimum_size.y, 48.0)
		sl.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		sl.add_theme_icon_override("grabber", TEX_GRAB)
		sl.add_theme_icon_override("grabber_highlight", TEX_GRAB_HI)
		sl.add_theme_icon_override("grabber_disabled", TEX_GRAB)
	close_btn.pressed.connect(func(): close_requested.emit())
	master_slider.value_changed.connect(func(v: float):
		GameState.settings["master_vol"] = v
		GameState.apply_audio_settings()
	)
	sfx_slider.value_changed.connect(func(v: float):
		GameState.settings["sfx_vol"] = v
		GameState.apply_audio_settings()
	)
	music_slider.value_changed.connect(func(v: float):
		GameState.settings["music_vol"] = v
		GameState.apply_audio_settings()
	)
	replay_intro_btn.pressed.connect(func():
		close_requested.emit()
		get_tree().change_scene_to_file("res://scenes/IntroCutscene.tscn")
	)
	guide_btn.pressed.connect(func():
		GameState.guide_dismissed = not GameState.guide_dismissed
		GameState.save_game()
		EventBus.guide_step_changed.emit(GameState.guide_step)
		refresh()
		EventBus.toast_requested.emit("Raisa rehberi gizlendi." if GameState.guide_dismissed else "Raisa rehberi açıldı!", "info")
	)
	guide_reset_btn.pressed.connect(func():
		GameState.show_guide_again()
		close_requested.emit()
		EventBus.toast_requested.emit("Raisa Hoca rehberi yeniden başladı!", "info")
	)
	sign_in_btn.pressed.connect(func():
		var cs := _get_cloud_service()
		if cs != null and cs.has_method("sign_in_with_google"):
			cs.call("sign_in_with_google")
	)
	pull_btn.pressed.connect(func():
		var cs := _get_cloud_service()
		if cs != null and cs.has_method("pull_cloud_save"):
			cs.call("pull_cloud_save", true)
	)
	sign_out_btn.pressed.connect(func():
		var cs := _get_cloud_service()
		if cs != null and cs.has_method("sign_out"):
			cs.call("sign_out")
	)
	if EventBus.has_signal("cloud_auth_changed"):
		EventBus.connect("cloud_auth_changed", func(_info): refresh())
	save_btn.pressed.connect(func():
		if GameState.save_game():
			EventBus.toast_requested.emit("Bu cihazda kaydedildi.", "success")
	)

	master_slider.focus_neighbor_bottom = sfx_slider.get_path()
	sfx_slider.focus_neighbor_top = master_slider.get_path()
	sfx_slider.focus_neighbor_bottom = music_slider.get_path()
	music_slider.focus_neighbor_top = sfx_slider.get_path()
	music_slider.focus_neighbor_bottom = guide_btn.get_path()
	guide_btn.focus_neighbor_top = music_slider.get_path()
	guide_btn.focus_neighbor_bottom = replay_intro_btn.get_path()
	replay_intro_btn.focus_neighbor_top = guide_btn.get_path()
	replay_intro_btn.focus_neighbor_right = save_btn.get_path()
	replay_intro_btn.focus_neighbor_bottom = close_btn.get_path()
	save_btn.focus_neighbor_top = guide_btn.get_path()
	save_btn.focus_neighbor_left = replay_intro_btn.get_path()
	save_btn.focus_neighbor_bottom = close_btn.get_path()
	close_btn.focus_neighbor_bottom = master_slider.get_path()
	refresh()

func _get_cloud_service() -> Node:
	if get_tree() != null and get_tree().root != null:
		return get_tree().root.get_node_or_null("CloudSaveService")
	return null

func refresh() -> void:
	master_slider.set_value_no_signal(float(GameState.settings.get("master_vol", 0.85)))
	sfx_slider.set_value_no_signal(float(GameState.settings.get("sfx_vol", 0.85)))
	music_slider.set_value_no_signal(float(GameState.settings.get("music_vol", 0.70)))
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
	if is_google:
		account_status_lbl.text = (dname + " (" + email + ")") if (dname != "" and email != "") else (dname if dname != "" else email)
		if info.get("status","")=="Kayıt çakıştı": account_status_lbl.text = "Bulut değişti. Yerel kayıt korundu."
		sign_in_btn.visible = false
		pull_btn.visible = true
		sign_out_btn.visible = true
		pull_btn.disabled = busy
		sign_out_btn.disabled = busy
	else:
		account_status_lbl.text = "Misafir • " + String(info.get("status", "Yerel Kayıt"))
		sign_in_btn.visible = true
		sign_in_btn.text = "Bağlanıyor..." if busy else "Google ile Giriş Yap"
		sign_in_btn.disabled = busy
		pull_btn.visible = false
		sign_out_btn.visible = false
	var guide_on: bool = not bool(GameState.guide_dismissed)
	guide_btn.text = "Raisa rehberi • Açık" if guide_on else "Raisa rehberi • Kapalı"
	guide_btn.theme_type_variation = &"GreenButton" if guide_on else &"WoodButton"
