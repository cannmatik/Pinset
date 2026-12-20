extends Node
## Lightweight Web Analytics Bridge -> window.pinsetAnalytics.track(name, params)
## Strictly no-op outside web exports so desktop/headless/tests never error.

var _sent_first_shock := false
var _sent_first_harvest := false
var _sent_first_sale := false
var _was_google := false
var _was_company := false

func _ready() -> void:
	_sent_first_shock = GameState.progression.flags.has("opened") or GameState.racks.any(func(r): return bool(r.get("fruiting_opened", false)))
	_sent_first_harvest = bool(GameState.first_harvest_done) or GameState.progression.flags.has("harvest")
	_sent_first_sale = GameState.progression.flags.has("sale") or int(GameState.story.state.sales) > 0
	_was_company = bool(GameState.company_founded)
	var cs := get_tree().root.get_node_or_null("CloudSaveService")
	if cs != null:
		_was_google = bool(cs.get("is_google_signed_in"))

	EventBus.guide_step_changed.connect(func(step: int):
		track("tutorial_step", {"step": step})
	)
	EventBus.rack_conditioned.connect(func(rack_id: int):
		if not _sent_first_shock and rack_id >= 1 and rack_id <= GameState.racks.size():
			if bool(GameState.racks[rack_id - 1].get("fruiting_opened", false)):
				_sent_first_shock = true
				track("first_shock", {"rack_id": rack_id})
	)
	EventBus.rack_harvested.connect(func(rack_id: int, mushroom_id: String, kg: float):
		if not _sent_first_harvest:
			_sent_first_harvest = true
			track("first_harvest", {"rack_id": rack_id, "mushroom_id": mushroom_id, "kg": snappedf(kg, 0.1)})
	)
	EventBus.progression_changed.connect(func():
		if not _sent_first_sale and GameState.progression.flags.has("sale"):
			_sent_first_sale = true
			track("first_sale", {"facility_level": GameState.facility_level})
	)
	EventBus.world_view_toggled.connect(func(is_map: bool):
		track("map_toggle", {"view": "map" if is_map else "workshop"})
	)
	EventBus.facility_upgraded.connect(func(new_level: int):
		track("facility_upgrade", {"level": new_level})
	)
	EventBus.district_unlocked.connect(func(district_id: String):
		track("district_unlock", {"district_id": district_id})
	)
	EventBus.company_founded_changed.connect(func(is_founded: bool):
		if is_founded and not _was_company:
			_was_company = true
			track("company_founded", {"facility_level": GameState.facility_level})
	)
	EventBus.cloud_auth_changed.connect(func(user_info: Dictionary):
		var is_google := bool(user_info.get("is_google", false))
		if is_google and not _was_google:
			_was_google = true
			track("google_signin", {"facility_level": GameState.facility_level})
		elif not is_google:
			_was_google = false
	)

	track("game_session_start", {
		"facility_level": GameState.facility_level,
		"guide_step": GameState.guide_step,
		"is_returning": bool(GameState.first_harvest_done or GameState.facility_level > 1 or GameState.day > 1),
	})

func track_drawer_open(drawer_id: String) -> void:
	if drawer_id.is_empty():
		return
	track("drawer_open", {"drawer": drawer_id})

func track(event_name: String, params: Dictionary = {}) -> void:
	if not OS.has_feature("web"):
		return
	var safe_name := JSON.stringify(event_name)
	var safe_params := JSON.stringify(params)
	var js := "try{if(typeof window!=='undefined'&&window.pinsetAnalytics&&typeof window.pinsetAnalytics.track==='function'){window.pinsetAnalytics.track(%s,%s);}}catch(_e){}" % [safe_name, safe_params]
	JavaScriptBridge.eval(js, true)
