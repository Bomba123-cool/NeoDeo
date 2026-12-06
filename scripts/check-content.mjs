// Проверка учебного контента: структура, уникальность, корректность вариантов ответа.
// Запуск: npm run test:content
import { TOPICS, WORDS, SENTENCES, GAPS, PLACEMENT, GRAMMAR, TEXTS, LEVEL_IDS, ACHIEVEMENTS, GOALS } from '../src/data/index.js';

const errors = [];
const warn = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const norm = (s) => String(s).trim().toLowerCase();
const dupes = (arr) => arr.filter((x, i) => arr.indexOf(x) !== i);
const str = (v) => typeof v === 'string' && v.trim().length > 0;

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
