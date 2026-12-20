# Pinset — Canlı Kanal Temizlik, Optimizasyon ve İzlenme Raporu

> **Tarih:** 20 Aralık 2026 (`2026-12-20T13:23:26Z`)
> **Yöntem:** %100 resmi API & CLI (`YouTube Data API v3`, `Meta Graph API v23.0`). Tarayıcı otomasyonu kullanılmadı; hiçbir token, veritabanı adresi veya gizli anahtar diske/loglara yazılmadı.
> **Kapsam:** Aktif Meta Ads koruması, canlı YouTube temizliği ve yerindelik (in-place) optimizasyonu, canlı Instagram temizliği ve gerçek `views/reach/likes/comments/saved/shares` metriklerinin okunması.
> **Bağlı Veri Dosyası:** [data/social_live_inventory.json](../data/social_live_inventory.json)

---

## 1. Aktif Meta Ads Koruma Kontrolü (Önce Güvenlik)

`node scripts/audit-meta-ads.mjs` (`READ_ONLY_GET`, `act_1505473848188480`, `v23.0`, **15/15 izin verildi**) çıktısına göre korunan aktif reklamlar:

| Reklam ID | Reklam Adı | Durum | Slug | IG Creative Permalink | Korunan IG Media ID | Korunan YT Video ID |
|---|---|---|---|---|---|---|
| `120252559710030189` | `NS05_3_Mantar_Efsanesi_Reels` | **ACTIVE** | `ns05-viral-efsane` | `p/DhJbfl3MsfX/` | `18116035703237458` | `mXDdhKQZ-kw` |
| `120252559679630189` | `NS03_Sari_Damlalar_Reels` | **ACTIVE** | `ns03-viral-uyarlama` | `p/DhJbnN0sgdy/` | `18090597890322642` | `7ACIOFJ6y0I` |
| `120252559777430189` | `REK02_Rifki_Gizli_Gorev_Reels` | **ACTIVE** | `rek02-rifki-gizli-gorev` | `p/DhJiR0lsmHk/` | `18125592428517686` | `nWqRMV0Vpro` |

- Ek olarak `AD01` (`ad01-oyun-ici-tanitim`), `NS06` (`ns06-viral-pov-besiktas`, viralite 100) ve **Sezon 1** planlı videoları (`md-s01-intro-story`, `md-s01-b1-tesis-acildi`) **tam koruma** altında tutuldu; hiçbirine silme isteği gönderilmedi.
- Duraklatılmış kampanyalar: `120252558722300189` (`Instagram gönderisi: Link Bioda`, `p/DhJF6L6M8d3/`) ve `120252554715940189` (`Instagram gönderisi: Birkaç ay sonra gerçek...`, `p/DhIYhGtM4NG/`) — ikisi de `CAMPAIGN_PAUSED`.
- Hesap toplamı: `$3.75` harcanan / `$0.17` bakiye (`2026-12-20` kampanya verisi: `$2.14` harcama, `1,453` gösterim, `1,370` erişim, `89` tıklama, `77` bağlantı tıklaması, `570` video izlenme).
- **Google Ads API:** Kullanıcı talimatı gereği beklemede tutuldu, dokunulmadı.

---

## 2. Özet Metrik Tablosu (Gerçek API Okuması)

| Platform | Hesap | Takipçi / Abone | Canlı İçerik | Temizlik Öncesi İzlenme | Canlı İzlenme (Temizlik Sonrası) | Beğeni | Yorum | Erişim / Kayıt / Paylaşım |
|---|---|---:|---:|---:|---:|---:|---:|---|
| **Instagram** | `@pinset.mantar` (`17841447513795642`) | **32** | **6 Reel** *(8'den düştü)* | 5,509 | **3,349** | 28 | 1 | `2,883` erişim · `3` kayıt · `5` paylaşım |
| **YouTube** | `@pinsetmantar` (`UC4FJ3IXzpO-1_ZOP7TckNVg`) | **1** | **5 açık + 2 planlı** *(8'den düştü)* | 1,929 | **1,926** | 7 | 0 | Kanal banner + 825 krk açıklama doğrulandı |
| **Toplam** | — | — | **11 açık + 2 planlı** | 7,438 | **5,275** | **35** | **1** | — |

---

## 3. YouTube (`UC4FJ3IXzpO-1_ZOP7TckNVg`) — Temizlik ve Yerinde Optimizasyon

### 3.1. Silinen Video (1 adet)
| Video ID | Slug | Eski Başlık | Silme HTTP | oEmbed Sonrası | Uploads Listesi | İzlenme (Öncesi) | Neden |
|---|---|---|---:|---:|---|---:|---|
| `iA6ZHlEEknI` | `rek01-iki-raf-reklam` | `İndirmeden Oyna: İki Raflı Mantar Oyunu! #Shorts` | **204** | **404** | **`false` (yok)** | 3 | Eski `REK01` (`"Link Bioda"`, viralite 83 REVISE) |

### 3.2. Kanal Markalama Ayarları (`channels.update?part=brandingSettings`)
| Alan | Önce | Sonra | Durum |
|---|---:|---:|---|
| `description` | 301 krk | **825 / 1000 krk** | `DEFAULT_YOUTUBE_DESCRIPTION` canlı doğrulandı |
| `keywords` | 78 krk (ASCII) | **194 / 500 krk** (TR) | `DEFAULT_YOUTUBE_KEYWORDS` canlı doğrulandı |
| `country` | `TR` | **`TR`** | Korundu |
| `bannerExternalUrl` | Mevcut | **Mevcut (`true`)** | Korundu |

### 3.3. Yerinde Optimize Edilen Videolar (7/7 — `HTTP 200`, Yeniden GET ile Doğrulandı)
| Video ID | Slug | Yeni Başlık (krk) | Etiket (Önce -> Sonra) | Açıklama (Önce -> Sonra) | Durum / Plan | İzlenme | Beğeni |
|---|---|---|---|---|---|---:|---:|
| `8ZX_DIstqoU` | `md-s01-intro-story` | `4 Arkadaş vs Kral Rıfkı: Beşiktaş Mantar Savaşları! #Shorts` (**59**) | 3 -> **11** (145 krk) | 301 -> **329 krk** | `private` (`2026-12-20T15:30:00Z` korundu) | 0 | 0 |
| `YpIECn7zkig` | `md-s01-b1-tesis-acildi` | `2 Rafla Başladık, Rıfkı Kapıya Dayandı! Bölüm 1/6 #Shorts` (**57**) | 3 -> **12** (133 krk) | 380 -> **427 krk** | `private` (`2026-12-20T16:30:00Z` korundu) | 0 | 0 |
| `mXDdhKQZ-kw` | `ns05-viral-efsane` | `3 Mantar Efsanesi vs Gerçek! Üçte Kaç Bildin? #Shorts` (**53**) | 3 -> **12** (157 krk) | 416 -> **476 krk** | `public` (Meta Ad **NS05**) | **974** | 5 |
| `7ACIOFJ6y0I` | `ns03-viral-uyarlama` | `Rafta Sarı Damlalar Çıktı! Çöpe mi Atıyoruz? #Shorts` (**52**) | 3 -> **12** (167 krk) | 433 -> **471 krk** | `public` (Meta Ad **NS03**) | **605** | 1 |
| `ouyuMWvQsaE` | `ad01-oyun-ici-tanitim` | `Gerçek Tesis Yerini Ararken Hikâyesini Oyun Yaptık! #Shorts` (**59**) | 3 -> **12** (165 krk) | 436 -> **572 krk** | `public` (**AD01**) | **199** | 1 |
| `NcjX9SWlBdo` | `ns06-viral-pov-besiktas` | `POV: Beşiktaş'ta Sabah 06:00 Mantar Rotası #Shorts` (**50**) | 3 -> **12** (129 krk) | 407 -> **444 krk** | `public` (viralite 100) | **140** | 0 |
| `nWqRMV0Vpro` | `rek02-rifki-gizli-gorev` | `Rıfkı'nın Gizli Görevi Patladı! On Üçüncü Kasa #Shorts` (**54**) | 3 -> **12** (143 krk) | 470 -> **514 krk** | `public` (Meta Ad **REK02**) | **8** | 0 |

Tüm 7 videoda `categoryId: "22"`, `defaultLanguage: "tr"`, `defaultAudioLanguage: "tr"`, gizlilik durumu ve planlı yayın tarihleri (`publishAt`) birebir korunmuştur.

---

## 4. Instagram (`@pinset.mantar`) — Temizlik ve Canlı Performans

### 4.1. Resmi Graph API `v23.0` ile Başarıyla Silinen Eski Videolar (2/3)
`instagram_manage_contents` yetkisi sayesinde `DELETE https://graph.facebook.com/v23.0/{media_id}` resmi olarak **çalıştı** (`media_count`: `8 -> 6`):

| Media ID | Shortcode | Slug | Silme HTTP | İzlenme (Öncesi) | Erişim | Beğeni | Kayıt | Paylaşım | Neden |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| `18080769239771180` | `DhJFBA2Iztp` | `ns01-bolum1-iki-raf` | **200 (`ok`)** | 555 | 470 | 7 | 1 | 1 | Eski v1 pilot (Sezon 1 `md-s01-b1` ile değiştirildi) |
| `17877898539676417` | `DhJFn65ovoY` | `ns02-bolum2-yari-fiyat` | **200 (`ok`)** | 1,605 | 1,436 | 10 | 2 | 2 | Eski v1 pilot (Sezon 1 `md-s01-b2` ile değiştirildi) |

### 4.2. 1-Tık Manuel Instagram Silme / Arşivleme Listesi (1/3)
Meta API yalnızca aşağıdaki tek gönderide silme hatası döndürdü:

| Shortcode | Media ID | Doğrudan Bağlantı | Canlı Metrikler | API Yanıtı | Önerilen İşlem |
|---|---|---|---|---|---|
| `DhJFJt1oju8` | `18136446301843879` | https://www.instagram.com/pinset.mantar/reel/DhJFJt1oju8/ | `193` izlenme · `159` erişim · `2` beğeni · `0` yorum | `HTTP 400`, `code: -1`, `subcode: 2207085` (`"Fatal"`) | Uygulamadan **Arşivle** veya **Sil** (`"Link Bioda"` başlıklı eski `REK01` — viralite 83 REVISE). Not: `CAMPAIGN_PAUSED` olan `120252558722300189` reklamı dark post `p/DhJF6L6M8d3/`'e bağlıdır. |

### 4.3. Korunan ve Yayında Olan Instagram Reels (5/5 Sağlıklı)
| Media ID | Shortcode | Slug | Koruma Nedeni | İzlenme | Erişim | Beğeni | Yorum | Kayıt | Paylaşım |
|---|---|---|---|---:|---:|---:|---:|---:|---:|
| `18116035703237458` | `DhJXpulBngb` | `ns05-viral-efsane` | Active Meta Ad **NS05** | **1,096** | 1,000 | 5 | 0 | 0 | 0 |
| `18090597890322642` | `DhJXjw0Bica` | `ns03-viral-uyarlama` | Active Meta Ad **NS03** | **804** | 726 | 3 | 0 | 1 | 0 |
| `18118931561141351` | `DhIX5IYoYQk` | `ad01-oyun-ici-tanitim` | **AD01** (Amiral Gemisi) | **746** | 556 | 10 | 0 | 2 | 5 |
| `18125592428517686` | `DhJhuU-Mekq` | `rek02-rifki-gizli-gorev` | Active Meta Ad **REK02** | **412** | 368 | 5 | 0 | 0 | 0 |
| `18129353137940516` | `DhK4NRhz3us` | `ns06-viral-pov-besiktas` | Viralite 100 | **98** | 74 | 3 | 1 | 0 | 0 |

---

## 5. Tespit Edilen Veritabanı Senkronizasyon Notları (Sadece Raporlama — DB'ye Dokunulmadı)

1. **`ns06-viral-pov-besiktas` IG shortcode farkı:** Neon DB `pinset_social_posts` tablosunda `https://www.instagram.com/reel/DhK4NILOUra/` kayıtlı; canlı Meta Graph API `v23.0` ise aynı medya ID (`18129353137940516`) için `https://www.instagram.com/reel/DhK4NRhz3us/` döndürüyor.
2. **Eski `REK01` Neon satırı:** `live-instagram_reels-18136446301843879` satırı hâlâ silinen YouTube ID `iA6ZHlEEknI`'ya işaret ediyor; `/admin/#social` üzerinden veya sonraki bakım dalgasında temizlenebilir.
3. **Sezon 1 (`md-s01-*`):** `md-s01-intro-story` (`8ZX_DIstqoU`, `20 Ara 18:30 TRT`) ve `md-s01-b1-tesis-acildi` (`YpIECn7zkig`, `20 Ara 19:30 TRT`) YouTube tarafında optimize edilmiş olarak zamanlı yayın kuyruğunda bekliyor. `b2–b6` bölümleri Neon DB'de `planlandi` durumunda.
