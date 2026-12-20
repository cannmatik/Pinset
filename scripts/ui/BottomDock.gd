extends CenterContainer

const TAB_ORDER := ["workshop", "team", "market", "codex"]

@onready var hbox: HBoxContainer = $DockPanel/HBox
@onready var hint_lb: Label = $DockPanel/HBox/HintLB
@onready var hint_rb: Label = $DockPanel/HBox/HintRB
@onready var btn_workshop: Button = $DockPanel/HBox/BtnWorkshop
@onready var btn_team: Button = $DockPanel/HBox/BtnTeam
@onready var btn_market: Button = $DockPanel/HBox/BtnMarket
@onready var btn_codex: Button = $DockPanel/HBox/BtnCodex

var _buttons: Dictionary = {}
var _active_tab: String = ""

func _ready() -> void:
	_buttons = {
		"workshop": btn_workshop,
		"team": btn_team,
		"market": btn_market,
		"codex": btn_codex
	}
	for tab_id in TAB_ORDER:
		var b: Button = _buttons[tab_id]
		b.pressed.connect(func(): EventBus.drawer_requested.emit(tab_id))

	EventBus.progression_changed.connect(refresh)
	EventBus.facility_upgraded.connect(func(_level): refresh())
	InputHelper.input_mode_changed.connect(_on_input_mode_changed)
	refresh()

func refresh() -> void:
	var list: Array[Button] = []
	for id in TAB_ORDER:
		var b: Button = _buttons[id]
		b.visible = GameState.progression.allows(id)
		if b.visible: list.append(b)
	visible = not list.is_empty()
	for i in list.size():
		list[i].focus_neighbor_left = list[i-1].get_path()
		list[i].focus_neighbor_right = list[(i+1)%list.size()].get_path()
	_on_input_mode_changed(InputHelper.current_mode)

func _on_input_mode_changed(_mode: int) -> void:
	var gp: bool = InputHelper.is_gamepad()
	hint_lb.visible = gp
	hint_rb.visible = gp

func set_active_tab(tab_id: String) -> void:
	_active_tab = tab_id
	for tid in TAB_ORDER:
		var b: Button = _buttons[tid]
		b.theme_type_variation = &"ActiveTabButton" if tid == tab_id else &""

func apply_responsive(viewport_size: Vector2) -> void:
	var w: float = viewport_size.x
	var bh: float = maxf(50.0, float(PlatformService.touch_minimum()))
	if w < 620.0:
		hbox.add_theme_constant_override("separation", 4)
		var bw: float = clampf(floorf((w - 48.0) / 4.0), 72.0, 126.0)
		for b in _buttons.values():
			b.custom_minimum_size = Vector2(bw, bh)
	else:
		hbox.add_theme_constant_override("separation", 8)
		for b in _buttons.values():
			b.custom_minimum_size = Vector2(138, maxf(52.0, bh))
