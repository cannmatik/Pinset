extends Camera2D
class_name WorkshopCamera

const DRAG_THRESHOLD_PX := 14.0
const MIN_ZOOM := 1.0
const COMPLEX_MIN_ZOOM := 0.72
const MAX_ZOOM := 2.0

var map_navigation := false
var map_zoom_limit := MAX_ZOOM

func _zoom_limit() -> float:
	if map_navigation:
		return map_zoom_limit
	return minf(MAX_ZOOM, 1.0 / _bg_sprite.scale.x) if _bg_sprite != null else MAX_ZOOM
var _follow_target: Node2D
var _follow_lock_until_msec: int = 0

func follow_actor(actor: Node2D) -> void:
	_reset_gesture_state()
	_follow_target = actor
	_follow_lock_until_msec = Time.get_ticks_msec() + 500
	zoom = Vector2.ONE * maxf(minf(1.2, _zoom_limit()), _compute_min_cover_zoom())
	_track_actor()
	reset_smoothing()

func stop_following() -> void:
	_follow_target = null
	_follow_lock_until_msec = 0

func _track_actor() -> void:
	if not is_instance_valid(_follow_target):
		stop_following()
		return
	if not _follow_target.is_visible_in_tree():
		return
	var next := _follow_target.global_position + Vector2(0, -30)
	var jumped := position.distance_to(next) > 150.0
	position = next
	_clamp_to_bounds()
	if jumped:
		reset_smoothing()

func _process(delta: float) -> void:
	if _follow_target != null:
		_track_actor()
	if _modal_blocker.is_valid() and _modal_blocker.call():
		return
	var stick := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down", 0.35)
	if map_navigation and not stick.is_zero_approx() and (_follow_target != null or not get_viewport().gui_get_focus_owner()):
		stop_following()
		position += stick * delta * 400.0 / zoom.x
		_clamp_to_bounds()

var _bg_sprite: Sprite2D = null
var _cover_sprite: Sprite2D = null # Beşiktaş avlu manzarası (oda kesitinden büyük); görünürken min zoom bundan hesaplanır
var _modal_blocker: Callable = Callable()
var _min_zoom_override: float = 0.0

var _touch_points: Dictionary = {}
var _pinch_start_dist: float = 0.0
var _pinch_start_zoom: float = 1.0
var _mouse_dragging: bool = false
var _drag_accum: float = 0.0
var _is_panning: bool = false
var _last_drag_release_msec: int = -1000

func setup(bg: Sprite2D, modal_blocker_cb: Callable) -> void:
	_bg_sprite = bg
	_modal_blocker = modal_blocker_cb
	reset_to_cover()

func set_cover_sprite(sp: Sprite2D) -> void:
	_cover_sprite = sp

func set_min_zoom_override(val: float) -> void:
	_min_zoom_override = maxf(0.0, val)

func is_dragging_or_recent() -> bool:
	if _is_panning or _touch_points.size() >= 2:
		return true
	return (Time.get_ticks_msec() - _last_drag_release_msec) < 140

func reset_to_cover(focus_world_pos: Vector2 = Vector2.ZERO) -> void:
	stop_following()
	var min_z: float = _compute_min_cover_zoom()
	zoom = Vector2(min_z, min_z)
	position = focus_world_pos
	_clamp_to_bounds()

func clamp_now() -> void:
	var min_z: float = _compute_min_cover_zoom()
	var z: float = clampf(zoom.x, min_z, maxf(min_z, _zoom_limit()))
	zoom = Vector2(z, z)
	_clamp_to_bounds()

func _unhandled_input(event: InputEvent) -> void:
	if _modal_blocker.is_valid() and bool(_modal_blocker.call()):
		_reset_gesture_state()
		return
	if _follow_target != null and Time.get_ticks_msec() < _follow_lock_until_msec:
		# Explicit wheel zoom remains responsive; guard stray touch/mouse pan, drag, and pinch gestures.
		if not (event is InputEventMouseButton and (event.button_index == MOUSE_BUTTON_WHEEL_UP or event.button_index == MOUSE_BUTTON_WHEEL_DOWN)):
			_reset_gesture_state()
			return

	if event is InputEventScreenTouch:
		if event.pressed:
			_touch_points[event.index] = event.position
			_drag_accum = 0.0
			_is_panning = false
			if _touch_points.size() == 2:
				var pts := _touch_points.values()
				_pinch_start_dist = maxf(10.0, pts[0].distance_to(pts[1]))
				_pinch_start_zoom = zoom.x
		else:
			_touch_points.erase(event.index)
			if _is_panning:
				_last_drag_release_msec = Time.get_ticks_msec()
			_is_panning = false
			if _touch_points.size() < 2:
				_pinch_start_dist = 0.0

	elif event is InputEventScreenDrag:
		_touch_points[event.index] = event.position
		if _touch_points.size() == 2 and _pinch_start_dist > 0.0:
			var pts := _touch_points.values()
			var cur_dist: float = pts[0].distance_to(pts[1])
			var ratio: float = cur_dist / _pinch_start_dist
			_apply_zoom(_pinch_start_zoom * ratio)
			_is_panning = true
		elif _touch_points.size() == 1:
			_drag_accum += event.relative.length()
			if _drag_accum > DRAG_THRESHOLD_PX:
				stop_following()
				_is_panning = true
				position -= event.relative / maxf(0.2, zoom.x)
				_clamp_to_bounds()

	elif event is InputEventMagnifyGesture:
		_apply_zoom(zoom.x * event.factor)

	elif event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_WHEEL_UP and event.pressed:
			_apply_zoom(zoom.x * 1.1)
		elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN and event.pressed:
			_apply_zoom(zoom.x * 0.9)
		elif event.button_index == MOUSE_BUTTON_LEFT:
			if event.pressed:
				_mouse_dragging = true
				_drag_accum = 0.0
				_is_panning = false
			else:
				_mouse_dragging = false
				if _is_panning:
					_last_drag_release_msec = Time.get_ticks_msec()
				_is_panning = false

	elif event is InputEventMouseMotion and _mouse_dragging and _touch_points.is_empty():
		_drag_accum += event.relative.length()
		if _drag_accum > DRAG_THRESHOLD_PX:
			stop_following()
			_is_panning = true
			position -= event.relative / maxf(0.2, zoom.x)
			_clamp_to_bounds()

func _notification(what: int) -> void:
	if what in [NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_WM_WINDOW_FOCUS_OUT, NOTIFICATION_APPLICATION_PAUSED]:
		_reset_gesture_state()

func _reset_gesture_state() -> void:
	_touch_points.clear()
	_mouse_dragging = false
	_is_panning = false
	_pinch_start_dist = 0.0

func _apply_zoom(new_z: float) -> void:
	stop_following()
	var min_z: float = _compute_min_cover_zoom()
	var clamped: float = clampf(new_z, min_z, maxf(min_z, _zoom_limit()))
	zoom = Vector2(clamped, clamped)
	_clamp_to_bounds()

func _compute_min_cover_zoom() -> float:
	# Atölye görünümünde zemin boşluğunu avlu manzarası kapatır; kamera odaya gereksiz yaklaşmaz (1.0x).
	var cover: Sprite2D = _bg_sprite
	if _cover_sprite != null and is_instance_valid(_cover_sprite) and _cover_sprite.is_visible_in_tree():
		cover = _cover_sprite
	if cover == null or cover.texture == null:
		return MIN_ZOOM
	var vp: Vector2 = get_viewport_rect().size
	var tex_sz: Vector2 = cover.texture.get_size() * cover.scale
	if tex_sz.x <= 1.0 or tex_sz.y <= 1.0:
		return MIN_ZOOM
	var floor_z: float = _min_zoom_override if _min_zoom_override > 0.1 else MIN_ZOOM
	return maxf(floor_z, maxf(vp.x / tex_sz.x, vp.y / tex_sz.y))

func _clamp_to_bounds() -> void:
	if _bg_sprite == null or _bg_sprite.texture == null:
		return
	var vp: Vector2 = get_viewport_rect().size
	var half_view: Vector2 = (vp * 0.5) / maxf(0.2, zoom.x)
	var tex_half: Vector2 = (_bg_sprite.texture.get_size() * _bg_sprite.scale) * 0.5
	var center: Vector2 = _bg_sprite.position
	var max_off_x: float = maxf(0.0, tex_half.x - half_view.x)
	var max_off_y: float = maxf(0.0, tex_half.y - half_view.y)
	position.x = roundf(clampf(position.x, center.x - max_off_x, center.x + max_off_x))
	position.y = roundf(clampf(position.y, center.y - max_off_y, center.y + max_off_y))
