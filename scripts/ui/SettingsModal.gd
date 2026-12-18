extends PanelContainer

signal close_requested

@onready var close_btn: Button = $VBox/Header/CloseBtn
@onready var master_slider: HSlider = $VBox/AudioCard/VBox/MasterRow/Slider
@onready var sfx_slider: HSlider = $VBox/AudioCard/VBox/SfxRow/Slider
@onready var music_slider: HSlider = $VBox/AudioCard/VBox/MusicRow/Slider
@onready var replay_intro_btn: Button = $VBox/ActionRow/ReplayIntroBtn
@onready var guide_btn: Button = $VBox/GuideBtn
@onready var save_btn: Button = $VBox/ActionRow/SaveBtn

func _ready() -> void:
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
		GameState.show_guide_again()
		close_requested.emit()
		EventBus.toast_requested.emit("Raisa Hoca rehberi yeniden başladı!", "info")
	)
	save_btn.pressed.connect(func():
		GameState.save_game()
		EventBus.toast_requested.emit("Oyun başarıyla kaydedildi!", "success")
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

func refresh() -> void:
	master_slider.set_value_no_signal(float(GameState.settings.get("master_vol", 0.85)))
	sfx_slider.set_value_no_signal(float(GameState.settings.get("sfx_vol", 0.85)))
	music_slider.set_value_no_signal(float(GameState.settings.get("music_vol", 0.70)))
