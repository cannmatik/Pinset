// TTS çıktılarını gemini-transcribe-1 ile geri yazıya çevirip metinle karşılaştırır (telaffuz kontrolü).
// Kullanım: node scripts/transcribe_check.mjs raisa_hole_oyster raisa_hole_king_oyster ...
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const m = fs.readFileSync(path.join(ROOT, '.env'), 'utf8').match(/^GEMINI_API_KEY\s*=\s*(.+)$/m);
const key = m[1].trim().replace(/^["']|["']$/g, '');
for (const id of process.argv.slice(2)) {
  const data = fs.readFileSync(path.join(ROOT, 'assets', 'audio', 'voice', `${id}.mp3`)).toString('base64');
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gemini-transcribe-1',
      input: [{ type: 'audio', data, mime_type: 'audio/mpeg' }],
      generation_config: { transcription_config: { mode: { type: 'verbatim' }, language_codes: ['tr-TR'] } },
      store: false,
    }),
  });
  const j = await r.json();
  const txt = j.steps?.flatMap((s) => s.content ?? []).filter((x) => x.text).map((x) => x.text).join(' ') ?? JSON.stringify(j).slice(0, 300);
  console.log(`${id} [HTTP ${r.status}]: ${txt}`);
}
