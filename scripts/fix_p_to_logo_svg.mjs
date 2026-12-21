import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = path.join(ROOT, 'site');
const SVG_PATH = path.join(SITE, 'pinset-p-to-logo-v3.svg');

const MIRROR_KEY_TIMES =
  '0;0.16;0.19;0.22;0.25;0.28;0.31;0.34;0.37;0.41;0.45;0.720;0.738;0.756;0.774;0.793;0.813;0.835;0.859;0.886;0.916;0.950;1';
const MIRROR_COUNT = MIRROR_KEY_TIMES.split(';').length;
if (MIRROR_COUNT !== 23) throw new Error(`Expected 23 keyTimes, got ${MIRROR_COUNT}`);

const raw = fs.readFileSync(SVG_PATH, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
let lines = raw.split(/\r?\n/);

function setAttr(line, attr, value) {
  const re = new RegExp(`${attr}="[^"]*"`);
  if (re.test(line)) return line.replace(re, `${attr}="${value}"`);
  return line.replace(/\s*(\/?>)$/, ` ${attr}="${value}"$1`);
}

function mirrorMorphLine(line, label) {
  const m = line.match(/values="([^"]*)"/);
  if (!m) throw new Error(`${label}: values attribute missing`);
  const allFrames = m[1].split(';');
  if (allFrames.length < 11) throw new Error(`${label}: expected >= 11 frames, got ${allFrames.length}`);
  const forward = allFrames.slice(0, 11);
  const mirrored = [...forward, ...forward.slice().reverse(), forward[0]];
  if (mirrored.length !== 23) throw new Error(`${label}: expected 23 mirrored frames, got ${mirrored.length}`);
  let updated = setAttr(line, 'keyTimes', MIRROR_KEY_TIMES);
  updated = setAttr(updated, 'values', mirrored.join(';'));
  const ktCheck = updated.match(/keyTimes="([^"]*)"/)[1].split(';').length;
  const vCheck = updated.match(/values="([^"]*)"/)[1].split(';').length;
  if (ktCheck !== 23 || vCheck !== 23) {
    throw new Error(`${label}: mismatch kt=${ktCheck} v=${vCheck}`);
  }
  console.log(`${label}: morph frames ${allFrames.length} -> ${vCheck}, keyTimes -> ${ktCheck} (OK)`);
  return updated;
}

// L10: translate with smooth ease-out on return
lines[9] = setAttr(lines[9], 'values', '500 496;500 496;500 350;500 350;500 496;500 496');
lines[9] = setAttr(lines[9], 'keyTimes', '0;0.30;0.50;0.72;0.95;1');
lines[9] = setAttr(lines[9], 'calcMode', 'spline');
lines[9] = setAttr(lines[9], 'keySplines', '0 0 1 1;0.42 0 0.58 1;0 0 1 1;0.22 0.61 0.36 1;0 0 1 1');

// L12: scale with smooth ease-out on return
lines[11] = setAttr(lines[11], 'values', '0.68;0.66;0.68;0.505566;0.505566;0.68;0.68');
lines[11] = setAttr(lines[11], 'keyTimes', '0;0.15;0.24;0.50;0.72;0.95;1');
lines[11] = setAttr(lines[11], 'calcMode', 'spline');
lines[11] = setAttr(lines[11], 'keySplines', '0.42 0 0.58 1;0.42 0 0.58 1;0.42 0 0.58 1;0 0 1 1;0.22 0.61 0.36 1;0 0 1 1');

// Check if solid P (currently L14-L16) is still BEFORE morph <g> (L17-L25)
const alreadyReordered = lines[13].trim() === '<g>' && lines[22].trim().startsWith('<path ');
let morphBlock, solidPBlock;
if (!alreadyReordered) {
  solidPBlock = lines.slice(13, 16);
  morphBlock = lines.slice(16, 25);
} else {
  morphBlock = lines.slice(13, 22);
  solidPBlock = lines.slice(22, 25);
}

// Update morph <g> opacity (stays 100% solid across entire handoff — zero 75% alpha-dip!)
morphBlock[1] = setAttr(morphBlock[1], 'values', '0;0;1;1;0;0');
morphBlock[1] = setAttr(morphBlock[1], 'keyTimes', '0;0.140;0.145;0.975;0.980;1');

// Update all 3 morph <animate attributeName="d"> lines inside morphBlock (indices 2, 3, 5)
morphBlock[2] = mirrorMorphLine(morphBlock[2], 'morphPath1');
morphBlock[3] = mirrorMorphLine(morphBlock[3], 'morphPath2');
morphBlock[5] = mirrorMorphLine(morphBlock[5], 'morphPath3');

// Sync fill color on morphPath3 (index 6)
morphBlock[6] = setAttr(morphBlock[6], 'keyTimes', '0;0.16;0.34;0.72;0.91;1');
morphBlock[6] = setAttr(morphBlock[6], 'values', '#FFF5DF;#FFF5DF;#F5BF7B;#F5BF7B;#FFF5DF;#FFF5DF');

// Update solid P opacity (paints ON TOP of opaque morph <g>)
solidPBlock[1] = setAttr(solidPBlock[1], 'values', '1;1;0;0;1;1');
solidPBlock[1] = setAttr(solidPBlock[1], 'keyTimes', '0;0.150;0.170;0.948;0.972;1');

// Rebuild lines with morphBlock FIRST, solidPBlock ON TOP
lines = [...lines.slice(0, 13), ...morphBlock, ...solidPBlock, ...lines.slice(25)];
console.log('Layer order: morph <g> underneath (100% solid through handoff), solid P ON TOP.');

// L30: wordmark fade-out cleanly before reverse finishes
lines[29] = setAttr(lines[29], 'keyTimes', '0;0.38;0.52;0.70;0.78;1');

const output = lines.join(eol);
fs.writeFileSync(SVG_PATH, output, 'utf8');
console.log(`Updated ${path.relative(ROOT, SVG_PATH)} (${Buffer.byteLength(output)} bytes)`);

const brandTarget = path.join(ROOT, 'brand', '01-kurumsal-logo', 'v3', 'pinset-p-to-logo-v3.svg');
fs.mkdirSync(path.dirname(brandTarget), { recursive: true });
fs.copyFileSync(SVG_PATH, brandTarget);
console.log(`Copied to ${path.relative(ROOT, brandTarget)}`);
