import { useMemo, useState } from 'react'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  Typography
} from '@mui/material'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined'
import RecordVoiceOverOutlinedIcon from '@mui/icons-material/RecordVoiceOverOutlined'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined'
import VideoCallOutlinedIcon from '@mui/icons-material/VideoCallOutlined'
import EditNoteOutlinedIcon from '@mui/icons-material/EditNoteOutlined'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined'
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined'
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined'
import SportsEsportsOutlinedIcon from '@mui/icons-material/SportsEsportsOutlined'
import MovieCreationOutlinedIcon from '@mui/icons-material/MovieCreationOutlined'
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined'
import SubtitlesOutlinedIcon from '@mui/icons-material/SubtitlesOutlined'
import { formatTrtDateKey, getTodayTrtDateKey } from '../constants'

const PLATFORM_KEYS = ['instagram_reels', 'instagram_story', 'youtube_shorts', 'tiktok']
const ANIMATED_SLUG_PREFIXES = ['md-s01-', 'ad01-', 'ad02-', 'ad03-', 'ns0', 'rek0', 'live-']
const REAL_HUMAN_PILLAR_RE = /gerçek|belgesel|kamera arkası|kurucu/i
const DAY_MS = 24 * 60 * 60 * 1000

const CATEGORY_FILTERS = [
  { key: 'all', label: 'Tümü' },
  { key: 'science', label: 'Mantar Bilimi (%45)' },
  { key: 'besiktas', label: 'Beşiktaş Günlüğü (%30)' },
  { key: 'hybrid', label: 'Oyun + Kamera (%25)' },
  { key: 'bts', label: 'Kamera Arkası & Yatay' }
]

const VIDEO_SUGGESTIONS = [
  {
    id: 'naylon-poset-testi',
    category: 'science',
    categoryLabel: 'Mantar Bilimi (%45)',
    formatBadge: 'Gerçek Kamera · 9:16',
    duration: '35–45 sn',
    who: 'Can / Sude',
    title: 'Marketten Alınan Mantarı Naylon Poşette Saklarsanız Ne Olur?',
    hook: 'Marketten aldığın istiridye mantarını naylon poşette dolaba koyduysan 48 saatte kararmaya başlar — sebebi çok basit.',
    shootTip:
      'Marketten alınmış gerçek taze istiridye mantarıyla naylon poşet vs kraft kese kâğıdı farkını elde göster; cevabı mutlaka videonun içinde ver.',
    ctaTip:
      'YT: "Yeni mantar bilimi testleri için abone ol." · IG: "Kaydet, mutfakta işine yarar; sen nasıl saklıyorsun yoruma yaz."',
    draft: {
      platform: 'instagram_reels',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      pillar: 'Mantar Bilimi',
      status: 'taslak',
      title: 'Marketten Alınan Mantarı Naylon Poşette Saklarsanız Ne Olur?',
      campaign_slug: 'gercek_naylon_poset_testi',
      hook: 'Marketten aldığın istiridye mantarını naylon poşette dolaba koyduysan 48 saatte kararmaya başlar — sebebi çok basit.',
      visual_brief:
        '9:16 gerçek kamera çekimi (Blackmagic Camera: 2K, 25 FPS, 1/50, ISO 100, 5500K, yaka mikrofonu). Açılışta elde marketten alınmış taze istiridye mantarı + naylon poşet. 12. saniyede kraft kese kâğıdına geçiş. Tek satır 3–4 kelimelik ekran ortası altyazı; not/karşılaştırma anında [ALTYAZI GİZLE].',
      script:
        "[0-2 sn] Marketten aldığın istiridye mantarını naylon poşette dolaba koyduysan 48 saatte kararmaya başlar.\n[2-14 sn] Çünkü mantar koparıldıktan sonra da nefes almaya devam eder; naylon poşet nemi içeride hapseder ve yüzeyi sümüksüleştirir.\n[14-30 sn] Çözüm çok net: Market mantarını kâğıt havluyla hafifçe sarıp kraft kese kâğıdına koyarsan nefes alır ve 5–6 gün diri kalır.\n[30-40 sn] Biz de Beşiktaş'ta kendi tesisimizi kurmaya hazırlanırken bu temel bilgileri her gün test ediyoruz.\n[YT CTA] Yeni testler için abone ol. [IG CTA] Kaydet, mutfakta işine yarar.",
      caption:
        "Marketten aldığın taze istiridye mantarı dolapta iki günde kararıyorsa sorun mantarda değil, naylon poşette. Mantar hasattan sonra da nefes almaya devam ettiği için nemi içeride hapseden plastik yerine kese kâğıdı veya kâğıt havlu kullanmak ömrünü katlıyor.\n\nBiz 3 arkadaş Beşiktaş'ta kendi mantar tesisimiz için yer bakarken Raisa Hoca ile 1 yıllık eğitimde öğrendiğimiz gerçek bilgileri de her gün paylaşıyoruz. Ücretsiz tarayıcı oyunumuz pinsetmantar.com/game adresinde açık.",
      hashtags: '#pinsetmantar #istiridyemantari #mantarbilimi #mutfakbilgisi #besiktas',
      platform_overrides: {
        has_real_human: true,
        content_format: 'real_human_camera',
        ai_disclosure: false,
        youtube_privacy: 'public',
        youtube_title: 'Marketten Alınan Mantarı Naylon Poşette Saklarsan Ne Olur? #Shorts',
        youtube_tags: ['istiridye mantarı', 'mantar saklama', 'mantar bilimi', 'mutfak bilgisi', 'pinset mantar', 'Shorts']
      }
    }
  },
  {
    id: 'sari-damlalar-kuf-mu',
    category: 'science',
    categoryLabel: 'Mantar Bilimi (%45)',
    formatBadge: 'Gerçek Kamera · 9:16',
    duration: '40 sn',
    who: 'Sude / Can',
    title: 'Mantarın Üstündeki Sarı Damlalar Küf mü? Çöpe Atmadan İzle!',
    hook: 'Mantarın üstünde sarı damlacıklar gördüğünde direkt çöpe atıyorsan dur — o sandığın şey küf değil.',
    shootTip:
      'Yakın planda doğal ışıkta anlat; Yüksek Ziraat Mühendisi Raisa Kalkay ile 1 yıllık eğitimde öğrendiğimiz metabolit (gutasyon) bilgisini sade dille videonun içinde ver.',
    ctaTip:
      'YT: "Mantar bilimi serisinin devamı için abone ol." · IG: "Bunu bilmeyen arkadaşına gönder, boşuna çöpe gitmesin."',
    draft: {
      platform: 'instagram_reels',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      pillar: 'Mantar Bilimi',
      status: 'taslak',
      title: 'Mantarın Üstündeki Sarı Damlalar Küf mü? Çöpe Atmadan İzle!',
      campaign_slug: 'gercek_sari_damlalar_bilgi',
      hook: 'Mantarın üstünde sarı damlacıklar gördüğünde direkt çöpe atıyorsan dur — o sandığın şey küf değil.',
      visual_brief:
        '9:16 kurucu yüzü yakın çekim + elde marketten alınmış taze istiridye mantarı. 10. saniyede Raisa Hoca eğitim defterinden kısa not gösterilirken [ALTYAZI GİZLE]. Cevap videonun içinde verilir.',
      script:
        "[0-2 sn] Mantarın üstünde sarı damlacıklar gördüğünde direkt çöpe atıyorsan dur — o her zaman küf değildir.\n[2-16 sn] Raisa Kalkay ile aldığımız 1 yıllık mantar yetiştiriciliği eğitiminde öğrendiğimiz en şaşırtıcı detaylardan biri gutasyon, yani mantarın metabolit salgılamasıdır.\n[16-30 sn] Gerçek bozulmayı anlamak için iki şeye bak: ekşi/keskin koku ve yapışkan gri-yeşil leke. Koku taze topraksıysa ve doku diriyse temizleyip güvenle pişirebilirsin.\n[30-40 sn] [YT CTA] Benzer 40 saniyelik mantar bilgileri için abone ol. [IG CTA] Bunu bilmeyen arkadaşına gönder.",
      caption:
        "Mantarın üzerinde görülen kehribar/sarı damlacıklar çoğu zaman küf değil, mantarın doğal metabolit (gutasyon) tepkisidir. Gerçek bozulmayı keskin ekşi koku ve yapışkan gri-yeşil dokudan ayırt edebilirsin.\n\nYüksek Ziraat Mühendisi Raisa Kalkay ile 1 yıllık eğitimden öğrendiğimiz bilgileri Beşiktaş tesis yolculuğumuzla birlikte paylaşıyoruz.",
      hashtags: '#pinsetmantar #mantarbilimi #mikoloji #istiridyemantari #mutfakipucu',
      platform_overrides: {
        has_real_human: true,
        content_format: 'real_human_camera',
        ai_disclosure: false,
        youtube_privacy: 'public',
        youtube_title: 'Mantarın Üstündeki Sarı Damlalar Küf mü? Çöpe Atmadan İzle! #Shorts',
        youtube_tags: ['mantar bilimi', 'istiridye mantarı', 'mikoloji', 'raisa kalkay', 'pinset mantar', 'Shorts']
      }
    }
  },
  {
    id: 'besiktas-dukkan-gezisi',
    category: 'besiktas',
    categoryLabel: 'Beşiktaş Günlüğü (%30)',
    formatBadge: 'Sokak Vloğu · 9:16',
    duration: '40–50 sn',
    who: 'Can, Doğaç, Sude',
    title: "Beşiktaş'ta Mantar Tesisi İçin Dükkân Bakıyoruz — Bugünkü Yer Neden Olmadı?",
    hook: "Beşiktaş'ta mantar tesisimiz için baktığımız yeni dükkândan kapıdan girer girmez vazgeçtik — nedeni kira bile değil.",
    shootTip:
      'Beşiktaş sokak/mekân yürüyüşünde doğal gün ışığında çek; havalandırma, nem yalıtımı ve giriş yüksekliği gibi gerçek 3 kriteri sırala (kendi rafımız/hasadımız varmış gibi konuşma).',
    ctaTip:
      'YT: "Tesisi bulana kadar her adımı paylaşıyoruz, abone olup takip et." · IG: "Beşiktaş çevresinde uygun yer fikrin varsa yoruma yaz."',
    draft: {
      platform: 'instagram_reels',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      pillar: 'Gerçek Tesis',
      status: 'taslak',
      title: "Beşiktaş'ta Mantar Tesisi İçin Dükkân Bakıyoruz — Bugünkü Yer Neden Olmadı?",
      campaign_slug: 'gercek_besiktas_dukkan_gezisi',
      hook: "Beşiktaş'ta mantar tesisimiz için baktığımız yeni dükkândan kapıdan girer girmez vazgeçtik — nedeni kira bile değil.",
      visual_brief:
        '9:16 yürüyerek doğal vlog çekimi (Beşiktaş sokak + dükkân önü). Yaka mikrofonu ile net ses, 3 kriter ekranda kısa maddelerle gösterilir. Henüz tesis kurulmadı; yalnızca gerçek yer arayışı anlatılır.',
      script:
        "[0-2 sn] Beşiktaş'ta mantar tesisimiz için baktığımız yeni dükkândan kapıdan girer girmez vazgeçtik — nedeni kira bile değil.\n[2-15 sn] 3 arkadaş 1 yıllık eğitimimizi bitirdik, şimdi kendi tesisimiz için yer bakıyoruz. Bir mekânın mantar odasına uyması için 3 şart var.\n[15-34 sn] Birincisi taze hava girişi ve dışarı çıkış hattı. İkincisi zemin gideri ve duvar yalıtımı. Üçüncüsü malzeme indirme erişimi. Bugünkü yerde hava çıkışı hiç yoktu.\n[34-45 sn] Arayışımız devam ediyor; bu arada hayalimizdeki atölyeyi ücretsiz tarayıcı oyunumuzda kurduk. [YT CTA] Takip etmek için abone ol. [IG CTA] Beşiktaş'ta yer tavsiyen varsa yoruma yaz.",
      caption:
        "3 arkadaş (Can, Doğaç, Sude) Yüksek Ziraat Mühendisi Raisa Kalkay ile 1 yıllık mantar yetiştiriciliği eğitimimizi tamamladık; şimdi Beşiktaş çevresinde kendi tesisimiz için yer bakıyoruz.\n\nBugün baktığımız mekânda kira konuşmadan vazgeçtik çünkü hava sirkülasyonu ve zemin gideri olmadan sağlıklı üretim odası kurulamıyor. Gerçek yolculuğumuzun her adımını burada paylaşıyoruz.",
      hashtags: '#pinsetmantar #besiktas #girisimcilik #mantaruretimi #sifirdankuruyoruz',
      platform_overrides: {
        has_real_human: true,
        content_format: 'real_human_camera',
        ai_disclosure: false,
        youtube_privacy: 'public',
        youtube_title: "Beşiktaş'ta Mantar Tesisi İçin Dükkân Bakıyoruz — Neden Olmadı? #Shorts",
        youtube_tags: ['beşiktaş', 'mantar tesisi', 'girişimcilik günlüğü', 'pinset mantar', 'istiridye mantarı', 'Shorts']
      }
    }
  },
  {
    id: 'bir-yillik-egitim-gercegi',
    category: 'besiktas',
    categoryLabel: 'Beşiktaş Günlüğü (%30)',
    formatBadge: '3 Kurucu Sohbeti · 9:16',
    duration: '35–45 sn',
    who: 'Can, Doğaç, Sude',
    title: '1 Yıl Mantar Eğitiminde Bizi En Çok Şaşırtan Gerçek',
    hook: 'Raisa Hoca ile 1 yıl mantar yetiştiriciliği eğitimi aldık; hepimizin yanlış bildiği tek bir şey bizi şok etti.',
    shootTip:
      'Can, Doğaç ve Sude yan yana doğal sohbet tonunda sırayla 1–2 cümle konuşsun; hızlı jump-cut ve ekran ortası tek satır altyazı kullan.',
    ctaTip:
      'YT: "Eğitimden öğrendiğimiz sıradaki detay için abone ol." · IG: "Mantarla ilgili en çok merak ettiğin soruyu yoruma bırak, bir sonraki videoda yanıtlayalım."',
    draft: {
      platform: 'instagram_reels',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      pillar: 'Gerçek Tesis',
      status: 'taslak',
      title: '1 Yıl Mantar Eğitiminde Bizi En Çok Şaşırtan Gerçek',
      campaign_slug: 'gercek_egitim_sasirtan_gercek',
      hook: 'Raisa Hoca ile 1 yıl mantar yetiştiriciliği eğitimi aldık; hepimizin yanlış bildiği tek bir şey bizi şok etti.',
      visual_brief:
        '9:16 masa başı 3 kurucu sohbeti. Doğal pencere ışığı + 5500K WB, manuel odak, net yaka mikrofonu. Konuşmacı değiştikçe sıkı jump-cut.',
      script:
        "[0-2 sn] (CAN) Raisa Hoca ile 1 yıl mantar yetiştiriciliği eğitimi aldık; hepimizin yanlış bildiği tek bir şey bizi şok etti.\n[2-14 sn] (DOĞAÇ) Biz başlamadan önce mantar işini sadece karanlık oda ve su sıkmak sanıyorduk.\n[14-28 sn] (SUDE) Oysa en kritik şey steril disiplin ve taze hava dengesi; komposttan çok hava akışını yönetiyorsun.\n[28-40 sn] (CAN) Şimdi bu eğitimle Beşiktaş'ta ilk tesisimiz için yer bakıyoruz. [YT CTA] Yolculuğu izlemek için abone ol. [IG CTA] Merak ettiğin soruyu yoruma yaz.",
      caption:
        "Başlamadan önce mantar üretimini yalnızca karanlık bir oda ve su püskürtmek sanıyorduk. Yüksek Ziraat Mühendisi Raisa Kalkay ile 1 yıllık eğitimde gördük ki işin kalbi hijyen disiplini ve temiz hava dengesi.\n\n3 arkadaş olarak şimdi Beşiktaş çevresinde tesisimiz için yer arıyoruz. Sıradaki videoda eğitimden hangi konuyu anlatalım?",
      hashtags: '#pinsetmantar #raisakalkay #mantaregitimi #besiktas #girisimcilik',
      platform_overrides: {
        has_real_human: true,
        content_format: 'real_human_camera',
        ai_disclosure: false,
        youtube_privacy: 'public',
        youtube_title: '1 Yıl Mantar Eğitiminde Bizi En Çok Şaşırtan Gerçek #Shorts',
        youtube_tags: ['mantar eğitimi', 'raisa kalkay', 'pinset mantar', 'beşiktaş', 'mantar yetiştiriciliği', 'Shorts']
      }
    }
  },
  {
    id: 'oyun-kamera-split-screen',
    category: 'hybrid',
    categoryLabel: 'Oyun + Kamera (%25)',
    formatBadge: 'Hibrit Split-Screen · 9:16',
    duration: '35–45 sn',
    who: 'Can / Doğaç',
    title: 'Tesisimizi Ararken Yaptığımız Ücretsiz Oyunu Oynuyoruz (Split-Screen)',
    hook: "Beşiktaş'ta gerçek tesisimizi ararken kendi ücretsiz piksel oyunumuzu yaptık — şimdi canlı oynayıp ilk hasadı alıyoruz.",
    shootTip:
      'Üst yarıda kurucunun gerçek kamera yüzü ve tepkisi, alt yarıda pinsetmantar.com/game/ canlı tarayıcı oynanışı (Ek -> Fısfısla -> Hasat Et). Oyunda "4 arkadaş (Can, Doğa, Doğaç, Sude) + Raisa Hoca" ve "%100 ücretsiz" vurgusu yap.',
    ctaTip:
      'YT: "İndirmeden ücretsiz oyna (pinsetmantar.com/game), yeni bölümler için abone ol." · IG: "Ücretsiz oyun linki profilde — kaçıncı günde ilk hasadı aldın yoruma yaz!"',
    draft: {
      platform: 'instagram_reels',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      pillar: 'Oyun vs Gerçek',
      status: 'taslak',
      title: 'Tesisimizi Ararken Yaptığımız Ücretsiz Oyunu Oynuyoruz (Split-Screen)',
      campaign_slug: 'hibrit_oyun_kamera_split',
      hook: "Beşiktaş'ta gerçek tesisimizi ararken kendi ücretsiz piksel oyunumuzu yaptık — şimdi canlı oynayıp ilk hasadı alıyoruz.",
      visual_brief:
        '9:16 50/50 dikey bölünmüş ekran. Üst yarı: kurucu gerçek kamera kaydı (canlı tepki). Alt yarı: pinsetmantar.com/game/ gerçek tarayıcı ekran kaydı (balkon 2 raf -> fısfıs -> ilk hasat -> Beşiktaş haritası).',
      script:
        "[0-2 sn] Beşiktaş'ta gerçek tesisimizi ararken bir de kendi ücretsiz piksel oyunumuzu yaptık.\n[2-14 sn] Oyunda 4 arkadaş — Can, Doğa, Doğaç, Sude — ve mentor Raisa Hoca ile balkondaki iki raftan başlayıp Beşiktaş'a açılıyorsun.\n[14-30 sn] Bak şimdi canlı oynuyorum: ekimi yap, nemi dengele, ilk salkımı hasat et ve Beşiktaş pazarına götür.\n[30-42 sn] İndirme yok, ödeme duvarı yok, tarayıcıda tamamen ücretsiz: pinsetmantar.com/game. [YT CTA] Abone ol, sıradaki güncellemeyi birlikte seçelim. [IG CTA] Link profilde!",
      caption:
        "Beşiktaş'ta gerçek tesisimizi ararken bu hikâyeyi tarayıcıda çalışan ücretsiz bir piksel oyuna dönüştürdük. Oyunda 4 arkadaş (Can, Doğa, Doğaç, Sude) ve mentor Raisa Hoca ile balkondaki iki raftan başlayıp Beşiktaş esnafına ulaşıyorsun.\n\nİndirme yok, %100 ücretsiz: https://pinsetmantar.com/game",
      hashtags: '#pinsetmantar #turkceoyun #indieoyun #pikseloyun #besiktas',
      platform_overrides: {
        has_real_human: true,
        content_format: 'hybrid_gameplay',
        ai_disclosure: false,
        youtube_privacy: 'public',
        youtube_title: 'Tesisimizi Ararken Yaptığımız Ücretsiz Piksel Oyunu Canlı Oynuyoruz #Shorts',
        youtube_tags: ['türkçe oyun', 'indie oyun', 'piksel oyun', 'pinset mantar', 'tarayıcı oyunu', 'Shorts']
      }
    }
  },
  {
    id: 'kral-rifki-perde-arkasi',
    category: 'bts',
    categoryLabel: 'Kamera Arkası & Yatay',
    formatBadge: 'Perde Arkası (YPP Kanıt) · 9:16',
    duration: '40–45 sn',
    who: 'Can / Ekip',
    title: 'Kral Rıfkı Sahnesini Nasıl Yaptık? 40 Saniyede Perde Arkası',
    hook: "Beşiktaş Mantar Savaşları'ndaki Kral Rıfkı sahnesini yapay zekâya tek tuşla yaptırmadık — işte gerçek zaman çizelgemiz.",
    shootTip:
      'Bilgisayar ekranında HyperFrames/Godot zaman çizelgesini, ses efektlerini ve piksel katmanlarını gösterirken kurucu yüzüyle anlatsın — bu video doğrudan YPP insan emeği kanıtıdır!',
    ctaTip:
      'YT: "Perde arkası ve yeni bölümler için abone ol." · IG: "Bir sonraki perde arkasında hangi karakteri gösterelim? Yoruma yaz."',
    draft: {
      platform: 'instagram_reels',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      pillar: 'Kamera Arkası',
      status: 'taslak',
      title: 'Kral Rıfkı Sahnesini Nasıl Yaptık? 40 Saniyede Perde Arkası',
      campaign_slug: 'bts_kral_rifki_yapim',
      hook: "Beşiktaş Mantar Savaşları'ndaki Kral Rıfkı sahnesini yapay zekâya tek tuşla yaptırmadık — işte gerçek zaman çizelgemiz.",
      visual_brief:
        '9:16 kamera + monitör çekimi (kurucu yüzü + ekranda gerçek kod/zaman çizelgesi/ses miksajı). Ekran detayları gösterilirken [ALTYAZI GİZLE]. YPP yapım kanıt klasörüne de ham kareler eklenir.',
      script:
        "[0-2 sn] Beşiktaş Mantar Savaşları'ndaki Kral Rıfkı sahnesini tek tuşla yaptırmadık — işte perde arkası.\n[2-16 sn] Önce piksel sahne katmanlarını ve kamera geçiş eğrilerini zaman çizelgesinde tek tek kuruyoruz.\n[16-30 sn] Sonra ses efektlerini, replik ritmini ve sahne geçişlerini kare kare kontrol ediyoruz ki izlerken hiç takılmasın.\n[30-42 sn] 4 arkadaş ve Raisa Hoca'nın hikâyesi hem dizide hem ücretsiz oyunumuzda devam ediyor. [YT CTA] Yeni bölümler için abone ol. [IG CTA] Sıradaki perde arkası hangi karakter olsun?",
      caption:
        "Beşiktaş Mantar Savaşları'ndaki sahnelerin arkasında gerçek bir kurgu, ses tasarımı ve kare kare sahne zamanlaması var. Bugün Kral Rıfkı sahnesinin 40 saniyelik yapım sürecini gösteriyoruz.\n\nDiziyi izlerken aynı dünyayı https://pinsetmantar.com/game adresinde ücretsiz oynayabilirsin.",
      hashtags: '#pinsetmantar #kameraarkasi #besiktasmantarsavaslari #indieoyun #pikseloyun',
      platform_overrides: {
        has_real_human: true,
        content_format: 'hybrid_gameplay',
        ai_disclosure: false,
        youtube_privacy: 'public',
        youtube_title: 'Kral Rıfkı Sahnesini Nasıl Yaptık? 40 Saniyede Perde Arkası #Shorts',
        youtube_tags: ['kamera arkası', 'beşiktaş mantar savaşları', 'piksel animasyon', 'pinset mantar', 'indie oyun', 'Shorts']
      }
    }
  },
  {
    id: 'mantar-yikanir-mi-test',
    category: 'science',
    categoryLabel: 'Mantar Bilimi (%45)',
    formatBadge: 'Canlı Mutfak Testi · 9:16',
    duration: '35 sn',
    who: 'Sude / Doğaç',
    title: 'İstiridye Mantarı Yıkanır mı, Silinir mi? 30 Saniyede Canlı Test',
    hook: 'İstiridye mantarını suyun altına tuttuğunda kaç gram su çektiğini tartıda görünce bir daha yıkamayacaksın.',
    shootTip:
      'Marketten alınan gerçek istiridye mantarını mutfak terazisinde kuru vs su altından geçmiş olarak 30 sn içinde tart; sonucu videonun içinde büyük rakamla göster.',
    ctaTip:
      'YT: "Haftalık gerçek mutfak testleri için abone ol." · IG: "Yıkayanlar mı haklı, silenler mi? Yorumda tarafını seç!"',
    draft: {
      platform: 'instagram_reels',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      pillar: 'Mantar Bilimi',
      status: 'taslak',
      title: 'İstiridye Mantarı Yıkanır mı, Silinir mi? 30 Saniyede Canlı Test',
      campaign_slug: 'gercek_mantar_yikanir_mi_test',
      hook: 'İstiridye mantarını suyun altına tuttuğunda kaç gram su çektiğini tartıda görünce bir daha yıkamayacaksın.',
      visual_brief:
        '9:16 mutfak tezgâhında gerçek kamera çekimi. Marketten alınan istiridye mantarı + dijital mutfak terazisi + nemli bez. Terazi ekranına yakın çekimde [ALTYAZI GİZLE].',
      script:
        "[0-2 sn] İstiridye mantarını suyun altına tuttuğunda kaç gram su çektiğini terazide görünce şaşıracaksın.\n[2-14 sn] Marketten aldığımız taze istiridye mantarını önce kuru tartıyoruz; şimdi 15 saniye musluk altında tutuyoruz.\n[14-26 sn] Bak ağırlık hemen arttı — o fazla su tavaya girince mantar kızarmak yerine haşlanır ve lastik gibi olur.\n[26-35 sn] Doğrusu nemli bir kâğıt havluyla silmek ya da çok hızlı durulayıp anında kurutmak. [YT CTA] Abone ol. [IG CTA] Sen yıkıyor musun siliyor musun, yoruma yaz!",
      caption:
        "İstiridye mantarı süngerimsi dokusu nedeniyle musluk altında uzun kaldığında suyu içine çeker; tavada kızarmak yerine kendi suyunu salıp haşlanır. Marketten aldığımız mantarla 30 saniyelik terazi testini yaptık.\n\nSenin mutfakta tercihin hangisi: nemli bezle silmek mi, hızlıca durulamak mı?",
      hashtags: '#pinsetmantar #istiridyemantari #mutfaktesti #mantarbilimi #yemekipucu',
      platform_overrides: {
        has_real_human: true,
        content_format: 'real_human_camera',
        ai_disclosure: false,
        youtube_privacy: 'public',
        youtube_title: 'İstiridye Mantarı Yıkanır mı, Silinir mi? 30 Saniyede Terazi Testi #Shorts',
        youtube_tags: ['istiridye mantarı', 'mantar yıkanır mı', 'mutfak testi', 'pinset mantar', 'mantar bilimi', 'Shorts']
      }
    }
  },
  {
    id: 'besiktas-belgesel-bolum-1',
    category: 'bts',
    categoryLabel: 'Kamera Arkası & Yatay',
    formatBadge: 'Yatay Belgesel · 16:9 (YPP 4.000s)',
    duration: '12–15 dk',
    who: '3 Kurucu + Raisa Hoca',
    title: "Beşiktaş'ta 0'dan Mantar Tesisi Kuruyoruz — Bölüm 1 (Yatay Belgesel)",
    hook: "3 arkadaş 1 yıl eğitim aldık, şimdi sıfırdan Beşiktaş'ta mantar tesisi kurmaya çalışıyoruz — ilk bölümde gerçek yer arayışımız ve tüm planımız var.",
    shootTip:
      '16:9 yatay çekim (YouTube YPP 4.000 saat izlenme motoru). 4 bölüm: (1) Raisa Kalkay ile 1 yıllık eğitim notları, (2) Beşiktaş dükkân gezisi ve elenen yerler, (3) Bu sırada yaptığımız ücretsiz oyun, (4) Sıradaki hedef.',
    ctaTip:
      'YT: "Abone olup bildirimi aç; Bölüm 2\'de yeni mekânları birlikte değerlendiriyoruz." · IG: "Tam bölüm YouTube Pinset Mantar kanalında!"',
    draft: {
      platform: 'youtube_shorts',
      target_platforms: ['youtube_shorts'],
      pillar: 'Gerçek Tesis',
      status: 'taslak',
      title: "Beşiktaş'ta 0'dan Mantar Tesisi Kuruyoruz — Bölüm 1 (Yatay Belgesel)",
      campaign_slug: 'yt_yatay_besiktas_belgesel_b1',
      hook: "3 arkadaş 1 yıl eğitim aldık, şimdi sıfırdan Beşiktaş'ta mantar tesisi kurmaya çalışıyoruz — ilk bölümde gerçek yer arayışımız ve tüm planımız var.",
      visual_brief:
        '16:9 yatay YouTube uzun video (12–15 dk, Blackmagic Camera 2K 25 FPS 1/50 ISO 100 5500K + yaka mikrofonu). Gerçek Beşiktaş sokak/mekân çekimleri + masa başı 3 kurucu sohbeti + canlı oyun ekran kaydı kesiti. Sıfır sahte hasat iddiası.',
      script:
        "[0:00-0:30] Giriş Kancası: 3 arkadaş (Can, Doğaç, Sude) 1 yıllık eğitim sonrası Beşiktaş'ta gerçek tesis arayışına çıktık.\n[0:30-3:30] Bölüm 1 — Raisa Kalkay ile 1 Yıllık Eğitim: Neden plansız başlamadık, en kritik 3 teknik ders.\n[3:30-8:30] Bölüm 2 — Beşiktaş Dükkân Gezisi: Baktığımız yerler, havalandırma/nem/gider kontrolleri ve neden eledik.\n[8:30-11:30] Bölüm 3 — Hikâyemizin Ücretsiz Oyunu: pinsetmantar.com/game nasıl doğdu, 4 arkadaş + Raisa Hoca dünyası.\n[11:30-13:30] Bölüm 4 — Sıradaki Hedef & Topluluk Sorusu: Bölüm 2'de bakacağımız yeni kriterler.",
      caption:
        "3 arkadaş (Can Matik, Doğaç Berk Erenoğlu, Sude Erenoğlu) olarak Yüksek Ziraat Mühendisi Raisa Kalkay ile 1 yıllık mantar yetiştiriciliği eğitimimizi tamamladık. Şimdi Beşiktaş çevresinde kendi tesisimiz için sıfırdan yer arıyoruz.\n\nBu ilk yatay bölümde eğitimden çıkardığımız dersleri, Beşiktaş'ta gezdiğimiz dükkânlarda nelerin elenmesine yol açtığını ve bu süreçte geliştirdiğimiz ücretsiz tarayıcı oyunumuzu (https://pinsetmantar.com/game) tüm şeffaflığıyla anlatıyoruz.\n\nYolculuk günlüğü: https://pinsetmantar.com/gunluk\nInstagram & TikTok: @pinset.mantar",
      hashtags: '#pinsetmantar #besiktas #mantartesisi #belgesel #girisimcilik',
      platform_overrides: {
        has_real_human: true,
        content_format: 'real_human_camera',
        ai_disclosure: false,
        youtube_privacy: 'public',
        youtube_title: "Beşiktaş'ta 0'dan Mantar Tesisi Kuruyoruz — Bölüm 1 (Yer Arayışı & Eğitim)",
        youtube_tags: [
          'pinset mantar',
          'beşiktaş mantar tesisi',
          'istiridye mantarı',
          'raisa kalkay',
          'sıfırdan girişim',
          'mantar yetiştiriciliği',
          'belgesel'
        ]
      }
    }
  }
]

function trtDateDiffDays(laterYmd, earlierYmd) {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(laterYmd || ''))
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(earlierYmd || ''))
  if (!m1 || !m2) return null
  const ms1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]))
  const ms2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]))
  return Math.round((ms1 - ms2) / DAY_MS)
}

function isRealHumanClientPost(post) {
  if (!post || typeof post !== 'object') return false
  const ov = post.platform_overrides && typeof post.platform_overrides === 'object' ? post.platform_overrides : {}
  if (ov.has_real_human === true || ov.content_format === 'real_human_camera' || ov.content_format === 'hybrid_gameplay') {
    return true
  }
  if (ov.has_real_human === false || ov.content_format === 'animation_story') {
    return false
  }
  const slug = String(post.slug || '').trim().toLowerCase()
  const mediaFile = String(post.media_url || '').split('/').pop().split('?')[0].toLowerCase()
  const isKnownAnimated =
    ANIMATED_SLUG_PREFIXES.some((p) => slug.startsWith(p)) ||
    (!slug && ANIMATED_SLUG_PREFIXES.some((p) => mediaFile.startsWith(p)))
  if (isKnownAnimated) return false
  return REAL_HUMAN_PILLAR_RE.test(String(post.pillar || '').trim())
}

function computeClientHumanCoach(posts) {
  const todayTrt = getTodayTrtDateKey()
  const list = Array.isArray(posts) ? posts : []
  let realHumanTodayPublished = 0
  let realHumanTodayScheduled = 0
  let realHumanLast7d = 0
  let latestRealHumanDate = ''
  let automatedTodayCount = 0

  for (const post of list) {
    if (!post || typeof post !== 'object') continue
    const st = String(post.status || '').trim().toLowerCase()
    if (st === 'deleted' || st === 'arsiv') continue
    const pr = post.publish_results && typeof post.publish_results === 'object' ? post.publish_results : {}
    const ov = post.platform_overrides && typeof post.platform_overrides === 'object' ? post.platform_overrides : {}
    const publishedDates = []
    let anyPlatformPub = false
    for (const key of PLATFORM_KEYS) {
      const entry = pr[key]
      const est = String(entry?.status || '').trim().toLowerCase()
      if (entry && (est === 'published' || (!est && Boolean(entry.ok)))) {
        anyPlatformPub = true
        const d = formatTrtDateKey(entry.published_at)
        if (d) publishedDates.push(d)
      }
    }
    const isPub = anyPlatformPub || st === 'yayimlandi'
    const schedDate =
      formatTrtDateKey(ov.scheduled_at) ||
      (/^\d{4}-\d{2}-\d{2}$/.test(String(post.scheduled_date || '').trim())
        ? String(post.scheduled_date).trim()
        : formatTrtDateKey(post.scheduled_date))
    if (isPub && publishedDates.length === 0 && schedDate) {
      publishedDates.push(schedDate)
    }

    const pubToday = publishedDates.includes(todayTrt)
    const pub7d = publishedDates.some((d) => {
      const diff = trtDateDiffDays(todayTrt, d)
      return diff !== null && diff >= 0 && diff <= 6
    })
    const hasSchedSignal =
      st === 'planlandi' ||
      Boolean(ov.scheduled_at) ||
      Object.values(pr).some((e) => String(e?.status || '').toLowerCase() === 'scheduled') ||
      (Boolean(post.scheduled_date) && st !== 'taslak' && st !== 'cekilecek')
    const schedToday = !isPub && schedDate === todayTrt && hasSchedSignal

    if (isRealHumanClientPost(post)) {
      if (pubToday) realHumanTodayPublished++
      if (schedToday) realHumanTodayScheduled++
      if (pub7d) realHumanLast7d++
      for (const d of publishedDates) {
        const diff = trtDateDiffDays(todayTrt, d)
        if (diff !== null && diff >= 0 && (!latestRealHumanDate || d > latestRealHumanDate)) {
          latestRealHumanDate = d
        }
      }
    } else if (pubToday || schedToday) {
      automatedTodayCount++
    }
  }

  const daysSince = latestRealHumanDate ? trtDateDiffDays(todayTrt, latestRealHumanDate) : null
  let status = 'missing'
  let headline = 'Bugün henüz gerçek insan videosu paylaşmadınız!'
  let message =
    "Gerçek kurucularsınız (Can, Doğaç, Sude + Raisa Hoca) — bunu avantaja çevirin. Yalnızca animasyon akışı Temmuz 2026 YouTube & Instagram ban riski taşır; bugün 35–45 sn'lik tek bir kamera karşısı video bile kanalı ve YPP'yi güvenceye alır."

  if (realHumanTodayPublished > 0) {
    status = 'done'
    headline = 'Harika! Bugün gerçek insan videonuz yayında'
    message = `Bugün ${realHumanTodayPublished} gerçek kurucu videosu yayında (son 7 günde toplam ${realHumanLast7d}). Gerçek yüz ve ses paylaşımı kanalın güven skorunu ve Temmuz 2026 YPP kalkanını güçlü tutar.`
  } else if (realHumanTodayScheduled > 0) {
    status = 'scheduled'
    headline = 'Bugün için gerçek insan videonuz planlandı'
    message = `Bugün için ${realHumanTodayScheduled} gerçek insan videosu sırada. Yayınlandığında Temmuz 2026 YouTube & Instagram ban kalkanı günlük olarak tazelenir.`
  }

  return {
    today_trt: todayTrt,
    real_human_today_published: realHumanTodayPublished,
    real_human_today_scheduled: realHumanTodayScheduled,
    real_human_last_7d: realHumanLast7d,
    days_since_real_human: daysSince,
    automated_today_count: automatedTodayCount,
    automated_daily_cap: 1,
    status,
    headline,
    message
  }
}

function getCategoryIcon(category) {
  if (category === 'science') return <ScienceOutlinedIcon fontSize="small" />
  if (category === 'besiktas') return <LocationOnOutlinedIcon fontSize="small" />
  if (category === 'hybrid') return <SportsEsportsOutlinedIcon fontSize="small" />
  return <MovieCreationOutlinedIcon fontSize="small" />
}

export default function HumanContentCoachCard({ humanCoach, socialPosts = [], onOpenDraft }) {
  const coach = useMemo(
    () => (humanCoach && typeof humanCoach === 'object' ? humanCoach : computeClientHumanCoach(socialPosts)),
    [humanCoach, socialPosts]
  )

  const [category, setCategory] = useState('all')
  const [userExpandedOverride, setUserExpandedOverride] = useState(null)

  const suggestionsOpen = userExpandedOverride !== null ? userExpandedOverride : coach.status !== 'done'

  const filteredSuggestions = useMemo(() => {
    if (category === 'all') return VIDEO_SUGGESTIONS
    return VIDEO_SUGGESTIONS.filter((item) => item.category === category)
  }, [category])

  const statusMeta = useMemo(() => {
    if (coach.status === 'done') {
      return {
        accentColor: 'success.main',
        chipColor: 'success',
        chipLabel: 'Bugün Tamam',
        icon: <VerifiedUserOutlinedIcon color="success" />
      }
    }
    if (coach.status === 'scheduled') {
      return {
        accentColor: 'info.main',
        chipColor: 'info',
        chipLabel: 'Bugün Planlı',
        icon: <RecordVoiceOverOutlinedIcon color="info" />
      }
    }
    return {
      accentColor: 'warning.main',
      chipColor: 'warning',
      chipLabel: 'Bugün Eksik',
      icon: <WarningAmberIcon color="warning" />
    }
  }, [coach.status])

  const daysSinceLabel = useMemo(() => {
    if (coach.days_since_real_human === 0) return 'Son gerçek video: Bugün'
    if (Number.isFinite(coach.days_since_real_human)) {
      return `Son gerçek video: ${coach.days_since_real_human} gün önce`
    }
    return 'Son gerçek video: Henüz kayıt yok'
  }, [coach.days_since_real_human])

  const automatedCount = Number(coach.automated_today_count || 0)
  const automatedCap = Number(coach.automated_daily_cap || 1)
  const capExceeded = automatedCount > automatedCap

  const handleCreateBlankRealVideo = () => {
    if (!onOpenDraft) return
    onOpenDraft({
      title: '',
      platform: 'instagram_reels',
      target_platforms: ['instagram_reels', 'youtube_shorts'],
      pillar: 'Gerçek Tesis',
      status: 'taslak',
      scheduled_date: getTodayTrtDateKey(),
      platform_overrides: {
        has_real_human: true,
        content_format: 'real_human_camera',
        ai_disclosure: false,
        youtube_privacy: 'public'
      }
    })
  }

  const handleOpenSuggestionDraft = (suggestion) => {
    if (!onOpenDraft || !suggestion?.draft) return
    const todayTrt = getTodayTrtDateKey()
    onOpenDraft({
      ...suggestion.draft,
      scheduled_date: todayTrt,
      platform_overrides: {
        ...(suggestion.draft.platform_overrides || {}),
        has_real_human: true
      }
    })
  }

  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 2, sm: 2.5 },
        borderRadius: 3,
        borderLeft: '4px solid',
        borderLeftColor: statusMeta.accentColor,
        bgcolor: 'background.paper'
      }}
    >
      <Stack spacing={2}>
        {/* 1. Live Daily Coach Banner */}
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.75}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' } }}
        >
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start', minWidth: 0, flex: 1 }}>
            <Box
              sx={{
                mt: 0.25,
                width: 40,
                height: 40,
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.default',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              {statusMeta.icon}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="overline" color="primary" sx={{ fontWeight: 800, display: 'block', lineHeight: 1.2 }}>
                Günlük Gerçek Kurucu Koçu · {coach.today_trt || getTodayTrtDateKey()} TRT
              </Typography>
              <Typography variant="h6" sx={{ mt: 0.25 }}>
                {coach.headline}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 820 }}>
                {coach.message}
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', flexShrink: 0 }}>
            <Button
              variant="contained"
              color={coach.status === 'missing' ? 'primary' : 'secondary'}
              startIcon={<VideoCallOutlinedIcon />}
              onClick={handleCreateBlankRealVideo}
            >
              Hemen Gerçek Video Oluştur
            </Button>
            <Button
              size="small"
              variant="outlined"
              endIcon={suggestionsOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              onClick={() => setUserExpandedOverride(!suggestionsOpen)}
            >
              {suggestionsOpen ? 'Önerileri Gizle' : `Önerileri Göster (${VIDEO_SUGGESTIONS.length})`}
            </Button>
          </Stack>
        </Stack>

        {/* Status & Telemetry Chips */}
        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <Chip
            size="small"
            color={statusMeta.chipColor}
            icon={<VideocamOutlinedIcon fontSize="small" />}
            label={statusMeta.chipLabel}
          />
          <Chip
            size="small"
            variant="outlined"
            color="primary"
            icon={<GroupsOutlinedIcon fontSize="small" />}
            label={`Son 7 gün: ${Number(coach.real_human_last_7d || 0)} gerçek video`}
          />
          <Chip
            size="small"
            variant="outlined"
            icon={<ScheduleOutlinedIcon fontSize="small" />}
            label={daysSinceLabel}
          />
          <Chip
            size="small"
            variant={capExceeded ? 'filled' : 'outlined'}
            color={capExceeded ? 'error' : 'success'}
            icon={<ShieldOutlinedIcon fontSize="small" />}
            label={`Bugün animasyon/AI: ${automatedCount} / ${automatedCap} maks.`}
          />
        </Stack>

        {/* 2. Filterable Daily Suggestions Grid */}
        {suggestionsOpen && (
          <>
            <Divider />
            <Stack spacing={1.5}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap' }}
              >
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 750 }}>
                    Bugün Hemen Çekilebilecek Video Önerileri
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Gerçek kurucu avantajı: market mantarı testleri, Beşiktaş dükkân arayışı, 1 yıllık Raisa Hoca eğitimi ve ücretsiz oyun split-screen.
                  </Typography>
                </Box>
                <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {CATEGORY_FILTERS.map((f) => {
                    const count =
                      f.key === 'all'
                        ? VIDEO_SUGGESTIONS.length
                        : VIDEO_SUGGESTIONS.filter((s) => s.category === f.key).length
                    const selected = category === f.key
                    return (
                      <Chip
                        key={f.key}
                        size="small"
                        clickable
                        color={selected ? 'primary' : 'default'}
                        variant={selected ? 'filled' : 'outlined'}
                        label={`${f.label} (${count})`}
                        onClick={() => setCategory(f.key)}
                      />
                    )
                  })}
                </Stack>
              </Stack>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    md: 'repeat(2, minmax(0, 1fr))'
                  },
                  gap: 1.5
                }}
              >
                {filteredSuggestions.map((item) => (
                  <Paper
                    key={item.id}
                    variant="outlined"
                    sx={{
                      p: 1.75,
                      borderRadius: 2.5,
                      bgcolor: 'background.default',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 1.25
                    }}
                  >
                    <Stack spacing={1}>
                      <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                        <Chip
                          size="small"
                          color="primary"
                          variant="outlined"
                          icon={getCategoryIcon(item.category)}
                          label={item.categoryLabel}
                        />
                        <Chip size="small" variant="outlined" label={item.duration} />
                        <Chip size="small" variant="outlined" color="secondary" label={item.who} />
                      </Stack>

                      <Typography variant="subtitle2" sx={{ fontWeight: 750, lineHeight: 1.35 }}>
                        {item.title}
                      </Typography>

                      <Box
                        sx={{
                          p: 1,
                          borderRadius: 1.5,
                          borderLeft: '3px solid',
                          borderLeftColor: 'primary.main',
                          bgcolor: 'background.paper'
                        }}
                      >
                        <Typography variant="caption" color="primary" sx={{ fontWeight: 800, display: 'block' }}>
                          0–2 sn Kanca ({item.formatBadge})
                        </Typography>
                        <Typography variant="body2" sx={{ mt: 0.25 }}>
                          &ldquo;{item.hook}&rdquo;
                        </Typography>
                      </Box>

                      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.45 }}>
                        <strong>Çekim Notu:</strong> {item.shootTip}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.45 }}>
                        <strong>Platform CTA (YT ≠ IG):</strong> {item.ctaTip}
                      </Typography>
                    </Stack>

                    <Stack direction="row" sx={{ justifyContent: 'flex-end', pt: 0.5 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        color="primary"
                        startIcon={<EditNoteOutlinedIcon fontSize="small" />}
                        onClick={() => handleOpenSuggestionDraft(item)}
                      >
                        Bu Öneriyle Taslak Aç
                      </Button>
                    </Stack>
                  </Paper>
                ))}
              </Box>
            </Stack>
          </>
        )}

        {/* 3. Compact Collapsible Shooting & July 2026 Ban Shield Quick Card */}
        <Accordion variant="outlined" disableGutters sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
              <ShieldOutlinedIcon fontSize="small" color="primary" />
              <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                Çekim &amp; Temmuz 2026 Ban Kalkanı Hızlı Kartı
              </Typography>
              <Chip size="small" variant="outlined" label="Blackmagic · 4 Kalkan · Altyazı & CTA" />
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
                gap: 1.5
              }}
            >
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'background.default' }}>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 0.75 }}>
                  <TuneOutlinedIcon fontSize="small" color="primary" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                    Blackmagic Camera Ayarları
                  </Typography>
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.55 }}>
                  2K · H.265 · 100 Mbps · 25 FPS · 1/50 Shutter · ISO 100 · 5500K WB · Manuel Odak · Yaka Mikrofonu.
                </Typography>
              </Paper>

              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'background.default' }}>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 0.75 }}>
                  <VerifiedUserOutlinedIcon fontSize="small" color="success" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                    4 Ban Kalkanı (Temmuz 2026)
                  </Typography>
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.55 }}>
                  1) Gerçek kurucu yüzü ve sesi · 2) Hareketsiz AI slayt yok (gerçek hareket + manuel kurgu) · 3) Tek konsept devamlılığı · 4) YouTube AI etiketi + yapım kanıt klasörü.
                </Typography>
              </Paper>

              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, bgcolor: 'background.default' }}>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 0.75 }}>
                  <SubtitlesOutlinedIcon fontSize="small" color="secondary" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 750 }}>
                    Altyazı &amp; CTA Kuralları
                  </Typography>
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.55 }}>
                  Tek satır 3–4 kelime (ekran ortası), belge/not anında [ALTYAZI GİZLE], cevabı mutlaka video içinde ver, YT ve IG için ayrı CTA kullan.
                </Typography>
              </Paper>
            </Box>
          </AccordionDetails>
        </Accordion>
      </Stack>
    </Paper>
  )
}
