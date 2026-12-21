#!/usr/bin/env node
// Raisa Hoca kesik/delik ipuçları sesleri (gemini-3.8-flash-tts, Sulafat). Anahtar .env'den okunur, koda gömülmez.
// Kullanım: node scripts/gen_raisa_hole_voices.mjs [--key=GEMINI_API_KEY_PAID]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'audio', 'voice');
const TMP_DIR = path.join(ROOT, '.godot', 'tts_tmp');
const keyName = (process.argv.find((a) => a.startsWith('--key=')) || '--key=GEMINI_API_KEY').slice(6);
const envText = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
const m = envText.match(new RegExp(`^${keyName}\\s*=\\s*(.+)$`, 'm'));
const key = m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
if (!key) { console.error(`${keyName} bulunamadı`); process.exit(1); }

const STYLE = 'Act in native Istanbul Turkish. Dry studio dialogue only. A warm mature woman professor teaching practical mushroom growing in an Istanbul classroom. Kind, reassuring, calm clarity, subtle smile. Pronounce every Turkish word fully and clearly with standard Istanbul Turkish phonology, a steady unhurried pace, a short natural pause at each comma. Speak only the transcript.';
const VOICES = [
  { id: 'raisa_hole_oyster', text: 'İstiridye mantarında poşet bembeyaz olunca, yanlarına iki üç santimlik, çarpı şeklinde küçük kesikler aç.' },
  { id: 'raisa_hole_king_oyster', text: 'Kral istiridyeyi yanlardan delme. Gövdesi dikey büyür, bu yüzden poşetin üstünü tamamen kesip aç.' },
  { id: 'raisa_hole_shiitake', text: 'Şiitake mantarında delik açma. Blok kahverengileşince poşeti soy, sonra soğuk şok ver.' },
];
const TAKES = 3;
const norm = (s) => s.toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9 ]/g, '').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const sim = (a, b) => { a = norm(a); b = norm(b); return 1 - lev(a, b) / Math.max(a.length, b.length); };
async function transcribe(buf) {
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gemini-transcribe-1', input: [{ type: 'audio', data: buf.toString('base64'), mime_type: 'audio/wav' }],
      generation_config: { transcription_config: { mode: { type: 'verbatim' }, language_codes: ['tr-TR'] } }, store: false }),
  });
  const j = await r.json();
  return j.steps?.flatMap((s) => s.content ?? []).filter((x) => x.text).map((x) => x.text).join(' ') ?? '';
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });
let failures = 0;
for (const v of VOICES) {
  let best = null;
  for (let t = 0; t < TAKES; t++) {
    const body = {
      model: 'gemini-3.8-flash-tts',
      input: [{ type: 'user_input', content: [{ type: 'text', text: v.text, annotations: [{ type: 'speech_metadata', style: STYLE }] }] }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: 'Sulafat' }] },
      store: false,
    };
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(90000),
    });
    if (!r.ok) { console.error(`FAIL ${v.id} take${t} HTTP ${r.status}`); continue; }
    const res = await r.json();
    const audio = res.steps?.flatMap((s) => s.content ?? []).find((x) => x.type === 'audio');
    if (!audio?.data) continue;
    const wavBuf = Buffer.from(audio.data, 'base64');
    const heard = await transcribe(wavBuf);
    const score = sim(v.text, heard);
    console.log(`  ${v.id} take${t + 1} skor=${score.toFixed(3)} duydum: ${heard}`);
    if (!best || score > best.score) best = { score, wavBuf, heard };
  }
  if (!best) { failures++; continue; }
  const wav = path.join(TMP_DIR, `${v.id}.wav`);
  const mp3 = path.join(OUT_DIR, `${v.id}.mp3`);
  fs.writeFileSync(wav, best.wavBuf);
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav, '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', mp3]);
  fs.unlinkSync(wav);
  console.log(`OK ${v.id}.mp3 (en iyi skor ${best.score.toFixed(3)})`);
}
fs.rmSync(TMP_DIR, { recursive: true, force: true });
process.exit(failures ? 1 : 0);