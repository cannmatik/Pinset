extends Node
## Oyuncunun o an Dokunmatik mi, Fare/Klavye mi yoksa Gamepad/Steam Deck mi kullandığını canlı algılar.

enum InputMode { TOUCH, KEYBOARD_MOUSE, GAMEPAD }

signal input_mode_changed(new_mode: InputMode)

const CURSOR_ARROW_PATH := "res://assets/ui/cursor_pinset_pixel.png"
const CURSOR_POINTER_PATH := "res://assets/ui/cursor_pinset_pointer.png"
const CURSOR_HOTSPOT := Vector2(2, 2)

var current_mode: InputMode = InputMode.KEYBOARD_MOUSE

func _ready() -> void:
	if OS.has_feature("mobile"):
		current_mode = InputMode.TOUCH
	_setup_desktop_cursors()
	get_tree().node_added.connect(_on_node_added)
	_apply_pointer_cursor_tree.call_deferred()

func _setup_desktop_cursors() -> void:
	if DisplayServer.get_name() == "headless":
		return
	if OS.has_feature("mobile") or OS.has_feature("android") or OS.has_feature("ios"):
		return
	# On Web, web/pinset_shell.html + web/loader.js enforce crisp 32x32 data:image/png cursors
	# (avoiding Windows/Safari blob: URL cursor invisibility on WebGL canvases) while keeping
	# Godot's "default" vs "pointer" shape transitions intact.
	if OS.has_feature("web"):
		Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
		Input.set_custom_mouse_cursor(null, Input.CURSOR_ARROW)
		Input.set_custom_mouse_cursor(null, Input.CURSOR_POINTING_HAND)
		return
	var arrow_tex := load(CURSOR_ARROW_PATH) as Texture2D
	if arrow_tex != null:
		Input.set_custom_mouse_cursor(arrow_tex, Input.CURSOR_ARROW, CURSOR_HOTSPOT)
	var pointer_tex := load(CURSOR_POINTER_PATH) as Texture2D
	if pointer_tex != null:
		Input.set_custom_mouse_cursor(pointer_tex, Input.CURSOR_POINTING_HAND, CURSOR_HOTSPOT)

func _on_node_added(node: Node) -> void:
	if node is BaseButton:
		var btn := node as BaseButton
		if btn.mouse_default_cursor_shape == Control.CURSOR_ARROW:
			btn.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND

func _apply_pointer_cursor_tree() -> void:
	var scene := get_tree().current_scene
	if scene == null:
		return
	for n in scene.find_children("*", "BaseButton", true, false):
		_on_node_added(n)

func _input(event: InputEvent) -> void:
	var detected: InputMode = current_mode
	if event is InputEventScreenTouch or event is InputEventScreenDrag:
		detected = InputMode.TOUCH
	elif event is InputEventJoypadButton or (event is InputEventJoypadMotion and absf(event.axis_value) > 0.25):
		detected = InputMode.GAMEPAD
	elif event is InputEventKey or event is InputEventMouseButton:
		detected = InputMode.KEYBOARD_MOUSE

	if detected != current_mode:
		current_mode = detected
		input_mode_changed.emit(current_mode)

func is_gamepad() -> bool:
	return current_mode == InputMode.GAMEPAD

func is_touch() -> bool:
	return current_mode == InputMode.TOUCH
