extends Node
## Oyuncunun o an Dokunmatik mi, Fare/Klavye mi yoksa Gamepad/Steam Deck mi kullandığını canlı algılar.

enum InputMode { TOUCH, KEYBOARD_MOUSE, GAMEPAD }

signal input_mode_changed(new_mode: InputMode)

var current_mode: InputMode = InputMode.KEYBOARD_MOUSE

func _ready() -> void:
	if OS.has_feature("mobile"):
		current_mode = InputMode.TOUCH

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
