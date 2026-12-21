# Pinset — Kanal ve Sezon 1 Video Optimizasyon Raporu (20 Aralık 2026)

> **Kapsam:** YouTube kanal markalama metinleri (`DEFAULT_YOUTUBE_DESCRIPTION`, `DEFAULT_YOUTUBE_KEYWORDS`) ve **Beşiktaş Mantar Savaşları · Sezon 1** (`S01E00` + `S01E01–E06`, toplam **7/7** video) için 2026 mobil/retention odaklı başlık, etiket, açıklama, hashtag ve sabitlenen ilk yorum optimizasyonunun **`netlify/functions/_lib/social.mjs`** üzerindeki uygulaması ve doğrulama raporu.
> **Kaynak Şartname:** [KOMUTA_MERKEZI_MIMARI_VE_OPTIMIZASYON.md](KOMUTA_MERKEZI_MIMARI_VE_OPTIMIZASYON.md) (Bölüm 4)
> **Not (Kod Adlandırması):** `netlify/functions/_lib/social.mjs` içinde `SEASON1_RELEASE_SPECS` veya `buildYoutubeBrandingPayload` adlı ayrı semboller yoktur; aynı görevi **`R2_CATALOG_POSTS`** (7 `md-s01-*` kaydı), **`DEFAULT_YOUTUBE_DESCRIPTION` / `DEFAULT_YOUTUBE_KEYWORDS`** (`setup_youtube_branding` aksiyonunda) ve **`sanitizePlatformOverrides`** (`pinned_comment` desteği eklendi) üstlenmektedir. Mevcut tüm export'lar, handler'lar, zamanlayıcı mantığı, `scheduled_at` tarihleri, R2 CDN URL'leri ve güvenlik korumaları aynen korunmuştur.

---

## 1. YouTube Kanal Markalaması — Önce / Sonra

| Alan | Önce (`social.mjs`) | Sonra (`social.mjs`) | Uzunluk / Limit |
|---|---|---|---|
| `DEFAULT_YOUTUBE_DESCRIPTION` | Tek paragraf özet, kanal içeriği kırılımı ve günlük bağlantısı yok (297 krk) | 3 paragraf + 3 maddelik kanal rehberi + `game`, `gunluk` ve `@pinset.mantar` bağlantıları | **825 / 1000 krk** |
| `DEFAULT_YOUTUBE_KEYWORDS` | 6 kısa ASCII etiket (80 krk), seri adı ve Türkçe karakter desteği eksik | 12 hedefli anahtar kelime (Türkçe karakterli seri adı, karakter/eğitmen, tür ve format etiketleri) | **194 / 500 krk** |

**Gerçeklik ve Kimlik Doğrulaması (`YT_DESC_FAKE_CLAIM=false`):**
- Gerçek taraf yalnızca **3 arkadaş** (Can Matik, Doğaç Berk Erenoğlu, Sude Erenoğlu) + **Raisa Kalkay ile 1 yıllık tamamlanan mantar eğitimi** + **Beşiktaş çevresi tesis yeri arayışı** olarak ifade edilmiştir.

> **Güncel ekip notu, 21 Aralık 2026.** Can, Doğa, Doğaç ve Sude, Pinset Mantar ekibini oluşturur. Doğa Arda tesis hazırlıklarına genel destek verir. Aşağıdaki kanal metinleri rapor tarihindeki durumu gösterir.
- Balkon denemesi, gerçek hasat veya gerçek üretim iddiası **sıfırdır**.
- Oyun içi anlatım ayrı paragrafta açıkça **4 arkadaş (Can, Doğa, Doğaç, Sude) ve mentor Raisa Hoca** olarak ayrılmıştır.

---

## 2. Sezon 1 (7/7) Video Meta Verileri — Önce / Sonra Tablosu

> Tüm yeni `youtube_title` değerleri mobil ekranda kesilmeyen **`<= 68` karakter** sınırındadır (`52–59` krk). `youtube_tags` sayısı **`11–12` adet** (`sanitizePlatformOverrides` saf toplamı `122–140` krk; virgül dahil `133–151` krk, **`<= 380` krk**). Tüm `hashtags` alanları **`6` odaklı etikettir** (`5–7` bandı).

| Slug | Önce YT Başlığı (krk) | Sonra YT Başlığı (krk) | YT Etiketleri (Önce -> Sonra) | Hashtag (Önce -> Sonra) | Sabit Yorum (`pinned_comment`) |
|---|---|---|---|---|---|
| `md-s01-intro-story` | `Beşiktaş Mantar Savaşları Başlıyor! Sezon 1 #Shorts` (51) | `4 Arkadaş vs Kral Rıfkı: Beşiktaş Mantar Savaşları! #Shorts` (**59**) | 0 -> **11 etiket** (135c saf / 145c virgüllü) | 3 -> **6** | Var (192 krk) |
| `md-s01-b1-tesis-acildi` | `İlk İki Raf Açıldı, Rıfkı Kapıya Dayandı! Bölüm 1 #Shorts` (57) | `2 Rafla Başladık, Rıfkı Kapıya Dayandı! Bölüm 1/6 #Shorts` (**57**) | 0 -> **12 etiket** (122c saf / 133c virgüllü) | 3 -> **6** | Var (146 krk) |
| `md-s01-b2-yari-fiyatina-sabotaj` | `Köyiçi'nde Yarı Fiyatına Sabotaj! Bölüm 2 #Shorts` (49) | `Rıfkı Fiyatı Yarıya Kırdı! Kriz Patladı · Bölüm 2/6 #Shorts` (**59**) | 0 -> **12 etiket** (134c saf / 145c virgüllü) | 3 -> **6** | Var (163 krk) |
| `md-s01-b3-sef-masasi` | `Akaretler'de Kör Tadım: Hangi Tabak Kazandı? Bölüm 3 #Shorts` (60) | `Kör Tadım Şef Masası: Kim Kazandı? Bölüm 3/6 #Shorts` (**52**) | 0 -> **12 etiket** (140c saf / 151c virgüllü) | 3 -> **6** | Var (136 krk) |
| `md-s01-b4-kamyondan-sizan` | `Fulya Hal'de İadeler Yağdı, Selçuk Saf Değiştirdi! Bölüm 4 #Shorts` (66) | `Kamyon Sızdırdı, Selçuk Saf Değiştirdi! Bölüm 4/6 #Shorts` (**57**) | 0 -> **12 etiket** (129c saf / 140c virgüllü) | 3 -> **6** | Var (147 krk) |
| `md-s01-b5-tekel-kiriliyor` | `Rıfkı'nın Tekeli Kırıldı! Mavi Kamyon Boş Döndü · Bölüm 5 #Shorts` (65) | `Mavi Kamyon Boş Döndü! Tekel Kırıldı · Bölüm 5/6 #Shorts` (**56**) | 0 -> **12 etiket** (127c saf / 138c virgüllü) | 3 -> **6** | Var (149 krk) |
| `md-s01-b6-imparatorluk-coker` | `Sezon Finali: Rıfkı Düştü Ama Misel Muhittin Geldi! Bölüm 6 #Shorts` (67) | `Final: Rıfkı Düştü, Muhittin Aradı! Bölüm 6/6 #Shorts` (**53**) | 0 -> **12 etiket** (138c saf / 149c virgüllü) | 3 -> **6** | Var (175 krk) |

**Değişmeyen / Korunan Kritik Alanlar (7/7):**
- `slug`, `platform`, `target_platforms`, `pillar`, `title`, `campaign_slug`
- `media_url` (`https://cdn.pinsetmantar.com/social/md-s01-*.mp4`) ve `media_type: 'video'`
- `platform_overrides.scheduled_at` (`2026-12-20T15:30:00Z` .. `2026-12-23T16:30:00Z`)
- `platform_overrides.youtube_privacy: 'public'` ve `platform_overrides.instagram_share_to_feed: true`
- `R2_CATALOG_POSTS` toplam uzunluğu: **12** (mevcut tüm test sözleşmeleriyle tam uyumlu)

**Not (`captions.youtube_shorts` & `hashtags` Ayrımı):** `social.mjs` mimarisinde `composeCaption()` `caption` ve `hashtags` alanlarını `\n\n` ile birleştirir; bu nedenle IG `caption` alanı hashtag tekrarı içermeden temiz tutulmuş, 6 hashtag ayrı `hashtags` alanında ve `youtube_shorts` açıklamasının sonunda `#Shorts` ekiyle birlikte yer almıştır. `sanitizePlatformOverrides` fonksiyonuna `pinned_comment` (trim, `<= 500` krk) desteği eklenerek DB kayıt/güncelleme sırasında alanın silinmesi önlenmiştir.

---

## 3. Sabitlenen İlk Yorum Bankası (YT & IG — `platform_overrides.pinned_comment`)

| Video | Sabitlenen İlk Yorum | Etkileşim Mekanizması |
|---|---|---|
| `md-s01-intro-story` | Takımını şimdiden seç: 4 arkadaş ve Raisa Hoca mı, yoksa Kral Rıfkı'nın mavi kamyonu mu? Bölüm 1 yayına girdiğinde görmek için takip et. Tarayıcıda ücretsiz oyna: https://pinsetmantar.com/game | Taraf seçimi + takip çağrısı |
| `md-s01-b1-tesis-acildi` | Nihat'ın pot kırmasına kaç puan? Sence Bölüm 2'de Köyiçi esnafı kimin tarafında duracak? Oyunda kendi raflarını kur: https://pinsetmantar.com/game | Puanlama + tahmin sorusu |
| `md-s01-b2-yari-fiyatina-sabotaj` | Senin hamlen hangisi olurdu: (1) Fiyatı yarıya indir (2) Akaretler'de şeflerin kapısını çal? Bölüm 3'te kör tadım var! Ücretsiz oyna: https://pinsetmantar.com/game | İkili strateji seçimi (A/B) |
| `md-s01-b3-sef-masasi` | Kese kâğıdı mı, naylon kasa mı? Şefin kararından önce sen kimi favori gösterdin? Hikâyeyi tarayıcıda oyna: https://pinsetmantar.com/game | İkili karşılaştırma |
| `md-s01-b4-kamyondan-sizan` | Büyük ters köşe: Selçuk'un taraf değiştirmesini bekleyen var mıydı? Telefonun ucundaki ismi tahmin et! Ücretsiz oyna: https://pinsetmantar.com/game | Ters köşe + gizem tahmini |
| `md-s01-b5-tekel-kiriliyor` | Köyiçi, Akaretler, Ortaköy derken sıra hangi semtte? Bölüm 6 finalinde Rıfkı'yı ne bekliyor? Oyunda kendi tesisini kur: https://pinsetmantar.com/game | Mahalle oylaması + final merakı |
| `md-s01-b6-imparatorluk-coker` | Sezon 2 senaryosunu birlikte yazalım! Misel Muhittin ilk hamlesini nerede yapsın: Gayrettepe mi, Nişantaşı mı, yoksa Kadıköy mü? Tarayıcıda oyna: https://pinsetmantar.com/game | Sezon 2 ortak yazım oylaması |

---

## 4. Instagram Biyografi ve Öne Çıkanlar (Story Highlights) Planı

> Meta/IG biyografi ve Story Highlights API üzerinden otomatik değiştirilemediği için Instagram uygulamasında doğrudan uygulanacak onaylı paket:

- **Biyografi (`137 / 150` krk):**
  ```text
  3 arkadaş · Raisa Kalkay ile 1 yıl mantar eğitimi aldık
  Beşiktaş'ta tesis yeri ararken hikâyemizi oyun yaptık
  Ücretsiz oyna (tarayıcıda):
  ```
- **Profil Linki (UTM'li):** `https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=bio&utm_campaign=profile_link`
- **5 Sabit Highlight Kapağı** (`#24170E` zemin + krem/pirinç piksel ikon, sıfır OS emojisi):
  1. **`Oyun`** — Tarayıcıda açılış, 2 raflık başlangıç, mobil ses dokunuşu (`pinsetmantar.com/game` link etiketi).
  2. **`Sezon 1`** — `S01E00` tanıtım + `S01E01–E06` bölüm geçiş story'leri ve anketler.
  3. **`Eğitim`** — Raisa Kalkay ile tamamlanan 1 yıllık eğitimden gerçek notlar ve efsane-gerçek özetleri (gerçek hasat/üretim iddiası yok).
  4. **`Yer Arayışı`** — Beşiktaş çevresi tesis yeri arama günlüğü, planlama ve süreç güncellemeleri.
  5. **`Soru-Cevap`** — Takipçilerden gelen oyun, hikâye ve eğitim sorularının yanıtları.

---

## 5. 2026 Retention & Güvenlik Kontrol Listesi

- [x] **İlk satır kanca ("above the fold"):** 7/7 Instagram açıklamasının ilk satırı 51–75 krk aralığında, selamlamasız doğrudan çatışma/merak cümlesiyle açılır.
- [x] **Mobil-güvenli YouTube Shorts başlıkları:** 7/7 başlık `52–59` krk (`<= 68` krk), `Bölüm 1/6`..`6/6` ilerleme göstergesi ve `#Shorts` eki içerir.
- [x] **Etiket ve hashtag disiplini:** YT `11–12` etiket (`<= 380` krk), IG `6` odaklı hashtag (`5–7` aralığı).
- [x] **Karakter & Gerçeklik kilidi:** Tüm Sezon 1 oyun videolarında yalnızca **`4 arkadaş` + `mentor Raisa Hoca`** dili kullanıldı (`"3 arkadaş"` = **0 eşleşme**, `"OYUNDA DOĞA"` = **0 eşleşme**). Kanal açıklamasında gerçek taraf (**3 arkadaş + Raisa Kalkay eğitimi + Beşiktaş yer arayışı**) korundu, sahte hasat iddiası yok.
- [x] **Sıfır yasaklı teknik terim & OS emojisi:** `%BE`, `CO2 ppm`, `%RH`, `VPD`, `15 PSI`, `WASM`, `Godot` = **0 eşleşme**; OS emojisi = **0 eşleşme**.
- [x] **Belge temizliği (çıplak dosya adı düzeltmesi):**
  - `docs/POPULER_KANAL_REVERSE_ENGINEERING.md` (satır 67, 88, 110): `brand/02-balkon-tabela-rozet.png` -> `brand/02-sosyal-medya-logo/pinset-sosyal-profil-1024.png`.
  - `docs/NETSHORT_TARZI_VIRAL_HOOK_VE_REKLAM_BANKASI.md` (satır 9): onaylı `brand/02-sosyal-medya-logo/pinset-sosyal-profil-1024.png`, `brand/03-oyun-logo/v3/logo-game-pixel-512.png` ve `brand/01-kurumsal-logo/v3/logo-horizontal-forest-dark-v3.svg` yollarına güncellendi.

---

## 6. Doğrulama Sonuçları

- `node --check netlify/functions/_lib/social.mjs` -> **EXIT 0**
- `node tests/social.mjs` -> **EXIT 0** (`PASS social auth ... md-s01-scheduler`)
- Sezon 1 otomatik denetim betiği (`S1_COUNT=7`, `TOTAL_R2=12`, `YT_DESC_LEN=825`, `YT_KW_LEN=194`, `YT_DESC_FAKE_CLAIM=false`, `bad3=false`, `badJargon=false`, `badEmoji=false`, `bare_hits=0`) -> **ALL_S1_CHECKS_OK**
- Canlı uygulama sonrası `/admin/#social` **Kanallar & Araçlar** sekmesinden `setup_youtube_branding` ve `sync_r2_catalog` tetiklenerek güncel açıklamaların ve Sezon 1 meta verilerinin Neon DB + YouTube kanalına yazılması önerilir.
