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

const TEX_CHECK := preload("res://assets/ui/icons/icon_check_installed.png")
const OUTCOME_META := {
	"ask_raisa": {"clip": "raisa_metabolites_ok", "title": "Raisa Hoca Yanıtladı!", "who": "raisa", "positive": true},
	"ventilate_only": {"clip": "raisa_fuzzy_ok", "title": "Raisa Hoca Yanıtladı!", "who": "raisa", "positive": true},
	"raisa_sample": {"clip": "raisa_sample_ok", "title": "Raisa Hoca Yanıtladı!", "who": "raisa", "positive": true},
	"dogac_pinset": {"clip": "dogac_mold_save", "title": "Doğaç Müdahale Etti!", "who": "dogac", "positive": true},
	"sude_brand_story": {"clip": "sude_rifki_counter", "title": "Sude Harekete Geçti!", "who": "sude", "positive": true},
	"open_inside_mistake": {"clip": "", "title": "Sporlar Odaya Dağıldı!", "who": "dogac", "positive": false},
	"fans_off_salt": {"clip": "", "title": "Salgın Kontrol Altında!", "who": "raisa", "positive": true},
	"spray_water_mistake": {"clip": "", "title": "Küf Hızlandı!", "who": "dogac", "positive": false},
	"sealed_quarantine": {"clip": "", "title": "Raf Karantinaya Alındı", "who": "dogac", "positive": true},
	"generator_shield": {"clip": "", "title": "Jeneratör Devrede!", "who": "can", "positive": true},
	"discard_sour": {"clip": "", "title": "Ekşiyen Parti Ayrıldı", "who": "can", "positive": true},
	"air_dry": {"clip": "", "title": "Şapkalar Kurutuldu!", "who": "doga", "positive": true},
	"sell_discounted": {"clip": "", "title": "İndirimli Satış Yapıldı", "who": "sude", "positive": true},
	"panic_trash": {"clip": "", "title": "Gereksiz İmha!", "who": "raisa", "positive": false},
	"mesh_blocked": {"clip": "", "title": "Kemirgenler Engellendi!", "who": "doga", "positive": true},
	"patch_bags": {"clip": "", "title": "Poşetler Onarıldı", "who": "doga", "positive": false},
	"mesh_traps": {"clip": "", "title": "Sinek Sürüsü Yakalandı!", "who": "dogac", "positive": true},
	"clean_sweep": {"clip": "", "title": "Genel Temizlik Yapıldı", "who": "doga", "positive": false},
	"cold_storage_wait": {"clip": "", "title": "Soğuk Dolap Kurtardı!", "who": "sude", "positive": true},
	"hal_compromise": {"clip": "", "title": "Rıfkı Baskıyı Artırdı!", "who": "rifki", "positive": false},
	"hygiene_pass_clean": {"clip": "", "title": "Hijyen Denetiminden Tam Not!", "who": "raisa", "positive": true},
	"hygiene_pass_basic": {"clip": "", "title": "Temizlik Kontrolü Sonucu", "who": "raisa"},
	"cold_audit_gold": {"clip": "", "title": "Altın Soğuk Zincir Onayı!", "who": "sude", "positive": true},
	"cold_audit_pack": {"clip": "", "title": "Ambalaj & Hijyen Onayı!", "who": "sude", "positive": true},
	"cold_audit_warn": {"clip": "", "title": "Denetim Eksikleri Not Edildi", "who": "raisa", "positive": false},
}

const CHOICE_HINTS := {
	"open_inside_mistake": {"text": "Yüksek risk: Komşu raflara spor sıçrayabilir", "tone": "danger"},
	"raisa_sample": {"text": "Güvenli: Raf boşalır, +18 Ar-Ge & +8 Gönül", "tone": "success"},
	"dogac_pinset": {"text": "Güvenli: Mahsulün %50'si kurtulur", "tone": "success"},
	"fans_off_salt": {"text": "Güvenli: %70 mahsul kurtulur", "tone": "success"},
	"spray_water_mistake": {"text": "Riskli: Küfü hızlandırır, raf kaybı", "tone": "danger"},
	"ask_raisa": {"text": "Güvenli: Raisa Hoca kontrol eder, +5 Ar-Ge, +10 Ustalık", "tone": "success"},
	"ventilate_only": {"text": "Güvenli: Taze hava açılır, +5 Ar-Ge, +8 Ustalık", "tone": "success"},
	"panic_trash": {"text": "Riskli: Poşeti hemen imha eder", "tone": "danger"},
	"patch_bags": {"text": "Maliyet: -180 TL temizlik", "tone": "muted"},
	"clean_sweep": {"text": "Maliyet: -180 TL temizlik", "tone": "muted"},
	"sell_discounted": {"text": "Hızlı nakit: +280 TL, raf boşalır", "tone": "success"},
	"sude_brand_story": {"text": "Kazanç: +4 İtibar, Rıfkı baskısı azalır", "tone": "success"},
	"hal_compromise": {"text": "Uyarı: Rıfkı Hal'de güçlenir (+%2,5 baskı)", "tone": "danger"},
	"hygiene_pass_clean": {"text": "Kazanç: +8 İtibar, +2.500 TL", "tone": "success"},
	"hygiene_pass_basic": {"text": "Kontrol: Temiz kompostla +4 İtibar", "tone": "muted"},
	"cold_audit_gold": {"text": "Kazanç: +10 İtibar, +3.200 TL", "tone": "success"},
	"cold_audit_pack": {"text": "Kazanç: +7 İtibar, +1.800 TL", "tone": "success"},
	"cold_audit_warn": {"text": "Maliyet: -500 TL düzenleme", "tone": "muted"},
	"generator_shield": {"text": "Güvenli: Sıfır kayıp!", "tone": "success"},
	"air_dry": {"text": "Güvenli: Sıfır kayıp!", "tone": "success"},
	"mesh_blocked": {"text": "Güvenli: Sıfır kayıp!", "tone": "success"},
	"mesh_traps": {"text": "Güvenli: Sıfır kayıp!", "tone": "success"},
	"cold_storage_wait": {"text": "Güvenli: Sıfır kayıp!", "tone": "success"},
	"discard_sour": {"text": "Raf boşalır, diğer raflar korunur", "tone": "muted"},
	"sealed_quarantine": {"text": "Raf boşalır, diğer raflar korunur", "tone": "muted"},
}

var outcome_deltas: HFlowContainer = null
var _current_rack_id: int = -1

@onready var alert_icon: TextureRect = $VBox/Header/AlertIcon
@onready var header_title: Label = $VBox/Header/HeaderTitle
@onready var badge_label: Label = $VBox/Header/BadgePill/BadgeLabel
@onready var story_row: BoxContainer = $VBox/Scroll/BodyVBox/StoryCard/StoryRow
@onready var portrait: TextureRect = $VBox/Scroll/BodyVBox/StoryCard/StoryRow/Portrait
@onready var event_title: Label = $VBox/Scroll/BodyVBox/StoryCard/StoryRow/TextCol/EventTitle
@onready var dialogue_label: Label = $VBox/Scroll/BodyVBox/StoryCard/StoryRow/TextCol/DialogueLabel
@onready var choices_title: Label = $VBox/Scroll/BodyVBox/ChoicesTitle
@onready var choices_list: VBoxContainer = $VBox/Scroll/BodyVBox/ChoicesList

func _instant_resolve() -> bool:
	return DisplayServer.get_name() == "headless" or ("--isolated-test" in OS.get_cmdline_user_args()) or ("--isolated-test" in OS.get_cmdline_args())

func _ready() -> void:
	TouchScrollHelper.attach($VBox/Scroll)
	choices_list.add_theme_constant_override("separation", 12)
	outcome_deltas = HFlowContainer.new()
	outcome_deltas.name = "OutcomeDeltas"
	outcome_deltas.add_theme_constant_override("h_separation", 6)
	outcome_deltas.add_theme_constant_override("v_separation", 4)
	outcome_deltas.visible = false
	var body_vb := choices_list.get_parent()
	body_vb.add_child(outcome_deltas)
	body_vb.move_child(outcome_deltas, choices_list.get_index())

func apply_responsive(viewport_size: Vector2) -> void:
	story_row.vertical = viewport_size.x < 520.0

func populate(payload: Dictionary) -> void:
	var cr: Dictionary = payload.get("crisis", {})
	var rack_id: int = int(payload.get("rack_id", -1))
	_current_rack_id = rack_id
	var is_false: bool = bool(cr.get("is_false_alarm", false))

	alert_icon.texture = TEX_QUESTION if is_false else TEX_ALERT
	header_title.text = ("Raf #" + str(rack_id) + " • İnceleme") if rack_id > 0 else "Atölye Gündemi"
	badge_label.text = "ŞÜPHELİ" if is_false else "KRİZ!"
	if is_instance_valid(choices_title):
		choices_title.visible = true
	if is_instance_valid(outcome_deltas):
		for c in outcome_deltas.get_children():
			outcome_deltas.remove_child(c)
			c.queue_free()
		outcome_deltas.visible = false

	var crisis_id: String = String(cr.get("id", ""))
	var title_txt: String = String(cr.get("ui_title", "Atölye Olayı"))
	var dlg_txt: String = String(cr.get("ui_dialogue", ""))
	event_title.text = title_txt
	dialogue_label.text = dlg_txt
	portrait.texture = _pick_speaker_portrait(crisis_id, title_txt, dlg_txt)
	if portrait.texture == TEX_KRAL_RIFKI:
		AudioManager.play_voice("rifki_taunt_2")

	for child in choices_list.get_children():
		choices_list.remove_child(child)
		child.queue_free()

	var enabled_btns: Array[Button] = []
	for ch in cr.get("choices", []):
		var cid: String = String(ch.get("id", ""))
		var req: String = String(ch.get("req", "none"))
		var avail: bool = GameState.is_crisis_choice_available(ch)

		var row_vb := VBoxContainer.new()
		row_vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row_vb.add_theme_constant_override("separation", 2)

		var btn := Button.new()
		btn.custom_minimum_size = Vector2(0, 52)
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

		if avail:
			btn.theme_type_variation = &"GreenButton" if req != "none" else &""
			btn.text = String(ch.get("label", cid))
			btn.pressed.connect(func():
				var before := _snapshot_state(_current_rack_id)
				GameState.resolve_crisis(cid)
				if GameState.active_crisis.is_empty():
					var deltas := _compute_deltas(before, _snapshot_state(_current_rack_id), _current_rack_id)
					if _instant_resolve():
						resolved.emit()
					else:
						_show_outcome(cr, ch, deltas)
			)
			enabled_btns.append(btn)
		else:
			btn.icon = TEX_LOCK
			btn.disabled = true
			btn.text = String(ch.get("label", cid)) + " (" + GameState.get_crisis_req_label(req) + ")"

		row_vb.add_child(btn)
		var hint_info := _get_choice_hint(ch)
		if String(hint_info.get("text", "")) != "":
			var hint_lbl := Label.new()
			hint_lbl.name = "Hint_" + cid
			hint_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			var raw_hint: String = String(hint_info["text"])
			if avail:
				hint_lbl.text = raw_hint
				var tone: String = String(hint_info.get("tone", "muted"))
				hint_lbl.theme_type_variation = &"WoodDangerLabel" if tone == "danger" else (&"WoodSuccessLabel" if tone == "success" else &"WoodMutedLabel")
			else:
				hint_lbl.text = "Açılırsa: " + raw_hint
				hint_lbl.theme_type_variation = &"WoodMutedLabel"
			row_vb.add_child(hint_lbl)

		choices_list.add_child(row_vb)

	if enabled_btns.is_empty():
		var fallback_btn := Button.new()
		fallback_btn.name = "FallbackCloseBtn"
		fallback_btn.custom_minimum_size = Vector2(0, 52)
		fallback_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		fallback_btn.theme_type_variation = &"GreenButton"
		fallback_btn.text = "Tamam • Kapat"
		fallback_btn.pressed.connect(func():
			GameState.active_crisis.clear()
			resolved.emit()
		)
		choices_list.add_child(fallback_btn)
		enabled_btns.append(fallback_btn)

	for i in range(enabled_btns.size()):
		enabled_btns[i].focus_neighbor_top = enabled_btns[(i - 1 + enabled_btns.size()) % enabled_btns.size()].get_path()
		enabled_btns[i].focus_neighbor_bottom = enabled_btns[(i + 1) % enabled_btns.size()].get_path()

	if InputHelper.is_gamepad() and not enabled_btns.is_empty():
		enabled_btns[0].grab_focus()

func _get_choice_hint(ch: Dictionary) -> Dictionary:
	var cid: String = String(ch.get("id", ""))
	if cid == "hygiene_pass_basic" and GameState.active_substrate == "cotton_waste":
		return {"text": "Risk: Ucuz pamukta -650 TL", "tone": "danger"}
	if CHOICE_HINTS.has(cid):
		return CHOICE_HINTS[cid]
	var eff: String = String(ch.get("effect", "")).strip_edges()
	if eff == "":
		return {}
	var short_txt := eff.get_slice(".", 0)
	if short_txt.length() > 64:
		short_txt = short_txt.left(61) + "..."
	var low := short_txt.to_lower()
	var tone := "muted"
	if low.contains("kayıp") or low.contains("çöpe") or low.contains("boşuna") or low.contains("ceza") or low.contains("sıçra") or low.contains("güçlenir") or low.contains("risk"):
		tone = "danger"
	elif low.contains("+") or low.contains("kurtul") or low.contains("korun") or low.contains("sıfır") or low.contains("güvenli"):
		tone = "success"
	return {"text": short_txt, "tone": tone}

func _snapshot_state(rack_id: int) -> Dictionary:
	var rack_prog := 0.0
	var rack_mold := ""
	var rack_mush := ""
	if rack_id >= 1 and rack_id <= GameState.racks.size():
		var r: Dictionary = GameState.racks[rack_id - 1]
		rack_prog = float(r.get("progress", 0.0))
		rack_mold = String(r.get("mold_id", ""))
		rack_mush = String(r.get("mushroom_id", ""))
	var infected := 0
	for item in GameState.racks:
		if String(item.get("mold_id", "")) != "":
			infected += 1
	return {
		"cash": int(GameState.cash),
		"rd": int(GameState.rd_points),
		"rep": int(GameState.reputation),
		"raisa": int(GameState.raisa_score),
		"rack_prog": rack_prog,
		"rack_mold": rack_mold,
		"rack_mush": rack_mush,
		"infected": infected,
	}

func _compute_deltas(before: Dictionary, after: Dictionary, rack_id: int) -> Dictionary:
	var rack_status := ""
	var rack_tone := "muted"
	if rack_id >= 1:
		var b_mold: String = String(before.get("rack_mold", ""))
		var a_mold: String = String(after.get("rack_mold", ""))
		var b_mush: String = String(before.get("rack_mush", ""))
		var a_mush: String = String(after.get("rack_mush", ""))
		var a_prog: float = float(after.get("rack_prog", 0.0))
		if b_mold != "" and a_mold == "":
			if a_mush != "" and a_prog > 0.0:
				rack_status = "Raf #%d Kurtuldu" % rack_id
			else:
				rack_status = "Raf #%d Temizlendi" % rack_id
			rack_tone = "success"
		elif b_mush != "" and a_mush == "":
			rack_status = "Raf #%d Boşaldı" % rack_id
			rack_tone = "danger" if int(after.get("cash", 0)) <= int(before.get("cash", 0)) else "muted"
	return {
		"cash": int(after.get("cash", 0)) - int(before.get("cash", 0)),
		"rd": int(after.get("rd", 0)) - int(before.get("rd", 0)),
		"rep": int(after.get("rep", 0)) - int(before.get("rep", 0)),
		"raisa": int(after.get("raisa", 0)) - int(before.get("raisa", 0)),
		"spread": maxi(0, int(after.get("infected", 0)) - int(before.get("infected", 0))),
		"rack_status": rack_status,
		"rack_tone": rack_tone,
	}

func _fmt_tl(amount: int) -> String:
	var abs_v := absi(amount)
	var s := str(abs_v)
	var out := ""
	var count := 0
	for i in range(s.length() - 1, -1, -1):
		if count > 0 and count % 3 == 0:
			out = "." + out
		out = s[i] + out
		count += 1
	return ("+" if amount > 0 else "-") + out + " TL"

func _add_delta_badge(text: String, tone: String) -> void:
	var pill := PanelContainer.new()
	pill.theme_type_variation = &"BrassPill"
	pill.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var lbl := Label.new()
	lbl.text = text
	lbl.theme_type_variation = &"WoodSuccessLabel" if tone == "success" else (&"WoodDangerLabel" if tone == "danger" else &"WoodMutedLabel")
	pill.add_child(lbl)
	outcome_deltas.add_child(pill)

func _show_outcome(cr: Dictionary, ch: Dictionary, deltas: Dictionary = {}) -> void:
	var cid: String = String(ch.get("id", ""))
	var eff: String = String(ch.get("effect", "Olay çözüldü."))
	var sci: String = String(cr.get("codex_science", ""))
	var meta: Dictionary = OUTCOME_META.get(cid, {})
	var positive: bool = bool(meta.get("positive", not (eff.find("boşuna") >= 0 or eff.find("çöpe") >= 0 or eff.find("kaybı") >= 0 or eff.find("ceza") >= 0)))
	if cid == "ask_raisa":
		positive = true
	elif cid == "hygiene_pass_basic":
		positive = int(deltas.get("cash", 0)) >= 0
	var who_key: String = String(meta.get("who", ""))
	var speaker_tex: Texture2D
	match who_key:
		"raisa": speaker_tex = TEX_RAISA
		"dogac": speaker_tex = TEX_DOGAC
		"sude": speaker_tex = TEX_SUDE
		"can": speaker_tex = TEX_CAN
		"doga": speaker_tex = TEX_DOGA
		"rifki": speaker_tex = TEX_KRAL_RIFKI
		_: speaker_tex = _pick_speaker_portrait(String(cr.get("id", "")), String(ch.get("label", "")), eff)
	alert_icon.texture = TEX_CHECK if positive else TEX_ALERT
	badge_label.text = "CEVAP" if cid in ["ask_raisa", "ventilate_only", "raisa_sample"] else "SONUÇ"
	event_title.text = String(meta.get("title", "Olay Sonucu"))
	portrait.texture = speaker_tex
	dialogue_label.text = eff + ("\n\nMikoloji Notu: " + sci if sci != "" else "")
	if is_instance_valid(choices_title):
		choices_title.visible = false
	if is_instance_valid(outcome_deltas):
		for c in outcome_deltas.get_children():
			outcome_deltas.remove_child(c)
			c.queue_free()
		var d_cash: int = int(deltas.get("cash", 0))
		var d_rd: int = int(deltas.get("rd", 0))
		var d_rep: int = int(deltas.get("rep", 0))
		var d_raisa: int = int(deltas.get("raisa", 0))
		var d_spread: int = int(deltas.get("spread", 0))
		var r_status: String = String(deltas.get("rack_status", ""))
		var r_tone: String = String(deltas.get("rack_tone", "muted"))
		if d_cash != 0:
			_add_delta_badge("Kasa " + _fmt_tl(d_cash), "success" if d_cash > 0 else "danger")
		if d_rd != 0:
			_add_delta_badge("Ar-Ge %+d" % d_rd, "success" if d_rd > 0 else "danger")
		if d_rep != 0:
			_add_delta_badge("İtibar %+d" % d_rep, "success" if d_rep > 0 else "danger")
		if d_raisa != 0:
			_add_delta_badge("Gönül %+d" % d_raisa, "success" if d_raisa > 0 else "danger")
		if r_status != "":
			_add_delta_badge(r_status, r_tone)
		if d_spread > 0:
			_add_delta_badge("Komşu raflar etkilendi", "danger")
		outcome_deltas.visible = outcome_deltas.get_child_count() > 0
	var clip: String = String(meta.get("clip", ""))
	if clip != "" and ResourceLoader.exists("res://assets/audio/voice/" + clip + ".mp3"):
		AudioManager.play_voice(clip)
	AudioManager.play_sfx("reward" if positive else "alert")
	for child in choices_list.get_children():
		choices_list.remove_child(child)
		child.queue_free()
	var ok_btn := Button.new()
	ok_btn.name = "OutcomeOkBtn"
	ok_btn.custom_minimum_size = Vector2(0, 52)
	ok_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ok_btn.theme_type_variation = &"GreenButton"
	ok_btn.text = "Tamam • Devam Et"
	ok_btn.pressed.connect(func(): resolved.emit())
	choices_list.add_child(ok_btn)
	if InputHelper.is_gamepad():
		ok_btn.grab_focus.call_deferred()

func _pick_speaker_portrait(crisis_id: String, title_txt: String, dlg: String) -> Texture2D:
	if crisis_id == "baron_rifki_dumping" and dlg.find("Sude") >= 0:
		return TEX_SUDE
	if crisis_id == "false_alarm_metabolites" and dlg.find("Raisa Hoca'ya") >= 0:
		return TEX_DOGAC
	if dlg.begins_with("Sude"):
		return TEX_SUDE
	if crisis_id == "baron_rifki_dumping" or (dlg.find("Rıfkı") >= 0 and not dlg.begins_with("Sude")) or (title_txt.find("Rıfkı") >= 0 and dlg.find("Sude") < 0):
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
