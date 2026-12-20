extends Node
## Arka plandaki gerçek mikoloji simülasyon değerlerini (°C, %RH, CO2 ppm, 4 gerçek evre)
## oyuncuyu boğmayan sezgisel oyun durumlarına ve tek cümlelik ipuçlarına çevirir.

func get_growth_stage(progress: float, fruiting_opened: bool = false) -> Dictionary:
	if progress >= 100.0:
		return {
			"id": "harvest_ready",
			"name": "Hasat Hazır",
			"short": "HASAT!",
			"hint": "Şapkalar tam kıvamında; spor dökmeden flaşı hemen hasat et!"
		}
	if progress >= 55.0:
		if not fruiting_opened:
			return {
				"id": "ready_to_fruit",
				"name": "Şoklamaya Hazır",
				"short": "Şokla!",
				"hint": "Misel kompostu bembeyaz sardı! Poşeti çizip soğuk şokla pin oluşumunu başlat."
			}
		var fruit_ratio: float = clampf((progress - 55.0) / 45.0, 0.0, 1.0)
		if fruit_ratio < 0.5:
			return {
				"id": "fruiting",
				"name": "Pin & Şapka Gelişimi",
				"short": "Pinleme",
				"hint": "Minik pinler beliriyor; serinlik, dengeli nem ve taze hava şart!"
			}
		return {
			"id": "fruiting",
			"name": "Pin & Şapka Gelişimi",
			"short": "Şapka Büyüyor",
			"hint": "Şapkalar hızla dolgunlaşıyor; sıcaklık, nem ve taze hava tam dengede olmalı!"
		}
	if progress >= 20.0:
		return {
			"id": "incubation",
			"name": "Misel Kuluçka",
			"short": "Kuluçka",
			"hint": "Misel kompostu bembeyaz sarıyor; ılık ve sakin oda ister, aşırı nem verme."
		}
	return {
		"id": "compost",
		"name": "Kompost & Aşılama",
		"short": "Kompost",
		"hint": "Aşılanan misel komposta tutunuyor; aşırı ısı ve ıslaklıktan koru."
	}

func get_rack_stage(rack: Dictionary) -> Dictionary:
	var issue := String(rack.get("mold_id", ""))
	if not issue.is_empty():
		var label := "Sorunlu poşet"
		if issue == "pseudomonas_blotch": label = "Şapkada leke"
		elif issue.begins_with("false_alarm"): label = "Şüpheli belirti"
		elif issue.contains("mold") or issue.contains("cobweb"): label = "Küf belirtisi"
		return {"id":"mold","name":label,"short":"Karantina","hint":"Önce bu rafı kontrol et."}
	if String(rack.get("mushroom_id", "")) == "":
		return {
			"id": "empty",
			"name": "Boş Raf",
			"short": "Boş • Aşıla",
			"hint": "Steril ve boş; yeni kompost ve misel kültürü aşılamaya hazır."
		}
	return get_growth_stage(float(rack.get("progress", 0.0)), bool(rack.get("fruiting_opened", false)))

func evaluate_room_comfort(
	temp_c: float,
	rh_pct: float,
	co2_ppm: float,
	opt_temp: Vector2 = Vector2(15.0, 22.0),
	max_co2: float = 1000.0,
	opt_rh: Vector2 = Vector2(80.0, 92.0)
) -> Dictionary:
	var t_info: Dictionary = get_temp_level_info(temp_c, opt_temp)
	var h_info: Dictionary = get_rh_level_info(rh_pct, opt_rh)
	var a_info: Dictionary = get_air_level_info(co2_ppm, max_co2)
	var t_zone: String = String(t_info.get("zone", "ideal"))
	var h_zone: String = String(h_info.get("zone", "ideal"))
	var a_zone: String = String(a_info.get("zone", "ideal"))

	if temp_c > opt_temp.y + 3.0:
		return {
			"id": "too_hot",
			"badge": "Çok Sıcak!",
			"hint": "Oda fazla ısındı! Sıcaklığı düşürmezsen kompost kızışır ve yeşil küf başlar.",
			"severity": 2,
			"growth_mult": 0.55,
			"mold_mult": 1.70,
			"quality_delta": -0.025,
			"temp_zone": t_zone,
			"rh_zone": h_zone,
			"air_zone": a_zone
		}
	if rh_pct > opt_rh.y + 2.0:
		return {
			"id": "too_humid",
			"badge": "Aşırı Nemli!",
			"hint": "Nem çok fazla! Şapkalar ıslak kalırsa bakteri lekesi ve örümcek ağı küfü çıkar.",
			"severity": 2,
			"growth_mult": 0.65,
			"mold_mult": 1.85,
			"quality_delta": -0.03,
			"temp_zone": t_zone,
			"rh_zone": h_zone,
			"air_zone": a_zone
		}
	if temp_c < opt_temp.x - 3.0:
		return {
			"id": "too_cold",
			"badge": "Çok Soğuk",
			"hint": "Oda fazla serin kaldı; misel kuluçkası ve büyüme yavaşladı, biraz ısıt.",
			"severity": 1,
			"growth_mult": 0.60,
			"mold_mult": 0.85,
			"quality_delta": -0.01,
			"temp_zone": t_zone,
			"rh_zone": h_zone,
			"air_zone": a_zone
		}
	if rh_pct < opt_rh.x - 2.0:
		return {
			"id": "dry",
			"badge": "Nem Çok Az",
			"hint": "Hava kuru kaldı, pinler kuruyor! Nemi ideal yeşil aralığa çıkar.",
			"severity": 1,
			"growth_mult": 0.62,
			"mold_mult": 1.05,
			"quality_delta": -0.015,
			"temp_zone": t_zone,
			"rh_zone": h_zone,
			"air_zone": a_zone
		}
	if co2_ppm > max_co2:
		return {
			"id": "stuffy",
			"badge": "Taze Hava Lazım",
			"hint": "İçerisi havasız kaldı; taze hava vermezsen saplar uzar ve diplerde beyaz tüy çıkar.",
			"severity": 1,
			"growth_mult": 0.78,
			"mold_mult": 1.20,
			"quality_delta": -0.012,
			"temp_zone": t_zone,
			"rh_zone": h_zone,
			"air_zone": a_zone
		}
	return {
		"id": "cozy",
		"badge": "Denge İdeal",
		"hint": "Sıcaklık, nem ve taze hava tam kararında; ne az ne çok!",
		"severity": 0,
		"growth_mult": 1.08,
		"mold_mult": 0.72,
		"quality_delta": 0.018,
		"temp_zone": t_zone,
		"rh_zone": h_zone,
		"air_zone": a_zone
	}

func get_temp_level_info(temp_c: float, opt_temp: Vector2 = Vector2(15.0, 22.0)) -> Dictionary:
	var norm: float = 0.5
	if temp_c < opt_temp.x:
		var t_low: float = clampf((temp_c - (opt_temp.x - 8.0)) / 8.0, 0.0, 1.0)
		norm = lerpf(0.05, 0.32, t_low)
	elif temp_c <= opt_temp.y:
		var span: float = maxf(1.0, opt_temp.y - opt_temp.x)
		var t_mid: float = clampf((temp_c - opt_temp.x) / span, 0.0, 1.0)
		norm = lerpf(0.35, 0.65, t_mid)
	else:
		var t_hi: float = clampf((temp_c - opt_temp.y) / 8.0, 0.0, 1.0)
		norm = lerpf(0.68, 0.95, t_hi)

	if temp_c < opt_temp.x - 3.0:
		return {"step": 0, "zone": "low", "norm": norm, "label": "Çok Soğuk", "tone": "warn"}
	if temp_c < opt_temp.x:
		return {"step": 1, "zone": "low", "norm": norm, "label": "Biraz Serin", "tone": "muted"}
	if temp_c <= opt_temp.y:
		return {"step": 2, "zone": "ideal", "norm": norm, "label": "İdeal Sıcaklık", "tone": "ok"}
	if temp_c <= opt_temp.y + 3.0:
		return {"step": 3, "zone": "high", "norm": norm, "label": "Biraz Sıcak", "tone": "muted"}
	return {"step": 4, "zone": "high", "norm": norm, "label": "Çok Sıcak!", "tone": "danger"}

func get_rh_level_info(rh_pct: float, opt_rh: Vector2 = Vector2(80.0, 92.0)) -> Dictionary:
	var norm: float = 0.5
	if rh_pct < opt_rh.x:
		var h_low: float = clampf((rh_pct - (opt_rh.x - 14.0)) / 14.0, 0.0, 1.0)
		norm = lerpf(0.05, 0.32, h_low)
	elif rh_pct <= opt_rh.y:
		var span: float = maxf(1.0, opt_rh.y - opt_rh.x)
		var h_mid: float = clampf((rh_pct - opt_rh.x) / span, 0.0, 1.0)
		norm = lerpf(0.35, 0.65, h_mid)
	else:
		var h_hi: float = clampf((rh_pct - opt_rh.y) / 10.0, 0.0, 1.0)
		norm = lerpf(0.68, 0.95, h_hi)

	if rh_pct < opt_rh.x - 2.0:
		return {"step": 0, "zone": "low", "norm": norm, "label": "Çok Kuru", "tone": "warn"}
	if rh_pct < opt_rh.x:
		return {"step": 1, "zone": "low", "norm": norm, "label": "Az Nemli", "tone": "muted"}
	if rh_pct <= opt_rh.y:
		return {"step": 2, "zone": "ideal", "norm": norm, "label": "İdeal Nem", "tone": "ok"}
	if rh_pct <= opt_rh.y + 2.0:
		return {"step": 3, "zone": "high", "norm": norm, "label": "Yoğun Nem", "tone": "muted"}
	return {"step": 4, "zone": "high", "norm": norm, "label": "Aşırı Islak!", "tone": "danger"}

func get_air_level_info(co2_ppm: float, max_co2: float = 1000.0) -> Dictionary:
	if co2_ppm <= max_co2 * 0.8:
		return {"step": 2, "zone": "ideal", "label": "Tertemiz Hava", "tone": "ok"}
	if co2_ppm <= max_co2:
		return {"step": 1, "zone": "ideal", "label": "Dengeli Hava", "tone": "ok"}
	return {"step": 0, "zone": "low", "label": "Havasız / Basık", "tone": "warn"}

func be_to_stars(be_multiplier: float) -> int:
	if be_multiplier >= 1.32:
		return 5
	elif be_multiplier >= 1.15:
		return 4
	elif be_multiplier >= 0.98:
		return 3
	elif be_multiplier >= 0.85:
		return 2
	return 1

func fmt_num(amount: int) -> String:
	var s := str(abs(amount))
	var out := ""
	var cnt := 0
	for i in range(s.length() - 1, -1, -1):
		if cnt > 0 and cnt % 3 == 0:
			out = "." + out
		out = s[i] + out
		cnt += 1
	return ("-" if amount < 0 else "") + out

func fmt_tl(amount: int) -> String:
	return fmt_num(amount) + " TL"
