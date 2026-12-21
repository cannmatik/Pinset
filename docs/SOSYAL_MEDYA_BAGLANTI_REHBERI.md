# PİNSET — Hibrit Çoklu Platform Sosyal Medya Bağlantı Rehberi

Bu rehber, PİNSET Admin Paneli (`/admin/#social`) üzerinden **Instagram Reels (`@pinset.mantar`)**, **TikTok (`@pinset.mantar`)**, **YouTube Shorts (`Pinset Mantar`)** ve isteğe bağlı **X** hesaplarına tek ekrandan eşzamanlı video/görsel yükleme, yayınlama ve zamanlama altyapısını kurmak içindir.

> **Güvenlik Kuralı:** Gerçek API anahtarları, OAuth sırları, R2 erişim anahtarları ve `SOCIAL_TOKEN_SECRET` değerleri **asla** Git deposuna, HTML dosyalarına veya sohbete yapıştırılmaz. Yalnızca **Netlify Environment Variables** veya sunucudaki `.env` dosyasında saklanır.

---

## Mimari Özet (Hibrit Mod & MUI v9 Social Studio)

PİNSET backend'i iki yayın motorunu destekler (`mode: 'auto' | 'postiz' | 'direct'`):

1. **Postiz Köprüsü (`docker/postiz/`)** — Kendi sunucunuzda açık kaynak [`gitroomhq/postiz-app`](https://github.com/gitroomhq/postiz-app) çalışır. Admin panelinden Postiz HTTPS adresi + API anahtarı kaydedilir; tek `POST /api/public/v1/posts` isteği ile Instagram, TikTok, YouTube ve X'e aynı anda yayın veya **zamanlama** yapılır.
2. **Doğrudan Sunucusuz OAuth (Netlify Functions)** — Ek sunucu gerektirmez. `pinset-social-oauth.mjs` üzerinden resmi OAuth akışıyla erişim jetonları alınır, **AES-256-GCM (`SOCIAL_TOKEN_SECRET`)** ile şifrelenip `pinset_social_connections` tablosuna kaydedilir. Video dosyaları doğrudan tarayıcıdan **Cloudflare R2 (`https://cdn.pinsetmantar.com`)** üzerine presigned `PUT` ile yüklenir.

### MUI v9 Social Studio (`web/admin/social-studio/`)

`/admin/#social` arayüzü **React (`^19.3.1`) + Vite (`^8.4.4`) + MUI v9 (`@mui/material` `^9.6.0`, `@mui/x-data-grid` `^9.20.0`)** tabanlı modern stüdyo uygulamasıdır:

- **3 Alt Sekme:** `Gönderiler & Metrik Tablosu`, `Kanallar & OAuth`, `UTM & Araçlar`.
- **Tema ve Tablo:** Açık/koyu tema geçişi (`/admin/` üst çubuğuyla çift yönlü `pinset-theme-change` ve `pinset.admin.theme` senkronizasyonu), filtreli **MUI DataGrid** metrik tablosu ve çoklu platform besteci çekmecesi (`ComposerDrawer`).
- **Oturum Kalıcılığı:** `web/admin/panel.js` üzerinde Firebase `Persistence.LOCAL` (tarayıcı reddederse `SESSION` yedeği) aktiftir; sayfa yenilemelerinde admin oturumu korunur.
- **Çift Yayın Koruması (Double-Publish Guard):** Seçili tüm platformlarda zaten yayında olan bir gönderi tekrar paylaşılmak istendiğinde backend `skipped_all: true` döner ve bestecide yeşil **`· Yayında`** çipleri gösterilir. Bilinçli yeniden yayınlama yalnızca açık **`force_republish: true`** bayrağıyla yapılır.
- **Akıllı Tekilleştirme & Birleştirme:** Canlı Instagram/YouTube senkronizasyonunda `KNOWN_IG_SHORTCODE_TO_SLUG` haritası ve `mergeAndDedupePosts` fonksiyonu mükerrer kayıtları kanonik slug altında birleştirir (`merged_duplicates` sayacı döner).
- **Yerel CLI Denetimi (`scripts/social-cli.mjs`):** `.secrets/local-social-state.json` (yoksa `data/social_live_inventory.json`) üzerinden gizli anahtar okumadan hızlı durum kontrolü sağlar:
  - `node scripts/social-cli.mjs list` — Gönderi ve platform yayın tablosu
  - `node scripts/social-cli.mjs unpublished` — Eksik platform boşlukları
  - `node scripts/social-cli.mjs stats` — Toplam yayın/etkileşim özeti

---

## Canlı Hesap Durumları (20 Aralık 2026)

| Platform / Hesap | Kimlik | Durum | Kapsam / Notlar |
| :--- | :--- | :--- | :--- |
| **Instagram `@pinset.mantar`** | `17841447513795642` | **Bağlı (Aktif)** | Meta Login Config **`1031628896080164`** ile `instagram_manage_insights` kapsamı eklendi. Metrik çekiminde `views` -> `plays,reach` geri dönüşü (fallback) kullanılır. |
| **YouTube `@PinsetMantar`** | `UC4FJ3IXzpO-1_ZOP7TckNVg` | **Bağlı (Aktif)** | `youtube` + `youtube.upload` kapsamları aktif. `setup_youtube_branding` API'si canlıda (varsayılan `https://cdn.pinsetmantar.com/social/branding/02-youtube-banner-2048x1152-v4.png` ve `03-youtube-watermark-150x150.png?v=3`). **7/7** IG Reels <-> YouTube Shorts canlıda eşitlendi. |
| **TikTok `@pinset.mantar`** | API env hazır | **OAuth Beklemede** | Ortam değişkenleri hazır; ancak Sandbox **`non_sandbox_target`** kısıtı ve **`https://cdn.pinsetmantar.com`** alan adı doğrulaması tamamlanana kadar OAuth engelli. |

21 Aralık 2026 tarihinde `6b28d635b6708be252272829` yayınıyla yalnızca `pinset-social` işlevinin varsayılan kapak adresi değişti. CDN’deki PNG, panelin 2048 × 1152 boyutlu dosyasıyla birebir eşleşti. YouTube’a gönderim panel sahibine bırakıldı.

> **Kanal kapağı** bir yıl önbellekte kalır. Yeni tasarımda dosya adını sürümleyin ve `node scripts/upload_social_r2.mjs --only-youtube-banner` ile tek PNG yükleyin. CDN’deki dosyayı doğrulayıp panelin varsayılan adresini güncelleyin. Paneldeki toplu işlem kapakla birlikte filigran, açıklama, anahtar kelimeler ve ülke ayarını da gönderir.

---

## Meta Ads Manager Kurulumu ve Kampanya Yapısı (20 Aralık 2026)

- **Business Portfolio ID:** `1847831342188581`
- **Reklam Hesabı (Ad Account):** `1505473848188480` (`USD`)
- **Facebook Sayfası:** `Pinset.mantar` (`1504405679429157`)
- **Instagram Hesabı:** `@pinset.mantar` (`17841447513795642` / Reklam Kimliği: `29812027248436129`)
- **Yetki Düzeltmesi (`Kişiler`):** Business Settings altında ilgili varlıklarda başlangıçta **`0 kişi`** atanmış olduğu için reklam hesabı/sayfa seçimi engelleniyordu; **`Kişiler`** sekmesinden tam erişim ataması yapılarak sorun giderildi.

### Aktif / Hazırlanan Kampanya Özeti

| Seviye | Ad | ID | Ayar / Durum |
| :--- | :--- | :--- | :--- |
| **Kampanya** | `PINSET_Trafik_Oyun_TR_2026-12` | `120252559679610189` | Trafik hedefi |
| **Reklam Seti** | `TR_18-45_Broad_IG_Reels_Oyun` | `120252559679620189` | **`$5.00/gün`**, Türkiye **`18-45`**, pikselsiz **Yönlendirme sayfası görüntülemeleri** (Landing Page Views), **%100 Instagram-only** |
| **Reklam 1** | `NS05_3_Mantar_Efsanesi_Reels` | `120252559710030189` | `İşlem Sürüyor` |
| **Reklam 2** | `NS03_Sari_Damlalar_Reels` | `120252559679630189` | `Taslak halinde` |
| **Reklam 3** | `rek02` taslağı | `120252559777430189` | Hazırlanıyor |

> **Ölçüm Notu:** Reklam çıkışlarında yalnızca `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=paid&...` formatında UTM'li bağlantılar kullanılır. Bu rehberde tahminî performans rakamı verilmez; metrikler Meta Ads Manager ve GA4 (`G-0SJPHFD1Z8`) üzerinden canlı takip edilir.

---

## 1. Veritabanı Migration'ı

Aşağıdaki SQL dosyasını Netlify / Neon PostgreSQL veritabanınızda çalıştırın:

- `netlify/database/migrations/202612200001_social_crosspost/migration.sql`

Eski şema ile tam geriye dönük uyumludur (`IF NOT EXISTS`), mevcut gönderi ve profillere dokunmaz.

---

## 2. Netlify Ortam Değişkenleri

Netlify → **Site configuration → Environment variables** bölümünde:

| Değişken | Amaç | Zorunluluk |
| --- | --- | --- |
| `PINSET_OWNER_EMAIL` | Pano sahibi Google hesabı | Zorunlu |
| `SOCIAL_TOKEN_SECRET` | OAuth state HMAC ve token/Postiz AES-256-GCM şifreleme anahtarı (en az 32 rastgele karakter) | **Zorunlu** (Postiz ve OAuth için) |
| `R2_ACCOUNT_ID` | Cloudflare hesap kimliği (`pinset-game-assets`) | Video yükleme için |
| `R2_ACCESS_KEY_ID` | Cloudflare R2 S3 API Access Key ID | Video yükleme için |
| `R2_SECRET_ACCESS_KEY` | Cloudflare R2 S3 API Secret Access Key | Video yükleme için |
| `R2_BUCKET` | Varsayılan: `pinset-game-assets` | Opsiyonel |
| `R2_PUBLIC_BASE_URL` | Varsayılan: `https://cdn.pinsetmantar.com` (`*.r2.dev` **kullanılmaz**) | Opsiyonel |
| `META_APP_ID` (veya `INSTAGRAM_APP_ID`) | Meta / Instagram Login API App ID | Doğrudan IG OAuth için |
| `META_APP_SECRET` (veya `INSTAGRAM_APP_SECRET`) | Meta / Instagram Login API App Secret | Doğrudan IG OAuth için |
| `META_LOGIN_CONFIG_ID` | Unified Meta Login Config ID (canlı: `1031628896080164`) | Birleşik FB+IG girişi için |
| `TIKTOK_CLIENT_KEY` | TikTok Developers Client Key | Doğrudan TikTok OAuth için |
| `TIKTOK_CLIENT_SECRET` | TikTok Developers Client Secret | Doğrudan TikTok OAuth için |
| `YOUTUBE_CLIENT_ID` | Google Cloud OAuth Client ID (`pinset-mushroom-empire`) | Doğrudan YouTube OAuth için |
| `YOUTUBE_CLIENT_SECRET` | Google Cloud OAuth Client Secret | Doğrudan YouTube OAuth için |
| `OAUTH_REDIRECT_BASE` | Özel domain yönlendirmesi gerekiyorsa (`https://pinsetmantar.com`) | Opsiyonel |

> **Önemli:** `SOCIAL_TOKEN_SECRET` üretmek için terminalde:
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
> ```

---

## 3. Cloudflare R2 CORS Ayarı (`social/*` Yükleme)

Admin panelinden tarayıcının doğrudan presigned `PUT` ile video yükleyebilmesi için Cloudflare Dashboard → **R2 → `pinset-game-assets` → Settings → CORS Policy**:

```json
[
  {
    "AllowedOrigins": [
      "https://pinsetmantar.com",
      "http://localhost:8888",
      "http://127.0.0.1:4175"
    ],
    "AllowedMethods": ["GET", "HEAD", "PUT"],
    "AllowedHeaders": ["Content-Type", "Content-Length", "Cache-Control"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

> Türkiye ISP erişim engeli nedeniyle `*.r2.dev` **asla kullanılmaz**; yüklenen tüm medyalar `https://cdn.pinsetmantar.com/social/<uuid>.<ext>` üzerinden sunulur.

---

## 4. Instagram / Meta Login API

1. [Meta for Developers](https://developers.facebook.com/) üzerinde bir **Business** uygulaması oluşturun.
2. İki desteklenen yol vardır (`netlify/functions/pinset-social-oauth.mjs`):
   - **Unified Meta Login (`META_LOGIN_CONFIG_ID` tanımlıysa — canlı kurulum: `1031628896080164`):** `facebook.com/dialog/oauth` + `graph.facebook.com/v21.0` üzerinden bağlı Facebook sayfası (`Pinset.mantar`) ve Instagram Business hesabı (`@pinset.mantar`, `17841447513795642`) otomatik çözümlenir.
   - **Instagram Business Login (`META_LOGIN_CONFIG_ID` boşsa):** Klasik Facebook Page bağlantısı gerekmeden `instagram.com/oauth/authorize` kullanılır.
3. İzinler (scopes):
   - `instagram_business_basic`
   - `instagram_business_content_publish`
   - `instagram_manage_insights` (canlı metrik çekiminde `views` -> `plays,reach` geri dönüşü için)
4. **OAuth Redirect URI:**
   - `https://pinsetmantar.com/.netlify/functions/pinset-social-oauth`
5. `App ID`, `App Secret` (ve varsa `META_LOGIN_CONFIG_ID`) değerlerini Netlify ortam değişkenlerine ekleyin.
6. Admin panelinde **`Kanallar & OAuth` → Instagram → Hesabı Bağla (OAuth)** tıklayın. Jeton şifreli olarak `pinset_social_connections` tablosuna kaydedilir.

---

## 5. YouTube Data API v3 (`pinset-mushroom-empire`)

1. Google Cloud Console'da **`pinset-mushroom-empire`** projesini seçin.
2. **APIs & Services → Library → YouTube Data API v3** servisini etkinleştirin.
3. **OAuth consent screen** üzerinde `pinset-social-oauth.mjs` tarafından istenen kapsamları ekleyin:
   - `https://www.googleapis.com/auth/youtube` (kanal markalaması `setup_youtube_branding`, açıklama ve banner/filigran güncellemesi için)
   - `https://www.googleapis.com/auth/youtube.upload` (Shorts video yükleme için)
4. **Credentials → Create Credentials → OAuth client ID (Web application)**:
   - Authorized redirect URI: `https://pinsetmantar.com/.netlify/functions/pinset-social-oauth`
5. `Client ID` ve `Client Secret` değerlerini `YOUTUBE_CLIENT_ID` ve `YOUTUBE_CLIENT_SECRET` olarak Netlify'a ekleyin.
6. Shorts videoları otomatik olarak `#Shorts` etiketiyle (`title <= 100 karakter`) resumable upload üzerinden yüklenir ve `https://youtube.com/shorts/<videoId>` bağlantısı panele kaydedilir.

> Not: Onaylanmamış Google OAuth uygulamalarında günlük API kotası yaklaşık ~6 video yüklemesine kadar yeterli olabilir; `pinset-mushroom-empire` üzerinden proje onayını tamamladıktan sonra herkese açık (`public`) yükleme kararlı çalışır. Kanal banner'ı yüklerken R2'den yeni dosya yüklendiyse Cloudflare edge 404 önbelleğini aşmak için `?v=2` gibi sürüm parametresi kullanın.

---

## 6. TikTok Content Posting API (`video.upload` Draft + Audit)

1. [TikTok for Developers](https://developers.tiktok.com/) üzerinde bir uygulama oluşturun.
2. **Login Kit** ve **Content Posting API** ürünlerini ekleyin.
3. İzinler (scopes):
   - `user.info.basic`
   - `video.upload` (Taslak Kutusuna gönderim — `mode: 'inbox'`)
   - `video.publish` (Doğrudan yayın — TikTok **Audit** onayı sonrası)
4. **Redirect URI:**
   - `https://pinsetmantar.com/.netlify/functions/pinset-social-oauth`
5. `PULL_FROM_URL` alan adı doğrulaması için `https://cdn.pinsetmantar.com` alan adını TikTok Developer Portal'da **URL Prefix / Domain Verification** altında doğrulayın.
6. Audit tamamlanana kadar admin panelinde **TikTok Modu: `Taslak Kutusu (inbox)`** seçili bırakın; videolar `@pinset.mantar` hesabının TikTok gelen kutusuna (draft) düşer ve uygulama içinden 1 dokunuşla yayınlanır.

---

## 7. Postiz Self-Host Kurulumu (`docker/postiz/`)

1. Sunucunuzda:
   ```bash
   cd docker/postiz
   cp .env.example .env
   # .env içindeki POSTIZ_MAIN_URL, POSTIZ_JWT_SECRET ve POSTIZ_DB_PASSWORD değerlerini güncelleyin
   docker compose up -d
   ```
2. Reverse proxy (Caddy / Nginx / Cloudflare Tunnel) ile `POSTIZ_MAIN_URL` adresini `127.0.0.1:5000` üzerine HTTPS olarak yönlendirin.
3. İlk yönetici hesabını oluşturduktan sonra `.env` içinde `POSTIZ_DISABLE_REGISTRATION=true` yapıp `docker compose up -d` ile yeniden başlatın.
4. Postiz içinde Instagram, TikTok, YouTube ve X kanallarınızı bağlayın.
5. Postiz → **Settings → Public API** bölümünden API anahtarını kopyalayın.
6. PİNSET Admin → **Yayın Motoru & Hesap Bağlantıları → Postiz Köprüsü** sekmesinde Postiz HTTPS URL'si + API anahtarını girip **"Kaydet & Kanalları Çek"** tıklayın.
   - API anahtarı veritabanına **AES-256-GCM** ile şifrelenerek yazılır ve bir daha arayüzde gösterilmez.
   - Yerel/özel IP adresleri (`localhost`, `127.0.0.1`, `10.*`, `192.168.*`) SSRF korumasıyla reddedilir.
