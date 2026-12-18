extends Node
class_name TouchScrollHelper
## All game panels share one fixed page viewport. The existing ScrollContainer
## provides clipping and layout, never a draggable or inertial list.

var scroll: ScrollContainer
var footer := VBoxContainer.new()
var prev := Button.new()
var forward := Button.new()
var count := Label.new()
var pages: Array[int] = [0]
var page := 0
var spans: Array[Vector2i] = []
var signature := Vector3i.ZERO
var pending := 0
var last_position := 0

static func attach(view: ScrollContainer) -> TouchScrollHelper:
	if view.has_meta("touch_scroll_helper"): return view.get_meta("touch_scroll_helper")
	var pager := TouchScrollHelper.new()
	pager.name = "TouchScrollHelper"
	pager.scroll = view
	view.scroll_deadzone = 100000
	view.follow_focus = false
	view.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
	view.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	view.set_meta("touch_scroll_helper",pager)
	view.add_child(pager)
	return pager

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	footer.name = "PageNavigation"
	footer.alignment = BoxContainer.ALIGNMENT_END
	footer.hide()
	var row := HBoxContainer.new()
	footer.add_child(row)
	var paper := PanelContainer.new()
	paper.theme_type_variation = &"ParchmentCard"
	paper.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	paper.add_child(count)
	for c in [prev,paper,forward]:
		row.add_child(c)
		if c is Button:
			c.theme_type_variation = &"WoodButton"
			c.custom_minimum_size = Vector2(104,48)
	count.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	count.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	count.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	count.theme_type_variation = &"InkBoldLabel"
	prev.text = "Önceki"
	forward.text = "Sonraki"
	prev.pressed.connect(turn.bind(-1))
	forward.pressed.connect(turn.bind(1))
	scroll.visibility_changed.connect(_reset)
	get_viewport().gui_focus_changed.connect(_focus)
	_mount.call_deferred()

func _mount() -> void:
	if not is_inside_tree(): return
	var parent := scroll.get_parent()
	parent.add_child(footer)
	parent.move_child(footer,scroll.get_index()+1)
	prev.focus_neighbor_right=forward.get_path()
	forward.focus_neighbor_left=prev.get_path()
	_reset()

func _reset() -> void:
	page=0
	last_position=0
	signature=Vector3i.ZERO
	pending=0
	scroll.scroll_vertical=0
	footer.hide()

func _input(e: InputEvent) -> void:
	if not scroll.is_visible_in_tree(): return
	if e is InputEventMouseButton and e.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN] and scroll.get_global_rect().has_point(scroll.get_global_mouse_position()):
		get_viewport().set_input_as_handled()
	if e is InputEventPanGesture and scroll.get_global_rect().has_point(scroll.get_global_mouse_position()):
		get_viewport().set_input_as_handled()
	if e is InputEventKey and e.pressed and footer.visible and e.keycode in [KEY_PAGEUP,KEY_PAGEDOWN]:
		turn(1 if e.keycode==KEY_PAGEDOWN else -1)
		get_viewport().set_input_as_handled()

func _focus(c: Control) -> void:
	if footer.visible and scroll.is_ancestor_of(c): reveal(c)

func reveal(c: Control) -> void:
	var y := roundi(c.get_global_rect().get_center().y-scroll.global_position.y)+scroll.scroll_vertical
	var dest := 0
	while dest+1<pages.size() and pages[dest+1]<=y: dest+=1
	if dest!=page: turn(dest-page)

func turn(step: int) -> void:
	page=clampi(page+step,0,pages.size()-1)
	_display()
	if InputHelper.is_gamepad() and footer.visible:
		(forward if not forward.disabled else prev).grab_focus.call_deferred()

func _available() -> int:
	var parent := scroll.get_parent() as Control
	var room := roundi(parent.size.y)
	for c in parent.get_children():
		if c is Control and c!=scroll and c!=footer and c.visible:
			room -= roundi(c.size.y)+parent.get_theme_constant("separation")
	return room

func _display() -> void:
	footer.visible=pages.size()>1
	var dest := pages[page]
	if footer.visible:
		prev.disabled = page==0
		forward.disabled = page==pages.size()-1
		count.text = "%d / %d" % [page+1,pages.size()]
		var gap: int = scroll.get_parent().get_theme_constant("separation")
		var height := 48
		if page+1<pages.size(): height=maxi(height,_available()-gap-(pages[page+1]-dest))
		footer.custom_minimum_size.y=height
	pending=3
	last_position=dest
	scroll.scroll_vertical=dest

func _measure(n: Control, height: int) -> void:
	if not n.visible or n is ScrollBar or n.is_queued_for_deletion(): return
	var top := roundi(n.global_position.y-scroll.global_position.y)+scroll.scroll_vertical
	var end := top+ceili(n.size.y)
	if n.size.y<=height and (n is PanelContainer or n is BaseButton or n is Label or n is TextureRect or n is Range or n is RichTextLabel):
		spans.append(Vector2i(top,end))
		return
	for c in n.get_children():
		if c is Control: _measure(c,height)

func _process(_delta: float) -> void:
	if not scroll.is_visible_in_tree() or not footer.is_inside_tree(): return
	var room := _available()
	var total := roundi(scroll.get_v_scroll_bar().max_value)
	var state := Vector3i(roundi(scroll.size.x),room,total)
	if room<100: return
	if signature!=state:
		signature=state
		pages=[0]
		var height: int = room-48-scroll.get_parent().get_theme_constant("separation")
		if total>room+1:
			spans.clear()
			_measure(scroll,height)
			spans.sort_custom(func(a,b):return a.x<b.x)
			var start := 0
			while start+height<total:
				var cut := start+height
				for i in range(spans.size()-1,-1,-1):
					var span := spans[i]
					if span.x<=start: break
					if span.x<cut and span.y>cut: cut=span.x
				if cut-start<48: cut=start+height
				pages.append(cut)
				start=cut
		page=clampi(page,0,pages.size()-1)
		_display()
	if pending>0:
		pending-=1
		scroll.scroll_vertical=pages[page]
		last_position=scroll.scroll_vertical
	elif scroll.scroll_vertical!=last_position:
		if scroll.scroll_vertical==0: turn(-page)
		else: scroll.scroll_vertical=last_position
