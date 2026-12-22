// Проверяет сборку приложения (dist-app): в ней не должно быть подписки, промокодов и уроков B1–B2.
// Запускается сама после npm run build:app.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = new URL('../dist-app/', import.meta.url).pathname;
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|html|css|json)$/.test(f)) files.push(p); } })(dir);
const BAD = [/NeoDeo Plus/, /Polar/i, /промокод/i, /promo[_ ]?code/i, /\/premium\b/, /4,99|39,99/, /youtube/i];
let failed = 0;
for (const f of files) {
  const s = readFileSync(f, 'utf8');
  for (const re of BAD) {
    const m = s.match(re);
    if (m) { failed++; console.log(`  ✗ ${f.slice(dir.length)}: …${s.slice(Math.max(0, m.index - 60), m.index + 80).replace(/\n/g, ' ')}…`); }
  }
}
if (failed) { console.log(`❌ В сборке приложения осталось лишнее: ${failed}`); process.exit(1); }
console.log(`✅ В сборке приложения нет подписки и промокодов (файлов: ${files.length})`);
