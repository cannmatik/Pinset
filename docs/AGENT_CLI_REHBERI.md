# Pinset Agent CLI Rehberi (`scripts/pinset-agent-cli.mjs`)

**Sürüm:** `v1.0.0` · **Bağımlılık:** Sıfır (`Node.js` dahili `fetch`, `fs`, `crypto`, `path`, `child_process`)

Yapay zekâ ajanları ve kurucular (Can, Doğaç, Sude) için Pinset'in sosyal medya, video kataloğu, yorumlar, Meta/Google reklamları, GA4/Search Console analitiği ve YouTube oynatma listesi operasyonlarını tek bir güvenli terminal aracında toplar.

---

## 1. İki Çalışma ve Kimlik Doğrulama Modu

| Mod | Nasıl Etkinleşir? | Ne Zaman Kullanılır? |
| :--- | :--- | :--- |
| **Admin API Modu (`--mode api`)** | `PINSET_ADMIN_BEARER` (veya `--bearer <Firebase_ID_Token>`) tanımlıysa otomatik seçilir (`--mode auto`). | Canlı `https://pinsetmantar.com/.netlify/functions/pinset-*` uç noktaları üzerinden çalışmak için. |
| **Doğrudan Yerel Env/DB Modu (`--mode direct`)** | Bearer yoksa veya `--mode direct` verildiyse `.env` / ortam değişkenlerini okur. | Tarayıcı oturumu olmadan yerel terminalden/ajandan Neon `pinset_social_connections` içindeki AES-256-GCM şifreli OAuth jetonlarını çözüp doğrudan IG, YouTube, Meta Ads v23.0, Google Ads v26 ve GA4/GSC API'lerini çalıştırmak için. |

**Kullanılan Ortam Değişkenleri (`.env` veya ortam):**
- Admin API: `PINSET_ADMIN_BEARER` (opsiyonel `PINSET_API_BASE_URL`)
- Doğrudan DB & OAuth: `NETLIFY_DATABASE_URL`, `SOCIAL_TOKEN_SECRET`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `pinset_meta_admin_api_key` (veya `META_ADS_ACCESS_TOKEN`), `META_AD_ACCOUNT_ID`
- Analitik & Google Ads: `GA4_PROPERTY_ID`, `GSC_SITE_URL`, `GA4_USE_YT_OAUTH=1`, `GOOGLE_ADS_CUSTOMER_ID`, `GOOGLE_ADS_USE_YT_OAUTH=1`
- Yalnızca yerel `.env` kullanmak (Netlify CLI yedeğini atlamak) için: `--no-netlify-env` veya `PINSET_NO_NETLIFY_CLI=1`

---

## 2. Güvenlik Kilidi & Temmuz 2026 AI Ban Kalkanı

1. **Zorunlu `--confirm` Kilidi:** Tüm yazma, paylaşım, yorum yanıtlama/gizleme, reklam değiştirme ve YouTube güncelleme komutları `--confirm` olmadan reddedilir (`çıkış kodu: 2`). Önizleme için daima `--dry-run` kullanın.
2. **Temmuz 2026 AI Ban Kalkanı (`posts create`):**
   - `--has-real-human` kapalıyken (animasyon/insan yüzüsüz içerik) aynı TRT (`UTC+3`) gününde platform başına **kesin `MAX 1/gün`** kuralını zorlar (`ANTIBAN_MAX_1_PER_DAY`).
   - YouTube Shorts hedefleniyorsa `--scheduled-at` zamanının **`<= 18 saat`** penceresi içinde olduğunu doğrular (`YT_PRESCHEDULE_WINDOW_EXCEEDED`).
   - Animasyon YouTube içeriğinde `--ai-disclosure` eksikse uyarı verir.
3. **Meta Taslak Reklam Kilidi (`ads draft-meta`):** Her koşulda **`status: "PAUSED"`** oluşturur; `--status ACTIVE` verilirse işlem reddedilir. Günlük bütçe `$1–$50` güvenlik sınırındadır.
4. **Otomatik Gizlilik Maskeleme:** Tüm token'lar (`EAA...`, `IG...`, `ya29...`, `1//...`, JWT, `postgresql://...`, şifreli `v1....` blokları) hem insan hem `--json` çıktılarında `[REDACTED]` ile temizlenir.

---

## 3. Komut Referansı (PowerShell / Shell)

Tüm komutlar `node scripts/pinset-agent-cli.mjs ...` (veya `npm run agent-cli -- ...`) ile çalışır ve `--json` bayrağıyla saf JSON döndürür.

### 3.1 Gönderiler & Son Yüklemeler (`posts`)
```powershell
node scripts/pinset-agent-cli.mjs posts list --status planlandi --platform youtube_shorts --json
node scripts/pinset-agent-cli.mjs posts recent --limit 10 --json

# Önizleme (Ban Kalkanı kontrolü + yük özeti, sıfır yazma)
node scripts/pinset-agent-cli.mjs posts create `
  --slug "kurucu-besiktas-01" `
  --title "Beşiktaş'ta Dükkan Gezdik" `
  --caption "Dört arkadaş Beşiktaş’ta atölyemiz için yer arıyoruz." `
  --platforms instagram_reels,youtube_shorts `
  --media-url "https://cdn.pinsetmantar.com/social/kurucu-besiktas-01.mp4" `
  --scheduled-at "2026-12-23T16:30:00Z" `
  --has-real-human --dry-run --json

# Canlı kaydetme (--confirm gerekli)
node scripts/pinset-agent-cli.mjs posts create ... --confirm --json
node scripts/pinset-agent-cli.mjs posts retry --id "<uuid>" --platform youtube_shorts --confirm --json
node scripts/pinset-agent-cli.mjs posts sync-metrics --confirm --json
```

### 3.2 Video Kataloğu & R2 `?v=2` Denetimi (`videos`)
```powershell
node scripts/pinset-agent-cli.mjs videos list --series besiktas-mantar-savaslari --json
node scripts/pinset-agent-cli.mjs videos inspect md-s01-b1-tesis-acildi --check-urls --json
node scripts/pinset-agent-cli.mjs videos inspect S01E01 --check-urls
```

### 3.3 Yorumlar (`comments`)
```powershell
node scripts/pinset-agent-cli.mjs comments list --platform all --unanswered --limit 30 --json
node scripts/pinset-agent-cli.mjs comments reply --platform instagram --id "<comment_id>" --text "Çok teşekkürler!" --dry-run --json
node scripts/pinset-agent-cli.mjs comments reply --platform instagram --id "<comment_id>" --text "Çok teşekkürler!" --confirm --json
node scripts/pinset-agent-cli.mjs comments hide --platform instagram --id "<comment_id>" --confirm --json
```

### 3.4 Reklamlar — Meta v23.0 & Google Ads v26 (`ads`)
```powershell
node scripts/pinset-agent-cli.mjs ads status --platform all --json

# Her zaman PAUSED taslak reklam oluşturur
node scripts/pinset-agent-cli.mjs ads draft-meta `
  --reel-url "https://www.instagram.com/reel/DhLEk2mACxA/" `
  --name "S01E01_Tesis_Acildi_Test" `
  --daily-budget-usd 3 --dry-run --json

node scripts/pinset-agent-cli.mjs ads toggle-meta --entity campaign --id 120252559679610189 --status PAUSED --confirm --json
```

### 3.5 Analitik & Hub (`analytics`)
```powershell
# GA4 14g + Gerçek Zamanlı + 8 Adımlı Pinset Hunisi + Search Console 28g
node scripts/pinset-agent-cli.mjs analytics overview --json
```

### 3.6 YouTube Kanal & Oynatma Listeleri (`youtube`)
```powershell
# Tüm kanal videoları (public, unlisted, private/scheduled, süre, izlenme)
node scripts/pinset-agent-cli.mjs youtube videos --limit 50 --json

# Oynatma listelerini listele (--with-items ile içindeki videolar dahil)
node scripts/pinset-agent-cli.mjs youtube playlists list --with-items --json

# Yeni oynatma listesi oluştur (--dry-run veya --confirm)
node scripts/pinset-agent-cli.mjs youtube playlists create `
  --title "Beşiktaş Mantar Savaşları — Sezon 1 (Mini Dizi)" `
  --description "6 bölümlük mini dizi. Bağlantılar: https://pinsetmantar.com/links" `
  --privacy public --confirm --json

# Oynatma listesine video ekle
node scripts/pinset-agent-cli.mjs youtube playlists add `
  --playlist-id "<PL_ID>" --video-id "<VIDEO_ID>" --position 0 --confirm --json

# Oynatma listesi video sırasını yeniden düzenle (0, 1, 2...)
node scripts/pinset-agent-cli.mjs youtube playlists reorder `
  --playlist-id "<PL_ID>" --video-ids "id1,id2,id3" --confirm --json

# Video başlık/açıklama/etiket güncelle (verilmeyen alanlar korunur)
node scripts/pinset-agent-cli.mjs youtube video update `
  --video-id "<VIDEO_ID>" --title "Yeni Başlık #Shorts" --tags "pinset,mantar,beşiktaş" --confirm --json
```

### 3.7 Finans, Gelir-Gider, Kullanım Limitleri & Dış Servisler (`finance`)
```powershell
# Aylık P&L özeti, canlı reklam harcaması, abonelikler, kotalar ve dış linkler
node scripts/pinset-agent-cli.mjs finance overview --month 2026-12 --json

# Kullanım limitleri (R2 10GB canlı, Neon 512MB canlı, Netlify, GCP Free/Paid, Meta/Google Ads, YT/IG)
node scripts/pinset-agent-cli.mjs finance quotas --json
node scripts/pinset-agent-cli.mjs finance quotas --warnings-only --json

# Tüm Pinset dış servis konsol ve profil linkleri (kategori filtresi opsiyonel)
node scripts/pinset-agent-cli.mjs finance links --json
node scripts/pinset-agent-cli.mjs finance links --category ai --json

# Gelir veya gider ekle (--dry-run ile önizle, --confirm ile kaydet)
node scripts/pinset-agent-cli.mjs finance add `
  --type expense --category tesis_egitim --title "Tesis Yer İnceleme Masrafı" `
  --amount 750 --currency TRY --platform "Beşiktaş" --date 2026-12-23 --note "Ulaşım & belge" `
  --dry-run --json
node scripts/pinset-agent-cli.mjs finance add ... --confirm --json

# Abonelik ekle veya güncelle (--confirm zorunlu)
node scripts/pinset-agent-cli.mjs finance sub-upsert `
  --id "cursor-pro" --name "Cursor Pro" --provider "Cursor" --category yazilim `
  --plan "Pro" --cycle monthly --amount 20 --currency USD --status active `
  --console-url "https://www.cursor.com" --confirm --json

# Gelir/gider kaydı sil (--confirm zorunlu)
node scripts/pinset-agent-cli.mjs finance delete-entry --id "<entry_id>" --confirm --json
```

---

## 4. Doğrulama & Test Komutları

Testler tamamen sahte (`mock`) HTTP/DB kullanır; canlı üretim hesaplarına **hiçbir yazma isteği göndermez**:
```powershell
node --check scripts/pinset-agent-cli.mjs
node tests/agent_cli.mjs
node scripts/pinset-agent-cli.mjs --help
```
