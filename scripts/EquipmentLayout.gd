extends RefCounted
## Footprints on the open floor. Coordinates refer to the 840 x 472.5 artboard.
const POINTS := {
	"fruiting_room":[[170,344],[204,355],[238,369],[273,377],[222,394],[252,404],[296,361]],
	"compost_room":[[352,284],[383,270],[416,256],[448,268],[481,280],[386,297],[418,282],[450,296],[415,313],[433,329]],
	"incubation_room":[[207,183],[243,165],[269,186],[237,201]],
	"packing_cold_room":[[554,371],[587,355],[621,340],[618,374],[653,356],[609,397]],
	"spawn_lab_room":[[597,190],[625,177],[652,164],[683,181],[706,194],[669,200],[643,215],[671,224],[624,194]]
}
const PASSIVE := ["hand_sprayer","agricultural_tariff_permit"]

static func position(room: String, slot: int) -> Vector2:
	var plan := preload("res://scripts/world/WorkshopFloor.gd")
	if plan.small(room): return plan.machine(room,slot)
	var p: Array = POINTS[room][slot]
	return (Vector2(p[0],p[1])-Vector2(420,236.25))*3.2*0.88

static func available(eq: String, places: Dictionary) -> Array[int]:
	var out: Array[int] = []
	if eq in PASSIVE or not GameData.equipment_by_id.has(eq):
		return out
	var room: String = GameData.equipment_by_id[eq].room_id
	if not POINTS.has(room) or not GameState.is_room_unlocked(room):
		return out
	for i in POINTS[room].size():
		var free := true
		for other in places:
			if other != eq and places[other].room == room and places[other].slot == i:
				free = false
				break
		if free:
			out.append(i)
	return out
