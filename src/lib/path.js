// Путь по курсу: темы уровня разбиты на короткие шаги, между темами — грамматика и практика.
// Шаг пройден, если есть отметка в done (или best — для практики) либо все его слова уже выучены,
// поэтому у тех, кто занимался до появления пути, прогресс сохраняется.
import { TOPICS, topicsOf, grammarOf, textsOf } from '../data/index.js';
import { talksOf } from '../data/talks.js';
import { IS_APP } from './app.js';

const WORDS_PER_STEP = 5;
export const CHECK_PASS = 80; // % в проверке, чтобы закрыть тему
// Произношения в пути нет: без микрофона такой шаг не пройти. Оно остаётся в тренировках.
const PATH_MODES = ['gap', 'build', 'listen', 'translate', 'dictation'];

// Шаги одной темы: новые слова по 4–5 и проверка в конце
export function stepsOf(topic) {
  const n = topic.words.length;
  const parts = Math.max(1, Math.ceil(n / WORDS_PER_STEP));
  const steps = [];
  let from = 0;
  for (let i = 0; i < parts; i++) {
    const size = Math.floor(n / parts) + (i < n % parts ? 1 : 0);
    steps.push({ kind: 'words', id: String(i), topic, words: topic.words.slice(from, from + size), key: `step:${topic.id}:${i}`, to: `/path/${topic.id}/${i}` });
    from += size;
  }
  steps.push({ kind: 'check', id: 'check', topic, words: topic.words, key: `step:${topic.id}:check`, to: `/path/${topic.id}/check` });
  return steps;
}

function extrasOf(level) {
  const grammar = grammarOf(level).map((g) => ({ kind: 'grammar', id: g.id, lesson: g, key: `grammar:${g.id}`, to: `/grammar/${g.id}` }));
  const modes = PATH_MODES.map((m) => ({ kind: 'practice', id: m, mode: m, key: `${level}:${m}`, to: `/practice/${level}/${m}` }));
  const texts = IS_APP ? [] : textsOf(level).map((x) => ({ kind: 'text', id: x.id, text: x, key: `text:${x.id}`, to: `/texts/${x.id}` }));
  const talks = talksOf(level).map((x) => ({ kind: 'talk', id: x.id, talk: x, key: `talk:${x.id}`, to: `/talk/${x.id}` }));
  const out = [];
  for (let i = 0; i < Math.max(talks.length, grammar.length, modes.length, texts.length); i++) out.push(...[talks[i], grammar[i], modes[i], texts[i]].filter(Boolean));
  return out;
}

// Весь путь уровня: [{ topic, steps }]
export function pathOf(level) {
  const units = topicsOf(level).map((topic) => ({ topic, steps: stepsOf(topic) }));
  const extras = extrasOf(level);
  // Дополнительные шаги распределяем по темам равномерно, начиная со второй
  extras.forEach((e, i) => {
    const at = Math.min(units.length - 1, Math.floor(((i + 1) * units.length) / (extras.length + 1)));
    units[at]?.steps.push(e);
  });
  return units;
}

export function stepDone(s, step) {
  if (step.kind === 'practice') return s.best[step.key] != null;
  if (s.done[step.key]) return true;
  if (step.kind === 'words') return step.words.every((w) => s.known[w.id]);
  // Тему выучили раньше, без шагов: проверку не навязываем
  if (step.kind === 'check') return step.words.every((w) => s.known[w.id]) && !Object.keys(s.done).some((k) => k.startsWith(`step:${step.topic.id}:`));
  return false;
}
export const unitDone = (s, unit) => unit.steps.filter((x) => stepDone(s, x)).length;

// Где ученик сейчас: первый непройденный шаг уровня. after — ключ шага, после которого искать
export function currentStep(s, level, after = null) {
  const all = pathOf(level).flatMap((unit) => unit.steps.map((step) => ({ unit, step })));
  const from = after ? all.findIndex((x) => x.step.key === after) + 1 : 0;
  return all.slice(from).find((x) => !stepDone(s, x.step)) || all.find((x) => !stepDone(s, x.step)) || null;
}

export const findStep = (topicId, stepId) => {
  const topic = TOPICS.find((x) => x.id === topicId);
  return topic ? stepsOf(topic).find((x) => x.id === stepId) || null : null;
};
