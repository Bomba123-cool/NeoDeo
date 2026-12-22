// Проверка пути и уроков: все шаги всех тем курса должны собираться и решаться.
//   node scripts/check-path.mjs nl | en | nl-uk | en-uk | nl-en   (без ключа — все по очереди)
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KEYS = ['nl', 'en', 'nl-uk', 'en-uk', 'nl-en'];
const key = process.argv[2];
if (!key) {
  const bad = KEYS.filter((k) => spawnSync(process.execPath, [fileURLToPath(import.meta.url), k], { stdio: 'inherit' }).status !== 0);
  process.exit(bad.length ? 1 : 0);
}
const [lang, ui = 'ru'] = key.split('-');
const mem = { 'neodeo:lang': lang, 'neodeo:ui': ui };
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; }, removeItem: (k) => { delete mem[k]; } };
await import('./lib/use-course.mjs');
const { LEVEL_IDS, topicsOf, WORD } = await import('../src/data/index.js');
const { pathOf, currentStep, stepDone } = await import('../src/lib/path.js');
const { stepItems, checkItems, explainWrong } = await import('../src/exercises/generators.js');
const { getState, markDone, finishExercise, answerWord } = await import('../src/lib/store.js');
const { TALKS } = await import('../src/data/talks.js');
const { checkTyped } = await import('../src/lib/utils.js');

const errors = [];
const no = (where, msg) => errors.push(`${where}: ${msg}`);
let items = 0, steps = 0;
function checkItem(where, it) {
  items++;
  const opts = (it.options || []).map((o) => (typeof o === 'string' ? o : o.ru));
  if (['choice', 'picture'].includes(it.kind)) {
    if (opts.filter((o) => o === it.answer).length !== 1) no(where, `верный ответ не один: ${it.answer}`);
    if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length || opts.length < 3) no(where, `варианты повторяются или их мало: ${opts}`);
  }
  if (it.kind === 'picture' && new Set(it.options.map((o) => o.img)).size !== 4) no(where, 'одинаковые картинки');
  if (it.kind === 'spell' && `${it.art ? `${it.art} ` : ''}${it.letters.join('')}` !== it.nl) no(where, `буквы не складываются в «${it.nl}»`);
  if (it.kind === 'order' && it.tokens.join(' ') !== it.answers[0]) no(where, 'фраза не складывается');
  if (it.kind === 'type' && checkTyped(it.answers[0], it.answers) !== 'exact') no(where, 'верный ответ не засчитан');
  if (it.kind === 'match' && new Set(it.pairs.map((p) => p.ru)).size !== it.pairs.length) no(where, `одинаковые переводы в парах: ${it.pairs.map((p) => p.ru)}`);
  if (it.wordId && it.kind === 'choice') for (const o of opts) if (o !== it.answer) { const e = explainWrong(it, o); if (e && !e.includes(o) && !e.some((x) => x.toLowerCase() === o.toLowerCase())) no(where, `неверное объяснение «${o}»: ${e}`); }
}
for (const talk of TALKS) for (const [i, x] of talk.turns.entries()) {
  const lines = [x.say, x.good, ...x.bad];
  if (x.bad.length !== 2 || lines.some((l) => !l.nl || !l.ru) || new Set(lines.map((l) => l.nl)).size !== 4) no(`разговор ${talk.id}`, `реплика ${i + 1}: не хватает строк или они повторяются`);
  if (lines.some((l) => /[а-яіїєґ]/i.test(l.nl) || (ui === 'en') === /[а-яіїєґ]/i.test(l.ru))) no(`разговор ${talk.id}`, `реплика ${i + 1}: перепутаны языки`);
}
for (const level of LEVEL_IDS.filter((l) => topicsOf(l).length)) {
  const units = pathOf(level);
  const all = units.flatMap((u) => u.steps);
  if (new Set(all.map((x) => x.key)).size !== all.length) no(level, 'ключи шагов повторяются');
  for (const u of units) {
    const learned = u.steps.filter((x) => x.kind === 'words').flatMap((x) => x.words.map((w) => w.id));
    if (learned.join() !== u.topic.words.map((w) => w.id).join()) no(u.topic.id, 'слова темы разложены по шагам с ошибкой');
  }
  // Проходим уровень от начала до конца: каждый раз «следующий шаг» должен быть новым
  for (let n = 0; ; n++) {
    const cur = currentStep(getState(), level);
    if (!cur) break;
    if (n > all.length) { no(level, `путь зациклился на ${cur.step.key}`); break; }
    const { step } = cur;
    const where = `${key} ${step.key}`;
    steps++;
    if (step.kind === 'words') {
      const list = stepItems(step.words);
      list.forEach((it) => checkItem(where, it));
      for (const w of step.words) {
        const own = list.filter((it) => it.wordId === w.id && !it.review && it.kind !== 'intro');
        if (own.filter((it) => it.last !== false).length !== 1) no(where, `итоговый вопрос по «${w.nl}» должен быть один`);
        answerWord(w.id, 'good');
        if (getState().srs[w.id].i !== 2) no(where, `первое повторение «${w.nl}» не через 2 дня`);
        answerWord(w.id, 'good');
        if (getState().srs[w.id].i !== 2) no(where, `повтор в тот же день сдвинул срок «${w.nl}»`);
      }
    } else if (step.kind === 'check') {
      const list = checkItems(step.topic);
      if (list.length !== step.words.length) no(where, 'в проверке не все слова');
      list.forEach((it) => checkItem(where, it));
    }
    if (step.kind === 'practice') finishExercise(step.key, 50); else markDone(step.key);
    if (!stepDone(getState(), step)) { no(where, 'шаг не отмечен пройденным'); break; }
  }
}
if (errors.length) { console.error(`❌ Путь ${key}: ошибок ${errors.length}\n  ${errors.slice(0, 15).join('\n  ')}`); process.exit(1); }
console.log(`✅ Путь ${key}: ${steps} шагов, ${items} заданий, слов ${Object.keys(WORD).length}`);
