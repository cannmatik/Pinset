extends RefCounted
## Persist accomplishments separately from tutorial dismissal and equipment storage.
var flags := {}
var discovered := {}
var lessons := {}
var seen := {}
var deferred_lessons := {}

func reset_lessons() -> void:
	seen.clear()
	deferred_lessons.clear()
	lessons.clear()

func reset() -> void:
	flags.clear()
	reset_lessons()
	discovered = {"m_oyster":true}

func restore(raw: Variant) -> void:
	reset()
	if raw is Dictionary:
		var sections := ["flags","discovered"]
		if int(raw.get("lesson_version",0)) == 2:
			sections.append_array(["lessons","seen","deferred_lessons"])
		for section in sections:
			if raw.get(section) is Dictionary:
				get(section).merge(raw[section],true)
	else:
		# Existing businesses keep access without replaying the tutorial.
		if GameState.first_harvest_done or GameState.facility_level > 1 or GameState.guide_step >= 6:
			flags.merchant = true
			flags.sale = true
		for id in GameState.machine_placements:
			if id != "hand_sprayer":
				flags.installed = true
	for id in GameState.inventory_kg:
		if GameState.inventory_kg[id] > 0:
			discovered["m_"+id] = true
	for id in GameState.mushroom_mastery:
		if GameState.mushroom_mastery[id] > 0:
			discovered["m_"+id] = true
	for r in GameState.racks:
		if r.get("mushroom_id","") != "":
			discovered["m_"+r.mushroom_id] = true
	discovered["s_"+GameState.active_substrate] = true

func snapshot() -> Dictionary:
	return {"flags":flags,"discovered":discovered,"lesson_version":2,"lessons":lessons,"seen":seen,"deferred_lessons":deferred_lessons}

func mark(id: String) -> void:
	if flags.has(id):
		return
	flags[id] = true
	EventBus.progression_changed.emit()

func allows(id: String) -> bool:
	var expanded := GameState.facility_level >= 2
	var harvested := GameState.first_harvest_done or expanded
	var sold := flags.has("sale") or expanded or int(GameState.story.state.sales)>0
	match id:
		"racks","cash","settings": return true
		"market","depot": return harvested
		"map": return sold or not GameState.partner_is_inside("sude")
		"codex","workshop": return sold
		"team","orders": return flags.has("merchant") or int(GameState.story.state.sales)>0 or expanded
		"rooms","equipment","batch","workers": return expanded
		"machine": return flags.has("installed")
		"automation": return expanded
		"contracts","supply": return GameState.company_founded
	return false

func knows(key: String) -> bool:
	return discovered.has(key) or GameState.read_codex_entries.get(key,false)
