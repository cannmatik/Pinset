const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright-core')

const root = path.resolve(__dirname, '..')
const siteDir = path.join(root, 'site')
const outOg = path.join(siteDir, 'pinset-mantar-paylasim.png')
const outIcon = path.join(siteDir, 'pinset-kurumsal-ikon.png')

const b64 = (file, mime) => `data:${mime};base64,${fs.readFileSync(path.join(siteDir, file)).toString('base64')}`

const logoSvgOg = fs.readFileSync(path.join(siteDir, 'logo-koyu.svg'), 'utf8')
  .replace('<svg ', '<svg style="width:520px;height:auto;display:block" ')
const logoSvgIcon = fs.readFileSync(path.join(siteDir, 'logo-koyu.svg'), 'utf8')
  .replace('<svg ', '<svg style="width:410px;height:auto;display:block" ')

const manropeLatin = b64('manrope-latin-wght-normal.woff2', 'font/woff2')
const manropeExt = b64('manrope-latin-ext-wght-normal.woff2', 'font/woff2')

const ogHtml = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<style>
@font-face {
  font-family: 'Manrope';
  font-style: normal;
  font-weight: 400 700;
  src: url('${manropeExt}') format('woff2');
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;
}
@font-face {
  font-family: 'Manrope';
  font-style: normal;
  font-weight: 400 700;
  src: url('${manropeLatin}') format('woff2');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 1200px; height: 630px; overflow: hidden;
  background: #0A211B; color: #FFF5DF; font-family: 'Manrope', sans-serif;
}
.canvas {
  position: relative; width: 1200px; height: 630px;
  background:
    radial-gradient(circle at 50% 48%, rgba(243, 188, 116, 0.14) 0%, rgba(243, 188, 116, 0.04) 30%, rgba(10, 33, 27, 0) 60%),
    radial-gradient(circle at 50% 50%, #143B30 0%, #0F2F26 52%, #0A211B 100%);
  display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden;
}
.mycelium { position: absolute; inset: 0; width: 1200px; height: 630px; opacity: 0.12; pointer-events: none; }
.frame { position: absolute; inset: 22px; border: 1px solid rgba(243, 188, 116, 0.24); border-radius: 18px; pointer-events: none; }
.center-stack {
  position: relative; z-index: 2; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 28px; width: 100%; height: 100%;
}
.eyebrow {
  display: inline-flex; align-items: center; gap: 10px;
  font-weight: 600; font-size: 14px; letter-spacing: 0.24em; color: #F3BC74; text-transform: uppercase;
}
.dot { width: 8px; height: 8px; border-radius: 50%; background: #F3BC74; box-shadow: 0 0 10px rgba(243, 188, 116, 0.6); }
.logo-wrap { display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 12px 28px rgba(4, 15, 12, 0.42)); }
.rule { width: 56px; height: 2px; border-radius: 2px; background: rgba(243, 188, 116, 0.55); }
.domain { font-weight: 600; font-size: 16px; letter-spacing: 0.14em; color: rgba(255, 245, 223, 0.84); }
</style>
</head>
<body>
<div class="canvas">
  <svg class="mycelium" viewBox="0 0 1200 630" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M-20 520 C160 470, 290 540, 440 430 C560 342, 690 365, 830 265 C960 172, 1080 188, 1240 120" stroke="#F3BC74" stroke-width="1.2"/>
    <path d="M40 640 C190 510, 330 480, 480 510 C620 538, 760 440, 910 470 C1040 495, 1120 420, 1240 390" stroke="#F3BC74" stroke-width="0.9"/>
    <path d="M-10 130 C130 165, 240 85, 390 120 C520 150, 620 75, 760 105 C910 138, 1010 60, 1230 90" stroke="#F3BC74" stroke-width="0.9"/>
    <circle cx="440" cy="430" r="3" fill="#F3BC74"/>
    <circle cx="830" cy="265" r="2.8" fill="#F3BC74"/>
    <circle cx="390" cy="120" r="2.5" fill="#F3BC74"/>
    <circle cx="910" cy="470" r="2.2" fill="#F3BC74"/>
  </svg>
  <div class="frame"></div>
  <div class="center-stack">
    <div class="eyebrow"><span class="dot"></span><span>BEŞİKTAŞ · İSTANBUL</span></div>
    <div class="logo-wrap">${logoSvgOg}</div>
    <div class="rule"></div>
    <div class="domain">pinsetmantar.com</div>
  </div>
</div>
</body>
</html>`

const iconHtml = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 512px; height: 512px; overflow: hidden; background: #0E2922; }
.canvas {
  position: relative; width: 512px; height: 512px;
  background:
    radial-gradient(circle at 50% 48%, rgba(243, 188, 116, 0.14) 0%, rgba(243, 188, 116, 0.03) 40%, rgba(14, 41, 34, 0) 70%),
    radial-gradient(circle at 50% 50%, #153D32 0%, #0E2922 65%, #091E18 100%);
  display: flex; align-items: center; justify-content: center;
}
.ring {
  position: absolute; inset: 22px; border: 1.5px solid rgba(243, 188, 116, 0.28);
  border-radius: 64px; pointer-events: none;
}
.logo-wrap { display: flex; align-items: center; justify-content: center; filter: drop-shadow(0 8px 20px rgba(4, 15, 12, 0.48)); }
</style>
</head>
<body>
<div class="canvas">
  <div class="ring"></div>
  <div class="logo-wrap">${logoSvgIcon}</div>
</div>
</body>
</html>`

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p1 = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
    await p1.setContent(ogHtml, { waitUntil: 'load' })
    await p1.evaluate(() => document.fonts.ready)
    await p1.waitForTimeout(150)
    await p1.screenshot({ path: outOg, type: 'png', clip: { x: 0, y: 0, width: 1200, height: 630 } })
    console.log('OG_RENDER_OK', outOg, fs.statSync(outOg).size, 'bytes')

    const p2 = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 })
    await p2.setContent(iconHtml, { waitUntil: 'load' })
    await p2.waitForTimeout(120)
    await p2.screenshot({ path: outIcon, type: 'png', clip: { x: 0, y: 0, width: 512, height: 512 } })
    console.log('ICON_RENDER_OK', outIcon, fs.statSync(outIcon).size, 'bytes')
  } finally {
    await browser.close()
  }
}

main().catch(err => {
  console.error(err)
  process.exitCode = 1
})
