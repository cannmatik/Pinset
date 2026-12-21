const fs = require('node:fs')
const path = require('node:path')
const ROOT = path.resolve(__dirname, '..')
const webqaModules = path.join(ROOT, '.godot', 'webqa', 'node_modules')
const { chromium } = require(path.join(webqaModules, 'playwright-core'))
const sharp = require(path.join(webqaModules, 'sharp'))

const SITE_DIR = path.join(ROOT, 'site')
const SOCIAL_OUT = path.join(ROOT, 'brand', '02-sosyal-medya-logo')
const MOCKUP_DIR = path.join(ROOT, 'brand', '05-ambalaj-mockuplari-v3')
const V3_LOGOS = path.join(ROOT, 'brand', '01-kurumsal-logo', 'v3')

const toDataUri = (filePath, mime) =>
  `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`

const loadFontsCss = () => {
  const f = (name) => toDataUri(path.join(SITE_DIR, name), 'font/woff2')
  return `
    @font-face{font-family:'Newsreader';font-style:normal;font-weight:200 800;src:url('${f('newsreader-latin-wght-normal.woff2')}') format('woff2');}
    @font-face{font-family:'Newsreader';font-style:normal;font-weight:200 800;src:url('${f('newsreader-latin-ext-wght-normal.woff2')}') format('woff2');unicode-range:U+0100-024F,U+0304,U+0308,U+0329,U+1E00-1EFF,U+20BA;}
    @font-face{font-family:'Newsreader';font-style:italic;font-weight:200 800;src:url('${f('newsreader-latin-wght-italic.woff2')}') format('woff2');}
    @font-face{font-family:'Newsreader';font-style:italic;font-weight:200 800;src:url('${f('newsreader-latin-ext-wght-italic.woff2')}') format('woff2');unicode-range:U+0100-024F,U+0304,U+0308,U+0329,U+1E00-1EFF,U+20BA;}
    @font-face{font-family:'Manrope';font-style:normal;font-weight:200 800;src:url('${f('manrope-latin-wght-normal.woff2')}') format('woff2');}
    @font-face{font-family:'Manrope';font-style:normal;font-weight:200 800;src:url('${f('manrope-latin-ext-wght-normal.woff2')}') format('woff2');unicode-range:U+0100-024F,U+0304,U+0308,U+0329,U+1E00-1EFF,U+20BA;}
    *{box-sizing:border-box;margin:0;padding:0}
  `
}

async function renderHtml(browser, width, height, html, outPath) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(async () => {
    await Promise.all([document.fonts.ready, ...Array.from(document.images, img => img.decode())])
  })
  await page.screenshot({ path: outPath, type: 'png' })
  await page.close()
  console.log('[RENDER]', path.relative(ROOT, outPath), `${width}x${height}`)
}

async function main() {
  fs.mkdirSync(SOCIAL_OUT, { recursive: true })
  const fontsCss = loadFontsCss()
  const logoHorizDark = toDataUri(path.join(ROOT, 'brand', '01-kurumsal-logo', 'kucuk-boy', 'pinset-yatay-koyu.svg'), 'image/svg+xml')
  const logoHorizApoth = toDataUri(path.join(ROOT, 'brand', '01-kurumsal-logo', 'kucuk-boy', 'pinset-yatay-koyu.svg'), 'image/svg+xml')
  const logoStackedDark = toDataUri(path.join(V3_LOGOS, 'logo-stacked-forest-dark-v3.svg'), 'image/svg+xml')

  const imgUri = (file) => toDataUri(file, file.endsWith('.webp') ? 'image/webp' : 'image/png')
  const m1 = imgUri(path.join(SITE_DIR, 'mockup-01-faz1-kraft.webp'))
  const m2 = imgUri(path.join(SITE_DIR, 'mockup-02-faz2-amber-seri.webp'))
  const m3 = imgUri(path.join(SITE_DIR, 'mockup-03-sef-tadim.webp'))

  const chromeCandidates = [
    path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium_headless_shell-1255', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'),
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(p => p && fs.existsSync(p))
  const browser = await chromium.launch({
    headless: true,
    ...(chromeCandidates[0] ? { executablePath: chromeCandidates[0] } : {}),
  })
  try {
    // 2. The centre 1235 × 338 of the 2048 export must work in isolation on phones.
    const ytBanner2560 = path.join(SOCIAL_OUT, 'pinset-youtube-banner-2560x1440.png')
    const ytBanner2048 = path.join(SOCIAL_OUT, 'pinset-youtube-banner-2048x1152.png')
    const logo = toDataUri(path.join(ROOT, 'brand', '01-kurumsal-logo', 'web', 'logo-compact-koyu.svg'), 'image/svg+xml')
    const harbour = imgUri(path.join(SITE_DIR, 'sokak-meydan-full.webp'))
    const team = ['can','sude','doga','dogac'].map(name => imgUri(path.join(SITE_DIR, 'kadro-'+name+'.png')))
    await renderHtml(browser, 2560, 1440, `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
      ${fontsCss}
      body{position:relative;width:2560px;height:1440px;overflow:hidden;background:#0e2922}
      .town{position:absolute;inset:0;background:url("${harbour}") center 42%/cover}
      .town::after{content:"";position:absolute;inset:0;background:
        linear-gradient(90deg,#0e2922f7 0%,#0e2922ee 26%,#0e2922da 42%,#0e2922b8 51%,#0e292220 72%,#0e292238),
        linear-gradient(0deg,#0e2922bf,transparent 65%);}
      .copy{position:absolute;left:580px;top:579px;text-align:center;width:665px}
      .copy img{display:block;width:100%}
      .copy p{margin-top:18px;font:italic 460 68px/1.18 Newsreader,serif;letter-spacing:-.022em;color:#f5bf7b;white-space:nowrap}
      .team{position:absolute;left:1280px;top:530px;width:697px;height:372px;display:flex;justify-content:space-around;align-items:flex-end}
      .team::before{content:"";position:absolute;inset:auto -10% -28px;height:100px;background:radial-gradient(ellipse,#081f19e8,transparent 70%)}
      .team img{width:350px;height:350px;flex:none;margin:0 -87px;image-rendering:pixelated;filter:drop-shadow(0 7px 5px #071c18a6)}
      .team img:is(:first-child,:last-child){margin-bottom:17px}
      .team img:nth-child(2),.team img:nth-child(3){z-index:1}
    </style></head><body>
      <div class="town"></div>
      <div class="copy"><img src="${logo}" alt="PİNSET"><p>Pinset’ten ilk hasada.</p></div>
      <div class="team">${team.map(src=>'<img src="'+src+'" alt="">').join('')}</div>
    </body></html>`, ytBanner2560)
    // Truecolour PNGs. Preserve the soft gradients and the original pixel artwork.
    const master = await sharp(ytBanner2560).removeAlpha().png({compressionLevel:9,adaptiveFiltering:true}).toBuffer()
    const upload = await sharp(master).resize(2048,1152).png({compressionLevel:9,adaptiveFiltering:true}).toBuffer()
    if (master.length>6000000 || upload.length>6000000) throw Error('YouTube banner exceeds 6 MB')
    fs.writeFileSync(ytBanner2560,master)
    fs.writeFileSync(ytBanner2048,upload)
    if (process.argv.includes('--banner-only')) return
    await require('./render_site_og.cjs')()

    // 3. YouTube Watermark (150x150 transparent RGBA)
    const wmSvg = fs.readFileSync(path.join(V3_LOGOS, 'logo-seal-circular-forest-v3.svg'))
    const wmBuf = await sharp(wmSvg, { density: 300 }).resize(150, 150).png().toBuffer()
    {
      const wmName = 'pinset-youtube-filigran-150x150.png'
      fs.writeFileSync(path.join(SOCIAL_OUT, wmName), wmBuf)
      console.log('[SHARP]', path.join('brand/02-sosyal-medya-logo', wmName), '150x150')
    }

    // 4. Instagram Post 01 — Faz 1 Şef Hasadı (1080x1350)
    await renderHtml(browser, 1080, 1350, `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
      ${fontsCss}
      body{width:1080px;height:1350px;background:radial-gradient(circle at 30% 10%,#193d32 0%,#0e2922 58%,#081914 100%);color:#fff5df;font-family:'Manrope',sans-serif;display:flex;flex-direction:column;justify-content:space-between;padding:62px 64px 58px;position:relative;}
      .top{display:flex;align-items:center;justify-content:space-between}
      .top img{height:50px;width:auto}
      .handle{font:650 20px/1 'Manrope',sans-serif;color:#b8cbbd;letter-spacing:.02em}
      .frame{border-radius:26px;overflow:hidden;border:1.5px solid rgba(245,191,123,.48);box-shadow:0 32px 64px rgba(0,0,0,.46);margin:28px 0}
      .frame img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block}
      .kicker{font:700 18px/1.2 'Manrope',sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#f3bc74;margin-bottom:14px}
      h1{font:450 70px/1.04 'Newsreader',serif;letter-spacing:-.035em;margin-bottom:16px}
      h1 i{color:#f5bf7b;font-weight:380}
      p{font:500 26px/1.44 'Manrope',sans-serif;color:#b8cbbd;max-width:34ch}
      .bot{display:flex;justify-content:space-between;align-items:center;padding-top:24px;border-top:1px solid rgba(245,191,123,.32);font:700 18px/1 'Manrope',sans-serif;letter-spacing:.13em;text-transform:uppercase;color:#f3bc74}
    </style></head><body>
      <div class="top"><img src="${logoHorizDark}" alt=""><span class="handle">@pinset.mantar</span></div>
      <div class="frame"><img src="${m1}" alt=""></div>
      <div>
        <div class="kicker">Ambalaj taslağı · İlk hasat</div>
        <h1>İlk hasada<br><i>kraft kutu.</i></h1>
        <p>İstiridye ve kral istiridye mantarlarını birlikte sunmak için tasarladığımız kutu.</p>
      </div>
      <div class="bot"><span>Tesis Öncesi Konsept</span><span>Beşiktaş · İstanbul</span></div>
    </body></html>`, path.join(SOCIAL_OUT, 'ig_post_01_faz1_sef_hasadi_1080x1350.png'))

    // 5. Instagram Post 02 — Faz 2 Fonksiyonel Mikoloji (1080x1350, REPLACING flat PIL mockup!)
    await renderHtml(browser, 1080, 1350, `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
      ${fontsCss}
      body{width:1080px;height:1350px;background:radial-gradient(circle at 25% 12%,#27231e 0%,#1a1816 62%,#11100e 100%);color:#f2ece1;font-family:'Manrope',sans-serif;display:flex;flex-direction:column;justify-content:space-between;padding:62px 64px 58px;}
      .top{display:flex;align-items:center;justify-content:space-between}
      .top img{height:50px;width:auto}
      .handle{font:650 20px/1 'Manrope',sans-serif;color:#c8a97e;letter-spacing:.02em}
      .frame{border-radius:26px;overflow:hidden;border:1.5px solid rgba(200,169,126,.48);box-shadow:0 32px 64px rgba(0,0,0,.52);margin:28px 0}
      .frame img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block}
      .kicker{font:700 18px/1.2 'Manrope',sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#c8a97e;margin-bottom:14px}
      h1{font:450 70px/1.04 'Newsreader',serif;letter-spacing:-.035em;margin-bottom:16px;color:#fff5df}
      h1 i{color:#c8a97e;font-weight:380}
      p{font:500 25px/1.44 'Manrope',sans-serif;color:#d6cbb8;max-width:36ch}
      .note{font:500 17px/1.4 'Manrope',sans-serif;color:#a89e8e;margin-top:12px}
      .bot{display:flex;justify-content:space-between;align-items:center;padding-top:24px;border-top:1px solid rgba(200,169,126,.32);font:700 17px/1 'Manrope',sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#c8a97e}
    </style></head><body>
      <div class="top"><img src="${logoHorizApoth}" alt=""><span class="handle">@pinset.mantar</span></div>
      <div class="frame"><img src="${m2}" alt=""></div>
      <div>
        <div class="kicker">Ambalaj taslağı · Şişe serisi</div>
        <h1>İki mantar,<br><i>iki etiket.</i></h1>
        <p>Aslan yelesi ve reishi için kehribar renkli cam şişeler hayal ettik.</p>
        <div class="note">Takviye edici gıda konseptidir; ilaç değildir.</div>
      </div>
      <div class="bot"><span>50 ml Tentür · 60 Kapsül</span><span>Beşiktaş · İstanbul</span></div>
    </body></html>`, path.join(SOCIAL_OUT, 'ig_post_02_faz2_fonksiyonel_mikoloji_1080x1350.png'))

    // 6. Instagram Post 03 — Marka Hikâyesi (1080x1350)
    await renderHtml(browser, 1080, 1350, `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
      ${fontsCss}
      body{width:1080px;height:1350px;background:#f3eedf;color:#0e2922;font-family:'Manrope',sans-serif;display:flex;flex-direction:column;justify-content:space-between;padding:64px 66px 58px;}
      .top{display:flex;align-items:center;justify-content:space-between;padding-bottom:24px;border-bottom:1px solid rgba(14,41,34,.18)}
      .kicker{font:700 18px/1 'Manrope',sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#8a4b08}
      .handle{font:650 20px/1 'Manrope',sans-serif;color:#42574d}
      .emblem-card{background:#0e2922;border-radius:26px;padding:48px 40px;display:grid;place-items:center;border:1.5px solid rgba(138,75,8,.35)}
      .emblem-card img{width:340px;height:auto;display:block}
      .quote{border-left:4px solid #8a4b08;padding-left:28px;font:italic 440 42px/1.28 'Newsreader',serif;letter-spacing:-.02em;color:#0e2922}
      p{font:500 25px/1.48 'Manrope',sans-serif;color:#42574d}
      .bot{display:flex;justify-content:space-between;align-items:center;padding-top:24px;border-top:1px solid rgba(14,41,34,.18);font:700 18px/1 'Manrope',sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8a4b08}
      .bot .domain{text-transform:none;letter-spacing:.03em}
    </style></head><body>
      <div class="top"><span class="kicker">Marka Hikâyesi · v3.0</span><span class="handle">@pinset.mantar</span></div>
      <div class="emblem-card"><img src="${logoStackedDark}" alt=""></div>
      <blockquote class="quote">“Mantarların toplu iğne başı kadar küçükken belirmesine pinset deniyor.”</blockquote>
      <p>Biz Can, Doğa, Doğaç ve Sude. Beşiktaş’ta ilk mantar atölyemiz için yer arıyoruz. Hikâyemizi de iki rafla başlayan bir oyuna dönüştürdük.</p>
      <div class="bot"><span class="domain">pinsetmantar.com</span><span>Pinset’ten ilk hasada</span></div>
    </body></html>`, path.join(SOCIAL_OUT, 'ig_post_03_pinset_nedir_hikaye_1080x1350.png'))

    // 7. Instagram Story / Reels Cover (1080x1920)
    await renderHtml(browser, 1080, 1920, `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
      ${fontsCss}
      body{width:1080px;height:1920px;background:radial-gradient(circle at 50% 24%,#193d32 0%,#0e2922 58%,#071511 100%);color:#fff5df;font-family:'Manrope',sans-serif;display:flex;flex-direction:column;justify-content:space-between;align-items:center;text-align:center;padding:120px 72px 130px;}
      .logo{width:460px;height:auto;display:block}
      .frame{width:100%;border-radius:30px;overflow:hidden;border:2px solid rgba(245,191,123,.52);box-shadow:0 36px 76px rgba(0,0,0,.5)}
      .frame img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block}
      .kicker{font:700 22px/1.2 'Manrope',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#f3bc74;margin-bottom:22px}
      h1{font:450 86px/1.02 'Newsreader',serif;letter-spacing:-.035em;margin-bottom:22px}
      h1 i{color:#f5bf7b;font-weight:380}
      p{font:500 30px/1.46 'Manrope',sans-serif;color:#b8cbbd;max-width:26ch;margin:0 auto}
      .pill{display:inline-flex;align-items:center;padding:20px 38px;border-radius:999px;background:#f5bf7b;color:#0e2922;font:700 25px/1 'Manrope',sans-serif;letter-spacing:.02em}
    </style></head><body>
      <img class="logo" src="${logoHorizDark}" alt="">
      <div class="frame"><img src="${m3}" alt=""></div>
      <div>
        <div class="kicker">Beşiktaş · Kuruluş Yolculuğu</div>
        <h1>Pinset’ten<br><i>ilk hasada.</i></h1>
        <p>Dört arkadaşın atölye hayali, Beşiktaş’ta iki rafla başlayan bir oyun oldu.</p>
      </div>
      <div class="pill">pinsetmantar.com/links</div>
    </body></html>`, path.join(SOCIAL_OUT, 'ig_story_reels_kapak_1080x1920.png'))
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
