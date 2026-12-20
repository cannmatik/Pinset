# Product Marketing Context — Pinset Mantar & PİNSET

**Document version:** v1.3
**Last updated:** 2026-12-20

> **Single Source of Truth Rules:** Read alongside [AGENTS.md](../AGENTS.md), [GEMINI.md](../GEMINI.md), [docs/KARAKTER_PROFIL_VE_SES_REHBERI.md](../docs/KARAKTER_PROFIL_VE_SES_REHBERI.md), [docs/SOSYAL_LOGO_REHBERI.md](../docs/SOSYAL_LOGO_REHBERI.md), and [docs/DURUM.md](../docs/DURUM.md). Zero secrets, API keys, or invented production claims live in this file.

## Product Overview
**One-liner:** Three friends documenting their real zero-to-facility oyster mushroom journey in Beşiktaş — paired with a free 2.5D pixel-art cozy tycoon game (`PİNSET — Mushroom Empire`) playable instantly in browser.

**What it does:**
1. **Real-world project (`Pinset Mantar`):** Founded by **Can Matik**, **Doğaç Berk Erenoğlu**, and **Sude Erenoğlu**. All three completed a **1-year mushroom cultivation training** with agricultural engineer (Yüksek Ziraat Mühendisi) **Raisa Kalkay** and are currently **searching for a real facility location in Beşiktaş, Istanbul**. There is **no real balcony harvest, no real mycelium trial batch, and no real commercial production yet** — real-side content covers training, planning, and facility scouting honestly.
2. **Game (`PİNSET — Mushroom Empire`):** A 2.5D isometric pixel-art mushroom workshop & Beşiktaş neighborhood trade game built in Godot 4.8 for Web (`https://pinsetmantar.com/game/`), Mobile (iOS/Android planned/responsive web), and Steam (future). Inside the game, **4 friends** (**Can**, **Doğa Arda**, **Doğaç**, **Sude**) plus mentor **Raisa Hoca** grow oyster mushrooms, balance rooms, handle Beşiktaş trade crises, and compete against Fulya Hal wholesaler **Kral Rıfkı**.

**Product category:** Cozy tycoon / neighborhood business simulation browser game (and real-world build-in-public artisan mushroom workshop journal).
**Product type:** Free-to-play web/cross-platform indie game + real-world founder brand/content journal.
**Business model:** **Locked founder pivot (2026-12-20):** The game (`pinsetmantar.com/game/`) stays **`100%` free with zero monetization, zero paywall, and zero in-game coupons** — it serves as the long-term brand & ad network for the future real Beşiktaş facility. Near-term Phase 1 revenue comes from **Instagram & YouTube mini-series + channel content** (natural 5–8s sponsorships + `8–15 min` horizontal YouTube season compilations/BTS for `4,000` YPP hours and higher RPM). Real-world mushroom facility is pre-launch (location scouting stage, no product sales yet).

## Target Audience
**Primary audience (Game & Social):**
- Turkish-speaking players aged **18–45** who enjoy cozy tycoon/management games (Stardew Valley, Dave the Diver, Good Pizza Great Pizza), indie pixel art, Istanbul/Beşiktaş neighborhood flavor, and fast episodic micro-drama Reels/Shorts.
- Curious aspiring growers and local food lovers following transparent "building from zero" founder stories.

**Secondary audience (Future Real Facility):**
- Beşiktaş/Akaretler/Köyiçi neighborhood restaurants, chefs, and local buyers interested in fresh gourmet oyster mushrooms once the real facility opens (not actively sold yet).

**Primary use case:** Watch a gripping 30–45s micro-drama or mushroom myth-busting Reel/Short -> tap through to play `PİNSET` free right in the browser with no download friction -> share/follow the journey on `@pinset.mantar`.

**Jobs to be done:**
- Escape into a warm, witty, locally grounded Turkish cozy management game on phone or desktop.
- Follow an honest, non-corporate team building a real mushroom workshop from training to opening day.
- Learn practical mushroom-growing basics (mycelium, compost, incubation, fruiting) without intimidating lab jargon.

## Brand Identity Split (`Company != Game != Social`)
Keep these three approved identities strictly separated:

| Layer | Where Used | Approved Assets |
|---|---|---|
| **Corporate (`Pinset Mantar`)** | Website header (`pinsetmantar.com`), B2B, invoices, shipping boxes | `brand/01-kurumsal-logo/pinset-kurumsal-logo-{koyu,acik,beyaz,siyah}.{svg,png,webp}`, `site/logo-koyu.svg`, `site/logo-acik.svg`, OG `site/pinset-mantar-paylasim.png?v=4` |
| **Social (`@pinset.mantar`)** | IG, TikTok, YouTube profile avatar, banners, watermarks | **`Aday 02 — Balkon Tabela`**: `brand/02-sosyal-medya-logo/pinset-sosyal-rozet.{svg,png,webp}` & `pinset-sosyal-profil-1024.png` |
| **Game (`PİNSET — Mushroom Empire`)** | `/game/` OG card, game UI, Shorts/Reels end cards, ads | `brand/03-oyun-logo/pinset-oyun-salkim-logo.{svg,png,webp}`, `pinset-oyun-ikon.{svg,png,webp}`, `pinset-oyun-reklam-kapak-9x16.{svg,png,webp}` |

**Cast lock:** Do **not** invent new characters or new faces. Approved pixel cast variants live in `brand/04-karakter-varyantlari/` (6 characters × 4 poses = 24 PNGs + 6 sheets).

## Official Channels & Analytics
- **Website:** `https://pinsetmantar.com/`
- **Playable Web Game:** `https://pinsetmantar.com/game/` (heavy WASM/PCK/media served from Cloudflare R2 `https://cdn.pinsetmantar.com`; never use `*.r2.dev` in production)
- **Founding Journal:** `https://pinsetmantar.com/gunluk/`
- **Social Studio Admin:** `https://pinsetmantar.com/admin/#social` (MUI v9 + React 19 + Vite 8)
- **Instagram:** `@pinset.mantar` (`https://www.instagram.com/pinset.mantar/`)
- **TikTok:** `@pinset.mantar` (`https://www.tiktok.com/@pinset.mantar`) — *note: direct API publishing currently blocked on TikTok `non_sandbox_target` review + domain verification.*
- **YouTube:** `Pinset Mantar` (`https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg`)
- **GA4 / Firebase Analytics:** `G-0SJPHFD1Z8` (`pinset-mushroom-empire` Firebase project; attribution preserved via `pinset.attribution.v1` + `netlify/functions/pinset-open.mjs`)
- **Meta Ad Account:** `act_1505473848188480` (Graph API `v23.0`; **`PAUSED`, `ACTIVE=0`** since `2026-12-20 17:27 TRT` with founder approval — `$3.75` spent / `$0.34` remaining; **read-only audits only without explicit user approval**)

## Truthfulness Guardrails (Critical — Real World vs. Game)
- **Real founders (3 friends):** Can Matik, Doğaç Berk Erenoğlu, Sude Erenoğlu. Completed **1-year training** with Yüksek Ziraat Mühendisi **Raisa Kalkay**. Currently **scouting for a facility in Beşiktaş**.
- **STRICT BAN on fake production claims:** Never write or imply "we grew mushrooms on our balcony," "our first real harvest," "our real humidity mistake," "fresh crates from our real workshop," or "order fresh mushrooms from us today." On the real-world side, talk ONLY about training, planning, and facility scouting.
- **Game cast rule (`4 friends` override):** **Doğa Arda** is NOT part of the real mushroom business; he is Can's close friend inside the game. In **all game content and game videos** (`AD*`, `NS*`, `REK*`, Season 1 micro-drama), **always say "4 arkadaş" (Can, Doğa, Doğaç, Sude) + mentor Raisa Hoca**. **Never** display `"3 arkadaş"` or `"OYUNDA DOĞA"` separation labels inside game videos.

## Problems & Pain Points
- **For gamers:** Most mobile/browser tycoon games feel generic, ad-stuffed, or disconnected from local Turkish culture and real craft.
- **For aspiring growers & viewers:** Real mushroom content is either dry academic jargon or overly polished corporate marketing that hides the messy early journey.
- **Emotional tension:** Can a small friend group compete honestly with entrenched wholesalers (`Kral Rıfkı` in-game) and build something real from scratch in Beşiktaş?

## Competitive Landscape
- **Direct (Game):** Stardew Valley / Good Pizza Great Pizza / Dave the Diver (global cozy indie benchmarks; none carry Turkish Beşiktaş humor or instant-play Turkish mushroom-craft fantasy).
- **Secondary (Social Content):** Generic Turkish gaming ads and faceless AI slop Reels (fall short on authentic character continuity, micro-drama pacing, and cozy pixel-art identity).
- **Indirect (Real-world):** Large wholesale suppliers / industrial mushroom farms (lack transparent neighborhood story and chef-direct freshness focus once Pinset opens).

## Differentiation
- **Authentic dual narrative:** Real zero-to-facility founding journal paired with an immediately playable, character-driven pixel game.
- **Local cultural warmth:** Beşiktaş streets, Akaretler chefs, Köyiçi tea/spice flavor, Fulya Hal rivalry (`Kral Rıfkı`), and warm Turkish humor.
- **Plain-language craft:** Deep background simulation translated into relatable Turkish mushroom-growing concepts (`misel`, `kompost`, `kuluçka`, `şoklama`, `pinleme`, `hasat`) with zero intimidating lab jargon on main surfaces.
- **Instant zero-download play:** Opens right inside mobile/desktop browsers from Reels/Shorts links while preserving UTM attribution.

## Objections & Anti-Personas
| Objection | Truthful Response |
|---|---|
| "Wait, are you actually selling mushrooms right now?" | No — the 3 founders finished their 1-year training with Raisa Kalkay and are currently scouting a Beşiktaş facility location. Meanwhile you can play the pixel game free at `pinsetmantar.com/game/`. |
| "Do I need to download a big app?" | No — `PİNSET` opens directly in your phone or desktop browser, free to play. |
| "Is this a big corporate brand pretending to be indie?" | No — zero corporate veneer, just three real friends documenting every step honestly (plus Doğa Arda completing the 4-friend crew in the game). |

**Anti-persona:** People looking for guaranteed get-rich-quick farming ROI promises, instant wholesale mushroom delivery today, or hyper-technical academic telemetry dashboards.

## Customer Language & Brand Voice
**Voice tone:** *"3 arkadaş sıfırdan başlıyoruz — kurumsal bir işletme değil, gerçek yolculuğumuz."* (Warm, honest, self-deprecating, neighborhood-friendly, curious, playful — never corporate, never pushy.)

| Attribute | Means | Doesn't mean | Example Line |
|---|---|---|---|
| **Honest & Grounded** | Admit what stage we are actually in | Fake harvest claims or hype | "Eğitimi tamamladık, şimdi Beşiktaş'ta kendi tesisimiz için yer bakıyoruz." |
| **Warm Neighborhood Wit** | Friendly Turkish humor rooted in Beşiktaş | Corporate slogans or shouty sales talk | "Akaretler'deki şefler taze kasayı görünce hemen ayırtıyor." *(game story)* |
| **Plainspoken Craft** | Natural grower words (`misel`, `kompost`, `kuluçka`, `pinleme`, `hasat`) | Raw telemetry (`%BE`, `CO2 ppm`, `%RH`, `VPD`, `15 PSI`, `WASM`) | "Oda bunaldı, biraz taze hava lazım." |
| **Visual First** | Clean pixel art & legible Turkish pixel fonts | OS emojis or generic app templates | "Ek -> Fısfısla -> Hasat Et." |

**Never use:**
- OS emojis in game UI, web copy, or structured brand copy.
- Raw engineering jargon in player-facing copy (`WASM`, `60 FPS`, `%BE`, `CO2 ppm`, `%RH`, `VPD`, `kWh`, `15 PSI`, `harç` in substrate contexts — use `kompost`).
- Visible `"Godot"` text on `web/pinset_shell.html`.
- `"3 arkadaş"` or `"OYUNDA DOĞA"` labels inside game videos.
- AI copy tells ("X değil, Y", negation stacks, generic "Stop scrolling" / "Get started today" slop).
- Fabricated stats, fake testimonials, or unverified real-world yield numbers.

## Proof Points (Strictly Verified Only)
- **Training completed:** 1-year mushroom cultivation training with Yüksek Ziraat Mühendisi Raisa Kalkay (Can, Doğaç, Sude).
- **Playable product & site live:** `PİNSET — Mushroom Empire` (`v1.5.3+`) live on `https://pinsetmantar.com/game/` with Cloudflare R2 CDN (`https://cdn.pinsetmantar.com`) and Firebase cloud save; latest verified site deploy is **Wave 11 `6b27e9ba6c8c0d73a09977b8`** (`78` files, `15/15` functions, `-910 KB` WebP logos, LCP preload, skip-link, ARIA `role="tab"`, JSON-LD, Season 1 live showcase; Wave 12 anti-ban cadence deploy follows).
- **Social parity & Season 1 anti-ban cadence live:** **7/7 IG Reels <-> YT Shorts live parity** verified as of 2026-12-20 (`@pinset.mantar` / `@PinsetMantar`), `S01E00` Story, `S01E01` Reel (`DhLEk2mACxA`), and `REK02 v2` Reel (`DhLEyxABJO-`) live full-bleed (`?v=2`) on IG, with remaining Season 1 queued on the **Wave 12 Anti-Ban `MAX 1/day` per-platform cadence** (`21–27 Ara` TRT, `48h` IG cool-down, `<= 18h` YT pre-schedule window).
- **Game depth:** 6 Beşiktaş zones, 30 main steps, 35 neighborhood shopkeepers, Raisa Hoca mentoring, Kral Rıfkı rivalry.

## Goals
**Primary goal:** Grow organic + efficient paid traffic from Turkish Reels/Shorts audiences into real playable browser sessions on `https://pinsetmantar.com/game/` (measured by GA4 `G-0SJPHFD1Z8`, `pinset.attribution.v1`, and `pinset-open` counts) while building authentic trust ahead of the real Beşiktaş facility opening.
**Primary conversion action:** Landing-page view & game start (`Oyunu Ücretsiz Oyna` -> `/game/?utm_source=...`).
**Secondary conversion action:** Follow `@pinset.mantar` on Instagram, TikTok, or YouTube and read `/gunluk/`.

## Paid Ads
**Account:** Meta Ads `act_1505473848188480` (USD, `account_status: 1`, Graph API `v23.0`).
**Campaign status (2026-12-20 17:27 TRT snapshot):** **`PAUSED` (`ACTIVE=0`)** — campaign `PINSET_Trafik_Oyun_TR_2026-12` (`120252559679610189`, `OUTCOME_TRAFFIC`, `PAUSED`), ad set `TR_18-45_Broad_IG_Reels_Oyun` (prior `$5.00/day` test baseline, TR 18–45, pixel-free LPV, 100% Instagram), `3` ads (`NS05`, `NS03`, `REK02`), and `2` old boosts were paused with founder approval (`$3.75` total spend / `$0.34` remaining balance; spend halted, data preserved; Season 1 runs purely organically).
**Target CPA / ROAS:** Not yet set (`MISSING` — calibrate in Phase 2 once the real Beşiktaş facility opens and Meta Pixel/CAPI e-commerce events are live; Phase 1 game intentionally runs at `ROAS = 0` as the free brand & ad network).
**Hard floor:** Keep `PAUSED` (`ACTIVE=0`) during Season 1 organic validation; flag immediately if any resumed campaign exceeds authorized spend or CPC `>= 2.00 TL` vs. `0.50–0.90 TL` UGC benchmarks.
**Monthly budget & daily variance:** Currently **`$0/day` (`PAUSED`)**; prior test baseline was `$5.00/day` (~`$150/month`).
**Conversions that count:**
| Action | Means | Value | Feeds bidding? |
|---|---|---|---|
| Landing Page View (LPV) | Visitor loads `/game/` inside IG in-app browser or mobile browser | Proxy traffic quality (`MISSING` monetary value) | Yes (when traffic campaign active) |
| Game Open (`pinset-open` / GA4) | Real game boot counted with `source`/`campaign` | Primary activation signal | Not yet fed via CAPI (`MISSING`) |

**Known tracking weaknesses:**
- Meta campaign (currently `PAUSED`) optimized on pixel-free LPV (no CAPI game-start or Phase 2 purchase event yet).
- Meta Graph API backend is live on **`v23.0`** (sunsets **2027-10-08**; unified Story `views` & auto-sync live since Wave 9).
- Direct TikTok publishing is blocked by `non_sandbox_target` review + domain verification.
- Production Netlify env vars for `pinset_meta_admin_api_key` / `pinset_meta_admin_api_id` must stay synced with local `.env` (never committed or printed) for live `instagram_manage_insights` & `pinset-ads` fallback.

**Agent may:** read, compare, audit, flag anomalies, draft copy/creative concepts, and recommend experiments (**read-only default**).
**Agent may not (without explicit user approval):** change Meta budgets or bids, pause/resume/launch live campaigns or ads, edit tracking/env vars, or auto-publish posts/ads.

## Learnings
*Decisions and verified lessons. Newest first.*

| Date | Learning | Evidence | Applies to | Status |
|---|---|---|---|---|
| 2026-12-20 | Enforce the **July 2026 YouTube YPP & Instagram AI Ban Shield (`w0hwkDhw1lo`)**: strictly **`MAX 1/day` per platform** for vertical content without a real human face on camera (prevents IG account termination as seen in `Zamanın Yıldızları`), eliminate static-AI-image + TTS templates (`%99` YPP demonetization cause), keep **YouTube AI disclosure label ON**, and archive a **`yapım kanıt klasörü`** (royalty-free music licenses + Godot/HyperFrames edit screenshots). | Updated `@spunkram` (`w0hwkDhw1lo`) & `@PinsetMantar` channel audit reports (`docs/ICERIK_REKLAM_VE_GELIR_STRATEJISI.md` v1.2) | `social`, `ad-creative`, `reels-script`, `youtube-shorts` | active |
| 2026-12-20 | Always use unified `views` for Instagram Reels/Posts and capture Story Insights within 24 hours; never mix `views` with legacy `impressions`/`plays`. | Verified Meta Graph API `v23.0` migration (`docs/GITHUB_TREND_VE_KUTUPHANE_ARASTIRMASI.md`, Wave 9 live auto-sync); `v23.0` sunsets `2027-10-08` | `ads`, `social`, `marketing-loops` | active |
| 2026-12-20 | Always test `pinsetmantar.com/game/` inside Instagram's in-app browser and preserve `pinset.attribution.v1` UTM parameters across handoffs. | In-app browser constraints + `web/loader.js` attribution contract | `ads`, `ad-creative`, `social` | active |
| 2026-12-20 | Keep corporate (`/`) and game (`/game/`) OG images, favicons, and copy strictly separated so WhatsApp/social previews never mix identities. | `v4` OG split live & verified 6/6 HTTP 200 (`docs/DURUM.md`) | `social`, `site/`, `brand/` | active |
| 2026-12-20 | Never use `*.r2.dev` URLs in production — Turkish ISPs block them; serve all game/social media via `https://cdn.pinsetmantar.com`. | Live R2 custom-domain architecture (`AGENTS.md`, `docs/DURUM.md`) | All web/social media | active |
| 2026-12-20 | Use "4 arkadaş" (Can, Doğa, Doğaç, Sude) + Raisa Hoca inside all game videos; keep real-world "3 founders + no harvest yet" framing strictly truthful on corporate/journal surfaces. | Locked founder policy (`GEMINI.md`, `docs/KARAKTER_PROFIL_VE_SES_REHBERI.md`) | All content & ads | active |

## Post-Season-1 Content, Ad Funnel & Monetization Guardrails
Full handbook: [docs/ICERIK_REKLAM_VE_GELIR_STRATEJISI.md](../docs/ICERIK_REKLAM_VE_GELIR_STRATEJISI.md).

- **Season 1 completion & Wave 12 Anti-Ban cadence (`20–27 Ara` TRT, `MAX 1/day` per platform):** Season 1 (`S01E00–S01E06`, full-bleed `?v=2`) is **not** deleted — it completes its organic run (Meta Ads `PAUSED`, `ACTIVE=0`) under strict anti-ban pacing (`<= 18h` YT pre-schedule window): `20 Ara` live on IG (`S01E00` Story, `S01E01` Reel `DhLEk2mACxA`, `REK02 v2` Reel `DhLEyxABJO-`), **`21 Ara 10:00 TRT`** `S01E00` YT retry (`1` YT, `0` IG — `48h` IG cool-down), **`22 Ara 10:00 TRT`** `S01E01` YT retry (`1` YT, `0` IG), and **`23–27 Ara 19:30 TRT`** `S01E02–S01E06` Final (`1/day` IG + `1/day` YT). Season 2 animation is strictly gated by Season 1 retention & like-rate data. Wave 6–11 already resolved the black bottom bar, Muhittin `[PHONE]` bandpass filter, locked 9-voice `gemini-3.8-flash-tts`, Graph API `v23.0` + Story `views` auto-sync, one-click `Yeniden Dene`, `deferred_quota` lock, live IG dedupe, YT `uploadLimitExceeded` 4-hour cooldown, and Wave 11 site WebP/LCP/ARIA/JSON-LD (`6b27e9ba6c8c0d73a09977b8`).
- **July 2026 YouTube YPP & Instagram AI Ban Shield (`w0hwkDhw1lo`):** `99%` of YPP demonetizations stem from static AI slides + TTS voiceover or repetitive template loops (even `2.3M` & `4.1M` view channels were demonetized), and posting `2–3+` faceless automated Reels/day triggers permanent Instagram account termination (`Zamanın Yıldızları` case — direct risk to `@pinset.mantar`). Pinset enforces **4 Mandatory Ban Shields**: (1) real human face/voice/touch + real founder identity in *About*, (2) real motion & manual editing intervention (no static AI slides), (3) single consistent concept/series continuity, and (4) **YouTube AI disclosure label ON** + **`yapım kanıt klasörü`** (royalty-free music licenses, Godot/HyperFrames edit screenshots & project files). Guard against the **`$0.15/s` AI cost trap** (`$1,800` / 200 min -> `24,000` views; cap hybrid B-roll at `8–16 USD/video`) and verify every release against the **8-item Quality & Ban Checklist**.
- **3-pillar Post-Season-1 mix (YPP real-camera & gameplay rule):** To eliminate YouTube YPP repetitive/templated-content rejection risk and move beyond static PNG slides, all Post-Season-1 content follows: **`45%`** real-camera practical mushroom science (real **market-bought** oyster mushrooms + real founders / Raisa Hoca; **zero fake balcony mycelium or harvest claims**), **`30%`** horizontal Beşiktaş documentary (`12–20 min`, real facility scouting & transparent costs, `Blackmagic Camera` `2K 25 FPS 1/50 ISO 100 5500K` + Dark Mode thumbnails) + daily clips, and **`25%`** real live `pinsetmantar.com/game/` gameplay / split-screen (keeping the `4 arkadaş` override in game videos).
- **Mandatory production & platform rules:** `-8 dB` SFX/ambience + `-6 dB` vocal Hard Limiter + `-16.5..-20 dB` embedded mood music (never add music inside IG/TikTok post-export or ads are blocked), `check-tts-qa.mjs` (`gemini-transcribe-1`) + ear check for synthetic lines, single-line `3–4` word captions (`25–30` chars) with `[ALTYAZI GİZLE]` on readable cards, answer-inside-video (no unrewarded cliffhangers), platform-native CTA (`YT != IG`), and **strictly `MAX 1/day` per platform for non-human-face vertical content** (on-camera real human shoots have no `1/day` automation cap).
- **`ROAS = 0` & 4-layer Meta funnel guard:** The game intentionally produces `ROAS = 0` during Phase 1 because it is the **`100%` free long-term brand & ad network** (zero paywall, zero coupons). Meta Ads (`act_1505473848188480`) stays **`PAUSED` (`ACTIVE=0`)** during Season 1; enforce **`0 TL` to videos that did not perform organically**, run future ads only through **Meta Business / Ads Manager** with IG DMs/comments verified open, test via `10x` small-budget batches (kill CPC `>= 2.00 TL`), and activate the full 4-layer Spunkram e-commerce funnel (Profile -> Cold `5–10x` -> Warm `~15x` -> Hot `~30x`) in Phase 2 when the real Beşiktaş facility opens.
- **2-phase locked monetization model (founder decision 2026-12-20):**
  - **Game = `100%` free long-term ad network:** Zero monetization, zero paywall, and zero in-game coupons while building loyal players and ready customers for the future real Beşiktaş facility.
  - **Phase 1 (now) revenue = IG & YouTube mini-series + channel content:** (1) Natural `5–8s` in-episode brand/local/equipment sponsorships once episodes hit `20K–100K+` (bundled across IG Reels + YT Shorts + horizontal compilation), (2) `8–15 min` horizontal YouTube season compilations + BTS (*"Beşiktaş Mantar Savaşları — Sezon 1 Tek Parça + Seslendirme ve Yapım Hikâyesi"* + *"Beşiktaş'ta 0'dan Mantar Tesisi Kuruyoruz"*) to unlock `4,000` YPP hours, higher horizontal RPM, and real-face/voice protection against YPP templated-content rejection (Turkish Shorts alone earn only `~1 TL / 1,000` views), and (3) next-episode quality bar (`-8 dB` SFX/Foley, `-16.5..-20 dB` embedded music, `check-tts-qa.mjs`, single-line `3–4` word captions + `[ALTYAZI GİZLE]`, cold-viewer first `2s` hook, live gameplay cuts, brief founder BTS touches).
  - **Phase 2 (post-facility opening):** Spunkram **4-layer Meta funnel + unit-economics/ROAS shield** and the community accumulated from the free game unlock Founder & Raisa Kalkay approved beginner grow kit + Beşiktaş fresh oyster mushroom e-commerce (`2.5%` POS, `1.000 TL` free shipping threshold, `+40 TL` styrofoam share / `2.000 TL+` free, 2 ice packs, no Thu–Fri cold-chain dispatch, reusable tote/magnet insert, break-even `ROAS = 100 / Net Margin (%)`).

## Changelog
*Newest first. One line per revision.*
- v1.3 (2026-12-20) — Synced Wave 11 live deploy (`6b27e9ba6c8c0d73a09977b8`), Meta Ads `PAUSED` (`ACTIVE=0`, `$3.75` spent / `$0.34` remaining), Graph API `v23.0` live status, and Wave 12 July 2026 YouTube YPP & Instagram AI Ban Shield (`w0hwkDhw1lo`: `MAX 1/day` faceless, `21–27 Ara` Season 1 cadence, 4 Ban Shields, `yapım kanıt klasörü`, YouTube AI label ON, 8-item QA checklist).
- v1.2 (2026-12-20) — Applied locked founder monetization pivot: game stays `100%` free ad network (zero paywall/coupons); Phase 1 revenue = IG/YouTube mini-series (sponsorships + `8–15 min` horizontal YPP compilations/BTS); Phase 2 = Spunkram ROAS e-commerce funnel once real Beşiktaş facility opens.
- v1.1 (2026-12-20) — Added Post-Season-1 Content, Ad Funnel & Monetization Guardrails linking `docs/ICERIK_REKLAM_VE_GELIR_STRATEJISI.md` (`ROAS = 0` guard, YPP real-camera/gameplay mix, Phase 1 lead-capture funnel).
- v1 (2026-12-20) — Initial truthful Pinset Mantar & PİNSET product-marketing context created from verified workspace docs, brand lock, and read-only Meta Ads audit.
