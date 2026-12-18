extends Node
class_name TouchScrollHelper

## Bir ScrollContainer'a parmakla / fareyle doğrudan sürükleyerek kaydırma
## (touch-drag + momentum) davranışı ekler. Kartların üstünden tutup
## kaydırılabilir; sağdaki ince scrollbar şeridi kendi işini yapmaya devam eder.
##
## Kullanım: TouchScrollHelper.attach($VBox/Scroll)

const DRAG_THRESHOLD := 10.0
const SCROLLBAR_STRIP := 18.0
const MOMENTUM_DECAY := 9.0
const MOMENTUM_STOP := 12.0
const MOMENTUM_MAX := 6000.0
const FLICK_WINDOW_MSEC := 90

const PASS_CLASSES: Array[String] = [
	"PanelContainer", "MarginContainer", "BoxContainer", "FlowContainer",
	"GridContainer", "CenterContainer", "Label", "RichTextLabel",
	"TextureRect", "ColorRect", "ProgressBar", "NinePatchRect"
]

var scroll: ScrollContainer

var _pressing := false          # basış var, henüz sürükleme eşiği aşılmamış olabilir
var _dragging := false
var _active_touch_idx := -1     # >= 0 iken gerçek dokunma aktif (mouse yok sayılır)
var _from_mouse := false
var _start_pos := Vector2.ZERO
var _last_pos := Vector2.ZERO
var _pos_y := 0.0
var _pos_x := 0.0
var _velocity := Vector2.ZERO
var _last_move_msec := 0
var _swallow_mouse_release := false
var _press_target: BaseButton = null


static func attach(p_scroll: ScrollContainer) -> TouchScrollHelper:
	if p_scroll == null:
		return null
	if p_scroll.has_meta("touch_scroll_helper"):
		var existing = p_scroll.get_meta("touch_scroll_helper")
		if is_instance_valid(existing):
			return existing as TouchScrollHelper
	var helper := TouchScrollHelper.new()
	helper.name = "TouchScrollHelper"
	helper.scroll = p_scroll
	p_scroll.scroll_deadzone = 12
	p_scroll.follow_focus = true
	p_scroll.set_meta("touch_scroll_helper", helper)
	p_scroll.add_child(helper)
	helper._prepare_children(p_scroll)
	return helper


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	set_process(true)
	if scroll != null:
		scroll.tree_entered.connect(func(): _prepare_children(scroll))


# ---------------------------------------------------------------- mouse_filter
func _prepare_children(node: Node) -> void:
	if node is Control and node != scroll:
		_make_pass(node as Control)
	if not node.child_entered_tree.is_connected(_on_child_entered):
		node.child_entered_tree.connect(_on_child_entered)
	for c in node.get_children():
		if c != self:
			_prepare_children(c)


func _on_child_entered(child: Node) -> void:
	if child == self:
		return
	_prepare_children(child)


func _make_pass(c: Control) -> void:
	if c is BaseButton or (c is Range and not (c is ProgressBar)):
		return
	if c is ScrollContainer or c is LineEdit or c is TextEdit or c is OptionButton:
		return
	if c.mouse_filter != Control.MOUSE_FILTER_STOP:
		return
	for cls in PASS_CLASSES:
		if c.is_class(cls):
			c.mouse_filter = Control.MOUSE_FILTER_PASS
			return


# ----------------------------------------------------------------------- input
func _to_local(p: Vector2) -> Vector2:
	return scroll.get_global_transform_with_canvas().affine_inverse() * p


func _can_start_at(p: Vector2) -> bool:
	if scroll == null or not scroll.is_visible_in_tree():
		return false
	var lp := _to_local(p)
	if lp.x < 0.0 or lp.y < 0.0 or lp.x > scroll.size.x or lp.y > scroll.size.y:
		return false
	var strip := SCROLLBAR_STRIP
	var vb := scroll.get_v_scroll_bar()
	if vb != null and vb.visible:
		strip = maxf(strip, vb.size.x)
	if lp.x > scroll.size.x - strip:
		return false
	if scroll.horizontal_scroll_mode != ScrollContainer.SCROLL_MODE_DISABLED:
		var hb := scroll.get_h_scroll_bar()
		if hb != null and hb.visible and lp.y > scroll.size.y - maxf(strip, hb.size.y):
			return false
	# Slider / metin kutusu üzerinden başlayan basışlar kaydırmayı tetiklemesin.
	if _find_blocking_control(scroll, p) != null:
		return false
	return true


func _find_blocking_control(node: Node, p: Vector2) -> Control:
	for c in node.get_children():
		if c == self:
			continue
		if c is Control:
			var ctl := c as Control
			if not ctl.is_visible_in_tree():
				continue
			if (ctl is Slider or ctl is LineEdit or ctl is TextEdit) and \
					ctl.get_global_rect().has_point(p):
				return ctl
		var r := _find_blocking_control(c, p)
		if r != null:
			return r
	return null


func _find_button_at(node: Node, p: Vector2) -> BaseButton:
	for c in node.get_children():
		if c == self:
			continue
		var r := _find_button_at(c, p)
		if r != null:
			return r
		if c is BaseButton:
			var b := c as BaseButton
			if b.is_visible_in_tree() and b.get_global_rect().has_point(p):
				return b
	return null


func _input(event: InputEvent) -> void:
	if scroll == null or not is_instance_valid(scroll):
		return
	if event is InputEventScreenTouch:
		_handle_touch(event as InputEventScreenTouch)
	elif event is InputEventScreenDrag:
		_handle_touch_drag(event as InputEventScreenDrag)
	elif event is InputEventMouseButton:
		_handle_mouse_button(event as InputEventMouseButton)
	elif event is InputEventMouseMotion:
		_handle_mouse_motion(event as InputEventMouseMotion)


func _handle_touch(e: InputEventScreenTouch) -> void:
	if e.device == InputEvent.DEVICE_ID_EMULATION:
		return # gerçek fareden türetilmiş; fare olayı zaten işleniyor
	if e.pressed:
		if _active_touch_idx != -1 and _active_touch_idx != e.index:
			return
		if _can_start_at(e.position):
			_active_touch_idx = e.index
			_from_mouse = false
			_begin_press(e.position)
	else:
		if e.index != _active_touch_idx:
			return
		_active_touch_idx = -1
		_end_press()


func _handle_touch_drag(e: InputEventScreenDrag) -> void:
	if e.device == InputEvent.DEVICE_ID_EMULATION:
		return
	if e.index != _active_touch_idx or not _pressing:
		return
	_move_to(e.position)


func _handle_mouse_button(e: InputEventMouseButton) -> void:
	if e.button_index != MOUSE_BUTTON_LEFT:
		return
	if e.device == InputEvent.DEVICE_ID_EMULATION or _active_touch_idx != -1:
		# Dokunmadan türetilmiş fare olayı: kaydırma sürüyorsa yut.
		if not e.pressed:
			if _dragging or _swallow_mouse_release:
				_swallow_mouse_release = false
				scroll.get_viewport().set_input_as_handled()
		elif _dragging:
			scroll.get_viewport().set_input_as_handled()
		return
	if e.pressed:
		if _can_start_at(e.position):
			_from_mouse = true
			_begin_press(e.position)
	else:
		if _swallow_mouse_release:
			_swallow_mouse_release = false
			scroll.get_viewport().set_input_as_handled()
		if _pressing and _from_mouse:
			_end_press()


func _handle_mouse_motion(e: InputEventMouseMotion) -> void:
	if e.device == InputEvent.DEVICE_ID_EMULATION or _active_touch_idx != -1:
		if _dragging:
			scroll.get_viewport().set_input_as_handled()
		return
	if not (_pressing and _from_mouse):
		return
	if not (e.button_mask & MOUSE_BUTTON_MASK_LEFT):
		_end_press()
		return
	_move_to(e.position)


# ----------------------------------------------------------------- drag logic
func _begin_press(p: Vector2) -> void:
	_pressing = true
	_dragging = false
	_start_pos = p
	_last_pos = p
	_velocity = Vector2.ZERO
	_pos_y = float(scroll.scroll_vertical)
	_pos_x = float(scroll.scroll_horizontal)
	_last_move_msec = Time.get_ticks_msec()
	_press_target = _find_button_at(scroll, p)


func _move_to(p: Vector2) -> void:
	if not _pressing:
		return
	if not scroll.is_visible_in_tree():
		_cancel()
		return
	if not _dragging:
		if p.distance_to(_start_pos) <= DRAG_THRESHOLD:
			return
		_dragging = true
		_swallow_mouse_release = true
		_cancel_button_press()
		_last_pos = _start_pos
	scroll.get_viewport().set_input_as_handled()
	var d := p - _last_pos
	_last_pos = p
	var now := Time.get_ticks_msec()
	var dt := maxf(0.001, float(now - _last_move_msec) / 1000.0)
	_last_move_msec = now
	var inst := Vector2(-d.x, -d.y) / dt
	_velocity = _velocity.lerp(inst, 0.5)
	_scroll_by(-d)


func _scroll_by(d: Vector2) -> void:
	var vb := scroll.get_v_scroll_bar()
	var max_y := maxf(0.0, vb.max_value - vb.page) if vb != null else 0.0
	_pos_y = clampf(_pos_y + d.y, 0.0, max_y)
	scroll.scroll_vertical = roundi(_pos_y)
	if scroll.horizontal_scroll_mode != ScrollContainer.SCROLL_MODE_DISABLED:
		var hb := scroll.get_h_scroll_bar()
		var max_x := maxf(0.0, hb.max_value - hb.page) if hb != null else 0.0
		_pos_x = clampf(_pos_x + d.x, 0.0, max_x)
		scroll.scroll_horizontal = roundi(_pos_x)


func _end_press() -> void:
	var was_dragging := _dragging
	_pressing = false
	_dragging = false
	_press_target = null
	if was_dragging:
		scroll.get_viewport().set_input_as_handled()
		if Time.get_ticks_msec() - _last_move_msec > FLICK_WINDOW_MSEC:
			_velocity = Vector2.ZERO
		_velocity = _velocity.limit_length(MOMENTUM_MAX)
		if scroll.horizontal_scroll_mode == ScrollContainer.SCROLL_MODE_DISABLED:
			_velocity.x = 0.0
	else:
		_velocity = Vector2.ZERO


func _cancel() -> void:
	_pressing = false
	_dragging = false
	_active_touch_idx = -1
	_velocity = Vector2.ZERO
	_press_target = null


## Sürükleme başlarken basılı kalmış düğmeyi iptal et (yanlışlıkla tıklanmasın).
func _cancel_button_press() -> void:
	var b := _press_target
	_press_target = null
	if b == null or not is_instance_valid(b):
		return
	if not b.disabled:
		b.disabled = true
		b.disabled = false
	b.release_focus()


func _process(delta: float) -> void:
	if scroll == null or not is_instance_valid(scroll):
		return
	if _pressing:
		# Parmak durdu ama basılı: hız sıfıra yaklaşsın
		if _dragging and Time.get_ticks_msec() - _last_move_msec > FLICK_WINDOW_MSEC:
			_velocity = Vector2.ZERO
		return
	if _velocity.length() < MOMENTUM_STOP:
		_velocity = Vector2.ZERO
		return
	if not scroll.is_visible_in_tree():
		_velocity = Vector2.ZERO
		return
	_pos_y = float(scroll.scroll_vertical) if absf(_pos_y - scroll.scroll_vertical) > 1.5 else _pos_y
	_pos_x = float(scroll.scroll_horizontal) if absf(_pos_x - scroll.scroll_horizontal) > 1.5 else _pos_x
	var before := Vector2(_pos_x, _pos_y)
	_scroll_by(_velocity * delta)
	var moved := Vector2(_pos_x, _pos_y) - before
	if absf(_velocity.y) > 0.0 and absf(moved.y) < 0.001:
		_velocity.y = 0.0
	if absf(_velocity.x) > 0.0 and absf(moved.x) < 0.001:
		_velocity.x = 0.0
	_velocity *= exp(-MOMENTUM_DECAY * delta)
