// Проверка учебного контента: структура, уникальность, корректность вариантов ответа.
// Запуск: npm run test:content
// Проверяет все курсы с каждым языком объяснений (nl, en — с русского; nl-uk, en-uk, nl-en):
// каждый — в отдельном процессе, потому что язык выбирается один раз при загрузке модулей
// (src/data/course.js и src/i18n/index.js читают localStorage).
// Сначала проверяются словари переводов (scripts/check-i18n.mjs).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { COURSE_KEYS, parseCourseKey } from '../src/data/localize.js';

const key = process.env.NEODEO_LANG;
if (!key) {
  let failed = false;
  console.log('===== Переводы =====');
  const i = spawnSync(process.execPath, [fileURLToPath(new URL('./check-i18n.mjs', import.meta.url))], { stdio: 'inherit' });
  if (i.status !== 0) failed = true;
  for (const l of COURSE_KEYS) {
    console.log(`\n===== Курс: ${l} =====`);
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, NEODEO_LANG: l } });
    if (r.status !== 0) failed = true;
  }
  process.exit(failed ? 1 : 0);
}
if (!COURSE_KEYS.includes(key)) { console.error(`Неизвестный курс ${key}`); process.exit(1); }
const { course: only, ui } = parseCourseKey(key);
const mem = { 'neodeo:lang': only, 'neodeo:ui': ui };
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };

await import('./lib/use-course.mjs');
const { TOPICS, WORDS, SENTENCES, GAPS, PLACEMENT, GRAMMAR, TEXTS, SONGS, LEVEL_IDS, ACHIEVEMENTS, GOALS, installPack, CATALOG, FREE_LEVELS, knownWordId } = await import('../src/data/index.js');
// Проверяем весь курс: бесплатную часть и платную (NeoDeo Plus)
const { pack, missing } = await import(`virtual:neodeo-course/${key}`);
const freeWordIds = WORDS.map((w) => w.id);
const catalogOk = CATALOG.topics.every((t) => !TOPICS.some((x) => x.id === t.id));
if (!installPack(pack)) { console.error('Не удалось подключить платную часть курса'); process.exit(1); }

const errors = [];
const warn = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const norm = (s) => String(s).trim().toLowerCase();
const dupes = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
const str = (v) => typeof v === 'string' && v.trim().length > 0;

// ---------- Перевод на язык объяснений ----------
if (missing.size) err('перевод', `нет перевода у ${missing.size} строк курса (node scripts/check-i18n.mjs content), например: «${[...missing][0].slice(0, 60)}»`);
if (ui !== 'ru') {
  for (const t of TOPICS) for (const w of t.words) if (ui === 'en' && w.tr) err(w.id, 'для английского интерфейса произношение русскими буквами не показывается');
  for (const t of TOPICS) for (const w of t.words) if (ui === 'uk' && /[ыэъё]/i.test(w.tr)) err(w.id, `в произношении остались русские буквы: «${w.tr}»`);
}

// ---------- Темы и слова ----------
for (const d of dupes(TOPICS.map((t) => t.id))) err('темы', `повтор id «${d}»`);
for (const d of dupes(WORDS.map((w) => w.id))) err('слова', `повтор id «${d}»`);
for (const t of TOPICS) {
  if (!LEVEL_IDS.includes(t.level)) err(t.id, `неизвестный уровень ${t.level}`);
  if (!str(t.title) || !str(t.icon)) err(t.id, 'нет названия или иконки');
  if (t.words.length < 6) err(t.id, `мало слов (${t.words.length}) — для урока нужно минимум 6`);
  for (const d of dupes(t.words.map((w) => norm(w.nl)))) err(t.id, `слово «${d}» повторяется`);
  const ru = t.words.map((w) => norm(w.ru));
  for (const d of dupes(ru)) warn.push(`${t.id}: одинаковый перевод «${d}» у разных слов (варианты ответа могут совпасть)`);
  for (const w of t.words) {
    if (!str(w.nl) || !str(w.ru)) err(w.id, 'пустое слово или перевод');
    if (/^(de|het)\s*$/i.test(w.nl)) err(w.id, 'слово состоит только из артикля');
  }
}

// ---------- Предложения ----------
for (const l of LEVEL_IDS) {
  const s = SENTENCES[l] || [];
  if (s.length < 8) err(`предложения ${l}`, `мало предложений (${s.length})`);
  for (const d of dupes(s.map((x) => norm(x.nl)))) err(`предложения ${l}`, `повтор «${d}»`);
  for (const x of s) {
    if (!str(x.nl) || !str(x.ru)) err(`предложения ${l}`, 'пустое предложение');
    if (x.nl.split(/\s+/).length < 2) err(`предложения ${l}`, `слишком короткое для упражнения «собери»: «${x.nl}»`);
  }
}

// ---------- Пропуски ----------
for (const l of LEVEL_IDS) {
  for (const [q, a, wrong, ru] of GAPS[l] || []) {
    const w = `пропуски ${l} «${q}»`;
    if (!q.includes('___')) err(w, 'нет пропуска ___');
    if (!str(a) || !str(ru)) err(w, 'нет ответа или перевода');
    if (!Array.isArray(wrong) || wrong.length < 1) err(w, 'нет неверных вариантов');
    if (wrong.some((x) => norm(x) === norm(a))) err(w, 'правильный ответ среди неверных');
    for (const d of dupes(wrong.map(norm))) err(w, `повтор варианта «${d}»`);
  }
}

// ---------- Тест на уровень ----------
for (const l of LEVEL_IDS) {
  const p = PLACEMENT[l] || [];
  if (p.length < 6) err(`тест ${l}`, `нужно 6 вопросов, есть ${p.length}`);
  for (const [q, opts] of p) {
    if (!str(q)) err(`тест ${l}`, 'пустой вопрос');
    if (!Array.isArray(opts) || opts.length < 3) err(`тест ${l} «${q}»`, 'меньше 3 вариантов');
    for (const d of dupes(opts.map(norm))) err(`тест ${l} «${q}»`, `повтор варианта «${d}»`);
  }
}

// ---------- Грамматика ----------
for (const d of dupes(GRAMMAR.map((g) => g.id))) err('грамматика', `повтор id «${d}»`);
for (const g of GRAMMAR) {
  const w = `грамматика ${g.id}`;
  if (!LEVEL_IDS.includes(g.level)) err(w, `неизвестный уровень ${g.level}`);
  if (!str(g.title) || !str(g.summary)) err(w, 'нет названия или описания');
  if (!g.sections?.length) err(w, 'нет разделов');
  for (const s of g.sections || []) {
    if (!str(s.h)) err(w, 'раздел без заголовка');
    if (s.table) {
      const n = s.table.head.length;
      s.table.rows.forEach((r, i) => { if (r.length !== n) err(w, `таблица «${s.h}», строка ${i + 1}: ${r.length} ячеек вместо ${n}`); });
    }
    for (const ex of s.ex || []) if (!Array.isArray(ex) || ex.length !== 2) err(w, `пример в «${s.h}» должен быть [nl, ru]`);
  }
  if ((g.exercises || []).length < 6) err(w, `мало упражнений (${g.exercises?.length || 0})`);
  for (const e of g.exercises || []) {
    const we = `${w} «${e.q || e.nl}»`;
    if (e.t === 'choice') {
      // Без ___ — вопрос «выберите правильный вариант» (вопрос на русском, варианты на нидерландском)
      if (!str(e.q)) err(we, 'пустой вопрос');
      if (!str(e.a) || !e.o?.length) err(we, 'нет ответа или вариантов');
      if (e.o.some((x) => norm(x) === norm(e.a))) err(we, 'правильный ответ среди неверных');
      for (const d of dupes(e.o.map(norm))) err(we, `повтор варианта «${d}»`);
    } else if (e.t === 'type') {
      if (!e.q.includes('___')) err(we, 'нет пропуска ___');
      if (!Array.isArray(e.a) || !e.a.length || !e.a.every(str)) err(we, 'ответы должны быть непустым массивом строк');
    } else if (e.t === 'order') {
      if (!str(e.nl) || e.nl.split(/\s+/).length < 3) err(we, 'предложение для сборки слишком короткое');
      if (!str(e.ru)) err(we, 'нет перевода');
    } else err(we, `неизвестный тип упражнения ${e.t}`);
  }
}

// ---------- Тексты ----------
for (const d of dupes(TEXTS.map((t) => t.id))) err('тексты', `повтор id «${d}»`);
for (const t of TEXTS) {
  const w = `текст ${t.id}`;
  if (!LEVEL_IDS.includes(t.level)) err(w, `неизвестный уровень ${t.level}`);
  if (!['dialog', 'text'].includes(t.kind)) err(w, `неизвестный вид ${t.kind}`);
  if ((t.lines || []).length < 4) err(w, 'слишком короткий');
  for (const l of t.lines || []) {
    if (l.length !== 3 || !str(l[1]) || !str(l[2])) err(w, `строка должна быть [кто, nl, ru]: ${JSON.stringify(l).slice(0, 60)}`);
    if (t.kind === 'dialog' && !str(l[0])) err(w, 'в диалоге у реплики нет говорящего');
  }
  if ((t.questions || []).length < 3) err(w, 'нужно минимум 3 вопроса');
  for (const [q, opts] of t.questions || []) {
    if (!str(q) || !Array.isArray(opts) || opts.length < 3) err(w, `вопрос «${q}»: меньше 3 вариантов`);
    for (const d of dupes((opts || []).map(norm))) err(w, `вопрос «${q}»: повтор варианта «${d}»`);
  }
  for (const g of t.glossary || []) if (!Array.isArray(g) || g.length !== 2) err(w, 'глоссарий должен быть [nl, ru]');
}

// ---------- Прочее ----------
for (const d of dupes(ACHIEVEMENTS.map((a) => a.id))) err('достижения', `повтор id «${d}»`);
for (const d of dupes(GOALS.map((g) => g.id))) err('цели', `повтор id «${d}»`);
// Цели должны совпадать со списком, разрешённым в базе данных
const DB_GOALS = ['move', 'work', 'study', 'exam', 'travel', 'family', 'fun'];
if (JSON.stringify(GOALS.map((g) => g.id).sort()) !== JSON.stringify([...DB_GOALS].sort())) err('цели', 'не совпадают со списком в миграции SQL');

// ---------- Песни (только нидерландский курс) ----------
for (const d of dupes(SONGS.map((x) => x.id))) err('песни', `повтор id «${d}»`);
for (const x of SONGS) {
  if (!LEVEL_IDS.includes(x.level)) err(`песня ${x.id}`, `неизвестный уровень ${x.level}`);
  if (!/^[\w-]{11}$/.test(x.yt || '')) err(`песня ${x.id}`, 'неверный id видео YouTube');
  if (!/^https:\/\//.test(x.lyrics || '')) err(`песня ${x.id}`, 'ссылка на текст должна быть https');
  if (!str(x.title) || !str(x.artist) || !str(x.about) || !str(x.theme)) err(`песня ${x.id}`, 'нет названия, исполнителя, темы или описания');
  if ((x.words || []).length < 8) err(`песня ${x.id}`, 'мало слов для разбора');
  for (const d of dupes((x.words || []).map((w) => norm(w[0])))) err(`песня ${x.id}`, `слово «${d}» повторяется`);
  for (const w of x.words || []) if (!str(w[0]) || !str(w[1])) err(`песня ${x.id}`, 'пустое слово или перевод');
}

// ---------- Произношение ----------
// Каждое слово и предложение, которое просят произнести, должно засчитываться само с собой.
// В английском другие варианты предложений — сокращения («What's» вместо «What is»): их тоже засчитываем полностью.
const { compareSpeech } = await import('../src/lib/speech.js');
for (const w of WORDS) {
  const { pct } = compareSpeech(w.nl, w.nl);
  if (pct !== 100) err(`произношение ${w.id}`, `«${w.nl}» совпадает само с собой только на ${pct}%`);
}
for (const l of LEVEL_IDS) for (const x of SENTENCES[l] || []) {
  const { pct } = compareSpeech(x.nl, x.nl);
  if (pct !== 100) err(`произношение ${l}`, `«${x.nl}» совпадает само с собой только на ${pct}%`);
  if (only === 'en') for (const a of x.alts) {
    const r = compareSpeech(x.nl, a).pct;
    if (r !== 100) err(`произношение ${l}`, `вариант «${a}» для «${x.nl}» засчитывается только на ${r}%`);
  }
}

// ---------- Бесплатная и платная части (NeoDeo Plus) ----------
if (!catalogOk) err('подписка', 'тема из витрины платных уроков есть и в бесплатной части');
for (const id of freeWordIds) if (!FREE_LEVELS.includes(id && WORDS.find((w) => w.id === id)?.level)) err('подписка', `слово ${id} платного уровня попало в бесплатную часть`);
for (const w of WORDS) if (!knownWordId(w.id)) err('подписка', `knownWordId не узнаёт ${w.id}`);
if (knownWordId('no-such-topic:0') || knownWordId(`${CATALOG.topics[0]?.id}:9999`)) err('подписка', 'knownWordId принимает несуществующее слово');
for (const [l, list] of Object.entries(CATALOG.placementWords)) {
  if (list.length < 12) err('подписка', `для теста на уровень ${l} мало слов (${list.length})`);
  for (const [id, nl] of list) {
    const w = WORDS.find((x) => x.id === id);
    if (!w || w.nl !== nl || w.level !== l) err('подписка', `слово для теста ${l} не совпадает с курсом: ${id}`);
  }
}
for (const t of CATALOG.topics) if (TOPICS.find((x) => x.id === t.id)?.words.length !== t.count) err('подписка', `витрина: неверное число слов в теме ${t.id}`);

// ---------- Итог ----------
const count = {
  темы: TOPICS.length, слова: WORDS.length,
  предложения: LEVEL_IDS.reduce((n, l) => n + SENTENCES[l].length, 0),
  пропуски: LEVEL_IDS.reduce((n, l) => n + GAPS[l].length, 0),
  'уроки грамматики': GRAMMAR.length,
  'упражнения грамматики': GRAMMAR.reduce((n, g) => n + g.exercises.length, 0),
  тексты: TEXTS.length,
};
console.log('\nКонтент NeoDeo:', Object.entries(count).map(([k, v]) => `${k} ${v}`).join(' · '));
if (warn.length) console.log(`\nПредупреждения (${warn.length}):\n  ` + warn.join('\n  '));
if (errors.length) {
  console.log(`\n❌ Ошибок: ${errors.length}\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log('\n✅ Контент в порядке\n');
