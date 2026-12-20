# PİNSET — Web + Mobil Oynanış, Fiyatlandırma, Rehber ve Menü Standardı

**Sürüm:** 1.0 (Aşama 1 Standart Taslağı)  
**Tarih:** 2026-12-19  
**Hazırlayan:** `researcher`  
**Kapsam:** Web (HTML5/WASM/PWA) ve Mobil (`360x740`, `390x844`, `540x960`) ile Masaüstü/Yatay (`1280x720`, `1600x900`) için tek, tekrarlanabilir UX sözleşmesi.  
**Kaynaklar:** Canlı Pinset kodu (`OnboardingGuide.gd`, `TutorialDirector.gd`, `MainHUD.gd`, `MarketDrawer.gd`, `RacksManagerModal.gd`, `WorkshopDrawer.gd`, `Cashbook.gd`, `SeedWheelPopup.gd`, `RadialRackMenu.gd`, `TopResourceBar.gd`, `BottomDock.gd`, `autoload/GameState.gd`, `scripts/world/BesiktasMapLayer.gd`) ve klonlanmış 7 açık kaynak referans repo (`cylinderclicker`, `godot-farming`, `sunset-valley`, `croptails-scripts`, `cozyfarm`, `pwa-install`, `add-to-homescreen`).

---

## 0. Temel Tasarım Yasaları (İlk Kez Oynayan Oyuncu Testi)

1. **Sıfır Ölü Nokta (Zero-Dead-End):** Oyuncu oyunun hiçbir anında *"Şimdi neye basmalıyım?"* veya *"Geri nasıl dönerim?"* diye 3 saniyeden uzun düşünmemeli. Her durumda ekranda **tek bir baskın birincil eylem** (`GreenButton` veya aktif vurgu) görünür olmalıdır.
2. **Eylemi Yapmadan Önce Bedel ve Kazanç:** Hiçbir buton tıklanmadan önce oyuncuya **net TL maliyetini**, **net TL kazancını** (yüzdeye ek olarak!) ve **zaman/koşul farkını** saklayamaz.
3. **Sahne %85, Arayüz %15 + Tek Sahip Rehber:** `OnboardingGuide` (küresel hikâye durumu) ile `TutorialDirector` (pencere içi tek seferlik bağlam) birbirini ezmez, aynı düğmeye iki farklı ok çıkarmaz ve tamamlanmış eylemi asla tekrarlatmaz.
4. **Sadece Mevcut Kadro & Doğal Türkçe:** Rehber, fiyat ve diyaloglarda yalnızca mevcut 5 karakter (`Can`, `Doğa`, `Doğaç`, `Sude`, `Raisa Hoca`) yer alır; sıfır teknik kısaltma (`WASM`, `%RH`, `CO2 ppm`, `VPD`, `%BE`, `15 PSI`), sıfır işletim sistemi emojisi (`AGENTS.md` Yasa 1–2).

---

## 1. Zero-Dead-End ("Sıfır Kafa Karışıklığı") Durum Matrisi

### 1.1. Canlı Kodda Tespit Edilen Kritik Ölü Noktalar (Öncelikli Bulgular)

| Öncelik | Dosya & Satır | Somut Sorun | Oyuncu Deneyimi Etkisi |
| --- | --- | --- | --- |
| **P0 (Kritik)** | `OnboardingGuide.gd` L119, L159, L427 | `card.visible = not modal_open and not _is_world_map`, `GoalPill` ve `_update_target_and_layout` harita görünümünde (`_is_world_map == true`) **tüm rehberliği tamamen kapatıyor.** | Sude Beşiktaş turunu bitirip eve dönünce haritada bekleyen oyuncuya **hiçbir kart, ok veya kalıcı "Atölyeye Dön" sinyali görünmüyor.** |
| **P0 (Kritik)** | `EventBus.sude_tour_finished` dinleyicileri + `GameState.gd` L2376–2409 | `sude_tour_finished` sinyaline `MainHUD.gd`, `OnboardingGuide.gd` ve `TutorialDirector.gd` **abone değil** (yalnızca `AudioManager`, `MarketDrawer`, `TeamDrawer`). `sude_research` bitişi ise `sude_tour_finished` bile yayınlamıyor. | Sude döndüğünde sadece **2,2 saniyelik** toast (`MainHUD.gd`) çıkıp sönüyor. Oyuncu o an başka yere baktıysa satışın bittiğini ve atölyeye dönmesi gerektiğini kaçırıyor. |
| **P0 (Kritik)** | `TutorialDirector.gd` L51–62 + `ProgressionService.gd` L10–12 | `_map_changed`, Sude satışı bitmemiş olsa bile ilk harita açılışında `practiced("map")` ve dönüşünde `practiced("return")` hakkını **kalıcı olarak tüketiyor** (`limit = 1`). | Oyuncu satıştan önce merak edip haritaya baktıysa, gerçek ilk satış turunda Sude dönünce **hiçbir ok/yönlendirme çıkmıyor.** |
| **P1 (Yüksek)** | `OnboardingGuide.gd` L446–447 + `TopResourceBar.gd` L200–209 | `step == 4` (mantar büyürken) `_resolve_step_target_rect` boş `Rect2()` dönüyor; `SpeedBtn` (`1x/2x/3x`) hiç işaret edilmiyor. | Oyuncu ilk poşeti çizdikten sonra `1x` hızda ekrana bakıp oyunun donduğunu veya yavaş olduğunu sanabiliyor. |
| **P1 (Yüksek)** | `MarketDrawer.gd` L253–264 | `Hızlı Satış` net TL gösteriyor (`Anında +X TL`), ama `Sude ile sat +%25` **net TL tutarını göstermiyor** (yalnızca yüzde ve kg var). | İlk kez oynayan kullanıcı `%25`'in kaç TL ettiğini zihninden hesaplamak zorunda kalıyor. |
| **P1 (Yüksek)** | `RacksManagerModal.gd` L495–499, `SeedWheelPopup.gd` L129–135, `RadialRackMenu.gd` L156–164 | `exit_btn` yalnızca `step == 5` iken açılıyor. `SeedWheelPopup` `Aşıla` sonrası tüm modalları kapatıyor; `RadialRackMenu` `Şokla`/`Hasat Et` sonrası sessizce kapanıyor. | Oyuncu bir rafı hallettikten sonra sıradaki raf için tekrar `Raflar`'ı açması gerektiğini kendisi keşfetmek zorunda kalıyor. |
| **P2 (Orta)** | `BottomDock.gd` L57–61 | `clampf((w - 64.0) / 4.0, 92.0, 126.0)` formülü **`360x740` dar telefonda** `4 × 92 + 3 × 4 = 380 px` üreterek `360 px` ekranı **20 px taşırma** riski taşıyor. | Dar Android telefonlarda sağdaki `Defter` / soldaki `Atölye` butonu kırpılabilir veya güvenli alan dışına çıkabilir. |
| **P2 (Orta)** | `Cashbook.gd` L34–40 ve L140 | Aynı `Cashbook` penceresinde hem sağ üst başlıkta (`[×] Kapat`) hem listenin en altında (`Kapat`) **iki ayrı kapatma düğmesi** var. | Görsel karmaşa ve gereksiz dikey kaydırma; tek standart `[×] Kapat` yeterli. |
| **P2 (Orta)** | `WorkshopDrawer.gd` L298–351 & L792, `TopResourceBar.gd` L214 | Taşınma teklifi 6+ satırlık düz metin duvarı; ayrıca 3 farklı para formatı kullanılıyor (`1.500 TL`, `1.5K TL`, `1,5 Mn`). | Dar mobilde taşınma maliyeti, kalan kasa ve günlük gider bir bakışta ayrışmıyor. |

---

### 1.2. Çekirdek Döngü Tam Durum Matrisi (`İlk Ekim → 2. Tesis & Kurtarma`)

Her durumda **4 zorunlu alan** tanımlanır: (a) Oyuncunun ekranda göreceği net durum cümlesi, (b) Tek baskın hedef/vurgulanacak düğme, (c) İkincil kaçış/dönüş yolu, (d) Durumun otomatik ilerleme tetikleyicisi.

| # | Oyun Anı / Durum | Ekrandaki Kısa Rehber / Durum | Birincil Vurgu (`GreenButton` / Ok) | Çıkış / Geri Dönüş Yolu | Otomatik Çıkış Koşulu |
| --- | --- | --- | --- | --- | --- |
| **1** | **İlk Ekim (Balkon açılış)** | `"İlk poşet hazır. Çizmek için Raflar’a dokun."` | `RacksFloatBtn` + sayı rozeti (`1`) | Rehberi Geç (`SkipBtn`, gizlenebilir) | `RacksManagerModal` açılır → Adım 2 |
| **2** | **Şokla (Çiz)** | `"İlk poşeti çiz, büyüme başlasın."` (Oyun donmaz; ders satırı varsa en fazla 1 cümle) | Raf #1 kartındaki `Şokla (Çiz)` | `BackdropDim` / `[×] Kapat` (`Atölyeye Dön`) | `racks[0].fruiting_opened == true` → Adım 3 |
| **3** | **İkinci Rafı Aşıla** | `"2. raf boş. Hazır poşetle aşıla."` (`SeedWheelPopup` butonunda net TL veya `"Depodan 1 poşet"`) | Raf #2 kartındaki `Aşıla` → `SeedWheelPopup` `Aşıla` | `Karta dön` / `[×] Kapat` (`Raflar`'a döner, sessizce tüm modalları kapatmaz!) | `racks[1].mushroom_id != ""` → Adım 4 |
| **4** | **İklim Kontrolü (İlk kez)** | `"Odanın ısı ve nemine bak. Denge iyiyse Kapat ve Devam Et."` | `Climate` düğmesi → `ClimateBalancePopup` içi ideal ise `Kapat ve Devam Et` | `Geç` / `[×] Kapat` (iki çıkışta da dersi kapatır) | `climate_reviewed` veya `climate_skipped` → Adım 5 |
| **5** | **Büyüme Bekleme (0–99%)** | `"Mantarlar büyüyor. Hızlandırmak için 2x/3x’e dokun."` (süre çubuğu + kalan sn tahmini!) | `TopResourceBar` `SpeedBtn` (yalnızca `game_speed == 1.0` ve aktif büyüyen raf varsa yumuşak ilk vurgu!) | Kullanıcı `1x`’te kalabilir; vurgu 1 kez tıklanınca veya 6 sn sonra söner | İlk raf `%100` → Adım 6 |
| **6** | **Hasat Hazır** | `"Raf #%d hasada hazır! Topla."` | `RacksFloatBtn` (`1` rozetli, yeşil) → `Hasat Et` | Başka hasat/şok yoksa kart altında `Depoyu Gör` + `Atölyeye Dön` | `first_harvest_done` / `inventory > 0.05` → Adım 7 |
| **7** | **Depo Kontrolü** | `"Hasat depoda (%.1f kg). Satmak için Pazar’a geç."` | `OpenMarket` (`Satış için Pazar’a git`) | `[×] Kapat` (`Raflar` / `Atölye`) | `depot_seen` + `Pazar` açıldı → Adım 8 |
| **8** | **Satış Seçimi (`MarketDrawer`)** | `"Hemen mi satalım, Sude %25 fazla mı kazansın?"` | `Sude ile sat +%25` (`~X TL • ~Y sn • +1 İtibar`) — ikincil: `Hızlı Satış • +Z TL şimdi` | `[×] Kapat` (`Esc`) | Sude yola çıktı → Adım 9 / Hızlı Satış → Adım 11 |
| **9** | **Sude Haritada (Tur Aktif)** | **Haritada GÖRÜNÜR ince alt-üst şerit (bloke etmez!):** `"Sude yolda (1/3) • +X TL kazanıldı • ~Y sn"` | İsteğe bağlı harita izleme; sol/sağ üstte her an görünür `Atölyeye Dön` (nötr) | `Atölyeye Dön` (turu **durdurmaz**, Sude arka planda satışa devam eder!) | `sude_tour_stops_done == 3` (`sude_tour_finished`) → Adım 10 |
| **10** | **Sude Eve Döndü (HARİTA KRİTİK DÜZELTMESİ!)** | **Haritada KALICI (kapanana/dönene kadar sönmeyen!) yeşil şerit:** `"Sude döndü! +X TL ve +1 itibar kazanıldı. Yeni hasat için atölyeye dön."` | **`MapFloatBtn` (`Atölyeye Dön`, `GreenButton` + yumuşak nabız + ok — `practiced("return")` sayacından BAĞIMSIZ ilk 1 tam tur boyunca!)** | Şerit üzerinde doğrudan `Atölyeye Dön` butonu (`48px`) | Oyuncu atölyeye döndü (`_is_world_map == false`) → Adım 11 *(Aynı kural `sude_research` bitişinde: `"Teklifler hazır • Siparişler’e dön"` için de geçerli!)* |
| **11** | **Atölyeye Dön → Yeni Tesis Hedefi** | `GoalPill`: `"Konteyner • 1.200 / 2.500 TL • 4/5 itibar"` (daraltılabilir `Hedef` rozeti) | Hazır olduğunda `GreenButton` (`Konteyner hazır • İncele`) | `goal_hide_btn` ile daralt / `[×]` ile kapat | `facility_level >= 2` → serbest oyun + `GoalPill` ilerleme modu |
| **12** | **Düşük Nakit (Satış / Hasat Var)** | `"Kasa azalıyor. Hazır stoku sat veya olgun rafı topla."` | Sırasıyla: `Hızlı satış` → `Hasat hazır` → `Hazır poşet var` | `Kasayı aç` (gider özeti) | `cash >= daily_costs.total * 2` |
| **13** | **Boş Depo & Boş Raf & Parasızlık** | `"Poşet almak için nakit yetmiyor. Raisa’dan ücretsiz destek veya Rıfkı avansı."` | `Raisa’dan ücretsiz poşet iste` (varsa) — yoksa `Rıfkı’yı ara` (net `%10` fark ayrı gösterilerek!) | `Kasayı kapat` (kayıt güvende) | En az 1 raf ekildi veya nakit eşiği aşıldı |
| **14** | **İflas (Üretim Durdu)** | `"Üretim durdu. Kaydın ve rafların korundu."` (`GoalPill` daraltılamaz!) | `Mahalleyle yeniden aç • -5 itibar` (net koşul: borç/poşet özeti hemen üstünde) | Kayıt sıfırlama yok; yalnızca yeniden açma veya ayarlardan bulut kaydı | `ledger.reopen()` tamamlandı |

### 1.3. Kılavuz Kuralları (Referans Repolardan Sentez)
- **`cylinderclicker/scripts/ui/tutorial.gd` İlkesi:** Rehber **oyunu dondurmaz** (`mouse_filter = MOUSE_FILTER_IGNORE` alt/üst şerit); gerçekten duraklatma gerektiren tek an `kriz` kartı ve isteğe bağlı ilk `iklim` kontrolüdür. Adımlar "şu butona bas" diye zorlamak yerine **gerçek oyun durumuyla otomatik ilerler**.
- **`godot-farming` İlkesi:** Aktif/seçili öğe doğrudan kendi üzerindeki net çerçeveyle vurgulanır; oyuncunun parmağının/imlecinin altındaki düğme sürekli metin değiştirmez (`RacksFloatBtn` daima `"Raflar"` + küçük sayı rozeti).
- **Dokunmatik vs Masaüstü Kelime Ayrımı:** `cylinderclicker` (`TOUCH_HINTS` vs `HINTS`) gibi dokunmatikte `"Dokun"`, masaüstünde `"Tıkla / (Esc)"` ipucu; gamepad’de `LB/RB` sekme etiketi.
- **Sude Harita Dönüş Garantisinin Altın Kuralı:** `sude_tour_finished` (satış) ve `sude_research` tamamlanması **daima**:
  1. Kalıcı bir `_pending_map_return` bayrağı yakar (yalnızca oyuncu atölyeye döndüğünde veya haritadan bilerek başka bir dükkâna dokunduğunda temizlenir),
  2. Toast süresinden bağımsız olarak harita üstü/altı şeritte `+X TL` özetini + `Atölyeye Dön` (`GreenButton`) düğmesini gösterir,
  3. İlk kez tamamlanan bir satış turunda `practiced("return")` limitine takılmadan `MapFloatBtn` üzerinde 1 yön oku gösterir.
- **Modal İçi Kesintisiz Akış:** `SeedWheelPopup` `RacksManagerModal` içinden açıldıysa, `Aşıla` veya `Kapat` sonrasında **`RacksManagerModal`'a geri dön** (diğer raflara tek tıkla geçmek için). Tüm modallar kapandığında yalnızca `Atölyeye Dön` eylemiyle sahneye çıkılır.

---

## 2. Fiyatlandırma ve Ekonomi Sunum Standardı

### 2.1. Tek Para ve Miktar Biçimlendirme Sözleşmesi
Canlı kodda 3 farklı biçim var (`1.500 TL`, `1.5K TL`, `1,5 Mn`). Tüm arayüzde **tek ortak yardımcı** (`Format.tl` / `GameState.format_tl`) kullanılır:
- **Tam tutar (kart, buton, teklif, kasa):** Binlik ayırıcı nokta + boşluk + `TL` → **`1.250 TL`**, **`6.500 TL`**, **`-340 TL`** (kırmızı `DangerLabel`).
- **Dar üst kaynak barı (`<820px`):** `0 – 999.999` → **`12.450`** (simge zaten para sikkesi); `>= 1.000.000` → **`1,2 Mn`** (Türkçe virgül ondalık!).
- **Ağırlık (kg):** Türkçe virgül ondalık → **`2,4 kg`**, **`0,5 kg`** (asla `2.4 kg` değil).
- **Yüzde:** Başta `%` → **`+%25`**, **`-%10`**, **`%85`** (asla `25%` değil).

### 2.2. "Tıklamadan Önce Gör" Zorunlu Kart Şablonları

Her ekonomik buton tıklanmadan önce **Maliyet / Süre / Net Kazanç** üçlüsünü sunmalıdır:

| Ekran | Mevcut Eksik | Standart Örnek (Tıklama Öncesi Net Gösterim) |
| --- | --- | --- |
| **`MarketDrawer` — Sude vs Hızlı Satış** | `Sude ile sat +%25` düğmesinde **TL yok**; yalnızca yüzde ve kg var. | **Kart 1 (Önerilen, `GreenButton`):** `Sude ile sat  •  ~310 TL (+%25)` — alt satır: `3 dükkân • ~20 sn • +1 itibar • Atölyeye dönünce de sürer`<br>**Kart 2 (`WoodButton`):** `Hızlı satış  •  248 TL şimdi` — alt satır: `Anında kasada • Sude gitmez` *(Rıfkı borcu varsa ikisinde de borç kesintisi sonrası **NET** tutar + `(-X TL borç payı)` notu!)* |
| **`MarketDrawer` — Kasa & Toptan Hal** | `Toptan Hal (-%12.6): X TL` (kg mı sepet mi belirsiz). | `Toptan Hal  •  X TL/kg  •  Sepet Y TL` (alt satır: `Hızlı satışa göre -%12,6`) |
| **`MarketDrawer` — Mehmet / Oto Anlaşma** | `-%10` yazıyor ama TL etkisi görünmüyor. | `Oto satış açık (-%10)  •  2 kg üstü %50’yi satar` (her çalışmada toast yerine son satış özeti: `Son: +X TL`) |
| **`MarketDrawer` — Başlık Uyumu** | Şirket kurulunca başlık `Kral Rıfkı Hakimiyeti`, açıklama ise `Alıcı atölyeden alır...` | Sude satış kartı başlığı daima **`Satış Seçenekleri`**, Rıfkı hakimiyet çubuğu ayrı dar şerit olarak üstte veya altında. |
| **`SeedWheelPopup` — Ekim / Toplu Ekim** | Tekli ekimde `Aşıla` butonunda fiyat yok; beklenen hasat getirisi yok. | Buton: **`Aşıla  •  Depodan (0 TL)`** veya **`Aşıla  •  120 TL`** (kalan kasa önizlemesi: `Kalan: 880 TL`). Kart içi 1 satır getiri tahmini: `Tahmini satış: ~260–340 TL (Pazar)`. |
| **`WorkshopDrawer` — Tesis Taşınma** | 6+ satırlık düz metin duvarı. | 3 satırlık kompakt **Özet Kartı** (dikey mobilde tek kolon, masaüstünde 2 kolon):<br>`1. Paket: 2.500 TL  (Bölge/Şirket dahil)`<br>`2. Kasa: 3.100 TL → 600 TL kalır`<br>`3. Günlük gider: 40 → 95 TL (+poşet & 2 gün gider hediye)`<br>Altında yalnızca **eksik koşullar** (en fazla 3 satır). |
| **`Cashbook` — Rıfkı Avans & Veresiye Poşet** | Komisyon farkı ve toplam geri ödeme ayrı satır değil. | `Alacağın: 500 TL` / `Komisyon (%10): +50 TL` / `Toplam geri ödeme: 550 TL` (alt not: `Satışların %25’i otomatik kesilir`). |
| **`RacksManagerModal` — Depo Büyütme** | İyi (`+50 kg • X TL`), ancak kalan kasa gösterimi yok. | `Depoyu büyüt  •  +50 kg  •  500 TL` (disabled ise: `500 TL  •  180 TL eksik`). |

### 2.3. Layer 1–3 Bilgi Ayrımı (`AGENTS.md` Yasa 2)
- **Katman 1 (Sahne):** Sayı yerine piksel tepki (damla, yaylanma, olgunluk rozeti, uçan sikke).
- **Katman 2 (Kart & Buton):** En fazla 1 kısa cümlelik fayda + net TL/kg/süre + isteğe bağlı tek cümle karakter esprisi.
- **Katman 3 (`Mikoloji Defteri`):** Gerçek mikoloji terimleri ve bilim bilgileri yalnızca oyuncu `Defter` sekmesini açtığında gösterilir.

---

## 3. Web + Mobil Menü, Yerleşim, Kapatma ve Geçiş Standardı

### 3.1. Viewport ve Yerleşim Matrisi

| Sınıf | Örnek Boyutlar | Yerleşim Kuralları | Alt Dock & Köşe Düğmeleri | Modal / Çekmece |
| --- | --- | --- | --- | --- |
| **Dar Mobil Dikey** | `360x740`, `390x844` | `safe_area` payı + tek satır `TopResourceBar` (`G1 06:00`, kısa TL, ikon bazlı durum). `GoalPill` daraltılabilir. | **360px Güvenlik Düzeltmesi:** `BottomDock` buton genişliği `clampf((w - 36.0) / 4.0, 76.0, 126.0)` (4 × 76 + 12 = 316 px — **taşma sıfır!**); `ThumbZoneBar` ikonlu + kısa metin (`Raflar`, `Depo`, `Harita`, `Odalar`). | Alt kenara oturur, genişlik `vp.x - 8`, tek sütun kartlar (`columns = 1`), başlık `clip_text + ellipsis`, `TouchScrollHelper.attach(sc)`. |
| **Standart Mobil Dikey** | `540x960` | Tek satır `TopResourceBar`, ferah sahne alanı (`>= %75` görünürlük). | 4 buton `92–118 px`, yükseklik `>= 48 px` (`50–52 px` önerilir). | Alt/ortalanmış çekmece, `columns = 1–2` içeriğe göre. |
| **Küçük Yatay / Tablet** | `740x360`, `844x390` | Kompakt üst şerit (`48 px`), `OnboardingGuide` üst-orta dar kart (sağ/sol ekranı kapatmaz). | Köşe başparmak butonları alçak profil (`48 px`), ekran klavyesi açılan alanlarda modal **`align_top()`** (`cylinderclicker` deseni). | Ortalanmış, `max_h = stage_size.y - 12`, iç kaydırma açık. |
| **Masaüstü / Web Yatay** | `1280x720`, `1600x900` | Geniş `TopResourceBar` (tam saat, mevsim, durum rozeti, `1x/2x/3x` açıkça okunur), özel piksel imleç. | `BottomDock` ortada (`138×52`), `ThumbZoneBar` alt köşelerde; klavye kısayolları (`1-4`, `D`, `Esc`, `Space`). | Ortalanmış (`max_w = 1180`), 2–3 sütun ızgara, `CloseBtn` tooltip `Kapat (Esc)`. |

### 3.2. Evrensel Kapatma / Geri Düğmesi Standardı
Tüm **14+ modal, çekmece, popup ve diyalogda** tek kural uygulanır:
1. **Tek Kapatma Düğmesi (Sağ Üst):** `CloseBtn` (`icon_close_x.png` + `"Kapat"`), minimum **`92x48`** (dokunmatik `touch_minimum()` destekli), yüksek kontrast (`WoodButton`; rehberde görev tamamlandıysa **`GreenButton` + `"Kapat ve Devam Et"`**), `tooltip_text = "Kapat (Esc)"`.
2. **Çift Kapatma Yasağı:** `Cashbook.gd` L140 gibi listenin altında ikinci bir `"Kapat"` düğmesi **eklenmez** (yalnızca eylem sonrası bağlamsal çıkış gerekiyorsa `Atölyeye Dön` / `Pazar’a git` gibi *yön* belirten `GreenButton` eklenir).
3. **Alt Sayfa Ayrımı:** Bir modalın alt sayfasındaysak (`codex` bölümü, `market` kontrat filtresi, `equipment` tür gereksinimi) sol üst/başlık yanında **`[←] Geri`**, sağ üstte **`[×] Kapat`** ayrılır; `Esc` / Android Geri tuşu LIFO sırasıyla önce alt sayfayı, sonra modalı kapatır (`cylinderclicker` `_on_back()` deseni).
4. **Dışa Dokunma (`BackdropDim`):** Kriz kartı ve zorunlu iflas ekranı dışındaki tüm modallar arka plana dokunulduğunda/tıklandığında kapanır.
5. **Yanlış Dokunma Koruması:** Tüm kaydırılabilir listelerde `TouchScrollHelper.attach(sc)` ve `scroll_deadzone >= 12` (`cylinderclicker` `DRAG_SLOP = 8.0` prensibi) uygulanır.

### 3.3. Geçiş Animasyonu ve Test Determinizmi Standardı
- **Atölye ↔ Beşiktaş Haritası:** `0,24 – 0,30 sn` sıcak koyu-ahşap perde (`#24170E`) fade + hafif kamera yakınlaşma devri; sıfır beyaz parlama (`seam-craft` kuralı).
- **Oda ↔ Oda:** `0,20 – 0,24 sn` perde + hafif kamera kayışı.
- **Modal / Çekmece Açılış-Kapanış:** `<= 0,16 sn` keskin `alpha` + `8–12 px` kayma (sıfır blur, bitince piksel koordinatına `round()`).
- **Test Koruması (Zorunlu):** `DisplayServer.get_name() == "headless"` veya `--isolated-test` bayrağı varsa tüm geçişler **`0,0 sn`** (anında) tamamlanır.
- **PWA / Web Kabuk Geçişi (`@web-pwa`):** Uygulama içi tarayıcı rehberi oyunu **bloklamaz**, `location.search` UTM parametrelerini korur, 14 gün `localStorage` erteleme uygular ve `"Godot"` metni içermez.

---

## 4. Tekrarlanabilir QA Kontrol Listesi (Her Sürüm Öncesi)

### 4.1. "İlk Kez Oynayan Oyuncu" Akış Testi
- [ ] Temiz/sıfır kayıtla (`APPDATA` yalıtılmış) başlandığında hiçbir aşamada 3 saniye boyunca yönsüz kalınmıyor.
- [ ] **Sude Harita Testi (Kritik):** İlk hasat → `Pazar` → `Sude ile sat +%25` → haritayı aç (hatta satıştan **önce** 1 kez haritaya girip çık!) → Sude 3 dükkânı bitirip eve dönünce haritada **kalıcı `"Sude döndü! +X TL"` şeridi ve yeşil `"Atölyeye Dön"` vurgusu** görünüyor; tıkla → Atölyeye temiz dönüş.
- [ ] **Sude Araştırma Testi:** `Pazar araştırması` turu haritada bittiğinde `"Teklifler hazır • Siparişler’e dön"` sinyali kaybolmuyor.
- [ ] **Büyüme Bekleme Testi:** `1x` hızda mantar büyürken `SpeedBtn` (`2x/3x`) kolayca fark ediliyor.
- [ ] **Modal Çıkış Testi:** `SeedWheelPopup`'tan ekim/iptal sonrası bağlam kaybolmuyor; `RacksManagerModal` hasat sonrası net yön (`Depo` / `Atölyeye Dön`) sunuyor; `Cashbook`'ta tek `"Kapat"` var.
- [ ] **Kurtarma Testi:** `0 TL`, boş depo, boş rafta oyuncu kilitlenmiyor (`Raisa ücretsiz poşet` veya `Rıfkı avans` / iflasta `Mahalleyle yeniden aç`).

### 4.2. Fiyatlandırma Şeffaflığı Testi
- [ ] `MarketDrawer` üzerinde hem `Hızlı Satış` hem `Sude ile sat +%25` düğmesi **net TL** gösteriyor (borç varsa net kesinti sonrası).
- [ ] `Toptan Hal`, `Mehmet`, `Rıfkı`, `SeedWheelPopup`, `WorkshopDrawer` taşınma teklifi tıklamadan önce maliyet/net kâr/kalan kasa bilgisini tek bakışta veriyor.
- [ ] Tüm arayüzde Türkçe para (`1.250 TL`), ağırlık (`2,4 kg`) ve yüzde (`+%25`) formatı tutarlı; `1.5K TL` veya `2.4 kg` yok.

### 4.3. Çoklu Ekran, Yasa Uyumu & Otomatik Komutlar
- [ ] `360x740`, `390x844`, `540x960`, `740x360`, `1280x720` genişliklerinde **`BottomDock` ve tüm modallarda taşma = 0** (özellikle `360x740`'da `BottomDock`!).
- [ ] Tüm kapatma/geri düğmeleri `visible`, `>= 48x48`, `"Kapat"`/`"Geri"` etiketli ve `icon_close_x.png` ikonlu (`TEXTURE_FILTER_NEAREST`).
- [ ] Ana HUD ve Katman 2'de ham teknik terim (`WASM`, `%RH`, `CO2 ppm`, `VPD`, `%BE`, `15 PSI`) ve işletim sistemi emojisi = 0.
- [ ] Zorunlu test komutları yeşil:
  - `TestRunner.tscn` → `PASSED>0 FAILED=0`
  - `tests/guide_paths.gd` (`360x740` ve `540x960`) → `CHECK_END ... failures 0`
  - `tests/flow_paths.gd` (`540x960`) → `CHECK_END 0`
  - `tests/campaign_paths.gd` → `CAMPAIGN_OK`
  - `Run-UXAudit.ps1 -Sizes 360x740,390x844,1280x720 -Phases layout` → `faults=0`
  - Web: `node --check web/loader.js`, `node --check web/sw.js`, `tests/web_handoff.cjs` (7/7 PASS) ve sıfır görünür `"Godot"`.

---

## 5. Uygulama Öncelik Sırası (`@game-ux` İçin Kısa Özet)
1. **P0:** Haritada Sude dönüşü (`sude_tour_finished` + `sude_research` bitişi) için `OnboardingGuide` / `MainHUD` **kalıcı `"Sude döndü • Atölyeye Dön"` şeridi** + `_pending_map_return` bayrağı + `MapFloatBtn` `GreenButton` vurgusu (`practiced("return")` limitinden bağımsız ilk tam turda!).
2. **P1:** `MarketDrawer` üzerinde `Sude ile sat +%25` düğmesine **canlı net TL tahmini** eklenmesi + `Başlık` / `Toptan Hal` / `Mehmet` netleştirme; `SeedWheelPopup` butonuna maliyet (`Depodan / X TL`) ve beklenen satış tahmini; `WorkshopDrawer` taşınma teklifinin 3 satırlık özet kartına bölünmesi; `format_tl` tekilleştirmesi.
3. **P1:** Büyüme bekleme (`step 4`) sırasında `SpeedBtn` tek seferlik nazik vurgusu; `SeedWheelPopup` kapanınca `RacksManagerModal` akışının korunması; `Cashbook` alt `"Kapat"` çiftinin kaldırılması.
4. **P2:** `BottomDock.gd` L59 **`360x740` taşma düzeltmesi** (`min 92 -> 76`, yatay padding `64 -> 36`).
5. **Test:** Yukarıdaki tüm yeni garantilerin `tests/guide_paths.gd` ve `Run-UXAudit.ps1` (`360x740` dahil) regresyonlarına eklenmesi.

---

## 6. Resmi Dokümantasyon Doğrulaması (Godot 4.x / Web API / Firebase)

*Not: `context7` MCP araçları bu worker oturumunda bağlı olmadığı için atıflar doğrudan resmi doküman alan adları (`docs.godotengine.org`, `developer.mozilla.org`, `firebase.google.com`) üzerinden `search_web` ile doğrulandı.*

| Alan | Resmi API / Özellik | Doğrulanan Davranış ve Pinset Karşılığı | Kaynak |
| --- | --- | --- | --- |
| **Godot 4 Güvenli Alan** | `DisplayServer.get_display_safe_area(screen)` + `get_display_cutouts(screen)` | Android/iOS çentik, kamera deliği ve sistem çubukları dışında etkileşimli kontrollerin güvenle yerleşeceği dikdörtgeni döndürür (`PlatformService.apply_safe_area_margins`). | [Godot DisplayServer](https://docs.godotengine.org/en/stable/classes/class_displayserver.html) |
| **Godot 4 Kaydırma Koruması** | `ScrollContainer.scroll_deadzone` | Varsayılan `0`; dokunmatik kaydırma başlamadan önce geçilmesi gereken piksel eşiğini belirler. Pinset standardı: `>= 12` (`TouchScrollHelper.attach(sc)`). | [Godot ScrollContainer](https://docs.godotengine.org/en/stable/classes/class_scrollcontainer.html) |
| **Godot 4 Piksel Keskinlik** | `CanvasItem.TEXTURE_FILTER_NEAREST` + `display/window/stretch` | Doğrusal yumuşatmayı kapatarak keskin piksel kenarları korur (`AGENTS.md` Yasa 1). | [Godot Viewport](https://docs.godotengine.org/en/stable/classes/class_viewport.html) |
| **Web PWA Kurulum** | `beforeinstallprompt` + `display-mode: standalone` | `event.preventDefault()` sonrası kullanıcı etkileşimi içinde `.prompt()` çağrılmalı; `standalone` medya sorgusu kurulu uygulamayı algılar. | [MDN beforeinstallprompt](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event) / [display-mode](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/display-mode) |
| **Web Güvenli Alan & Erişilebilirlik** | `env(safe-area-inset-*)` + `prefers-reduced-motion` | Mobil web kabuğunda çentik boşlukları ve hareket hassasiyeti (`#browser-strip`, zıplayan ok animasyonu). | [MDN env()](https://developer.mozilla.org/en-US/docs/Web/CSS/env) / [prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion) |
| **WASM Akış Yükleme** | `WebAssembly.instantiateStreaming()` | `Content-Type: application/wasm` gerektirir; Pinset çevrimdışı SHA-256 doğrulama yaptığı için `arrayBuffer()` + önbellek takasını bilinçli kullanır. | [MDN instantiateStreaming](https://developer.mozilla.org/en-US/docs/WebAssembly/JavaScript_interface/instantiateStreaming) |
| **Firebase Analytics (Web)** | `gtag` / `logEvent` limitleri | En fazla **500** farklı etkinlik türü, etkinlik başına **25** özel parametre, değerlerde ~**100** karakter sınırı; raporlarda görünmesi için özel parametreler GA4 arayüzünde Custom Dimension olarak tanımlanmalı. | [Firebase Analytics Web](https://firebase.google.com/docs/analytics/events) |
| **Firebase Auth & Firestore** | `signInWithPopup` vs `signInWithRedirect` + `persistentLocalCache` | Mobilde popup engelleyicileri için `signInWithRedirect` + `getRedirectResult` yedeği ve Authorized Domains tanımı şarttır (`pinsetmantar.com`). | [Firebase Auth Web](https://firebase.google.com/docs/auth/web/google-signin) / [Firestore Persistence](https://firebase.google.com/docs/firestore/manage-data/enable-offline) |

---

## 7. Doğrulanan Uygulama Güncellemeleri (Godot Sude/Sv.2 & Web OG `v4`)

### 7.1. Sude Kamera Takibi, Atölye Kararma Kaldırma ve Tekrarlanmayan "Atölyeye Dön" Sözleşmesi
- **Kamera takibi (`NeighborhoodView.gd`, `Main.gd`):** `EventBus.follow_sude_requested` ve `EventBus.sude_tour_started` doğrudan `Main._watch_sude()` üzerinden harita görünümüne geçip `atlas.track_sude()` çağırır; `cam.follow_actor(sude)` sokak değişimlerinde zoom ve takibi korur, `sude` görünmez olduğunda `cam.reset_to_cover()` ile sıfırlar.
- **Atölye içi kararma / sis kaldırma (`Main.gd`):** `_apply_time_tint()` içinde atölye görünümünde asla gece/akşam kararması uygulanmaz; dış mekân zaman tonu yalnızca Beşiktaş Haritası'nda geçerlidir.
- **Tek seferlik (`1x`) tekrarlanmayan "Atölyeye Dön" (`TutorialDirector.gd`, `MainHUD.gd`, `OnboardingGuide.gd`):**
  - `OnboardingGuide._on_sude_tour_finished` ve `_check_sude_return()` haritada `_pending_map_return` bayrağını yakar ve `GoalPill` üzerinde kalıcı dönüş mesajı (`Sude döndü! (+X TL) • Atölyeye Dön` / `Teklifler hazır! • Atölyeye Dön` / `Tebrikler, ilk paranı kazandın! • Atölyeye Dön`) gösterir.
  - `TutorialDirector._return_nudge_consumed` bayrağı ve `ProgressionService.PRACTICE_LIMITS` (`return: 1`, `map: 1`, `rack: 1`, `seed: 1`, `racks: 1`, `harvest: 1`) sayesinde `"Atölyeye Dön"` yön oku aynı akışta tekrar döngüsüne girmez.
  - `MainHUD._refresh_thumb_buttons()` `sude_tour_finished` sinyaline bağlıdır; `RacksFloatBtn` metnini sabit `"Raflar"` + sayı rozeti olarak korur ve `MapFloatBtn` üzerinde `Atölyeye Dön` (varsa `Atölyeye Dön • Olay!`) etiketini gösterir.

### 7.2. İlk Satış Tebriki, Sv.1 Tekrar Döngüsü ve Sv.2 6 Adımlık Oda Rehberi (`OnboardingGuide.gd`)
- **İlk satış tebriki ve Sv.1 döngü rehberliği:** İlk satış tamamlandığında `first_sale_congrats_shown` kaydıyla bir kez `"Tebrikler, ilk paranı kazandın!"` mesajı verilir ve ardından yeni aşılama döngüsüne yönlendirilir.
- **Sv.2 6 adımlık oda onboarding akışı:**
  1. `Adım 1/6`: Odalar'dan Kompost Odasını incele (`sv2_rooms`)
  2. `Adım 2/6`: Odalar'dan Soğuk Depo'yu incele (`sv2_rooms`)
  3. `Adım 3/6`: İlk ekipmanı kur (`sv2_equipment`)
  4. `Adım 4/6`: İlk kompost partisini hazırla (`sv2_batch`)
  5. `Adım 5/6`: İlk işçiyi al, otomasyonu aç (`sv2_automation`)
  6. `Adım 6/6`: Köyiçi'ni aç (`sv2_koyici`)
- **Doğrulanan Test Sonuçları:** `guide_paths` (`CHECK_END 240 failures 0`) ve `flow_paths` Sude kontrolleri yeşil.

### 7.3. Kurumsal vs Oyun OG ve Mobil Paylaşım İkonu Standardı (`v4`)
- Kurumsal site paylaşım kartı ve ikonları oyun/sosyal rozetten tamamen ayrılmıştır (`?v=4`, canlıda **6/6 HTTP 200 tam bayt boyutu** doğrulandı; hiçbir HTML `<head>` içinde `pinset-sosyal-rozet` yok):
  - **Kurumsal OG:** `site/pinset-mantar-paylasim.png` (`1200x630`, `140,995 B`, 256 renk `MEDIANCUT` + `FLOYDSTEINBERG`, WhatsApp `1:1` kırpma `x=285..915` içinde ortalı).
  - **Kurumsal mobil/favicon ikonu:** `site/pinset-kurumsal-ikon.png` (`512x512`, `75,224 B`, koyu yeşil `#0E2922`).
  - **Oyun OG:** `/game/og-image.png` (`275,094 B`, `assets/ui/pinset_thumbnail_og.png` kaynağından 48 renk `MEDIANCUT`).

