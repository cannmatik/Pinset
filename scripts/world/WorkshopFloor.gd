extends RefCounted
## Floor contacts are in the source art, independent of camera zoom or resolution.
const SOLO_SCALE := 0.84
const CAMPUS_SCALE := 2.816
const PARTNERS := ["can","doga","dogac","sude"]
const CENTERS := {
	"fruiting_room":Vector2(456,708), "incubation_room":Vector2(628,610),
	"compost_room":Vector2(752,727), "spawn_lab_room":Vector2(883,614),
	"packing_cold_room":Vector2(1061,726)
}
# Convex areas ensure the complete segment between any two destinations is on the floor.
const CAMPUS := {
	"fruiting_room":[[224,357],[266,358],[301,371],[240,400],[220,388]],
	"compost_room":[[362,277],[413,252],[478,279],[420,320],[363,294]],
	"packing_cold_room":[[551,366],[619,333],[682,359],[609,399]],
	"spawn_lab_room":[[595,191],[642,164],[696,190],[650,211]],
	"incubation_room":[[182,180],[249,148],[303,174],[236,201]]
}
const FLOOR := [[320,717],[769,514],[1210,711],[782,925]]
const HOME := [[-223,111],[-55,34],[197,69],[189,95],[36,155]]
const LANES := {
	"fruiting_room":[[234,373],[261,374],[284,370],[240,389]],
	"compost_room":[[381,279],[411,267],[448,277],[415,306]],
	"packing_cold_room":[[578,363],[615,349],[651,364],[610,383]],
	"spawn_lab_room":[[611,189],[639,175],[671,189],[646,202]],
	"incubation_room":[[207,179],[241,161],[275,175],[238,190]]
}

static func small(room := "") -> bool:
	return GameState.facility_level in [2,3,4,5] and room not in ["compost_room","packing_cold_room"]

static func contact(p: Vector2,room := "") -> Vector2:
	if GameState.facility_level == 1: return p
	if small(room): return (p-Vector2(768,512))*SOLO_SCALE
	return (p-Vector2(420,236.25))*CAMPUS_SCALE

static func area(room: String) -> PackedVector2Array:
	var vertices := PackedVector2Array()
	var raw: Array = HOME if GameState.facility_level == 1 else (FLOOR if small(room) else CAMPUS[room])
	for p in raw:
		vertices.append(contact(Vector2(p[0],p[1]),room))
	return vertices

static func obstacles(room: String) -> Array[Rect2]:
	var out := _machine_bounds(room)
	for i in GameState.get_workers_in_room(room).size():
		var foot := worker(room,i)
		var lane := worker_lane(room,foot)
		var pad := Vector2(53,88) if small(room) else Vector2(39,54)
		out.append(Rect2(foot-pad,pad*2).merge(Rect2(lane-pad,pad*2)))
	return out

static func _machine_bounds(room: String) -> Array[Rect2]:
	var out: Array[Rect2] = []
	if GameState.facility_level == 1: return out
	for place in GameState.machine_placements.values():
		if place.room != room: continue
		var center: Vector2 = GameState.Layout.position(place.room,place.slot)
		# Sprite foot, machine base and room for the partner's shoulders.
		if small(room): out.append(Rect2(center-Vector2(54,64),Vector2(108,154)))
		else: out.append(Rect2(center-Vector2(40,35),Vector2(80,60)))
	return out

static func clear_path(a: Vector2, b: Vector2, blocks: Array[Rect2]) -> bool:
	for rect in blocks:
		var block := AABB(Vector3(rect.position.x,rect.position.y,-1), Vector3(rect.size.x,rect.size.y,2))
		if rect.has_point(a) or rect.has_point(b) or block.intersects_segment(Vector3(a.x,a.y,0),Vector3(b.x,b.y,0)) != null:
			return false
	return true

static func nearest(point: Vector2, room: String) -> Vector2:
	return _free_point(point,room,obstacles(room))

static func _free_point(point: Vector2,room: String,blocks: Array[Rect2]) -> Vector2:
	var base := _floor_point(point,room)
	if clear_path(base,base,blocks): return base
	var polygon := area(room)
	for radius in range(4,960,4):
		for i in 32:
			var test := base + Vector2.RIGHT.rotated(i*TAU/32.0)*radius
			if Geometry2D.is_point_in_polygon(test,polygon) and clear_path(test,test,blocks):
				return test
	return base

static func route(a: Vector2, b: Vector2, room: String, worker_route := false) -> PackedVector2Array:
	var blocks := _machine_bounds(room) if worker_route else obstacles(room)
	if clear_path(a,b,blocks): return PackedVector2Array([b])
	var graph := AStar2D.new()
	var polygon := area(room)
	var points := PackedVector2Array([a,b])
	for rect in blocks:
		var large := rect.grow(2)
		for p in [large.position,large.end,Vector2(large.end.x,large.position.y),Vector2(large.position.x,large.end.y)]:
			if Geometry2D.is_point_in_polygon(p,polygon) and clear_path(p,p,blocks):
				points.append(p)
	for i in points.size():
		graph.add_point(i,points[i])
		for j in i:
			if clear_path(points[i],points[j],blocks): graph.connect_points(i,j)
	return graph.get_point_path(0,1).slice(1)

static func _floor_point(point: Vector2, room: String) -> Vector2:
	var polygon := area(room)
	if Geometry2D.is_point_in_polygon(point,polygon): return point
	var best := polygon[0]
	for i in polygon.size():
		var candidate := Geometry2D.get_closest_point_to_segment(point,polygon[i-1],polygon[i])
		if candidate.distance_squared_to(point)<best.distance_squared_to(point): best = candidate
	return best.lerp(polygon[0].lerp(polygon[2],0.5),0.04)

static func patrol(cid: String) -> Array[Vector2]:
	var room := GameState.partner_room(cid)
	var index := PARTNERS.find(cid)
	var center: Vector2
	var span := Vector2(19,7)
	if GameState.facility_level == 1:
		center = [Vector2(-155,105),Vector2(-56,135),Vector2(40,78),Vector2(163,79)][index]
	elif small(room):
		var offsets := [Vector2(-72,8),Vector2(2,-39),Vector2(70,0),Vector2(0,48)]
		center = contact(CENTERS[room]+offsets[index])
		# Separate default tasks even when two partners share the preparation bench.
		if GameState.facility_level == 2 and cid == "dogac" and room == "compost_room":
			center = contact(Vector2(848,595))
		span = Vector2(31,13)
	else:
		var p: Array = LANES[room][index]
		center = contact(Vector2(p[0],p[1]),room)
		span = Vector2(11,4)
	if index % 2 == 1: span.y *= -1
	return [nearest(center-span,room),nearest(center+span,room)]

static func worker_lane(room: String,foot: Vector2) -> Vector2:
	var polygon := area(room)
	var bounds := _machine_bounds(room)
	for d in [Vector2(69,-30),Vector2(-69,30),Vector2(38,14),Vector2(-38,-14),Vector2(20,0)]:
		var dest: Vector2 = foot+d
		if Geometry2D.is_point_in_polygon(dest,polygon) and clear_path(foot,dest,bounds):
			return dest
	return foot

static func worker(room: String, index: int) -> Vector2:
	var preferred: Vector2
	if small(room):
		preferred = contact(CENTERS[room])+Vector2(123+index*62,30)
	else:
		var p: Array = LANES[room][(index+3)%4]
		preferred = contact(Vector2(p[0],p[1]),room)+Vector2(23,12)
	return _free_point(preferred,room,_machine_bounds(room)).round()

static func machine(room: String, slot: int) -> Vector2:
	if not small(room): return GameState.Layout.position(room,slot)
	# Each section uses a separate staggered row. Slot IDs survive every move.
	var rows := {
		"fruiting_room":[[650,740],[736,702],[822,664],[744,788],[830,750],[916,712],[838,836]],
		"incubation_room":[[592,642],[678,604],[764,642],[678,708]],
		"compost_room":[[520,762],[604,724],[688,686],[772,648],[856,610],[624,812],[708,774],[792,736],[876,698],[960,660]],
		"spawn_lab_room":[[688,612],[774,648],[860,684],[946,720],[1032,756],[602,690],[688,726],[774,762],[860,798]],
		"packing_cold_room":[[1108,718],[1022,756],[936,794],[850,832],[764,870],[936,706]]
	}
	var p: Array = rows[room][slot]
	return contact(Vector2(p[0],p[1]))
