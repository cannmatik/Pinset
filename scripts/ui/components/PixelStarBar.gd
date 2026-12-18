extends HBoxContainer
class_name PixelStarBar

const TEX_STAR_FILLED := preload("res://assets/ui/icons/icon_star_filled.png")
const TEX_STAR_EMPTY := preload("res://assets/ui/icons/icon_star_empty.png")

@onready var title_label: Label = $TitleLabel
@onready var stars_row: HBoxContainer = $StarsRow

var _pending_label: String = ""
var _pending_filled: int = 0
var _pending_max: int = 5
var _has_pending: bool = false

func _ready() -> void:
	if _has_pending:
		_apply(_pending_label, _pending_filled, _pending_max)

func setup(label_text: String, filled: int, max_stars: int = 5) -> void:
	_pending_label = label_text
	_pending_filled = filled
	_pending_max = max_stars
	_has_pending = true
	if is_node_ready() and title_label != null and stars_row != null:
		_apply(label_text, filled, max_stars)

func _apply(label_text: String, filled: int, max_stars: int) -> void:
	title_label.text = label_text
	title_label.visible = label_text != ""
	for child in stars_row.get_children():
		child.queue_free()
	stars_row.add_theme_constant_override("separation", 3)
	var clamped_filled: int = clampi(filled, 0, max_stars)
	for i in range(max_stars):
		var ico := TextureRect.new()
		ico.texture = TEX_STAR_FILLED if i < clamped_filled else TEX_STAR_EMPTY
		ico.custom_minimum_size = Vector2(18, 18)
		ico.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ico.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		ico.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		stars_row.add_child(ico)
