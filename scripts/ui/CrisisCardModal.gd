extends PanelContainer

signal resolved

const TEX_ALERT := preload("res://assets/ui/icons/icon_alert_crisis.png")
const TEX_QUESTION := preload("res://assets/ui/icons/icon_question_amber.png")
const TEX_LOCK := preload("res://assets/ui/icons/icon_lock_pixel.png")
const TEX_RAISA := preload("res://assets/nano_banana_3/raisa_hoca_stardew_portre_2k.jpg")
const TEX_DOGAC := preload("res://assets/nano_banana_3/dogac_buyuk_model_2k.png")
const TEX_CAN := preload("res://assets/nano_banana_3/can_buyuk_model_2k.png")
const TEX_DOGA := preload("res://assets/nano_banana_3/doga_buyuk_model_2k.png")
const TEX_SUDE := preload("res://assets/nano_banana_3/sude_buyuk_model_2k.png")
const TEX_KRAL_RIFKI := preload("res://assets/ui/kral_rifki_portre_pixel.png")

@onready var alert_icon: TextureRect = $VBox/Header/AlertIcon
@onready var header_title: Label = $VBox/Header/HeaderTitle
@onready var badge_label: Label = $VBox/Header/BadgePill/BadgeLabel
@onready var story_row: BoxContainer = $VBox/Scroll/BodyVBox/StoryCard/StoryRow
@onready var portrait: TextureRect = $VBox/Scroll/BodyVBox/StoryCard/StoryRow/Portrait
@onready var event_title: Label = $VBox/Scroll/BodyVBox/StoryCard/StoryRow/TextCol/EventTitle
@onready var dialogue_label: Label = $VBox/Scroll/BodyVBox/StoryCard/StoryRow/TextCol/DialogueLabel
@onready var choices_list: VBoxContainer = $VBox/Scroll/BodyVBox/ChoicesList

func _ready() -> void:
	TouchScrollHelper.attach($VBox/Scroll)

func apply_responsive(viewport_size: Vector2) -> void:
	story_row.vertical = viewport_size.x < 520.0

func populate(payload: Dictionary) -> void:
	var cr: Dictionary = payload.get("crisis", {})
	var rack_id: int = int(payload.get("rack_id", -1))
	var is_false: bool = bool(cr.get("is_false_alarm", false))

	alert_icon.texture = TEX_QUESTION if is_false else TEX_ALERT
	header_title.text = ("Raf #" + str(rack_id) + " • İnceleme") if rack_id > 0 else "Atölye Gündemi"
	badge_label.text = "ŞÜPHELİ" if is_false else "KRİZ!"

	var crisis_id: String = String(cr.get("id", ""))
	var title_txt: String = String(cr.get("ui_title", "Atölye Olayı"))
	var dlg_txt: String = String(cr.get("ui_dialogue", ""))
	event_title.text = title_txt
	dialogue_label.text = dlg_txt
	portrait.texture = _pick_speaker_portrait(crisis_id, title_txt, dlg_txt)
	if portrait.texture == TEX_KRAL_RIFKI:
		AudioManager.play_voice("rifki_taunt_2")

	for child in choices_list.get_children():
		child.queue_free()

	var enabled_btns: Array[Button] = []
	for ch in cr.get("choices", []):
		var cid: String = String(ch.get("id", ""))
		var req: String = String(ch.get("req", "none"))
		var avail: bool = GameState.is_crisis_choice_available(ch)

		var btn := Button.new()
		btn.custom_minimum_size = Vector2(0, 52)
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

		if avail:
			btn.theme_type_variation = &"GreenButton" if req != "none" else &""
			btn.text = String(ch.get("label", cid))
			btn.pressed.connect(func():
				GameState.resolve_crisis(cid)
				if GameState.active_crisis.is_empty(): resolved.emit()
			)
			enabled_btns.append(btn)
		else:
			btn.icon = TEX_LOCK
			btn.disabled = true
			btn.text = String(ch.get("label", cid)) + " (" + GameState.get_crisis_req_label(req) + ")"

		choices_list.add_child(btn)

	for i in range(enabled_btns.size()):
		enabled_btns[i].focus_neighbor_top = enabled_btns[(i - 1 + enabled_btns.size()) % enabled_btns.size()].get_path()
		enabled_btns[i].focus_neighbor_bottom = enabled_btns[(i + 1) % enabled_btns.size()].get_path()

	if InputHelper.is_gamepad() and not enabled_btns.is_empty():
		enabled_btns[0].grab_focus()

func _pick_speaker_portrait(crisis_id: String, title_txt: String, dlg: String) -> Texture2D:
	if crisis_id == "baron_rifki_dumping" or title_txt.find("Rıfkı") >= 0 or dlg.find("Rıfkı") >= 0:
		return TEX_KRAL_RIFKI
	if dlg.find("Raisa") >= 0:
		return TEX_RAISA
	if dlg.find("Doğaç") >= 0:
		return TEX_DOGAC
	if dlg.find("Can") >= 0:
		return TEX_CAN
	if dlg.find("Doğa") >= 0:
		return TEX_DOGA
	if dlg.find("Sude") >= 0:
		return TEX_SUDE
	return TEX_RAISA
