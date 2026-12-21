const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')

const root = path.resolve(__dirname, '..')
const webqaRequire = createRequire(path.join(root, '.godot', 'webqa', 'package.json'))
const { chromium } = webqaRequire('playwright-core')
const sharp = webqaRequire('sharp')

const srcLogo512 = path.join(root, 'brand', '03-oyun-logo', 'v3', 'logo-game-pixel-512.png')
const fontJersey20 = path.join(root, 'assets', 'fonts', 'Jersey20-Regular.ttf')

const outSplash = path.join(root, 'assets', 'ui', 'pinset_boot_splash.png')
const outIcon = path.join(root, 'icon.png')

const webDir = path.join(root, 'builds', 'web')
const webSplash = path.join(webDir, 'pinset-splash.png')
const webIndexPng = path.join(webDir, 'index.png')
const webIcon192 = path.join(webDir, 'icon-192.png')
const iconCopies = [
  'favicon.png',
  'apple-touch-icon.png',
  'index.icon.png',
  'index.apple-touch-icon.png',
]

function findChromium() {
  const candidates = [
    path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe'),
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ]
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p
  }
  return undefined
}

function toDataUrl(filePath, mime) {
  return `data:${mime};base64,${fs.readFileSync(filePath).toString('base64')}`
}

function buildSplashHtml(logoUrl, fontUrl) {
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<style>
@font-face {
  font-family: 'Jersey20';
  src: url('${fontUrl}') format('truetype');
  font-weight: 400;
  font-style: normal;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 800px;
  height: 600px;
  overflow: hidden;
  background: #24170E;
  font-family: 'Jersey20', monospace;
  -webkit-font-smoothing: none;
  font-smooth: never;
  text-rendering: optimizeSpeed;
}
.stage {
  position: relative;
  width: 800px;
  height: 600px;
  background: #24170E;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
/* Discrete pixel-grid warm glow behind emblem (zero soft blur) */
.glow-grid {
  position: absolute;
  inset: 0;
  width: 800px;
  height: 600px;
  pointer-events: none;
  shape-rendering: crispEdges;
}
.content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin-top: -6px;
}
.presenter-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 16px 6px;
  margin-bottom: 22px;
  background: #1A100A;
  border: 2px solid #8A4B08;
  box-shadow:
    inset 0 0 0 2px #F5BF7B,
    0 4px 0 #120B06;
  color: #FFF5DF;
  font-size: 20px;
  line-height: 1;
  letter-spacing: 2px;
  white-space: nowrap;
}
.pill-dot {
  width: 6px;
  height: 6px;
  background: #F5BF7B;
  display: inline-block;
  flex: 0 0 6px;
}
.emblem-frame {
  width: 256px;
  height: 256px;
  padding: 8px;
  background: #0E2922;
  border: 4px solid #F5BF7B;
  outline: 4px solid #8A4B08;
  box-shadow: 0 8px 0 #120B06;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 24px;
}
.emblem-frame img {
  width: 240px;
  height: 240px;
  display: block;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
.title {
  font-size: 92px;
  line-height: 0.88;
  color: #F5BF7B;
  letter-spacing: 6px;
  text-indent: 6px;
  text-shadow:
    0 4px 0 #8A4B08,
    0 8px 0 #120B06;
  margin-bottom: 8px;
}
.subtitle {
  font-size: 32px;
  line-height: 1;
  color: #FFF5DF;
  letter-spacing: 5px;
  text-indent: 5px;
  text-shadow: 0 3px 0 #120B06;
}
</style>
</head>
<body>
<div class="stage">
  <svg class="glow-grid" viewBox="0 0 100 75" width="800" height="600" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Stepped warm pixel glow rings centered behind emblem -->
    <rect x="26" y="10" width="48" height="44" fill="#291B10"/>
    <rect x="22" y="14" width="56" height="36" fill="#291B10"/>
    <rect x="30" y="13" width="40" height="38" fill="#322114"/>
    <rect x="26" y="17" width="48" height="30" fill="#322114"/>
    <rect x="34" y="16" width="32" height="32" fill="#3B2717"/>
    <rect x="30" y="20" width="40" height="24" fill="#3B2717"/>
    <rect x="38" y="19" width="24" height="26" fill="#462E1A"/>

    <!-- Subtle pixel sparkle & spore accents -->
    <rect x="20" y="18" width="1" height="1" fill="#F5BF7B"/>
    <rect x="24" y="12" width="1" height="1" fill="#8A4B08"/>
    <rect x="27" y="11" width="1" height="3" fill="#F5BF7B"/>
    <rect x="26" y="12" width="3" height="1" fill="#F5BF7B"/>
    <rect x="21" y="34" width="1" height="1" fill="#FFF5DF"/>
    <rect x="24" y="42" width="1" height="1" fill="#8A4B08"/>

    <rect x="78" y="17" width="1" height="1" fill="#FFF5DF"/>
    <rect x="73" y="12" width="1" height="1" fill="#8A4B08"/>
    <rect x="72" y="23" width="1" height="3" fill="#F5BF7B"/>
    <rect x="71" y="24" width="3" height="1" fill="#F5BF7B"/>
    <rect x="77" y="36" width="1" height="1" fill="#F5BF7B"/>
    <rect x="74" y="44" width="1" height="1" fill="#8A4B08"/>
    <rect x="16" y="28" width="1" height="1" fill="#5E3818"/>
    <rect x="83" y="29" width="1" height="1" fill="#5E3818"/>
  </svg>

  <div class="content">
    <div class="presenter-pill">
      <span class="pill-dot"></span>
      <span>PİNSET MANTAR SUNAR</span>
      <span class="pill-dot"></span>
    </div>
    <div class="emblem-frame">
      <img src="${logoUrl}" width="240" height="240" alt="Pinset Oyun Logosu">
    </div>
    <div class="title">PİNSET</div>
    <div class="subtitle">MUSHROOM EMPIRE</div>
  </div>
</div>
</body>
</html>`
}

async function main() {
  fs.mkdirSync(path.dirname(outSplash), { recursive: true })
  fs.mkdirSync(webDir, { recursive: true })

  // 1. Update icon.png (512x512 nearest-neighbor copy) and web icon copies
  await sharp(srcLogo512)
    .resize(512, 512, { kernel: 'nearest' })
    .png({ compressionLevel: 9 })
    .toFile(outIcon)
  console.log('ICON_512_OK', outIcon, fs.statSync(outIcon).size, 'bytes')

  for (const name of iconCopies) {
    const dest = path.join(webDir, name)
    fs.copyFileSync(outIcon, dest)
    console.log('ICON_COPY_OK', dest, fs.statSync(dest).size, 'bytes')
  }

  // 2. Generate builds/web/icon-192.png (192x192 nearest-neighbor)
  await sharp(srcLogo512)
    .resize(192, 192, { kernel: 'nearest' })
    .png({ compressionLevel: 9 })
    .toFile(webIcon192)
  console.log('ICON_192_OK', webIcon192, fs.statSync(webIcon192).size, 'bytes')

  // 3. Render 800x600 boot splash with Playwright Chromium
  const executablePath = findChromium()
  const launchOpts = executablePath
    ? { executablePath, headless: true }
    : { channel: 'chrome', headless: true }
  const browser = await chromium.launch(launchOpts)

  const logoUrl = toDataUrl(srcLogo512, 'image/png')
  const fontUrl = toDataUrl(fontJersey20, 'font/ttf')

  try {
    // Boot splash 800x600
    const splashPage = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 })
    await splashPage.setContent(buildSplashHtml(logoUrl, fontUrl), { waitUntil: 'load' })
    await splashPage.evaluate(() => document.fonts.ready)
    await splashPage.waitForTimeout(150)
    await splashPage.screenshot({ path: outSplash, type: 'png', clip: { x: 0, y: 0, width: 800, height: 600 } })
    console.log('SPLASH_OK', outSplash, fs.statSync(outSplash).size, 'bytes')

    fs.copyFileSync(outSplash, webSplash)
    console.log('SPLASH_COPY_OK', webSplash, fs.statSync(webSplash).size, 'bytes')

    if (fs.existsSync(webIndexPng)) {
      fs.copyFileSync(outSplash, webIndexPng)
      console.log('SPLASH_INDEX_COPY_OK', webIndexPng, fs.statSync(webIndexPng).size, 'bytes')
    }

    await require('./render_site_og.cjs')()
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
