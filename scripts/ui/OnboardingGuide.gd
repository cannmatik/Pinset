extends Control
class_name OnboardingGuide
## Raisa Hoca Başlangıç Rehberi: 6 adım, piksel ahşap+parşömen kart, zıplayan altın ok ve hedef çerçevesi.
## Sahne %85 kuralını bozmaz; rafları ve alt dock'u kapatmaz, ekran kaplayan modal açılınca geçici gizlenir.

const TOTAL_STEPS := 6
const REWARD_TL := 250

const STEP_TEXTS := [
	"Raf #1'e tıkla! Kuluçkası dolan poşet şoklamaya hazır.",
	"Poşeti çizip şokla! İstersen Raf #2'yi de aşıla.",
	"İklimi kontrol et: üstteki iklim butonuna tıkla.",
	"İlk hasadını topla! 2x hız yapabilirsin; 'HASAT!' çıkınca topla.",
	"Mantarlarını sat: alttaki 'Pazar' sekmesini aç!",
	"Beşiktaş'a açıl: sağ üstten 'Beşiktaş Haritası'nı aç!"
]

const COL_DARK := Color(0.141, 0.071, 0.031, 1.0)
const COL_GOLD := Color(1.0, 0.855, 0.34, 1.0)

@onready var card: PanelContainer = $Card
@onready var step_badge: Label = $Card/HBox/VBox/StepBadge
@onready var body_label: Label = $Card/HBox/VBox/BodyCard/BodyLabel
@onready var skip_btn: Button = $Card/HBox/SkipBtn
@onready var pointer_layer: Control = $PointerLayer
@onready var arrow: TextureRect = $PointerLayer/PointerArrow

var _hud: Node = null
var _bounce: float = 0.0
var _pulse_t: float = 0.0
var _poll_timer: float = 0.0
var _is_map_view: bool = false
var _shown_step: int = -1
var _step_start_kg: float = 0.0
var _frame_rect: Rect2 = Rect2()
var _frame_visible: bool = false
var _bounce_tween: Tween = null

func _ready() -> void:
	_hud = get_parent()
	skip_btn.pressed.connect(_on_skip_pressed)
	pointer_layer.draw.connect(_on_pointer_draw)

	EventBus.rack_clicked.connect(_on_rack_clicked)
	EventBus.rack_state_updated.connect(func(_rid: int): _check_state_conditions())
	EventBus.climate_controls_requested.connect(func(): _advance_if(2))
	EventBus.rack_harvested.connect(func(_r: int, _m: String, _k: float): _advance_if(3))
	EventBus.drawer_requested.connect(_on_drawer_requested)
	EventBus.world_view_toggled.connect(_on_world_view_toggled)
	EventBus.guide_step_changed.connect(func(_s: int): _on_step_changed())

	_bounce_tween = create_tween().set_loops()
	_bounce_tween.tween_property(self, "_bounce", 8.0, 0.42).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	_bounce_tween.tween_property(self, "_bounce", 0.0, 0.42).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)

	_on_step_changed()

func is_active() -> bool:
	return GameState.guide_step < TOTAL_STEPS and not GameState.guide_dismissed

# ---------------------------------------------------------------- Adım ilerletme

func _advance_if(expected_step: int) -> void:
	if not is_active() or GameState.guide_step != expected_step:
		return
	GameState.set_guide_step(expected_step + 1)

func _on_rack_clicked(rack_id: int, _screen_pos: Vector2) -> void:
	if rack_id == 1:
		_advance_if(0)

func _on_drawer_requested(drawer_id: String) -> void:
	if drawer_id == "market":
		_advance_if(4)

func _on_world_view_toggled(is_map: bool) -> void:
	_is_map_view = is_map
	if is_map and is_active() and GameState.guide_step == 5:
		_complete_guide()

func _complete_guide() -> void:
	GameState.set_guide_step(TOTAL_STEPS)
	GameState.cash += REWARD_TL
	EventBus.cash_changed.emit(GameState.cash, REWARD_TL, Vector2.ZERO)
	EventBus.toast_requested.emit("Rehber tamam! Raisa Hoca +" + str(REWARD_TL) + " TL hediye etti.", "success")
	GameState.save_game()

func _check_state_conditions() -> void:
	if not is_active():
		return
	var step: int = GameState.guide_step
	if step == 1:
		var r1: Dictionary = GameState.racks[0] if GameState.racks.size() > 0 else {}
		var r2: Dictionary = GameState.racks[1] if GameState.racks.size() > 1 else {}
		if bool(r1.get("fruiting_opened", false)) or String(r2.get("mushroom_id", "")) != "":
			_advance_if(1)
	elif step == 3:
		if _total_inventory_kg() > _step_start_kg + 0.05:
			_advance_if(3)

func _total_inventory_kg() -> float:
	var tot: float = 0.0
	for v in GameState.inventory_kg.values():
		tot += float(v)
	return tot

func _on_skip_pressed() -> void:
	GameState.guide_dismissed = true
	GameState.save_game()
	visible = false
	EventBus.toast_requested.emit("Rehber gizlendi; Ayarlar'dan 'Rehberi Göster' ile geri açabilirsin.", "info")

func _on_step_changed() -> void:
	var step: int = clampi(GameState.guide_step, 0, TOTAL_STEPS)
	if step != _shown_step:
		_shown_step = step
		if step == 3:
			_step_start_kg = _total_inventory_kg()
		if step < TOTAL_STEPS:
			step_badge.text = "Rehber " + str(step + 1) + "/" + str(TOTAL_STEPS)
			body_label.text = String(STEP_TEXTS[step])
			card.size = Vector2(card.size.x, 0.0)
	_check_state_conditions()

# ---------------------------------------------------------------- Hedef bulma

func _find_rack_label(rack_id: int) -> Control:
	for n in get_tree().get_nodes_in_group("rack_label_" + str(rack_id)):
		var c := n as Control
		if c != null and not c.is_queued_for_deletion() and c.is_visible_in_tree():
			return c
	return null

func _resolve_target(step: int) -> Control:
	match step:
		0, 3:
			return _find_rack_label(1)
		1:
			var radial: Control = _hud.get("radial_menu")
			if radial != null and radial.visible:
				var hb := radial.get_node_or_null("ArcContainer/HarvestBtn") as Control
				if hb != null and hb.is_visible_in_tree():
					return hb
			return _find_rack_label(1)
		2:
			return _hud.top_bar.get_node_or_null("LeftPills/ComfortPill") as Control
		4:
			var dock: Node = _hud.get("bottom_dock")
			if dock != null:
				return dock.get("btn_market") as Control
		5:
			var sbtn := _hud.top_bar.get_node_or_null("RightBtns/SceneSwitchBtn") as Control
			if sbtn != null and sbtn.is_visible_in_tree():
				return sbtn
			return _hud.get("map_float_btn") as Control
	return null

# ---------------------------------------------------------------- Çerçeve & kare

func _process(delta: float) -> void:
	var step: int = GameState.guide_step
	var want_visible: bool = is_active() and not _is_map_view and not _hud.has_blocking_modal()
	if visible != want_visible:
		visible = want_visible
	if not want_visible:
		return

	if _shown_step != step:
		_on_step_changed()

	_poll_timer += delta
	if _poll_timer >= 0.5:
		_poll_timer = 0.0
		_check_state_conditions()
		if not is_active():
			return

	_pulse_t += delta
	var vp: Vector2 = get_viewport_rect().size
	_layout_pointer(vp)
	_layout_card(vp)
	pointer_layer.queue_redraw()

func _layout_card(vp: Vector2) -> void:
	var compact: bool = vp.x < 820.0
	var w: float = clampf(vp.x - 24.0, 260.0, 540.0) if compact else 316.0
	if absf(card.size.x - w) > 0.5:
		card.size = Vector2(w, 0.0)
	var min_h: float = card.get_combined_minimum_size().y
	if card.size.y > min_h + 1.0:
		card.size = Vector2(w, 0.0)

	var top_bar: Control = _hud.top_bar
	var x: float
	var y: float
	if compact:
		x = (vp.x - w) * 0.5
		var base_y: float = top_bar.global_position.y + top_bar.size.y
		var rb: Control = _hud.get("room_bar_center")
		if rb != null and rb.visible:
			base_y = maxf(base_y, rb.global_position.y + rb.size.y)
		var arrow_below_top: bool = arrow.visible and arrow.rotation_degrees > 90.0
		y = base_y + (54.0 if arrow_below_top else 6.0)
	else:
		x = maxf(12.0, top_bar.global_position.x)
		y = top_bar.global_position.y + top_bar.size.y + 8.0
	card.position = Vector2(roundf(x), roundf(y))

func _layout_pointer(vp: Vector2) -> void:
	var radial: Control = _hud.get("radial_menu") if _hud != null else null
	if radial != null and radial.visible:
		arrow.visible = false
		_frame_visible = false
		return

	var target: Control = _resolve_target(GameState.guide_step)
	if target == null or not target.is_visible_in_tree():
		arrow.visible = false
		_frame_visible = false
		return
	var r: Rect2 = target.get_global_rect()
	if r.size.x < 2.0 or r.size.y < 2.0 or r.end.x < 0.0 or r.position.x > vp.x or r.end.y < 0.0 or r.position.y > vp.y:
		arrow.visible = false
		_frame_visible = false
		return

	var fr := Rect2(Vector2(roundf(r.position.x), roundf(r.position.y)), Vector2(roundf(r.size.x), roundf(r.size.y))).grow(4.0)
	_frame_rect = fr
	_frame_visible = true

	arrow.visible = true
	var arrow_sz: Vector2 = arrow.size
	if arrow_sz.x < 2.0 or arrow_sz.y < 2.0:
		arrow_sz = Vector2(32.0, 40.0)
	arrow.pivot_offset = arrow_sz * 0.5

	var ax: float = clampf(r.position.x + (r.size.x - arrow_sz.x) * 0.5, 4.0, maxf(4.0, vp.x - arrow_sz.x - 4.0))
	var below: bool = r.position.y < 140.0 and (r.end.y + arrow_sz.y + 16.0) < vp.y
	var bounce_px: float = roundf(_bounce)
	if below:
		arrow.rotation_degrees = 180.0
		arrow.position = Vector2(roundf(ax), roundf(r.end.y + 8.0 + bounce_px))
	else:
		arrow.rotation_degrees = 0.0
		arrow.position = Vector2(roundf(ax), roundf(r.position.y - arrow_sz.y - 8.0 - bounce_px))

func _on_pointer_draw() -> void:
	if not _frame_visible:
		return
	var pulse: float = 0.72 + 0.28 * sin(_pulse_t * 5.5)
	var gold := Color(COL_GOLD.r, COL_GOLD.g, COL_GOLD.b, pulse)
	_draw_pixel_frame(_frame_rect, 4.0, COL_DARK)
	_draw_pixel_frame(_frame_rect.grow(-1.0), 2.0, gold)

func _draw_pixel_frame(r: Rect2, t: float, col: Color) -> void:
	var x: float = roundf(r.position.x)
	var y: float = roundf(r.position.y)
	var w: float = roundf(r.size.x)
	var h: float = roundf(r.size.y)
	pointer_layer.draw_rect(Rect2(x, y, w, t), col)
	pointer_layer.draw_rect(Rect2(x, y + h - t, w, t), col)
	pointer_layer.draw_rect(Rect2(x, y + t, t, h - 2.0 * t), col)
	pointer_layer.draw_rect(Rect2(x + w - t, y + t, t, h - 2.0 * t), col)
