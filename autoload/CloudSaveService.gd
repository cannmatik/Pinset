extends Node
## PİNSET Cross-Platform Firebase Cloud Save (Web WASM + Mobil + Steam)
## Yerel kayıt (user://pinset_save.json / Web IndexedDB) her zaman anlık birincildir;
## Firebase Anonymous Auth + Firestore REST API arka planda 2.5s debounce ile senkronize edilir.
## Başsız testlerde (headless) veya çevrimdışı / yapılandırılmamış ortamda sıfır hatayla sessiz kalır.

const CONFIG_PATH := "res://data/firebase_config.json"
const AUTH_CACHE_PATH := "user://pinset_cloud_auth.json"
const SAVE_VERSION := 1

var enabled: bool = false
var project_id: String = ""
var api_key: String = ""

var uid: String = ""
var id_token: String = ""
var refresh_token: String = ""

var _auth_busy: bool = false
var _sync_busy: bool = false
var _pending_payload_json: String = ""
var _pending_day: int = 1
var _pending_facility_lv: int = 1
var _debounce_timer: Timer = null
var _http_auth: HTTPRequest = null
var _http_db: HTTPRequest = null

func _ready() -> void:
	_load_config()
	if not enabled or DisplayServer.get_name() == "headless":
		return
	_load_cached_auth()
	_setup_http_nodes()
	_ensure_authenticated()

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

func queue_cloud_save(payload: Dictionary) -> void:
	if not enabled or DisplayServer.get_name() == "headless":
		return
	if _debounce_timer == null or _http_auth == null:
		return
	_pending_payload_json = JSON.stringify(payload)
	_pending_day = int(payload.get("day", 1))
	_pending_facility_lv = clampi(int(payload.get("facility_level", 1)), 1, 6)
	_debounce_timer.start()

func _ensure_authenticated() -> void:
	if not enabled or _auth_busy or _http_auth == null:
		return
	if id_token != "" and uid != "":
		return
	_auth_busy = true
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
		_save_cached_auth()
		if _pending_payload_json != "":
			_flush_cloud_save()

func _flush_cloud_save() -> void:
	if not enabled or _sync_busy or _pending_payload_json == "":
		return
	if id_token == "" or uid == "":
		_ensure_authenticated()
		return
	if _pending_payload_json.length() > 128000:
		return

	_sync_busy = true
	var doc_url := "https://firestore.googleapis.com/v1/projects/" + project_id + "/databases/(default)/documents/users/" + uid + "/saves/main"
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

func _on_db_completed(_result: int, response_code: int, _headers: PackedStringArray, _body: PackedByteArray) -> void:
	_sync_busy = false
	if response_code == 401 and refresh_token != "":
		id_token = ""
		_ensure_authenticated()
