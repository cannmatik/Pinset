extends RefCounted
## A social break is always optional. No production or debt penalty for skipping it.
const IDEAS := [
	["Can","Raflar kendi kendine çalışsa?","Boş rafın türünü seçelim. Önce elimizdeki poşetleri kullanalım.","Otomasyon rehberi","auto"],
	["Doğa","Bir poşetten daha iyi verim","Kompostları küçük partilerde deneyelim. Beğendiğimizi tarif defterine alırız.","Kompost tezgâhı","batch"],
	["Doğaç","Soğuk zinciri koruyalım","En eski kasadan başlayıp taze ürünleri paketleyelim. Sonra satışa çıkarız.","Paketleme köşesi","pack"],
	["Sude","Mahalleye tadım kutusu","Bugün esnaf ne istiyor, önce ona bakalım. Gezmek için stok harcamam.","Pazara git","market"]
]
var last_day := 0
var last_kind := ""
var notes := {}
var visiting := false

func snapshot() -> Dictionary:
	return {"day":last_day,"kind":last_kind,"notes":notes.duplicate()}

func restore(data: Variant) -> void:
	var raw: Dictionary = data if data is Dictionary else {}
	last_day = clampi(int(raw.get("day",0)),0,GameState.day)
	last_kind = str(raw.get("kind",""))
	notes.clear()
	if raw.get("notes") is Dictionary:
		for idea in IDEAS:
			if raw.notes.has(idea[0]): notes[idea[0]] = clampi(int(raw.notes[idea[0]]),1,GameState.day)

func mood() -> String:
	if last_day==GameState.day: return "Keyifler yerinde"
	if GameState.day-maxi(1,last_day)>=4: return "Bir mola iyi gelir"
	return "Ekip sakin"

func enjoy(kind: String) -> void:
	if not visiting or kind not in ["kahve","dinlenme","oyun","sohbet"]: return
	last_day = GameState.day
	last_kind = kind
	GameState.save_game()

func discuss(index: int) -> void:
	if not visiting or index<0 or index>=IDEAS.size(): return
	var speaker: String = IDEAS[index][0]
	if not notes.has(speaker):
		notes[speaker] = GameState.day
		GameState.rd_points += 1
		EventBus.rd_points_changed.emit(GameState.rd_points)
	enjoy("sohbet")
