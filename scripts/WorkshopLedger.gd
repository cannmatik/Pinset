extends RefCounted

const GRACE := 3
var arrears := 0
var missed := 0
var loan := 0
var met := false

func snapshot() -> Dictionary:
	return {"arrears":arrears, "missed":missed, "loan":loan, "met":met}

func restore(value: Variant) -> void:
	var raw: Dictionary = value if value is Dictionary else {}
	arrears = maxi(0,int(raw.get("arrears",0)))
	missed = clampi(int(raw.get("missed",0)),0,GRACE) if arrears > 0 else 0
	loan = maxi(0,int(raw.get("loan",0)))
	met = bool(raw.get("met",false))

func closed() -> bool:
	return arrears > 0 and missed >= GRACE

func low() -> bool:
	return arrears > 0 or GameState.cash < GameState.daily_costs().total

func close_day() -> void:
	if closed():
		return
	arrears += GameState.daily_costs().total
	var paid := mini(GameState.cash,arrears)
	GameState.cash -= paid
	arrears -= paid
	missed = missed+1 if arrears > 0 else 0
	EventBus.cash_changed.emit(GameState.cash,-paid,Vector2.ZERO)
	if closed():
		EventBus.cashbook_requested.emit(false)
	elif missed > 0:
		EventBus.toast_requested.emit("Giderler için %d TL eksik. Kasaya dokun." % arrears,"warning")

# All sale channels settle the same invoices. Grants and guide rewards are exempt.
func net_for(gross: int) -> int:
	return maxi(0,gross-mini(loan,ceili(gross*0.25))-arrears)

func settle(gross: int) -> int:
	var share := mini(loan,ceili(gross*0.25))
	loan -= share
	var bill := mini(arrears,gross-share)
	arrears -= bill
	if arrears == 0:
		missed = 0
	if share + bill > 0:
		EventBus.toast_requested.emit("Giderlere %d TL  •  Rıfkı’ya %d TL" % [bill,share],"info")
	return gross - share - bill

func bag_offer() -> Dictionary:
	if closed() or loan > 0 or GameState.prepared_bags > 0 or not GameState.partner_is_inside("sude"):
		return {}
	var cost := GameState.get_bag_cost_tl()
	if GameState.cash >= cost or not GameState.storehouse.rows().is_empty():
		return {}
	for i in GameState.get_active_rack_count():
		if GameState.racks[i].mushroom_id == "":
			return {"rack":i+1,"price":cost,"total":cost+ceili(cost*0.10)}
	return {}

func offer() -> Dictionary:
	if loan > 0 or not low():
		return {}
	var cash := maxi(500,2*int(GameState.daily_costs().total)+GameState.get_bag_cost_tl())
	return {"cash":cash,"total":cash + arrears + ceili((cash+arrears)*0.1)}

func accept(expected: Dictionary) -> bool:
	var current := offer()
	if current.is_empty() or current != expected:
		return false
	met = true
	loan = current.total
	arrears = 0
	missed = 0
	GameState.cash += current.cash
	EventBus.cash_changed.emit(GameState.cash,current.cash,Vector2.ZERO)
	GameState.save_game()
	return true

func reopen() -> void:
	if not closed():
		return
	arrears = 0
	missed = 0
	GameState.reputation = maxi(0,GameState.reputation-5)
	GameState.gift_bags(2-GameState.supplies.count("oyster"))
	EventBus.reputation_changed.emit(GameState.reputation)
	EventBus.cash_changed.emit(GameState.cash,0,Vector2.ZERO)
	GameState.save_game()
