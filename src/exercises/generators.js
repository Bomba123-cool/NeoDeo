// Генераторы заданий для разных упражнений
import { WORDS, WORD, SENTENCES, GAPS, LEVEL_IDS, FREE_LEVELS, wordsOf } from '../data/index.js';
import { pickFresh, getState, dueIds } from '../lib/store.js';
import { shuffle, sample, seeded, normalize, splitArticle } from '../lib/utils.js';
import { COURSE, LANG } from '../data/course.js';
import { t, UI } from '../i18n/index.js';

let seq = 0;
const uid = (s) => `${s}#${++seq}`;
const sessionLen = () => getState().settings.sessionLen || 8;
const translit = (w) => (getState().settings.translit && w.tr ? w.tr : null);

/* ---------- Отвлекающие варианты ---------- */
function distractors(word, field, n = 3, rnd = Math.random) {
  // Слово с тем же переводом (или то же слово с другим переводом) — тоже верный ответ, в неверные варианты не берём
  const eq = (a, b) => a.toLowerCase() === b.toLowerCase();
  const same = (w) => eq(w.nl, word.nl) || eq(w.ru, word.ru);
  const isPhrase = /\s/.test(word.nl) && word.nl.split(' ').length > 2;
  const alike = (w) => (/\s/.test(w.nl) && w.nl.split(' ').length > 2) === isPhrase;
  const topic = WORDS.filter((w) => w.topic === word.topic && !same(w));
  const level = WORDS.filter((w) => w.level === word.level && w.topic !== word.topic && !same(w) && alike(w));
  const pool = [...shuffle(topic, rnd), ...shuffle(level, rnd)];
  const out = [];
  for (const w of pool) {
    if (out.length >= n) break;
    if (!out.some((x) => x.toLowerCase() === w[field].toLowerCase())) out.push(w[field]);
  }
  return out;
}

/* ---------- Задания по слову ---------- */
export function wordChoice(w, dir = 'nl2ru', rnd = Math.random) {
  if (dir === 'nl2ru') {
    return {
      uid: uid(w.id), kind: 'choice', wordId: w.id, title: t('Выберите перевод'),
      prompt: { text: w.nl, lang: 'nl', speak: w.nl, translit: translit(w) },
      options: shuffle([w.ru, ...distractors(w, 'ru', 3, rnd)], rnd), answer: w.ru, optLang: UI,
    };
  }
  return {
    uid: uid(w.id), kind: 'choice', wordId: w.id, title: t('Как это {adv}?', { adv: COURSE.adv }),
    prompt: { text: w.ru, lang: UI },
    options: shuffle([w.nl, ...distractors(w, 'nl', 3, rnd)], rnd), answer: w.nl, optLang: 'nl',
  };
}
export const wordListen = (w) => ({
  uid: uid(w.id), kind: 'choice', wordId: w.id, title: t('Что вы услышали?'),
  prompt: { audio: true, speak: w.nl },
  options: shuffle([w.ru, ...distractors(w, 'ru', 3)]), answer: w.ru, optLang: UI,
});
export const wordType = (w) => ({
  uid: uid(w.id), kind: 'type', wordId: w.id, title: t('Напишите {adv}', { adv: COURSE.adv }),
  prompt: { text: w.ru, lang: UI, sub: /^(de|het) /.test(w.nl) ? t('Вместе с артиклем de или het') : null },
  // Синонимы с тем же переводом тоже верны: «бронировать» — reserveren и boeken
  answers: [w.nl, w.nl.replace(/[.!?]$/, ''), ...WORDS.filter((x) => x.id !== w.id && x.ru.toLowerCase() === w.ru.toLowerCase()).map((x) => x.nl)],
});
export const wordSpeak = (w) => ({ uid: uid(w.id), kind: 'speak', wordId: null, title: t('Повторите вслух'), nl: w.nl, ru: w.ru, tr: w.tr });
export const matchItem = (words) => ({
  uid: uid('match'), kind: 'match', title: t('Найдите пары'),
  pairs: words.map((w) => ({ id: w.id, nl: w.nl, ru: w.ru })),
});

/* ---------- Шаг пути: сначала показываем слово, потом спрашиваем ---------- */
const escapeRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Предложение курса, в котором встречается слово
function exampleFor(w) {
  const key = splitArticle(w.nl).rest.replace(/[.!?]$/, '');
  if (key.length < 2) return null;
  const re = new RegExp(`(^|[^\\p{L}])${escapeRe(key)}($|[^\\p{L}])`, 'iu');
  for (const l of LEVEL_IDS.slice(0, LEVEL_IDS.indexOf(w.level) + 1)) {
    const hit = (SENTENCES[l] || []).find((x) => re.test(x.nl) && normalize(x.nl) !== normalize(w.nl));
    if (hit) return { nl: hit.nl, ru: hit.ru };
  }
  return null;
}
export const wordIntro = (w) => ({
  uid: uid(w.id), kind: 'intro', wordId: w.id, title: t('Новое слово'), nl: w.nl, ru: w.ru, tr: translit(w), img: w.img || null, example: exampleFor(w),
});
// Слово → картинка. null, если для слова или вариантов не хватает разных картинок
export function wordPicture(w) {
  if (!w.img) return null;
  const pool = [...shuffle(WORDS.filter((x) => x.topic === w.topic)), ...shuffle(WORDS.filter((x) => x.level === w.level && x.topic !== w.topic))];
  const others = [];
  for (const x of pool) {
    if (others.length >= 3) break;
    if (x.img && x.img !== w.img && x.ru !== w.ru && !others.some((o) => o.img === x.img || o.ru === x.ru)) others.push(x);
  }
  if (others.length < 3) return null;
  return {
    uid: uid(w.id), kind: 'picture', wordId: w.id, title: t('Выберите картинку'),
    prompt: { text: w.nl, lang: 'nl', speak: w.nl, translit: translit(w) },
    options: shuffle([w, ...others]).map((x) => ({ img: x.img, ru: x.ru })), answer: w.ru,
  };
}
// Собрать слово из букв (у существительных ещё и выбрать артикль). null — если слово для этого не подходит
export function wordSpell(w) {
  const { art, rest } = splitArticle(w.nl);
  if (!/^\p{L}{3,9}$/u.test(rest)) return null;
  return { uid: uid(w.id), kind: 'spell', wordId: w.id, title: t('Соберите слово из букв'), ru: w.ru, img: w.img || null, art, letters: [...rest], nl: w.nl };
}
const wordOrder = (w) => {
  const tokens = w.nl.split(' ');
  if (tokens.length < 3) return null;
  return { uid: uid(w.id), kind: 'order', wordId: w.id, title: t('Составьте фразу'), ru: w.ru, tokens, answers: [w.nl] };
};
const wordRecall = (w, hard) => wordOrder(w) || (hard ? wordType(w) : wordSpell(w)) || wordType(w);
// В памяти слово отмечаем один раз за урок — по последнему заданию (last !== false)
const soft = (item) => ({ ...item, last: false });

export function stepItems(words) {
  const s = getState();
  const items = [];
  // 1. Знакомство парами: два новых слова, затем вопрос по каждому
  for (let i = 0; i < words.length; i += 2) {
    const pair = words.slice(i, i + 2);
    items.push(...pair.filter((w) => !s.known[w.id]).map(wordIntro));
    items.push(...shuffle(pair).map((w) => soft(wordPicture(w) || wordChoice(w, 'nl2ru'))));
  }
  // 2. Узнавание: пары, на слух и с родного языка
  if (words.length >= 3) items.push(matchItem(words.slice(0, 5)));
  items.push(...sample(words, Math.ceil(words.length * 0.6)).map((w, i) => soft(i % 2 ? wordListen(w) : wordChoice(w, 'ru2nl'))));
  // 3. До трёх слов из прошлых уроков, которые пора повторить
  const mine = new Set(words.map((w) => w.id));
  const old = dueIds(s).filter((id) => !mine.has(id)).slice(0, 3);
  items.push(...reviewItems(old).map((x) => ({ ...x, review: true })));
  // 4. Вспоминаем без подсказок
  items.push(...shuffle(words).map((w, i) => wordRecall(w, i % 3 === 2)));
  return items;
}
export const checkItems = (topic) => shuffle(topic.words).map((w, i) =>
  (i % 3 === 0 ? wordChoice(w, 'ru2nl') : i % 3 === 1 ? wordListen(w) : wordRecall(w, true)));

// Что на самом деле значит выбранный по ошибке вариант: [слово, перевод] или null
export function explainWrong(item, picked) {
  if (!picked || !item.wordId || !WORD[item.wordId]) return null;
  const got = normalize(picked);
  const own = WORD[item.wordId];
  const hit = (list) => list.find((w) => w.id !== own.id && (normalize(w.nl) === got || normalize(w.ru) === got));
  const w = hit(WORDS.filter((x) => x.topic === own.topic)) || hit(WORDS);
  return w && normalize(w.nl) !== normalize(own.nl) && normalize(w.ru) !== normalize(own.ru) ? [w.nl, w.ru] : null;
}

/* ---------- Упражнения по теме ---------- */
export function lessonItems(topic) {
  const words = pickFresh(`lesson:${topic.id}`, topic.words, 6);
  const kinds = [(w) => wordChoice(w, 'nl2ru'), wordListen, (w) => wordChoice(w, 'ru2nl'), wordType, (w) => wordChoice(w, 'nl2ru'), (w) => wordChoice(w, 'ru2nl')];
  const items = words.map((w, i) => kinds[i % kinds.length](w));
  const pairs = sample(topic.words, Math.min(5, topic.words.length));
  items.splice(3, 0, matchItem(pairs));
  return items;
}
export const quizItems = (topic) =>
  pickFresh(`quiz:${topic.id}`, topic.words, sessionLen()).map((w, i) => wordChoice(w, i % 2 ? 'ru2nl' : 'nl2ru'));
export const writeItems = (topic) => pickFresh(`write:${topic.id}`, topic.words, sessionLen()).map(wordType);
export const listenWordItems = (topic) => pickFresh(`listenw:${topic.id}`, topic.words, sessionLen()).map(wordListen);
export const speakWordItems = (topic) => pickFresh(`speakw:${topic.id}`, topic.words, Math.min(6, topic.words.length)).map(wordSpeak);
export function matchItems(topic) {
  const words = pickFresh(`match:${topic.id}`, topic.words, Math.min(10, topic.words.length));
  return words.length >= 10 ? [matchItem(words.slice(0, 5)), matchItem(words.slice(5, 10))] : [matchItem(words.slice(0, 5))];
}

/* ---------- Упражнения уровня (предложения) ---------- */
const sentenceAnswers = (s) => [s.nl, ...s.alts];
export const buildItems = (level) =>
  pickFresh(`build:${level}`, SENTENCES[level], sessionLen()).map((s) => ({
    uid: uid(s.id), kind: 'order', title: t('Составьте предложение'), ru: s.ru, tokens: s.nl.split(' '), answers: sentenceAnswers(s),
  }));
export const gapItems = (level) =>
  pickFresh(`gap:${level}`, GAPS[level], sessionLen(), (g) => g[0]).map(([q, a, wrong, ru]) => ({
    uid: uid(q), kind: 'choice', title: t('Заполните пропуск'),
    prompt: { text: q, lang: 'nl', gap: true, sub: ru }, options: shuffle([a, ...wrong]), answer: a, optLang: 'nl',
  }));
export function listenSentenceItems(level) {
  const all = SENTENCES[level];
  return pickFresh(`listen:${level}`, all, sessionLen()).map((s) => ({
    uid: uid(s.id), kind: 'choice', title: t('О чём эта фраза?'),
    prompt: { audio: true, speak: s.nl },
    options: shuffle([s.ru, ...sample(all.filter((x) => x.id !== s.id), 3).map((x) => x.ru)]), answer: s.ru, optLang: UI,
  }));
}
export const dictationItems = (level) =>
  pickFresh(`dict:${level}`, SENTENCES[level], Math.min(6, sessionLen())).map((s) => ({
    uid: uid(s.id), kind: 'type', title: t('Диктант: запишите услышанное'),
    prompt: { audio: true, speak: s.nl }, answers: sentenceAnswers(s), loose: true, placeholder: t('Что вы услышали?'),
  }));
export const translateItems = (level) =>
  pickFresh(`tr:${level}`, SENTENCES[level], Math.min(6, sessionLen())).map((s) => ({
    uid: uid(s.id), kind: 'type', title: t('Переведите на {acc}', { acc: COURSE.acc }),
    prompt: { text: s.ru, lang: UI }, answers: sentenceAnswers(s), loose: true, placeholder: t('Перевод…'),
  }));
export const speakSentenceItems = (level) =>
  pickFresh(`speak:${level}`, SENTENCES[level], 6).map((s) => ({ uid: uid(s.id), kind: 'speak', title: t('Повторите вслух'), nl: s.nl, ru: s.ru }));

/* ---------- Грамматика и тексты ---------- */
export function grammarItems(lesson) {
  return shuffle(lesson.exercises).map((e, i) => {
    if (e.t === 'order') {
      return { uid: uid(`${lesson.id}:${i}`), kind: 'order', title: t('Составьте предложение'), ru: e.ru, tokens: e.nl.split(' '), answers: [e.nl, ...(e.alts || [])] };
    }
    if (e.t === 'type') {
      return {
        uid: uid(`${lesson.id}:${i}`), kind: 'type', title: t('Впишите пропущенное слово'),
        prompt: { text: e.q, lang: 'nl', gap: true, sub: [e.ru, e.hint && `(${e.hint})`].filter(Boolean).join(' ') },
        answers: e.a, placeholder: t('Пропущенное слово'),
      };
    }
    const gap = e.q.includes('___');
    return {
      uid: uid(`${lesson.id}:${i}`), kind: 'choice', title: gap ? t('Выберите правильный вариант') : t('Выберите ответ'),
      prompt: gap ? { text: e.q, lang: 'nl', gap: true, sub: e.ru } : { text: e.q, lang: UI, sub: e.ru },
      options: shuffle([e.a, ...e.o]), answer: e.a, optLang: 'nl',
    };
  });
}
export const textItems = (text) =>
  text.questions.map(([q, opts], i) => ({
    uid: uid(`${text.id}:${i}`), kind: 'choice', title: t('Вопрос по тексту'),
    prompt: { text: q, lang: UI }, options: shuffle(opts), answer: opts[0], optLang: UI,
  }));

/* ---------- Повторение ---------- */
export function reviewItems(ids) {
  const s = getState();
  return ids.map((id, i) => {
    const w = WORD[id];
    const card = s.srs[id];
    const strong = card && card.i >= 4;
    const r = i % 4;
    if (strong) return r === 0 ? wordListen(w) : r === 1 ? wordChoice(w, 'ru2nl') : wordType(w);
    return r === 0 ? wordChoice(w, 'nl2ru') : r === 1 ? wordListen(w) : r === 2 ? wordChoice(w, 'ru2nl') : wordChoice(w, 'nl2ru');
  });
}

// Если повторять нечего — тренировка случайных изученных слов
export function practiceKnownItems(n = 10) {
  const known = Object.keys(getState().known).filter((id) => WORD[id]);
  return sample(known, n).map((id, i) => (i % 3 === 0 ? wordType(WORD[id]) : wordChoice(WORD[id], i % 2 ? 'ru2nl' : 'nl2ru')));
}

/* ---------- Вызов дня: одинаковые задания для всех ---------- */
// Только бесплатные уровни: у подписчиков и у остальных задания должны совпадать
export const CHALLENGE_LEN = 10;
export function challengeItems(day, rnd) {
  const words = shuffle(WORDS.filter((w) => FREE_LEVELS.includes(w.level) && w.nl.split(' ').length <= 3), rnd).slice(0, 7);
  const gaps = shuffle(FREE_LEVELS.flatMap((l) => GAPS[l]), rnd).slice(0, 3);
  const items = [
    ...words.map((w, i) => ({ ...wordChoice(w, i % 2 ? 'ru2nl' : 'nl2ru', rnd), wordId: null })),
    ...gaps.map(([q, a, wrong, ru]) => ({
      uid: uid(q), kind: 'choice', title: t('Заполните пропуск'),
      prompt: { text: q, lang: LANG, gap: true, sub: ru }, options: shuffle([a, ...wrong], rnd), answer: a, optLang: 'nl',
    })),
  ];
  return shuffle(items, rnd).map((it) => ({ ...it, prompt: { ...it.prompt, speak: undefined } }));
}

// Дуэль с другом: 10 заданий уровня из общего «зерна» — у обоих игроков одинаковые задания
export const DUEL_LEN = 10;
export function duelItems(seed, level) {
  const rnd = seeded(`duel:${seed}:${level}`);
  const lv = LEVEL_IDS.includes(level) ? level : 'A1';
  const pool = WORDS.filter((w) => w.level === lv && w.nl.split(' ').length <= 3);
  const words = shuffle(pool, rnd).slice(0, 7);
  const gaps = shuffle(GAPS[lv] || [], rnd).slice(0, 3);
  const items = [
    ...words.map((w, i) => ({ ...wordChoice(w, i % 2 ? 'ru2nl' : 'nl2ru', rnd), wordId: null })),
    ...gaps.map(([q, a, wrong, ru]) => ({
      uid: uid(q), kind: 'choice', title: t('Заполните пропуск'),
      prompt: { text: q, lang: LANG, gap: true, sub: ru }, options: shuffle([a, ...wrong], rnd), answer: a, optLang: 'nl',
    })),
  ];
  return shuffle(items, rnd).map((it) => ({ ...it, prompt: { ...it.prompt, speak: undefined } }));
}

export { wordsOf };

/* ---------- Музыка: упражнение по песне ---------- */
export function songItems(song, songs) {
  const words = song.words.map(([nl, ru], i) => ({ id: `song:${song.id}:${i}`, nl, ru }));
  const others = (w, field) => sample(words.filter((x) => x.id !== w.id), 3).map((x) => x[field]);
  const kinds = [
    (w) => ({ uid: uid(w.id), kind: 'choice', title: t('Выберите перевод'), prompt: { text: w.nl, lang: 'nl', speak: w.nl }, options: shuffle([w.ru, ...others(w, 'ru')]), answer: w.ru, optLang: UI }),
    (w) => ({ uid: uid(w.id), kind: 'choice', title: t('Как это звучало в песне?'), prompt: { text: w.ru, lang: UI }, options: shuffle([w.nl, ...others(w, 'nl')]), answer: w.nl, optLang: 'nl' }),
    (w) => ({ uid: uid(w.id), kind: 'choice', title: t('Что вы услышали?'), prompt: { audio: true, speak: w.nl }, options: shuffle([w.ru, ...others(w, 'ru')]), answer: w.ru, optLang: UI }),
    (w) => ({
      uid: uid(w.id), kind: 'type', title: t('Напишите слово из песни'),
      prompt: { text: w.ru, lang: UI, sub: /^(de|het) /.test(w.nl) ? t('Вместе с артиклем de или het') : null },
      answers: [w.nl],
    }),
  ];
  const items = pickFresh(`song:${song.id}`, words, 7).map((w, i) => kinds[i % kinds.length](w));
  items.splice(3, 0, matchItem(sample(words, 5)));
  const themes = sample(songs.filter((s) => s.id !== song.id), 3).map((s) => s.theme);
  items.unshift({
    uid: uid(`${song.id}:theme`), kind: 'choice', title: t('О чём эта песня?'),
    prompt: { text: song.title, lang: UI, sub: song.artist }, options: shuffle([song.theme, ...themes]), answer: song.theme, optLang: UI,
  });
  return items;
}
