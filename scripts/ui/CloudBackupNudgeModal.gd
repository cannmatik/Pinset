extends CanvasLayer
## Raisa Hoca Atölye Ziyareti: Oyuncu biraz ilerleyince tek tıkla Google Bulut Yedekleme önerisi (1 kez)

signal closed

@onready var root: Control = $Root
@onready var dim_rect: ColorRect = $Root/Dim
@onready var card: PanelContainer = $Root/Center/Card
@onready var close_btn: Button = $Root/Center/Card/VBox/Header/CloseBtn
@onready var actions_row: BoxContainer = $Root/Center/Card/VBox/ActionsRow
@onready var google_btn: Button = $Root/Center/Card/VBox/ActionsRow/GoogleSignInBtn
@onready var later_btn: Button = $Root/Center/Card/VBox/ActionsRow/LaterBtn

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(_close)
	later_btn.pressed.connect(_close)
	google_btn.pressed.connect(_on_google_pressed)
	dim_rect.gui_input.connect(_on_dim_input)
	get_viewport().size_changed.connect(_sync_responsive)
	if EventBus.has_signal("cloud_backup_nudge_requested"):
		EventBus.cloud_backup_nudge_requested.connect(open_nudge)
	if EventBus.has_signal("cloud_auth_changed"):
		EventBus.cloud_auth_changed.connect(_on_cloud_auth_changed)
	_wire_focus()

func open_nudge() -> void:
	if _is_google_connected():
		return
	if GameState.modal_open or not GameState.active_crisis.is_empty() or GameState.sude_tour_active:
		return
	var p := get_parent()
	if p != null and "showing_besiktas_map" in p and bool(p.get("showing_besiktas_map")):
		return
	_sync_responsive()
	visible = true
	if EventBus.has_signal("cloud_backup_nudge_visibility_changed"):
		EventBus.cloud_backup_nudge_visibility_changed.emit(true)
	if InputHelper.is_gamepad():
		google_btn.grab_focus()

func close_nudge() -> void:
	_close()

func _close() -> void:
	if visible:
		visible = false
		if EventBus.has_signal("cloud_backup_nudge_visibility_changed"):
			EventBus.cloud_backup_nudge_visibility_changed.emit(false)
		closed.emit()

func _on_google_pressed() -> void:
	if CloudSaveService.has_method("sign_in_with_google"):
		CloudSaveService.sign_in_with_google()
	_close()

func _on_cloud_auth_changed(user_info: Dictionary) -> void:
	if bool(user_info.get("is_google", false)):
		_close()

func _is_google_connected() -> bool:
	return bool(CloudSaveService.get("is_google_signed_in"))

func _on_dim_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		_close()
	elif event is InputEventScreenTouch and event.pressed:
		_close()

func _unhandled_input(event: InputEvent) -> void:
	if not visible:
		return
	if event.is_action_pressed("ui_close_modal"):
		_close()
		get_viewport().set_input_as_handled()

func _sync_responsive() -> void:
	if card == null or actions_row == null:
		return
	var vp: Vector2 = get_viewport().get_visible_rect().size
	var compact: bool = vp.y > vp.x or vp.x < 680.0
	var target_w: float = clampf(vp.x - 28.0, 280.0, 500.0)
	card.custom_minimum_size = Vector2(target_w, 0.0)
	actions_row.vertical = compact

func _wire_focus() -> void:
	google_btn.focus_neighbor_right = later_btn.get_path()
	google_btn.focus_neighbor_bottom = later_btn.get_path()
	google_btn.focus_neighbor_top = close_btn.get_path()
	later_btn.focus_neighbor_left = google_btn.get_path()
	later_btn.focus_neighbor_top = google_btn.get_path()
	close_btn.focus_neighbor_bottom = google_btn.get_path()
