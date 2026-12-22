// Локальное состояние приложения: прогресс, настройки, профиль обучения.
// Хранится в localStorage и синхронизируется с сервером (см. lib/auth.jsx).
import { useSyncExternalStore } from 'react';
import { today, addDays, shuffle, debounce, userTimezone } from './utils.js';
import { newCard, review } from './srs.js';
import { WORD, GRAMMAR, TEXTS, knownWordId } from '../data/index.js';
import { LANG, saveLang, COURSES_FOR } from '../data/course.js';
import { UI, UI_LANGS, saveUi } from '../i18n/index.js';
import { levelStart } from './levels.js';

const KEY = 'neodeo:v3';
const LEGACY_KEY = 'neodeo:v2';

export const DEFAULT_SETTINGS = {
  theme: 'system',      // light | dark | system
  accent: 'orange',     // orange | blue | green | violet | pink | teal
  textScale: 1,         // 0.9 – 1.3
  font: 'onest',        // onest | system | serif
  radius: 'soft',       // soft | sharp
  density: 'normal',    // normal | compact
  motion: 'system',     // system | full | reduced
  sounds: true,
  translit: true,       // показывать примерное произношение
  autoplay: true,       // автоматически озвучивать слова
  rate: 0.9,            // скорость речи
  voice: '',
  sessionLen: 8,        // заданий в упражнении
  ui: '',               // язык интерфейса, выбранный явно (ru | uk | en); хранится и в профиле на сервере
  uiAt: 0,              // когда выбран — при входе с другого устройства побеждает более новый выбор
};

export const DEFAULT_PROFILE = {
  goals: [],
  level: null,
  dailyGoal: 50,
  studyDays: [1, 2, 3, 4, 5, 6, 7],
  reminderHour: 19,
  emailReminders: false,
  timezone: userTimezone(),
};

const fresh = () => ({
  v: 3,
  lang: LANG,         // язык, чей прогресс лежит в known/srs/best/done/seen
  courses: {},        // прогресс остальных языков: { en: { known, srs, best, done, seen, level } }
  onboarded: false,
  profile: { ...DEFAULT_PROFILE },
  settings: { ...DEFAULT_SETTINGS },
  xp: 0,
  daily: {},          // { 'YYYY-MM-DD': xp }
  streak: 0,
  lastDay: null,
  known: {},          // { wordId: 1 }
  srs: {},            // { wordId: card }
  best: {},           // { key: pct }
  done: {},           // { 'grammar:id' | 'text:id' | 'test' : 'YYYY-MM-DD' }
  stats: { exercises: 0, perfect: 0, speakOk: 0, reviews: 0, challenges: 0, answers: 0, correct: 0 },
  achievements: {},   // { id: 'YYYY-MM-DD' }
  seen: {},           // очереди «давно не показанных» заданий
  later: {},          // незаконченное: { ключ упражнения: { path, title, items, at } }
  day: null,          // счётчики сегодняшнего дня для заданий дня: { d, answers, correct, exercises, perfect, reviews, words, combo, speak, duels }
  claimed: {},        // разовые награды: задания дня, сундуки, победы в дуэлях { ключ: 'YYYY-MM-DD' }
  quests: null,       // задания дня: { d: 'YYYY-MM-DD', ids: [...] }
  updatedAt: 0,
});

// Сохранённое состояние + значения по умолчанию для полей, которых в нём ещё нет
function hydrate(s) {
  const base = fresh();
  return {
    ...base, ...s,
    profile: { ...base.profile, ...s.profile },
    settings: { ...base.settings, ...s.settings },
    stats: { ...base.stats, ...s.stats },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return hydrate(JSON.parse(raw));
    // Перенос прогресса из первой версии сайта
    const old = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null');
    if (old && typeof old === 'object') {
      const s = fresh();
      for (const id of Object.keys(old.known || {})) if (knownWordId(id)) { s.known[id] = 1; s.srs[id] = newCard(); }
      s.xp = Math.max(0, Math.min(100000, +old.xp || 0));
      s.best = typeof old.best === 'object' && old.best ? { ...old.best } : {};
      if (['A1', 'A2', 'B1', 'B2'].includes(old.level)) s.profile.level = old.level;
      return s;
    }
  } catch { /* повреждённые данные — начинаем заново */ }
  return fresh();
}

// Поля, которые у каждого языка свои. XP, серия, статистика и достижения общие.
const COURSE_FIELDS = ['known', 'srs', 'best', 'done', 'seen', 'later'];
// Только на этом устройстве, на сервер не отправляются
const LOCAL_FIELDS = ['seen', 'later'];
const emptyCourse = () => ({ known: {}, srs: {}, best: {}, done: {}, seen: {}, later: {}, level: null });
const courseOf = (s) => ({ ...Object.fromEntries(COURSE_FIELDS.map((k) => [k, s[k]])), level: s.profile.level });

// Если сохранённое состояние относится к другому языку — меняем прогресс местами
function activate(s) {
  const cur = s.lang || 'nl';
  if (cur === LANG) return { ...s, lang: LANG };
  const courses = { ...(s.courses || {}), [cur]: courseOf(s) };
  const next = { ...emptyCourse(), ...(courses[LANG] || {}) };
  delete courses[LANG];
  return {
    ...s,
    ...Object.fromEntries(COURSE_FIELDS.map((k) => [k, next[k] || {}])),
    profile: { ...s.profile, level: next.level || null },
    lang: LANG,
    courses,
  };
}

let state = activate(load());
const subs = new Set();
const events = new EventTarget();

const persist = debounce(() => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* приватный режим или нет места */ }
}, 250);
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => persist.flush());
  // Сайт открыт в двух вкладках: берём то, что сохранила другая, иначе эта вкладка
  // при следующем сохранении стёрла бы её прогресс своим старым
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      const next = activate(hydrate(JSON.parse(e.newValue)));
      persist.cancel();
      state = next;
      subs.forEach((fn) => fn());
    } catch { /* повреждённая запись — оставляем своё */ }
  });
}

export const getState = () => state;
export function setState(update, { silent = false } = {}) {
  const next = typeof update === 'function' ? update(state) : { ...state, ...update };
  if (next === state) return;
  state = { ...next, updatedAt: Date.now() };
  persist();
  if (!silent) checkAchievements();
  subs.forEach((fn) => fn());
}
export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
export function useStore(selector = (s) => s) {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}
export const on = (name, fn) => {
  const h = (e) => fn(e.detail);
  events.addEventListener(name, h);
  return () => events.removeEventListener(name, h);
};
export const emit = (name, detail) => events.dispatchEvent(new CustomEvent(name, { detail }));

/* ---------- Производные значения ---------- */
export const todayXP = (s = state) => s.daily[today()] || 0;
export function currentStreak(s = state) {
  if (!s.lastDay) return 0;
  const t = today();
  return s.lastDay === t || s.lastDay === addDays(t, -1) ? s.streak : 0;
}
export const knownCount = (s = state) => Object.keys(s.known).length;
export const dueIds = (s = state, day = today()) =>
  Object.entries(s.srs).filter(([id, c]) => WORD[id] && c.d <= day).sort((a, b) => a[1].d.localeCompare(b[1].d)).map(([id]) => id);

/* ---------- Счётчики дня (для заданий дня) ---------- */
export const dayStats = (s = state) => (s.day?.d === today() ? s.day : { d: today() });
const bumpDay = (s, patch) => {
  const cur = dayStats(s);
  const next = { ...cur };
  for (const [k, v] of Object.entries(patch)) next[k] = k === 'combo' ? Math.max(cur.combo || 0, v) : (cur[k] || 0) + v;
  return { ...s, day: next };
};
export function trackDay(patch) { setState((s) => bumpDay(s, patch), { silent: true }); }

// Разовая награда: true, если ключ ещё не забирали (и сразу помечает его).
// Отметки старше 60 дней удаляем — награды привязаны к свежим событиям.
const CLAIM_DAYS = 60;
export function claimOnce(key) {
  if (state.claimed?.[key]) return false;
  const from = addDays(today(), -CLAIM_DAYS);
  setState((s) => {
    const claimed = Object.fromEntries(Object.entries(s.claimed || {}).filter(([, d]) => d >= from));
    return { ...s, claimed: { ...claimed, [key]: today() } };
  }, { silent: true });
  return true;
}
export function setQuests(ids) {
  setState((s) => ({ ...s, quests: { d: today(), ids } }), { silent: true });
}
export const isClaimed = (key, s = state) => !!s.claimed?.[key];

// Лучшее комбо (правильные ответы подряд)
export function recordCombo(n) {
  setState((s) => {
    if ((s.stats.maxCombo || 0) >= n && (dayStats(s).combo || 0) >= n) return s;
    return bumpDay({ ...s, stats: { ...s.stats, maxCombo: Math.max(s.stats.maxCombo || 0, n) } }, { combo: n });
  });
}
export function setStatMax(name, v) {
  setState((s) => ((s.stats[name] || 0) >= v ? s : { ...s, stats: { ...s.stats, [name]: v } }));
}

/* ---------- Действия ---------- */
export function addXP(n) {
  if (!(n > 0)) return;
  const t = today();
  setState((s) => {
    const streak = s.lastDay === t ? s.streak : s.lastDay === addDays(t, -1) ? s.streak + 1 : 1;
    return { ...s, xp: s.xp + n, daily: { ...s.daily, [t]: (s.daily[t] || 0) + n }, streak, lastDay: t };
  });
  emit('xp', n);
}

// Ответ по слову: добавляет его в «выученные» и в очередь повторения
export function answerWord(id, grade) {
  if (!WORD[id]) return;
  // Срок повторения ещё не пришёл: верный ответ не удлиняет интервал, иначе несколько
  // упражнений подряд за один вечер отодвинули бы слово на недели
  const early = state.srs[id];
  if (grade !== 'again' && state.known[id] && early && early.d > today()) return;
  setState((s) => {
    const card = review(s.srs[id] || (grade === 'again' ? null : newCard()), grade);
    const known = grade === 'again' ? s.known : { ...s.known, [id]: 1 };
    const fresh = grade !== 'again' && !s.known[id];
    return fresh ? bumpDay({ ...s, srs: { ...s.srs, [id]: card }, known }, { words: 1 }) : { ...s, srs: { ...s.srs, [id]: card }, known };
  });
}
export function reviewWord(id, grade) {
  answerWord(id, grade);
  setState((s) => bumpDay({ ...s, stats: { ...s.stats, reviews: s.stats.reviews + 1 } }, { reviews: 1 }));
}
export function setKnown(id, on) {
  setState((s) => {
    const known = { ...s.known };
    const srs = { ...s.srs };
    if (on) { known[id] = 1; if (!srs[id]) srs[id] = review(newCard(), 'good'); }
    else { delete known[id]; delete srs[id]; }
    return { ...s, known, srs };
  });
}

export function recordAnswer(ok) {
  setState((s) => bumpDay({ ...s, stats: { ...s.stats, answers: s.stats.answers + 1, correct: s.stats.correct + (ok ? 1 : 0) } }, { answers: 1, correct: ok ? 1 : 0 }), { silent: true });
}

export function finishExercise(key, pct) {
  const h = new Date().getHours();
  setState((s) => bumpDay({
    ...s,
    best: key ? { ...s.best, [key]: Math.max(s.best[key] || 0, pct) } : s.best,
    stats: {
      ...s.stats, exercises: s.stats.exercises + 1, perfect: s.stats.perfect + (pct === 100 ? 1 : 0),
      night: (s.stats.night || 0) + (h < 5 ? 1 : 0), early: (s.stats.early || 0) + (h >= 5 && h < 7 ? 1 : 0),
    },
  }, { exercises: 1, perfect: pct === 100 ? 1 : 0 }));
}
export function markDone(key) {
  setState((s) => (s.done[key] ? s : { ...s, done: { ...s.done, [key]: today() } }));
}
const DAY_OF_STAT = { speakOk: 'speak', duels: 'duels' };
export function bumpStat(name, by = 1) {
  setState((s) => {
    const next = { ...s, stats: { ...s.stats, [name]: (s.stats[name] || 0) + by } };
    return DAY_OF_STAT[name] ? bumpDay(next, { [DAY_OF_STAT[name]]: by }) : next;
  });
}
export function updateSettings(patch) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }), { silent: true });
}
export function updateProfile(patch) {
  setState((s) => ({ ...s, profile: { ...s.profile, ...patch } }), { silent: true });
}
export function setOnboarded(v = true) { setState({ onboarded: v }, { silent: true }); }
// Начать учёбу заново. Отметки о полученных наградах остаются, чтобы их нельзя было забрать второй раз.
// keepXp — для вошедших: опыт, серия и место в рейтинге хранятся на сервере и не сбрасываются.
export function resetProgress({ keepXp = false } = {}) {
  setState((s) => ({
    ...fresh(), onboarded: s.onboarded, profile: s.profile, settings: s.settings, claimed: s.claimed, quests: s.quests,
    ...(keepXp ? { xp: s.xp, streak: s.streak, lastDay: s.lastDay, daily: s.daily } : {}),
  }), { silent: true });
}
export function resetAll() { state = fresh(); persist.flush(); subs.forEach((fn) => fn()); }

// Смена изучаемого языка: сохраняем всё и перезагружаем страницу с другим курсом
export function switchLanguage(lang, hash = '#/') {
  if (lang === LANG) return;
  persist.flush();
  saveLang(lang);
  window.location.hash = hash;
  window.location.reload();
}
export const otherCourses = (s = state) => s.courses || {};

// Смена языка интерфейса (объяснений): запоминаем на устройстве и в профиле, перезагружаем страницу.
// С английского учат только нидерландский — английский курс тогда переключается на нидерландский.
export function switchUi(lang, hash) {
  if (!UI_LANGS[lang]) return;
  setState((s) => ({ ...s, settings: { ...s.settings, ui: lang, uiAt: Date.now() } }), { silent: true });
  persist.flush();
  saveUi(lang);
  if (!COURSES_FOR[lang].includes(LANG)) saveLang(COURSES_FOR[lang][0]);
  if (lang === UI) return;
  if (hash) window.location.hash = hash;
  window.location.reload();
}

/* ---------- Незаконченное: отложенные и брошенные на середине упражнения ---------- */
const LATER_MAX = 30;       // записей
const LATER_ITEMS = 40;     // заданий в записи
export const laterList = (s = state) =>
  Object.entries(s.later || {}).map(([key, e]) => ({ key, ...e })).sort((a, b) => b.at - a.at);
export const laterCount = (s = state) => Object.keys(s.later || {}).length;
export const getLater = (key) => (state.later || {})[key] || null;
export function saveLater(key, { path, title, items }) {
  if (!key || !path || !items?.length) return;
  setState((s) => {
    const later = { ...(s.later || {}), [key]: { path, title, items: items.slice(0, LATER_ITEMS), at: Date.now() } };
    const keys = Object.keys(later).sort((a, b) => later[b].at - later[a].at);
    for (const k of keys.slice(LATER_MAX)) delete later[k];
    return { ...s, later };
  }, { silent: true });
}
export function dropLater(key) {
  setState((s) => {
    if (!s.later?.[key]) return s;
    const later = { ...s.later };
    delete later[key];
    return { ...s, later };
  }, { silent: true });
}

// Выбор заданий без повторов: сначала ещё не показанные, потом самые давние
export function pickFresh(key, pool, n, idOf = (x) => x.id) {
  const byKey = new Map(pool.map((x) => [idOf(x), x]));
  const order = (state.seen[key] || []).filter((id) => byKey.has(id));
  const shown = new Set(order);
  const unseen = shuffle(pool.filter((x) => !shown.has(idOf(x))));
  const picked = [...unseen, ...order.map((id) => byKey.get(id))].slice(0, n);
  const ids = new Set(picked.map(idOf));
  const next = [...order.filter((id) => !ids.has(id)), ...ids];
  // Без уведомления подписчиков: функция вызывается во время отрисовки, а очередь нигде не показывается
  state = { ...state, seen: { ...state.seen, [key]: next } };
  persist();
  return shuffle(picked);
}

/* ---------- Достижения ---------- */
const RULES = {
  first: (s) => s.stats.exercises >= 1,
  words10: (s) => knownCount(s) >= 10,
  words50: (s) => knownCount(s) >= 50,
  words150: (s) => knownCount(s) >= 150,
  words300: (s) => knownCount(s) >= 300,
  streak3: (s) => s.streak >= 3,
  streak7: (s) => s.streak >= 7,
  streak30: (s) => s.streak >= 30,
  perfect: (s) => s.stats.perfect >= 1,
  grammar5: (s) => GRAMMAR.filter((g) => s.done[`grammar:${g.id}`]).length >= 5,
  reader3: (s) => TEXTS.filter((t) => s.done[`text:${t.id}`]).length >= 3,
  speaker: (s) => s.stats.speakOk >= 10,
  review100: (s) => s.stats.reviews >= 100,
  challenge: (s) => s.stats.challenges >= 1,
  goal: (s) => todayXP(s) >= s.profile.dailyGoal,
  xp1000: (s) => s.xp >= 1000,
  words500: (s) => knownCount(s) >= 500,
  streak14: (s) => s.streak >= 14,
  streak100: (s) => s.streak >= 100,
  perfect10: (s) => s.stats.perfect >= 10,
  combo10: (s) => (s.stats.maxCombo || 0) >= 10,
  combo25: (s) => (s.stats.maxCombo || 0) >= 25,
  answers1000: (s) => s.stats.answers >= 1000,
  xp5000: (s) => s.xp >= 5000,
  xp10000: (s) => s.xp >= 10000,
  level10: (s) => s.xp >= levelStart(10),
  friend: (s) => (s.stats.friends || 0) >= 1,
  friends5: (s) => (s.stats.friends || 0) >= 5,
  duel: (s) => (s.stats.duels || 0) >= 1,
  duelwin5: (s) => (s.stats.duelWins || 0) >= 5,
  racewin: (s) => (s.stats.raceWins || 0) >= 1,
  quests: (s) => (s.stats.questDays || 0) >= 1,
  quests10: (s) => (s.stats.questDays || 0) >= 10,
  chest: (s) => (s.stats.chests || 0) >= 1,
  night: (s) => (s.stats.night || 0) >= 1,
  early: (s) => (s.stats.early || 0) >= 1,
  song: (s) => Object.keys(s.done).some((k) => k.startsWith('song:')),
  bilingual: (s) => Object.values(s.courses || {}).some((c) => Object.keys(c.known || {}).length >= 10) && knownCount(s) >= 10,
};
function checkAchievements() {
  const got = [];
  for (const [id, rule] of Object.entries(RULES)) {
    if (!state.achievements[id] && rule(state)) got.push(id);
  }
  if (!got.length) return;
  const t = today();
  state = { ...state, achievements: { ...state.achievements, ...Object.fromEntries(got.map((id) => [id, t])) } };
  persist();
  got.forEach((id) => emit('achievement', id));
}

/* ---------- Данные для синхронизации с сервером ---------- */
export const progressSnapshot = (s = state) => {
  const from = addDays(today(), -120);
  const daily = Object.fromEntries(Object.entries(s.daily).filter(([d]) => d >= from));
  // Прогресс других языков уходит на сервер без очередей заданий (seen) — они нужны только на этом устройстве
  const courses = Object.fromEntries(Object.entries(s.courses || {}).map(([l, c]) => [l, { known: c.known, srs: c.srs, best: c.best, done: c.done, level: c.level }]));
  // Разовые награды и задания дня — чтобы на другом устройстве не получить их второй раз
  const claimed = Object.fromEntries(Object.entries(s.claimed || {}).filter(([, d]) => d >= addDays(today(), -45)));
  return { lang: LANG, level: s.profile.level, known: s.known, srs: s.srs, best: s.best, done: s.done, courses, stats: s.stats, achievements: s.achievements, daily, claimed, day: s.day, quests: s.quests };
};

// Слияние локального и серверного прогресса: ничего не теряем.
// На сервере прогресс активного языка лежит сверху, остальных — в courses.
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const maxMap = (a = {}, b = {}) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(isObj(b) ? b : {})) if (typeof v === 'number') out[k] = Math.max(out[k] || 0, v);
  return out;
};
function mergeCourse(mine, theirs, valid) {
  const srs = { ...(mine.srs || {}) };
  for (const [id, c] of Object.entries(isObj(theirs.srs) ? theirs.srs : {})) {
    if (!valid(id) || !isObj(c)) continue;
    const m = srs[id];
    if (!m || (c.r || 0) > (m.r || 0) || ((c.r || 0) === (m.r || 0) && (c.d || '') > (m.d || ''))) srs[id] = c;
  }
  const known = { ...(mine.known || {}) };
  for (const id of Object.keys(isObj(theirs.known) ? theirs.known : {})) if (valid(id)) known[id] = 1;
  return {
    ...mine,
    known,
    srs,
    best: maxMap(mine.best, theirs.best),
    done: { ...(isObj(theirs.done) ? theirs.done : {}), ...(mine.done || {}) },
    level: mine.level || (typeof theirs.level === 'string' ? theirs.level : null),
  };
}
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
function mergeClaimed(mine = {}, theirs) {
  const out = { ...mine };
  if (!isObj(theirs)) return out;
  for (const [k, v] of Object.entries(theirs).slice(0, 2000)) {
    if (k.length <= 80 && /^[a-z]+:[\w:-]+$/i.test(k) && typeof v === 'string' && DAY_RE.test(v) && !out[k]) out[k] = v;
  }
  return out;
}
// Счётчики дня с двух устройств: берём больший (без двойного счёта при повторной синхронизации)
function mergeDay(mine, theirs) {
  const t = today();
  if (!isObj(theirs) || theirs.d !== t) return mine;
  const clean = Object.fromEntries(Object.entries(theirs).filter(([k, v]) => k !== 'd' && typeof v === 'number' && v >= 0 && v < 100000));
  return mine?.d === t ? { ...maxMap(mine, clean), d: t } : { ...clean, d: t };
}
function mergeQuests(mine, theirs) {
  const t = today();
  if (mine?.d === t) return mine;
  if (isObj(theirs) && theirs.d === t && Array.isArray(theirs.ids) && theirs.ids.length <= 5 && theirs.ids.every((x) => typeof x === 'string' && x.length <= 20)) {
    return { d: t, ids: theirs.ids };
  }
  return mine;
}
export function mergeProgress(remote) {
  if (!isObj(remote)) return;
  const rLang = typeof remote.lang === 'string' ? remote.lang : 'nl';
  const remoteCourses = { ...(isObj(remote.courses) ? remote.courses : {}), [rLang]: remote };
  setState((s) => {
    const mine = courseOf(s);
    const cur = remoteCourses[LANG] ? mergeCourse(mine, remoteCourses[LANG], knownWordId) : mine;
    const courses = { ...(s.courses || {}) };
    for (const [l, c] of Object.entries(remoteCourses)) {
      if (l === LANG || !isObj(c) || !/^[a-z]{2}$/.test(l)) continue;
      courses[l] = mergeCourse(courses[l] || emptyCourse(), c, () => true);
    }
    return {
      ...s,
      ...Object.fromEntries(COURSE_FIELDS.filter((k) => !LOCAL_FIELDS.includes(k)).map((k) => [k, cur[k]])),
      profile: { ...s.profile, level: cur.level || s.profile.level },
      courses,
      stats: maxMap(s.stats, remote.stats),
      daily: maxMap(s.daily, remote.daily),
      achievements: { ...(isObj(remote.achievements) ? remote.achievements : {}), ...s.achievements },
      claimed: mergeClaimed(s.claimed, remote.claimed),
      day: mergeDay(s.day, remote.day),
      quests: mergeQuests(s.quests, remote.quests),
    };
  }, { silent: true });
}
