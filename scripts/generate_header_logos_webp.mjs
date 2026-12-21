import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = path.join(ROOT, 'site');
const V3_DIR = path.join(ROOT, 'brand', '01-kurumsal-logo', 'v3');
const QA_NODE_MODULES = path.join(ROOT, '.godot', 'webqa', 'node_modules');

const { chromium } = require(path.join(QA_NODE_MODULES, 'playwright-core'));
const sharp = require(path.join(QA_NODE_MODULES, 'sharp'));

function findChrome() {
  const candidates = [
    path.join(process.env.LOCALAPPDATA || '', 'ms-playwright', 'chromium-1255', 'chrome-win64', 'chrome.exe'),
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  throw new Error('Chromium/Chrome executable not found.');
}

function buildHorizontalSvg(sourceFile) {
  let svg = fs.readFileSync(path.join(V3_DIR, sourceFile), 'utf8');
  // Keep #symbol and #wordmark-bespoke-v3 100% UNCHANGED (exact outlined Brand Guide paths).
  // Gently scale #subtitle-complementary from 0.94 -> 1.12 and shift slightly left/down
  // so the subtitle reads crisply at 44-52px header height without touching any glyph!
  svg = svg.replace(
    /viewBox="0 0 1200 240" width="1200" height="240"/,
    'viewBox="0 0 1200 250" width="2400" height="500"'
  );
  svg = svg.replace(
    '<g id="subtitle-complementary" transform="translate(251.00 184.00) scale(0.9400)">',
    '<g id="subtitle-complementary" transform="translate(251.00 198.00) scale(1.1200)">'
  );
  // Nudge symbol down slightly (by 5px) so it stays optically centered beside wordmark + slightly bigger subtitle
  svg = svg.replace(
    '<g id="symbol" transform="translate(7.67 2.67) scale(0.234667)">',
    '<g id="symbol" transform="translate(7.67 6.00) scale(0.234667)">'
  );
  return svg;
}

function svgWrapperHtml(svgMarkup, width, height) {
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    background: transparent;
    width: ${width}px;
    height: ${height}px;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  svg { display: block; width: ${width}px; height: ${height}px; }
</style>
</head>
<body>${svgMarkup}</body>
</html>`;
}

// Exact Brand Kit v3 emblem extracted from logo-horizontal-forest-dark-v3.svg for standalone marks
function buildMarkSvg(sourceFile) {
  const raw = fs.readFileSync(path.join(V3_DIR, sourceFile), 'utf8');
  const match = raw.match(/<g id="symbol"[^>]*>([\s\S]*?)<\/g>/);
  if (!match) throw new Error(`#symbol group not found in ${sourceFile}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="112 112 776 760" width="512" height="512">${match[1]}</svg>`;
}

async function reportImage(label, filePath) {
  const stat = fs.statSync(filePath);
  const meta = await sharp(filePath).metadata();
  const kb = (stat.size / 1024).toFixed(1);
  console.log(`${label}: ${meta.width}x${meta.height} alpha=${meta.hasAlpha} (${kb} KB) -> ${path.relative(ROOT, filePath)}`);
}

async function main() {
  const executablePath = findChrome();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 2400, height: 500 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    const horizontalJobs = [
      {
        label: 'logo-koyu-v3',
        src: 'logo-horizontal-forest-dark-v3.svg',
        out: path.join(SITE, 'logo-koyu-v3.webp'),
      },
      {
        label: 'logo-acik-v3',
        src: 'logo-horizontal-forest-light-v3.svg',
        out: path.join(SITE, 'logo-acik-v3.webp'),
      },
    ];

    for (const job of horizontalJobs) {
      const svg = buildHorizontalSvg(job.src);
      await page.setViewportSize({ width: 2400, height: 500 });
      await page.setContent(svgWrapperHtml(svg, 2400, 500), { waitUntil: 'load' });
      const pngBuf = await page.screenshot({ type: 'png', omitBackground: true });
      await sharp(pngBuf)
        .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 })
        .resize({ width: 2400, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 96, alphaQuality: 100, effort: 6 })
        .toFile(job.out);
      await reportImage(job.label, job.out);
    }

    const markJobs = [
      {
        label: 'logo-mark-dark-v3',
        src: 'logo-horizontal-forest-dark-v3.svg',
        out: path.join(SITE, 'logo-mark-dark-v3.webp'),
      },
      {
        label: 'logo-mark-light-v3',
        src: 'logo-horizontal-forest-light-v3.svg',
        out: path.join(SITE, 'logo-mark-light-v3.webp'),
      },
    ];

    await page.setViewportSize({ width: 512, height: 512 });
    for (const job of markJobs) {
      const svg = buildMarkSvg(job.src);
      await page.setContent(svgWrapperHtml(svg, 512, 512), { waitUntil: 'load' });
      const pngBuf = await page.screenshot({ type: 'png', omitBackground: true });
      const trimmedBuf = await sharp(pngBuf)
        .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 })
        .toBuffer();
      await sharp(trimmedBuf)
        .resize(512, 512, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .webp({ quality: 96, alphaQuality: 100, effort: 6 })
        .toFile(job.out);
      await reportImage(job.label, job.out);
    }

    await context.close();
  } finally {
    await browser.close();
  }

  // Ensure site/logo-wordmark-bespoke-v3.svg doesn't clip the -28deg almond spore İ dot at y=603.2
  const wmPath = path.join(SITE, 'logo-wordmark-bespoke-v3.svg');
  if (fs.existsSync(wmPath)) {
    let wm = fs.readFileSync(wmPath, 'utf8');
    wm = wm.replace(
      'viewBox="55 615 890 100" width="890" height="100"',
      'viewBox="64 596 872 110" width="872" height="110"'
    );
    fs.writeFileSync(wmPath, wm, 'utf8');
    console.log('Adjusted site/logo-wordmark-bespoke-v3.svg viewBox to prevent clipping İ spore dot.');
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
