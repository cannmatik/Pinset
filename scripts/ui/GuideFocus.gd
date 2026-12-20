extends Control
## Visual only. Real buttons keep pointer, touch and gamepad input.
var targets: Array[Rect2] = []
var context := Rect2()
var shade := 0.0
var arrow := TextureRect.new()
var elapsed := 0.0

func point_at(button: Button) -> void:
	if not is_instance_valid(button) or targets.is_empty():
		arrow.hide()
		elapsed = 0.0
		return
	arrow.show()
	var r := targets.front() as Rect2
	var bounce := roundf(5*sin(elapsed*5))
	arrow.pivot_offset = arrow.size*0.5
	arrow.rotation_degrees = 0
	var stack := button.get_parent()
	if stack is VBoxContainer and stack.get_child(0) != button and stack.get_child(0).visible:
		var side := 1 if r.get_center().x < size.x*0.5 else -1
		arrow.rotation_degrees = 90*side
		arrow.position = (r.get_center()-arrow.pivot_offset+Vector2(side*(r.size.x*0.5+32+bounce),0)).round()
	else:
		arrow.position = Vector2(r.get_center().x-16,r.position.y-52-bounce).round()

func _process(delta: float) -> void:
	if arrow.visible: elapsed += delta

func _ready() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	texture_filter = TEXTURE_FILTER_NEAREST
	set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	resized.connect(queue_redraw)
	arrow.texture = preload("res://assets/ui/icons/icon_guide_arrow.png")
	arrow.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	arrow.size = Vector2(32,40)
	arrow.mouse_filter = MOUSE_FILTER_IGNORE
	arrow.hide()
	add_child(arrow)

func show_targets(rects: Array[Rect2], keep: Rect2, alpha: float) -> void:
	if targets == rects and context == keep and shade == alpha: return
	targets = rects
	context = keep
	shade = alpha
	queue_redraw()

func _draw() -> void:
	if targets.is_empty(): return
	var pieces: Array[Rect2] = [Rect2(Vector2.ZERO,size)]
	var holes := targets.duplicate()
	if context.has_area(): holes.append(context)
	for rect in holes:
		var rest: Array[Rect2] = []
		for part in pieces:
			var h := part.intersection(rect.grow(4))
			if not h.has_area():
				rest.append(part)
				continue
			rest.append(Rect2(part.position.x,part.position.y,part.size.x,h.position.y-part.position.y))
			rest.append(Rect2(part.position.x,h.end.y,part.size.x,part.end.y-h.end.y))
			rest.append(Rect2(part.position.x,h.position.y,h.position.x-part.position.x,h.size.y))
			rest.append(Rect2(h.end.x,h.position.y,part.end.x-h.end.x,h.size.y))
		pieces = rest
	for part in pieces:
		if part.has_area(): draw_rect(part,Color(0.08,0.035,0.01,shade))
	for target in targets:
		var r := target.grow(3)
		draw_rect(r,Color("441e0c"),false,6)
		draw_rect(r,Color("ffc13b"),false,3)
		for corner in [r.position,r.end,Vector2(r.position.x,r.end.y),Vector2(r.end.x,r.position.y)]:
			draw_rect(Rect2(corner-Vector2(3,3),Vector2(6,6)),Color("fff9b2"))
