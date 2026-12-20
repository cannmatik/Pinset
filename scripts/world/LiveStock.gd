extends Node2D
## Shelf fronts are anchored in the original illustrations at 768 px width.
## Cell groups map to real rack ids. No separate growth clock or simulated stock.
const SPECIES := ["oyster","pink_yellow_oyster","king_oyster","shiitake","white_button",
	"chestnut_button","reishi","lions_mane","maitake","cordyceps","truffle_isolate"]
const CABINET := preload("res://assets/racks/rackwood_0.png")
const ALERT := preload("res://assets/ui/icons/icon_alert_crisis.png")
# left foot, right foot, height, columns
const BAYS := {
	1:[[143,342,258,290,125,3],[349,248,465,196,125,3]],
	2:[[77,365,149,336,158,2],[159,331,231,302,158,2],[240,295,314,265,158,2],[320,263,386,233,157,2]],
	3:[[119,339,297,270,180,4],[296,279,449,216,178,4]],
	4:[[82,349,239,286,156,4],[237,287,375,230,158,4]],
	5:[[75,366,155,333,170,2],[155,333,236,301,169,2],[236,301,314,269,168,2],[314,269,386,239,165,2]]
}
const LOFT := [[125,165,161,147,50,3],[158,149,192,133,50,3],[193,133,231,115,50,3],
	[237,115,268,131,52,3],[267,131,298,146,52,3],[296,146,329,162,52,3]]
const GLASS := [[180,286,228,308,65,4],[228,308,275,329,63,4],[78,316,130,340,69,4],[130,340,182,364,68,4]]
var grown: Array[Texture2D] = []
var young: Array[Texture2D] = []
var items: Array[Texture2D] = []
var level := 0
var campus := false
var visits: Array[Vector2] = []
var refresh_timer := 0.0
var signature := ""
var shelf_hits: Array[Dictionary] = []

# Drawing and hit testing share the same cells, including the two campus wings.
func pick_rack(screen: Vector2) -> int:
	if not is_visible_in_tree() or GameState.active_room!="fruiting_room": return 0
	var local := get_global_transform_with_canvas().affine_inverse()*screen
	for i in range(shelf_hits.size()-1,-1,-1):
		var cell := shelf_hits[i]
		if Geometry2D.is_point_in_polygon(local,cell.polygon): return cell.id
	return 0

func _ready() -> void:
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	for i in 12:
		items.append(load("res://assets/racks/rackwork_%d.png" % i))
		if i<SPECIES.size():
			grown.append(load("res://assets/racks/rackgrown_%d.png" % i))
			young.append(load("res://assets/racks/rackyoung_%d.png" % i))

func configure(bg: Sprite2D, complex: bool) -> void:
	level = GameState.facility_level
	campus = complex
	var extent := bg.texture.get_size()*bg.scale
	scale = Vector2.ONE * (extent.x/768.0)
	position = bg.position - extent*0.5
	signature = ""
	queue_redraw()

func _process(dt: float) -> void:
	if not visible or level == 0: return
	refresh_timer -= dt
	if refresh_timer>0: return
	refresh_timer = 0.2
	var state := str([GameState.prepared_bags,GameState.selected_seed,GameState.inventory_kg,GameState.supplies.liners])
	for i in GameState.get_active_rack_count():
		var r: Dictionary = GameState.racks[i]
		state += str([r.mushroom_id,stage(r),r.mold_id])
	if state!=signature:
		signature=state
		queue_redraw()

func stage(r: Dictionary) -> int:
	if r.mushroom_id=="": return 0
	if r.progress>=99.95 or r.stage=="harvest_ready": return 6
	if r.fruiting_opened: return 5 if r.progress>=78 else 4
	if r.progress>=55: return 3
	return 2 if r.progress>=25 else 1

func _item(tex: Texture2D, foot: Vector2, size_px: float, tint := Color.WHITE) -> void:
	var dims := tex.get_size() * size_px / 80.0
	draw_texture_rect(tex,Rect2(foot-Vector2(dims.x*0.5,dims.y),dims),false,tint)

func _crop(index: int, foot: Vector2, unit: float, tint: Color) -> void:
	var r: Dictionary = GameState.racks[index]
	var phase := stage(r)
	if phase==0: return
	var kind := maxi(0,SPECIES.find(r.mushroom_id))
	var pos := foot - Vector2(unit*0.10,0)
	_item(items[mini(phase-1,2)],pos,unit*0.93,tint)
	if phase>=4:
		var bud := young[kind] if phase==4 else grown[kind]
		_item(bud,foot+Vector2(unit*0.14,0),unit*[0.45,0.70,0.98][phase-4],tint)
	if r.mold_id!="":
		draw_texture_rect(ALERT,Rect2(foot-Vector2(unit*0.33,unit*0.8),Vector2.ONE*unit*0.66),false)

func _shelves(bays: Array, glass := false) -> void:
	var count := GameState.get_active_rack_count()
	var cells := 0
	for b in bays: cells += int(b[5])*3
	var slot := 0
	for b in bays:
		var foot := Vector2(b[0],b[1])
		var edge := Vector2(b[2],b[3])-foot
		var height := float(b[4])
		var cols := int(b[5])
		var tint := Color("b6d5cb") if glass else Color.WHITE
		var frame := Color("9e999f") if level==5 and not campus else tint
		draw_set_transform_matrix(Transform2D(edge/160.0,Vector2(0,height/160.0),foot-Vector2(0,height)))
		draw_texture(CABINET,Vector2.ZERO,frame)
		draw_set_transform_matrix(Transform2D.IDENTITY)
		for row in 3:
			for col in cols:
				var index := mini(count-1,floori(slot*float(count)/cells))
				var pos := foot+edge*(0.10+0.8*(col+0.5)/cols)-Vector2(0,height*(0.665-row*0.284))
				var left := foot+edge*float(col)/cols-Vector2(0,height*(1.0-row/3.0))
				var right := left+edge/cols
				var down := Vector2(0,height/3.0)
				shelf_hits.append({"id":index+1,"polygon":PackedVector2Array([left,right,right+down,left+down])})
				visits[index] = foot+edge*(col+0.5)/cols
				_crop(index,pos,minf(height*0.241,edge.x*0.88/cols),tint)
				slot += 1

func _draw() -> void:
	shelf_hits.clear()
	if level==0: return
	visits.resize(GameState.get_active_rack_count())
	visits.fill(Vector2.ZERO)
	if not campus:
		_shelves(BAYS[level])
		return
	_shelves(LOFT)
	_shelves(GLASS,true)
	var selected := maxi(0,SPECIES.find(GameState.selected_seed))
	for i in 3:
		_item(items[6 if i%2==0 else 7],Vector2(572+i*16,186+i*7),16)
		_item(young[selected],Vector2(572+i*16,180+i*7),10)
	var prepared := GameState.prepared_bags
	for i in mini(5,prepared):
		_item(items[0],Vector2(357+i*12,249+i*5),16)
	if GameState.supplies.liners[0]+GameState.supplies.liners[1]>0:
		_item(items[5],Vector2(428,264),20)
	var x := 0
	for mid in GameState.inventory_kg:
		var kg := float(GameState.inventory_kg[mid])
		if kg<0.05: continue
		for i in mini(ceil(kg/20),5-x):
			var foot := Vector2(527+x*17,333-x*8)
			_item(items[3],foot,19)
			_item(grown[maxi(0,SPECIES.find(mid))],foot-Vector2(0,7),14)
			x+=1
