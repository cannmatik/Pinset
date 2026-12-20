extends Node2D
## Project the original transparent brand texture onto each sign in the room artwork.
## Reference points are in the same 850 px wide frame for all three illustrations.
const LOGO := preload("res://assets/map/adeks_logo.png")
const SIGNS := {
	"upper": [Vector2(604,79),Vector2(151,54),67,Color("201e2b")],
	"lower": [Vector2(278,112),Vector2(72,-32),42,Color("39261f")],
	"front": [Vector2(377,177),Vector2(39,-17),17,Color("25252c")]
}
var face := "front"

func attach_to(art: TextureRect, upper: bool) -> void:
	face = "upper" if upper else "lower"
	art.add_child(self)
	art.resized.connect(_fit.bind(art))
	_fit(art)

func _fit(art: TextureRect) -> void:
	var factor := minf(art.size.x/850.0,art.size.y/(850.0*9/16))
	scale = Vector2.ONE*factor
	position = (art.size-Vector2(850,850.0*9/16)*factor)*0.5

func _draw() -> void:
	var sign: Array = SIGNS[face]
	draw_set_transform_matrix(Transform2D(sign[1]/LOGO.get_width(),Vector2(0,float(sign[2])/LOGO.get_height()),sign[0]))
	draw_rect(Rect2(Vector2.ZERO,LOGO.get_size()),sign[3])
	draw_texture_rect(LOGO,Rect2(Vector2(4,2),LOGO.get_size()-Vector2(8,4)),false)
