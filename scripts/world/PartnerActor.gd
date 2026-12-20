extends Node2D
class_name PartnerActor

signal partner_tapped(actor: PartnerActor)

@onready var selection_ring: Node2D = $SelectionRing
@onready var sprite: Sprite2D = $Sprite
@onready var tap_area: Button = $TapArea

var char_id: String = "can"
var is_selected: bool = false

var _waypoints: Array[Vector2] = []
var _wp_idx: int = 0
var _pause_timer: float = 1.5
var _walk_t: float = 0.0
var _ring_t: float = 0.0
var _move_speed: float = 42.0
var _command_speed: float = 108.0
var _has_command: bool = false
var _command_target: Vector2 = Vector2.ZERO
var _path := PackedVector2Array()
const FloorPlan := preload("res://scripts/world/WorkshopFloor.gd")
var _hold_timer: float = 0.0
var _drag_guard: Callable = Callable()
var _quote_idx: int = 0
var tool: Sprite2D = null
var _work_time := 0.0
var _rng := RandomNumberGenerator.new()

func _ready() -> void:
	_rng.randomize()
	tap_area.pressed.connect(_on_tapped)
	EventBus.team_updated.connect(_on_team_updated)
	selection_ring.visible = is_selected

func setup(cid: String, tex: Texture2D, patrol_points: Array[Vector2], drag_guard_cb: Callable = Callable(), start_idx: int = 0, _unused_ui_parent: Control = null) -> void:
	char_id = cid
	_drag_guard = drag_guard_cb
	var icons := {"can":"act_spray","doga":"act_harvest","dogac":"rd_flask","sude":"dock_market"}
	if tool == null:
		tool = Sprite2D.new()
		tool.texture_filter = TEXTURE_FILTER_NEAREST
		add_child(tool)
	tool.texture = load("res://assets/ui/icons/icon_"+icons[cid]+".png")
	tool.scale = Vector2.ONE*18.0/tool.texture.get_width()
	tool.hide()
	set_waypoints(patrol_points)
	if is_node_ready():
		sprite.texture = tex
		selection_ring.visible = is_selected
	if not _waypoints.is_empty():
		_wp_idx = start_idx % _waypoints.size()
		position = _waypoints[_wp_idx]
		_wp_idx = (_wp_idx + 1) % _waypoints.size()
	_pause_timer = _rng.randf_range(1.2, 3.4)

func set_waypoints(points: Array[Vector2], replan := false) -> void:
	if points == _waypoints and not replan: return
	_path.clear()
	_has_command = false
	_hold_timer = 0.0
	if replan:
		position = FloorPlan.nearest(position,GameState.partner_room(char_id))
	elif not points.is_empty():
		position = points[0]
	_waypoints.clear()
	for p in points:
		_waypoints.append(p)
	_wp_idx = 1 if points.size()>1 else 0
	_pause_timer = _rng.randf_range(1.0,3.5)

func set_selected(selected: bool) -> void:
	is_selected = selected
	if is_node_ready():
		selection_ring.visible = is_selected
		selection_ring.modulate = Color(1.0, 1.0, 1.0, 1.0)

func command_move_to(world_pos: Vector2) -> bool:
	var room := GameState.partner_room(char_id)
	_path = FloorPlan.route(position,FloorPlan.nearest(world_pos,room),room)
	if _path.is_empty():
		_has_command = false
		return false
	_command_target = _path[0]
	_has_command = true
	_hold_timer = 0.0
	_pause_timer = 0.0
	return true

func get_bubble_screen_anchor() -> Vector2:
	return get_viewport().get_canvas_transform() * (global_position + Vector2(0.0, -76.0))

func _on_team_updated() -> void:
	var assigned_room: String = String(GameState.team_state.get(char_id, {}).get("room", "ev_odasi"))
	if assigned_room == "pazar_satis" and char_id == "sude":
		_move_speed = 48.0
	else:
		_move_speed = 40.0

func _process(delta: float) -> void:
	if GameState.lesson_paused: return
	if tool != null:
		tool.hide()
	if is_selected and selection_ring.visible:
		_ring_t += delta
		selection_ring.modulate.a = 0.82 + 0.18 * sin(_ring_t * 5.0)

	# 1. Oyuncunun dogrudan tik/dokun komutu (oyun duraklatilsa bile aninda tepki verir)
	if _has_command:
		var cmd_dt: float = delta * maxf(1.0, GameState.game_speed)
		var cdiff: Vector2 = _command_target - position
		var cdist: float = cdiff.length()
		if cdist <= 4.0:
			position = _command_target
			_path.remove_at(0)
			if not _path.is_empty():
				_command_target = _path[0]
				return
			sprite.position = Vector2(0.0, -34.0)
			_has_command = false
			_hold_timer = 8.0
			return
		var cstep: float = minf(cdist, _command_speed * cmd_dt)
		var cdir: Vector2 = cdiff / cdist
		position += cdir * cstep
		if absf(cdir.x) > 0.08:
			sprite.flip_h = cdir.x < 0.0
		_walk_t += cmd_dt
		sprite.position = Vector2(0.0, -34.0 - absf(sin(_walk_t * 10.5)) * 3.0)
		return

	# Komut tamamlandiktan sonra ~8 saniye pozisyonu korur
	if _hold_timer > 0.0:
		_hold_timer -= delta
		sprite.position = Vector2(0.0, -34.0)
		return

	# 2. Otonom oda devriyesi
	if _waypoints.size() < 2:
		return
	var dt: float = delta * maxf(0.0, GameState.game_speed)
	if dt <= 0.0:
		sprite.position = Vector2(0.0, -34.0)
		return

	if _pause_timer > 0.0:
		_pause_timer -= minf(dt,delta*1.25)
		_work_time += delta
		var beat := sin(_work_time*{"can":5.2,"doga":2.6,"dogac":7.1,"sude":3.3}[char_id])
		var side := -1.0 if sprite.flip_h else 1.0
		if tool != null:
			tool.position = Vector2(side*(19+roundf(beat*2)), -27+roundf(beat*4))
			tool.rotation = side*beat*0.22
			tool.visible = not is_selected
		sprite.position = Vector2(0.0, -34.0+roundf(1.5*beat))
		return

	if _path.is_empty():
		_path = FloorPlan.route(position,_waypoints[_wp_idx],GameState.partner_room(char_id))
		if _path.is_empty():
			_wp_idx = (_wp_idx+1) % _waypoints.size()
			_pause_timer = 3.0
			return
	var target: Vector2 = _path[0]
	var diff: Vector2 = target - position
	var dist: float = diff.length()
	if dist <= 4.0:
		position = target
		_path.remove_at(0)
		if not _path.is_empty(): return
		sprite.position = Vector2(0.0, -34.0)
		_wp_idx = (_wp_idx + 1) % _waypoints.size()
		_pause_timer = _rng.randf_range(3.5, 6.8)
		return

	var step: float = minf(dist, _move_speed * minf(dt,delta*1.25))
	var dir: Vector2 = diff / dist
	position += dir * step
	if absf(dir.x) > 0.08:
		sprite.flip_h = dir.x < 0.0

	_walk_t += dt
	sprite.position = Vector2(0.0, -34.0 - absf(sin(_walk_t * 9.0)) * 3.0)

func _on_tapped() -> void:
	if _drag_guard.is_valid() and bool(_drag_guard.call()):
		return
	partner_tapped.emit(self)

func show_random_quote(forced_text: String = "") -> void:
	var txt: String = forced_text
	if txt == "":
		var ch: Dictionary = GameData.character_by_id.get(char_id, {})
		var quotes: Array = ch.get("ui", {}).get("cozy_quotes", [])
		if quotes.is_empty():
			txt = "Mantarlar şahane gidiyor!"
		else:
			txt = String(quotes[_quote_idx % quotes.size()])
			AudioManager.play_voice(char_id+"_"+str(_quote_idx % quotes.size()))
			_quote_idx += 1
	var anchor: Vector2 = get_bubble_screen_anchor()
	if EventBus.has_signal("partner_quote_requested"):
		EventBus.emit_signal("partner_quote_requested", char_id, txt, anchor)
