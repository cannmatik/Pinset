extends Node
## PİNSET Cross-Platform Firebase Cloud Save + Web Google Auth Köprüsü
## Yerel kayıt (user://pinset_save.json / Web IndexedDB) her zaman anlık birincildir;
## Web'de window.pinsetAuth (Google + Misafir) ile çift yönlü Firestore REST senkronizasyonu,
## Masaüstü/Editörde Firebase Anonymous REST + Firestore PATCH arka planda çalışır.
## Başsız testlerde (headless) veya çevrimdışı ortamda sıfır ağ/JS çağrısı ile sessiz kalır.

const CONFIG_PATH := "res://data/firebase_config.json"
const AUTH_CACHE_PATH := "user://pinset_cloud_auth.json"
const SAVE_VERSION := 1

var enabled: bool = false
var project_id: String = ""
var api_key: String = ""
var auth_domain: String = ""
var app_id: String = ""

var uid: String = ""
var id_token: String = ""
var refresh_token: String = ""

var is_google_signed_in: bool = false
var display_name: String = ""
var email: String = ""
var auth_busy: bool = false
var last_sync_status: String = "Yerel Kayıt"

var _auth_busy: bool = false
var _sync_busy: bool = false
var _pull_busy: bool = false
var _pull_force_apply: bool = false
var _pending_google_toast: bool = false
var _notify_after_write := false
var _pending_payload_json: String = ""
var _pending_day: int = 1
var _pending_facility_lv: int = 1
var _debounce_timer: Timer = null
var _web_poll_timer: Timer = null
var _web_init_sent: bool = false
var _web_state_version: int = -1
var _pulled_uid: String = ""
var _revision := ""
var _conflicting_uid := ""
var _sent_payload := ""
var _retry_at := 0
var _retry_delay := 5
var _offline := false
var _next_presence_ms := 0
var _presence_epoch := -1
var _presence_backoff := 5000
var _presence_busy := false
var _presence_origin := ""
var _presence_token := ""
var _http_presence: HTTPRequest
var _auth_retry_at := 0
var _auth_delay := 5000
var _cloud_confirmed := false
var _http_auth: HTTPRequest = null
var _http_db: HTTPRequest = null
var _http_pull: HTTPRequest = null

func _ready() -> void:
	_load_config()
	for arg in OS.get_cmdline_user_args():
		if arg in ["--isolated-test", "--test", "--test-explorer"] or arg.begins_with("--verify-"):
			enabled = false
	if not enabled or DisplayServer.get_name() == "headless":
		return
	_setup_http_nodes()
	_setup_presence(PlatformService.presence_origin())
	if is_web_google_auth_available():
		_try_init_web_auth()
	else:
		_load_cached_auth()
		_ensure_authenticated()

func is_web_google_auth_available() -> bool:
	return enabled and OS.has_feature("web") and DisplayServer.get_name() != "headless"

func get_user_info() -> Dictionary:
	return {
		"enabled": enabled,
		"web_supported": is_web_google_auth_available(),
		"signed_in": uid != "",
		"is_google": is_google_signed_in,
		"uid": uid,
		"display_name": display_name,
		"email": email,
		"busy": auth_busy or _auth_busy or _pull_busy or _sync_busy,
		"status": "Kayıt çakıştı" if uid!="" and _conflicting_uid==uid else last_sync_status
	}

func sign_in_with_google() -> void:
	if not is_web_google_auth_available():
		EventBus.toast_requested.emit("Google ile giriş tarayıcı (Web) sürümünde aktiftir.", "info")
		return
	auth_busy = true
	last_sync_status = "Giriş Yapılıyor..."
	EventBus.cloud_auth_changed.emit(get_user_info())
	JavaScriptBridge.eval("window.pinsetAuth && window.pinsetAuth.signInWithGoogle()")

func sign_out() -> void:
	if not is_web_google_auth_available():
		return
	_reset_requests()
	uid = ""
	id_token = ""
	auth_busy = true
	is_google_signed_in = false
	display_name = ""
	email = ""
	_pulled_uid = ""
	last_sync_status = "Misafir Oturumu"
	EventBus.cloud_auth_changed.emit(get_user_info())
	JavaScriptBridge.eval("window.pinsetAuth && window.pinsetAuth.signOut()")
	EventBus.toast_requested.emit("Google hesabından çıkış yapıldı.", "info")

func _load_config() -> void:
	if not FileAccess.file_exists(CONFIG_PATH):
		enabled = false
		return
	var parsed = JSON.parse_string(FileAccess.get_file_as_string(CONFIG_PATH))
	if typeof(parsed) != TYPE_DICTIONARY:
		enabled = false
		return
	enabled = bool(parsed.get("enabled", false))
	project_id = String(parsed.get("project_id", ""))
	api_key = String(parsed.get("api_key", ""))
	auth_domain = String(parsed.get("auth_domain", ""))
	app_id = String(parsed.get("app_id", ""))
	if project_id == "" or api_key == "":
		enabled = false

func _load_cached_auth() -> void:
	if not FileAccess.file_exists(AUTH_CACHE_PATH):
		return
	var parsed = JSON.parse_string(FileAccess.get_file_as_string(AUTH_CACHE_PATH))
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	uid = String(parsed.get("uid", ""))
	id_token = String(parsed.get("id_token", ""))
	refresh_token = String(parsed.get("refresh_token", ""))

func _save_cached_auth() -> void:
	var f := FileAccess.open(AUTH_CACHE_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify({
			"uid": uid,
			"id_token": id_token,
			"refresh_token": refresh_token
		}))

func _setup_http_nodes() -> void:
	_debounce_timer = Timer.new()
	_debounce_timer.one_shot = true
	_debounce_timer.wait_time = 2.5
	_debounce_timer.timeout.connect(_flush_cloud_save)
	add_child(_debounce_timer)

	_http_auth = HTTPRequest.new()
	_http_auth.timeout = 12.0
	_http_auth.request_completed.connect(_on_auth_completed)
	add_child(_http_auth)

	_http_db = HTTPRequest.new()
	_http_db.timeout = 12.0
	_http_db.request_completed.connect(_on_db_completed)
	add_child(_http_db)

	_http_pull = HTTPRequest.new()
	_http_pull.timeout = 12.0
	_http_pull.request_completed.connect(_on_pull_completed)
	add_child(_http_pull)

func _setup_presence(origin: String) -> void:
	_presence_origin = origin
	_http_presence = HTTPRequest.new()
	_http_presence.timeout = 12.0
	_http_presence.max_redirects = 0
	_http_presence.request_completed.connect(_on_presence_completed)
	add_child(_http_presence)
	_web_poll_timer = Timer.new()
	_web_poll_timer.one_shot = false
	_web_poll_timer.wait_time = 0.4
	# Use ticks for deadlines. The polling timer only wakes the session controller.
	_web_poll_timer.timeout.connect(_poll_session)
	add_child(_web_poll_timer)
	_web_poll_timer.start()

func _poll_session() -> void:
	if is_web_google_auth_available():
		_poll_web_auth_state()
	else:
		var epoch := PlatformService.presence_epoch()
		if epoch >= 0 and GameState.simulation_active and (uid.is_empty() or id_token.is_empty()):
			_ensure_authenticated()
		if _retry_at > 0 and Time.get_ticks_msec() >= _retry_at and not _sync_busy:
			_retry_at = 0
			_flush_cloud_save()
		_poll_presence(epoch)

func _stop_presence() -> void:
	if _presence_busy:
		_http_presence.cancel_request()
	_presence_busy = false
	_presence_token = ""
	_presence_epoch = -1
	_next_presence_ms = 0
	_presence_backoff = 5000

func _poll_presence(epoch: int) -> void:
	if epoch < 0 or not GameState.simulation_active or uid.is_empty():
		_stop_presence()
		return
	if id_token.is_empty():
		return
	if epoch != _presence_epoch:
		_stop_presence()
		_presence_epoch = epoch
	if _presence_busy or Time.get_ticks_msec() < _next_presence_ms:
		return
	var synced := _cloud_confirmed and _pending_payload_json.is_empty() and not _sync_busy
	if OS.has_feature("web"):
		synced = synced and _pulled_uid == uid
	var progress := int(GameState.first_harvest_done)
	if GameState.story.state.get("sales",0)>0: progress |= 2
	if GameState.facility_level>=2: progress |= 4
	if GameState.hired_workers.keys().any(func(id):return GameState._is_worker_auto(id)): progress |= 8
	var payload := JSON.stringify({
		"day": GameState.day, "level": GameState.facility_level,
		"platform": OS.get_name(), "milestones": progress,
		"version": ProjectSettings.get_setting("application/config/version"), "cloud": synced
	})
	var headers := PackedStringArray(["Authorization: Bearer " + id_token, "Content-Type: application/json"])
	if not OS.has_feature("web"):
		headers.append("Origin: " + _presence_origin)
	_presence_token = id_token
	_presence_busy = true
	var err := _http_presence.request(_presence_origin + "/.netlify/functions/pinset-live", headers, HTTPClient.METHOD_POST, payload)
	if err != OK:
		_on_presence_completed(HTTPRequest.RESULT_CANT_CONNECT, 0, PackedStringArray(), PackedByteArray())

func _on_presence_completed(result: int, status: int, _headers: PackedStringArray, _body: PackedByteArray) -> void:
	var same_token := _presence_token == id_token
	_presence_token = ""
	_presence_busy = false
	if result == HTTPRequest.RESULT_SUCCESS and status == 204:
		_presence_backoff = 5000
		_next_presence_ms = Time.get_ticks_msec() + 60000
		return
	_next_presence_ms = Time.get_ticks_msec() + _presence_backoff
	_presence_backoff = mini(60000, _presence_backoff * 2)
	if OS.is_debug_build():
		print_verbose("Pinset presence retry, HTTP ", status, " result ", result)
	if status == 401 and same_token:
		if is_web_google_auth_available():
			JavaScriptBridge.eval("window.pinsetAuth.refreshToken()")
		elif refresh_token != "":
			id_token = ""
			_ensure_authenticated()

func _try_init_web_auth() -> void:
	if _web_init_sent or not is_web_google_auth_available():
		return
	var has_bridge: Variant = JavaScriptBridge.eval("typeof window.pinsetAuth === 'object' && typeof window.pinsetAuth.init === 'function'")
	if has_bridge == null or not bool(has_bridge):
		return
	var cfg_json: String = JSON.stringify({
		"api_key": api_key,
		"auth_domain": auth_domain,
		"project_id": project_id,
		"app_id": app_id
	})
	var escaped_cfg: String = cfg_json.replace("\\", "\\\\").replace("'", "\\'")
	JavaScriptBridge.eval("window.pinsetAuth.init('" + escaped_cfg + "')")
	_web_init_sent = true

func _reset_requests() -> void:
	_revision = ""
	_cloud_confirmed = false
	_stop_presence()
	if _pull_busy: _http_pull.cancel_request()
	if _sync_busy: _http_db.cancel_request()
	_pull_busy = false
	_sync_busy = false
	_pulled_uid = ""
	_pending_payload_json = ""
	_sent_payload = ""
	_pending_google_toast = false
	_notify_after_write = false
	_retry_at = 0

func _retry_sync() -> void:
	_cloud_confirmed = false
	_pulled_uid = ""
	last_sync_status = "Yerel Kayıt"
	_retry_at = Time.get_ticks_msec() + _retry_delay * 1000
	_retry_delay = mini(120, _retry_delay * 2)
	EventBus.cloud_auth_changed.emit(get_user_info())

func _poll_web_auth_state() -> void:
	if not is_web_google_auth_available():
		return
	if not _web_init_sent:
		_try_init_web_auth()
		if not _web_init_sent:
			return
	var raw: Variant = JavaScriptBridge.eval("window.pinsetAuth ? window.pinsetAuth.getStateJson() : ''")
	if typeof(raw) != TYPE_STRING or String(raw) == "":
		return
	var parsed = JSON.parse_string(String(raw))
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	var ver: int = int(parsed.get("stateVersion", 0))
	if not bool(parsed.get("online", true)):
		if not _offline:
			_offline = true
			_reset_requests()
			last_sync_status = "Yerel Kayıt"
			EventBus.cloud_auth_changed.emit(get_user_info())
		return
	_offline = false
	if _retry_at > 0 and Time.get_ticks_msec() >= _retry_at and not _pull_busy and not _sync_busy:
		_retry_at = 0
		pull_cloud_save()
	if uid == parsed.get("uid", "") and id_token == parsed.get("idToken", ""):
		_poll_presence(int(parsed.get("visibleEpoch", -1)))
	if ver == _web_state_version:
		return
	_web_state_version = ver

	var prev_uid: String = uid
	var prev_google: bool = is_google_signed_in
	uid = String(parsed.get("uid", ""))
	if prev_uid != "" and uid != prev_uid:
		_reset_requests()
	id_token = String(parsed.get("idToken", ""))
	is_google_signed_in = bool(parsed.get("isGoogle", false))
	display_name = String(parsed.get("displayName", ""))
	email = String(parsed.get("email", ""))
	auth_busy = bool(parsed.get("busy", false))
	var err_txt: String = String(parsed.get("error", ""))

	var just_google_var: Variant = JavaScriptBridge.eval("window.pinsetAuth && window.pinsetAuth.consumeJustSignedInGoogle ? window.pinsetAuth.consumeJustSignedInGoogle() : false")
	var just_google: bool = just_google_var != null and bool(just_google_var)

	if err_txt != "":
		last_sync_status = "Bağlantı Hatası"
	elif auth_busy:
		last_sync_status = "Giriş Yapılıyor..."
	elif is_google_signed_in:
		last_sync_status = "Google Bağlı"
	elif uid != "":
		last_sync_status = "Misafir Bulut"
	else:
		last_sync_status = "Yerel Kayıt"

	EventBus.cloud_auth_changed.emit(get_user_info())

	if uid != "" and id_token != "":
		var became_google: bool = is_google_signed_in and (not prev_google or just_google)
		var new_uid: bool = uid != prev_uid or _pulled_uid != uid
		if became_google:
			_pending_google_toast = true
		if new_uid or became_google:
			if not _pull_busy: pull_cloud_save(false)
		elif _pending_payload_json != "":
			_flush_cloud_save()

func queue_new_game(payload: Dictionary) -> void:
	# A pull already in flight predates the user's confirmation.
	_pull_force_apply = false
	_conflicting_uid = ""
	queue_cloud_save(payload)
	if not enabled or uid=="" or _offline or _pull_busy or _sync_busy: return
	if _pulled_uid!=uid: pull_cloud_save()
	else: _flush_cloud_save()

func queue_cloud_save(payload: Dictionary) -> void:
	if not enabled or DisplayServer.get_name() == "headless":
		return
	if _debounce_timer == null or _http_db == null:
		return
	_pending_payload_json = JSON.stringify(payload)
	_pending_day = int(payload.get("day", 1))
	_pending_facility_lv = clampi(int(payload.get("facility_level", 1)), 1, 6)
	_debounce_timer.start()

func pull_cloud_save(force_apply: bool = false) -> void:
	if _sync_busy or (not force_apply and uid!="" and uid==_conflicting_uid): return
	if not enabled or DisplayServer.get_name() == "headless":
		return
	if _http_pull == null or _pull_busy or _offline:
		return
	if uid == "" or id_token == "":
		if not is_web_google_auth_available():
			_ensure_authenticated()
		return
	_pull_busy = true
	_pulled_uid = ""
	_pull_force_apply = force_apply
	last_sync_status = "Senkronize Ediliyor..."
	EventBus.cloud_auth_changed.emit(get_user_info())
	var doc_url := "https://firestore.googleapis.com/v1/projects/" + project_id + "/databases/(default)/documents/users/" + uid + "/saves/main"
	var headers := PackedStringArray([
		"Authorization: Bearer " + id_token
	])
	var err := _http_pull.request(doc_url, headers, HTTPClient.METHOD_GET)
	if err != OK:
		_pull_busy = false
		_retry_sync()

func _on_pull_completed(_result: int, response_code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	_pull_busy = false
	var show_google_toast: bool = _pending_google_toast
	_pending_google_toast = false

	if response_code == 401:
		if is_web_google_auth_available():
			JavaScriptBridge.eval("window.pinsetAuth && window.pinsetAuth.refreshToken()")
		elif refresh_token != "":
			id_token = ""
			_ensure_authenticated()
		EventBus.cloud_auth_changed.emit(get_user_info())
		return

	if response_code == 404:
		GameState.local_profile = uid.sha256_text()
		_revision = ""
		_conflicting_uid = ""
		_pulled_uid = uid
		_retry_at = 0
		_maybe_apply_founder_vip()
		# Bulutta henüz kayıt yok: yerel/misafir ilerlemesini hemen buluta yaz
		var local_payload: Dictionary = GameState.export_save_dict()
		_pending_payload_json = JSON.stringify(local_payload)
		_pending_day = int(local_payload.get("day", 1))
		_pending_facility_lv = clampi(int(local_payload.get("facility_level", 1)), 1, 6)
		_notify_after_write = show_google_toast
		_flush_cloud_save()
		EventBus.cloud_auth_changed.emit(get_user_info())
		return

	if response_code < 200 or response_code >= 300:
		_retry_sync()
		return

	var parsed_doc = JSON.parse_string(body.get_string_from_utf8())
	if typeof(parsed_doc) != TYPE_DICTIONARY:
		EventBus.cloud_auth_changed.emit(get_user_info())
		return
	var fields: Dictionary = parsed_doc.get("fields", {})
	_revision = str(parsed_doc.get("updateTime",""))
	if _revision.is_empty():
		_retry_sync()
		return
	var payload_str: String = String(fields.get("payload_json", {}).get("stringValue", ""))
	var cloud_updated_at: int = int(String(fields.get("updated_at", {}).get("integerValue", "0")))
	if payload_str == "":
		EventBus.cloud_auth_changed.emit(get_user_info())
		return

	var cloud_dict = JSON.parse_string(payload_str)
	if typeof(cloud_dict) != TYPE_DICTIONARY:
		EventBus.cloud_auth_changed.emit(get_user_info())
		return
	if cloud_updated_at > 0 and int(cloud_dict.get("updated_at", 0)) < cloud_updated_at:
		cloud_dict["updated_at"] = cloud_updated_at

	var profile := uid.sha256_text()
	var remote_restart := maxi(0,int(cloud_dict.get("restart_ms",0)))
	var same_profile := GameState.local_profile==profile
	var local_restart := GameState.restart_ms
	# Never transfer an offline reset to another account. If no prior account
	# can be identified, preserve both copies until an explicit choice.
	if not _pull_force_apply and local_restart>0 and GameState.local_profile=="" and remote_restart<local_restart:
		_conflicting_uid = uid
		_cloud_confirmed = false
		EventBus.cloud_auth_changed.emit(get_user_info())
		EventBus.toast_requested.emit("Yeni oyun cihazda. Eski bulut kaydı için Ayarlar’dan yükle.","warning")
		return
	var preserve_restart := same_profile and local_restart>remote_restart
	var remote_campaign := remote_restart>local_restart or (local_restart>0 and not same_profile)
	var cloud_day: int = int(cloud_dict.get("day", 1))
	var cloud_lv: int = int(cloud_dict.get("facility_level", 1))
	var local_is_fresh: bool = GameState.day <= 1 and GameState.facility_level <= 1
	var cloud_is_newer: bool = cloud_updated_at > GameState.last_saved_at
	var cloud_is_ahead: bool = local_is_fresh and (cloud_day > GameState.day or cloud_lv > GameState.facility_level)

	_pulled_uid = uid
	_retry_at = 0
	_cloud_confirmed = true
	GameState.local_profile = profile
	if _pull_force_apply or remote_campaign or (not preserve_restart and (cloud_is_newer or cloud_is_ahead)):
		_conflicting_uid = ""
		_notify_after_write = false
		_pending_payload_json = ""
		GameState.apply_save_dict(cloud_dict, true)
		last_sync_status = "Bulut Yüklendi"
		EventBus.cloud_save_loaded.emit("cloud")
		EventBus.cloud_auth_changed.emit(get_user_info())
		EventBus.toast_requested.emit("Buluttaki kaydın yüklendi (Gün " + str(GameState.day) + ")!", "success")
	elif not preserve_restart and cloud_updated_at == GameState.last_saved_at and _pending_payload_json == "":
		last_sync_status = "Bulut Senkron"
		EventBus.cloud_auth_changed.emit(get_user_info())
	else:
		# Yerel misafir ilerlemesi buluttan daha yeni/ileri: yereli koru ve hemen buluta yaz
		var local_payload: Dictionary = GameState.export_save_dict()
		_pending_payload_json = JSON.stringify(local_payload)
		_pending_day = int(local_payload.get("day", 1))
		_pending_facility_lv = clampi(int(local_payload.get("facility_level", 1)), 1, 6)
		_notify_after_write = show_google_toast or is_google_signed_in
		_flush_cloud_save()
		EventBus.cloud_auth_changed.emit(get_user_info())
	if _maybe_apply_founder_vip():
		var vip_payload: Dictionary = GameState.export_save_dict()
		_pending_payload_json = JSON.stringify(vip_payload)
		_pending_day = int(vip_payload.get("day", 1))
		_pending_facility_lv = clampi(int(vip_payload.get("facility_level", 1)), 1, 6)
		_flush_cloud_save()

func _maybe_apply_founder_vip() -> bool:
	if not is_google_signed_in or GameState.restart_ms>0:
		return false
	var norm_email: String = email.strip_edges().to_lower()
	if not GameState.FOUNDER_VIP_HASHES.has(norm_email.sha256_text()):
		return false
	if GameState.facility_level < 6 and not GameState.founder_boost_applied:
		GameState.apply_founder_max_state()
		return true
	return false

func _ensure_authenticated() -> void:
	if not enabled or _auth_busy or _http_auth == null or is_web_google_auth_available():
		return
	if Time.get_ticks_msec() < _auth_retry_at:
		return
	if id_token != "" and uid != "":
		return
	_auth_busy = true
	_auth_retry_at = Time.get_ticks_msec() + _auth_delay
	_auth_delay = mini(60000, _auth_delay * 2)
	if refresh_token != "":
		var url := "https://securetoken.googleapis.com/v1/token?key=" + api_key
		var body := "grant_type=refresh_token&refresh_token=" + refresh_token.uri_encode()
		var err := _http_auth.request(url, ["Content-Type: application/x-www-form-urlencoded"], HTTPClient.METHOD_POST, body)
		if err != OK:
			_auth_busy = false
		return

	var signup_url := "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + api_key
	var err2 := _http_auth.request(signup_url, ["Content-Type: application/json"], HTTPClient.METHOD_POST, "{\"returnSecureToken\":true}")
	if err2 != OK:
		_auth_busy = false

func _on_auth_completed(_result: int, response_code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	_auth_busy = false
	if response_code < 200 or response_code >= 300:
		# Anonymous auth henüz aktif değilse veya çevrimdışıysa yerel kayıtla sessizce devam et
		return
	var parsed = JSON.parse_string(body.get_string_from_utf8())
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	if parsed.has("idToken"):
		id_token = String(parsed.get("idToken", ""))
		uid = String(parsed.get("localId", uid))
		refresh_token = String(parsed.get("refreshToken", refresh_token))
	elif parsed.has("id_token"):
		id_token = String(parsed.get("id_token", ""))
		uid = String(parsed.get("user_id", uid))
		refresh_token = String(parsed.get("refresh_token", refresh_token))
	if id_token != "" and uid != "":
		_auth_delay = 5000
		_auth_retry_at = 0
		_save_cached_auth()
		last_sync_status = "Misafir Bulut"
		EventBus.cloud_auth_changed.emit(get_user_info())
		if _pending_payload_json != "":
			_flush_cloud_save()

func _flush_cloud_save() -> void:
	if uid!="" and _conflicting_uid==uid: return
	if is_web_google_auth_available() and (_offline or _pull_busy or _pulled_uid != uid):
		return
	if not enabled or _sync_busy or _pending_payload_json == "" or _http_db == null:
		return
	if id_token == "" or uid == "":
		if not is_web_google_auth_available():
			_ensure_authenticated()
		return
	if _pending_payload_json.length() > 128000:
		return

	if _pulled_uid!=uid:
		if not _pull_busy and _retry_at==0: pull_cloud_save()
		return
	_sync_busy = true
	_sent_payload = _pending_payload_json
	var doc_url := "https://firestore.googleapis.com/v1/projects/" + project_id + "/databases/(default)/documents/users/" + uid + "/saves/main"
	doc_url += "?currentDocument.exists=false" if _revision=="" else "?currentDocument.updateTime="+_revision.uri_encode()
	var now_sec: int = int(Time.get_unix_time_from_system())
	var doc_body := {
		"fields": {
			"payload_json": {"stringValue": _pending_payload_json},
			"updated_at": {"integerValue": str(now_sec)},
			"day": {"integerValue": str(_pending_day)},
			"facility_level": {"integerValue": str(_pending_facility_lv)},
			"version": {"integerValue": str(SAVE_VERSION)}
		}
	}
	var headers := PackedStringArray([
		"Content-Type: application/json",
		"Authorization: Bearer " + id_token
	])
	var err := _http_db.request(doc_url, headers, HTTPClient.METHOD_PATCH, JSON.stringify(doc_body))
	if err != OK:
		_sync_busy = false
		_retry_sync()

func _on_db_completed(_result: int, response_code: int, _headers: PackedStringArray, _body: PackedByteArray) -> void:
	_sync_busy = false
	var result = JSON.parse_string(_body.get_string_from_utf8()) if not _body.is_empty() else {}
	var error_code := ""
	if result is Dictionary and result.get("error") is Dictionary:
		error_code = str(result.error.get("status",""))
	if response_code in [409,412] or error_code in ["FAILED_PRECONDITION","ALREADY_EXISTS"]:
		_conflicting_uid = uid
		_cloud_confirmed = false
		_retry_at = 0
		_notify_after_write = false
		EventBus.cloud_auth_changed.emit(get_user_info())
		EventBus.toast_requested.emit("Bulut kaydı değişti. Yerel kayıt korundu. Ayarlar’dan bulutu yükleyebilirsin.", "warning")
		return
	if response_code >= 200 and response_code < 300:
		_revision = str(result.get("updateTime","")) if result is Dictionary else ""
		if _revision.is_empty():
			_retry_sync()
			return
		_retry_delay = 5
		_cloud_confirmed = true
		GameState.local_profile = uid.sha256_text()
		if _sent_payload == _pending_payload_json:
			_pending_payload_json = ""
			if _notify_after_write and is_google_signed_in:
				EventBus.toast_requested.emit("İlerlemen Google hesabına yedeklendi.", "success")
			_notify_after_write = false
		elif _pending_payload_json != "":
			_debounce_timer.start()
		last_sync_status = "Google Bağlı" if is_google_signed_in else "Bulut Senkron"
		EventBus.cloud_auth_changed.emit(get_user_info())
	elif response_code == 401:
		if is_web_google_auth_available():
			JavaScriptBridge.eval("window.pinsetAuth && window.pinsetAuth.refreshToken()")
		elif refresh_token != "":
			id_token = ""
			_ensure_authenticated()
	else:
		_retry_sync()
