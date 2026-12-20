extends Node
class_name TouchScrollHelper
## Keep native wheel and focus handling. A vertical touch can start on a button.
var hint := Sprite2D.new()
var scrolled := false
var enabled := true
var restore_ratio := -1.0
var fitted_ratio := 0.0
var last_extent := 0.0
var last_offset := 0
var scroll: ScrollContainer
var finger := -1
var origin := Vector2.ZERO
var start_offset := 0
var dragging := false

static func attach(view: ScrollContainer) -> TouchScrollHelper:
	if view.has_meta("touch_scroll_helper"): return view.get_meta("touch_scroll_helper")
	var helper := TouchScrollHelper.new()
	helper.name = "TouchScrollHelper"
	helper.scroll = view
	view.scroll_deadzone = 10
	view.follow_focus = true
	helper.set_enabled(true)
	view.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	if not PlatformService.mobile_ui: view.get_v_scroll_bar().custom_minimum_size.x = 16
	view.set_meta("touch_scroll_helper",helper)
	view.add_child(helper)
	return helper

func set_enabled(value: bool) -> void:
	enabled = value
	scroll.vertical_scroll_mode = (ScrollContainer.SCROLL_MODE_SHOW_NEVER if PlatformService.mobile_ui else ScrollContainer.SCROLL_MODE_AUTO) if value else ScrollContainer.SCROLL_MODE_DISABLED

func extent() -> float:
	var bar := scroll.get_v_scroll_bar()
	return maxf(0,bar.max_value-bar.page) if enabled else 0.0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	scroll.visibility_changed.connect(reset)
	get_viewport().size_changed.connect(_resize)
	if PlatformService.mobile_ui:
		hint.texture = preload("res://assets/ui/icons/icon_guide_arrow.png")
		hint.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		hint.scale = Vector2.ONE*32.0/hint.texture.get_height()
		hint.z_index = 3
		hint.hide()
		scroll.add_child(hint)
		scroll.scroll_started.connect(_on_drag)
	else:
		hint.free()
	scroll.get_v_scroll_bar().changed.connect(_update_hint,CONNECT_DEFERRED)
	scroll.get_v_scroll_bar().value_changed.connect(_offset_changed)
	get_viewport().gui_focus_changed.connect(_focus)

func _notification(what: int) -> void:
	if what==NOTIFICATION_APPLICATION_FOCUS_OUT or what==NOTIFICATION_APPLICATION_PAUSED:
		_release()

func _release() -> void:
	if dragging and is_instance_valid(scroll):
		scroll.propagate_notification(Control.NOTIFICATION_SCROLL_END)
	dragging = false
	finger = -1

func _input(event: InputEvent) -> void:
	if not scroll.is_visible_in_tree(): return
	if event is InputEventScreenTouch:
		if not event.pressed:
			if event.index==finger: _release()
		elif finger<0 and extent()>1 and scroll.get_global_rect().has_point(event.position):
			finger=event.index
			origin=event.position
			start_offset=scroll.scroll_vertical
	elif event is InputEventScreenDrag and event.index==finger:
		var delta: Vector2 = event.position-origin
		if not dragging:
			if delta.length()<scroll.scroll_deadzone: return
			if absf(delta.x)>absf(delta.y):
				_release()
				return
			dragging=true
			scroll.propagate_notification(Control.NOTIFICATION_SCROLL_BEGIN)
			if PlatformService.mobile_ui: _on_drag()
		scroll.scroll_vertical = roundi(start_offset-delta.y)
		get_viewport().set_input_as_handled()
	elif event is InputEventMouseMotion and dragging and event.device==InputEvent.DEVICE_ID_EMULATION:
		get_viewport().set_input_as_handled()

func _on_drag() -> void:
	scrolled = true
	hint.hide()

func _offset_changed(value: float) -> void:
	if restore_ratio<0:
		last_offset = roundi(value)
	if value>1 and PlatformService.mobile_ui: _on_drag()

func _update_hint() -> void:
	if not is_instance_valid(scroll) or not scroll.is_inside_tree(): return
	if restore_ratio<0: last_extent = extent()
	if not PlatformService.mobile_ui: return
	hint.position = Vector2(scroll.size.x-24,scroll.size.y-20).round()
	hint.visible = not scrolled and extent()>1 and scroll.scroll_vertical==0

func _resize() -> void:
	if not scroll.is_visible_in_tree() or restore_ratio>=0: return
	_release()
	# A tablet may fit the whole list in landscape. Keep the reading position
	# until the next orientation with overflow or an explicit page change.
	restore_ratio = clampf(last_offset/last_extent,0.0,1.0) if last_extent>1 else fitted_ratio
	for i in 4:
		await get_tree().process_frame
		if not is_inside_tree() or restore_ratio<0: return
	fitted_ratio = restore_ratio if extent()<=1 else 0.0
	scroll.scroll_vertical = roundi(restore_ratio*extent())
	restore_ratio = -1
	last_offset = scroll.scroll_vertical
	_update_hint()

func reset() -> void:
	_release()
	scrolled = false
	fitted_ratio = 0.0
	restore_ratio = -1
	last_offset = 0
	scroll.scroll_vertical = 0
	_update_hint.call_deferred()

func _focus(c: Control) -> void:
	if InputHelper.is_gamepad() and scroll.is_ancestor_of(c):
		reveal.call_deferred(c)

func reveal(c: Control) -> void:
	if not is_instance_valid(c) or not c.is_visible_in_tree() or not scroll.is_ancestor_of(c): return
	var target := c
	var parent := c.get_parent()
	while parent != scroll:
		if parent is PanelContainer and parent.size.y <= scroll.size.y:
			target = parent
			break
		parent = parent.get_parent()
	scroll.ensure_control_visible(target)

func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or not scroll.is_visible_in_tree(): return
	var bar := scroll.get_v_scroll_bar()
	if extent()<=1: return
	var step := maxi(48,roundi(bar.page)-48)
	match event.keycode:
		KEY_PAGEUP: scroll.scroll_vertical -= step
		KEY_PAGEDOWN: scroll.scroll_vertical += step
		KEY_HOME: reset()
		KEY_END: scroll.scroll_vertical = ceili(bar.max_value)
		_: return
	get_viewport().set_input_as_handled()
