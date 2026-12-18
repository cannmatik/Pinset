extends Node
## PİNSET Merkezi Veri Yükleyici (data/*.json içindeki 28 ekipman, 10 mantar, 7 substrat, 14 kriz ve Beşiktaş ağını yükler)

var equipment_db: Dictionary = {}
var mushrooms_db: Dictionary = {}
var substrates_db: Dictionary = {}
var crises_db: Dictionary = {}
var besiktas_db: Dictionary = {}

var equipment_by_id: Dictionary = {}
var mushroom_by_id: Dictionary = {}
var substrate_by_id: Dictionary = {}
var character_by_id: Dictionary = {}
var district_by_id: Dictionary = {}

func _ready() -> void:
	equipment_db = _load_json("res://data/equipment_catalog.json")
	var ms_data: Dictionary = _load_json("res://data/mushrooms_and_substrates.json")
	crises_db = _load_json("res://data/crises_pests_and_economy.json")
	besiktas_db = _load_json("res://data/besiktas_characters_and_quests.json")

	for eq in equipment_db.get("items", []):
		equipment_by_id[eq["id"]] = eq
	# A separate market variety using the existing button mushroom model.
	for item in ms_data.get("mushrooms",[]).duplicate():
		if item.id!="chestnut_button": continue
		var white: Dictionary = item.duplicate(true)
		white.id = "white_button"
		white.ui.name = "Beyaz Şapka"
		white.ui.tagline = "Mahalle pizzacısının gözdesi."
		white.ui.codex_note = "Beyaz Şapka için ayrılan poşetleri diğer türler tüketmez."
		white.ui.unlock_req_ui = "Tesis 3"
		white.sim.b2b_price_tl = 175
		white.sim.retail_pack_tl = 225
		white.sim.hal_gross_tl = 112
		ms_data.mushrooms.append(white)
	for m in ms_data.get("mushrooms", []):
		mushroom_by_id[m["id"]] = m
	for s in ms_data.get("substrates", []):
		substrate_by_id[s["id"]] = s
	for c in besiktas_db.get("characters", []):
		character_by_id[c["id"]] = c
	for d in besiktas_db.get("besiktas_districts", []):
		district_by_id[d["id"]] = d

	mushrooms_db = {"list": ms_data.get("mushrooms", [])}
	substrates_db = {"list": ms_data.get("substrates", [])}

func mushroom_icon_path(mid: String) -> String:
	return "res://assets/ui/mushrooms/%s.png" % ("chestnut_button" if mid=="white_button" else mid)

func _load_json(path: String) -> Dictionary:
	if not FileAccess.file_exists(path):
		push_warning("Veri dosyası bulunamadı: " + path)
		return {}
	var txt: String = FileAccess.get_file_as_string(path)
	var parsed = JSON.parse_string(txt)
	return parsed if typeof(parsed) == TYPE_DICTIONARY else {}
