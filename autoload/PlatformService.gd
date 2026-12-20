extends Node
## PİNSET Cross-Platform Soyutlama Katmanı (Steam + Mobil iOS/Android + Web HTML5)
## Hiçbir oyun veya UI kodu doğrudan Steam veya mobil eklenti çağırmaz; bu servisi kullanır.

enum TargetPlatform { STEAM_DESKTOP, MOBILE_IOS_ANDROID, WEB_WASM }

var current_platform: TargetPlatform = TargetPlatform.STEAM_DESKTOP
var steam_ready: bool = false
var steam_app_id: int = 480 # Yayın öncesi gerçek PİNSET Steam AppID ile değiştirilecek
# Hardware policy stays stable across emulated mouse events from a touch.
var mobile_ui := false
var _foreground := true
var _resume_count := 0

func _notification(what: int) -> void:
	if OS.has_feature("web"):
		return
	match what:
		NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT:
			_foreground = false
		NOTIFICATION_APPLICATION_RESUMED, NOTIFICATION_APPLICATION_FOCUS_IN:
			if not _foreground:
				_resume_count += 1
			_foreground = true

func presence_origin() -> String:
	if current_platform == TargetPlatform.WEB_WASM:
		return str(JavaScriptBridge.eval("window.location.origin"))
	return "https://pinsetmantar.com"

func presence_epoch() -> int:
	# Web visibility is sampled by the auth bridge, including quick tab changes.
	if current_platform == TargetPlatform.STEAM_DESKTOP and _foreground:
		return _resume_count
	return -1

func _ready() -> void:
	_detect_platform()
	mobile_ui = current_platform==TargetPlatform.MOBILE_IOS_ANDROID
	if current_platform==TargetPlatform.WEB_WASM:
		mobile_ui = bool(JavaScriptBridge.eval("navigator.maxTouchPoints > 0 && (matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent))"))
	if OS.is_debug_build() and "--isolated-test" in OS.get_cmdline_user_args():
		mobile_ui = "--touch-ui" in OS.get_cmdline_user_args()
	get_tree().node_added.connect(_target_added)
	get_tree().root.size_changed.connect(func(): fit_touch_targets.call_deferred())
	if current_platform == TargetPlatform.STEAM_DESKTOP:
		_init_steam_safely()

func _detect_platform() -> void:
	if OS.has_feature("web"):
		current_platform = TargetPlatform.WEB_WASM
	elif OS.has_feature("mobile") or OS.has_feature("android") or OS.has_feature("ios"):
		current_platform = TargetPlatform.MOBILE_IOS_ANDROID
	else:
		current_platform = TargetPlatform.STEAM_DESKTOP

func _init_steam_safely() -> void:
	if not Engine.has_singleton("Steam"):
		steam_ready = false
		return
	var steam_singleton: Object = Engine.get_singleton("Steam")
	var init_res: Dictionary = steam_singleton.call("steamInitEx", false, steam_app_id)
	steam_ready = int(init_res.get("status", 1)) == 0

func _process(_delta: float) -> void:
	if steam_ready and Engine.has_singleton("Steam"):
		Engine.get_singleton("Steam").call("run_callbacks")

func unlock_achievement(ach_id: String) -> void:
	if steam_ready and Engine.has_singleton("Steam"):
		var s: Object = Engine.get_singleton("Steam")
		s.call("setAchievement", ach_id)
		s.call("storeStats")

func trigger_light_haptic(duration_ms: int = 20) -> void:
	if current_platform == TargetPlatform.MOBILE_IOS_ANDROID:
		Input.vibrate_handheld(duration_ms)

func get_safe_margins() -> Dictionary:
	## Mobil çentik (Dynamic Island / Notch / Alt Çubuk) için güvenli kenar boşluklarını döner
	var win_size: Vector2i = DisplayServer.window_get_size()
	var safe_rect: Rect2i = DisplayServer.get_display_safe_area()
	if win_size.x <= 0 or win_size.y <= 0 or safe_rect.size.x <= 0:
		return {"top": 8, "bottom": 8, "left": 10, "right": 10}
	return {
		"top": maxi(8, safe_rect.position.y),
		"left": maxi(10, safe_rect.position.x),
		"bottom": maxi(8, win_size.y - (safe_rect.position.y + safe_rect.size.y)),
		"right": maxi(10, win_size.x - (safe_rect.position.x + safe_rect.size.x))
	}

func apply_safe_area_margins(container: MarginContainer, base_pad: int = 8) -> void:
	if container == null:
		return
	var m: Dictionary = get_safe_margins()
	container.add_theme_constant_override("margin_top", maxi(base_pad, int(m.get("top", base_pad))))
	container.add_theme_constant_override("margin_bottom", maxi(base_pad, int(m.get("bottom", base_pad))))
	container.add_theme_constant_override("margin_left", maxi(base_pad, int(m.get("left", base_pad))))
	container.add_theme_constant_override("margin_right", maxi(base_pad, int(m.get("right", base_pad))))

# Convert the target on the display into canvas units after stretch/expand.
func touch_minimum() -> int:
	var win := get_tree().root
	var vp := win.get_visible_rect().size
	if win.size.x<=0 or win.size.y<=0: return 48
	var factor := maxf(vp.x/win.size.x,vp.y/win.size.y)
	return maxi(48,ceili(48.0*factor-0.001))

func _target_added(node: Node) -> void:
	if node is Button or node is HSlider:
		_fit_target.call_deferred(node.get_instance_id())

func fit_touch_targets() -> void:
	var root := get_tree().current_scene
	if not root: return
	for kind in ["Button","HSlider"]:
		for control in root.find_children("*",kind,true,false):
			_fit_target(control.get_instance_id())

func _fit_target(id: int) -> void:
	var control := instance_from_id(id) as Control
	if not is_instance_valid(control) or not control.is_inside_tree() or control.is_queued_for_deletion(): return
	if not control.get_parent() is Container: return
	var minimum := touch_minimum()
	var size_now := control.custom_minimum_size
	var original: Vector2 = control.get_meta("base_target",size_now)
	var previous: Vector2 = control.get_meta("touch_target",size_now)
	if size_now!=previous: original = size_now
	var target := original.max(Vector2(minimum,minimum))
	if target==size_now: return
	control.set_meta("base_target",original)
	control.set_meta("touch_target",target)
	control.custom_minimum_size = target

func is_portrait(viewport_size: Vector2) -> bool:
	return viewport_size.y > viewport_size.x

func is_compact_width(viewport_size: Vector2) -> bool:
	return viewport_size.x < 820.0

func sync_responsive_viewport_scale(win: Window) -> void:
	if win == null:
		return
	var win_sz: Vector2i = win.size
	if win_sz.x <= 0 or win_sz.y <= 0:
		return
	# Mobil dikey: 540x960 (dokunmatik 48px+ konforu). Yatay: küçük/orta ekran 1280x720; geniş Web/Masaüstü (>=1440) 1600x900
	# böylece 1920x1080 tarayıcıda arayüz ve oda %25 daha ferah ve orantılı görünür.
	var target: Vector2i = Vector2i(1280, 720)
	if win_sz.y > win_sz.x:
		target = Vector2i(540, 960)
	elif win_sz.x >= 1440:
		target = Vector2i(1600, 900)
	if win.content_scale_size != target:
		win.content_scale_size = target
