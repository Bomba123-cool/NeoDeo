// Ядро: данные, состояние, сервер, опыт, озвучка, распознавание речи, запись голоса, утилиты.
import { A1 } from './data.js';
import { LEVELS, TOPICS_MORE, SENTENCES, GAPS } from './levels.js';

/* ---------- Данные ---------- */
export { LEVELS, SENTENCES, GAPS };
export const TOPICS = [...A1.map((t) => ({ ...t, level: 'A1' })), ...TOPICS_MORE];
TOPICS.forEach((t) => {
  t.words = t.words.map(([nl, ru, tr = ''], i) => ({ id: `${t.id}:${i}`, nl, ru, tr, topic: t.id, level: t.level }));
});
export const ALL = TOPICS.flatMap((t) => t.words);
export const byId = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
export const topicsOf = (level) => TOPICS.filter((t) => t.level === level);
export const levelInfo = (id) => LEVELS.find((l) => l.id === id);

/* ---------- Утилиты ---------- */
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const DUR = REDUCED ? 0 : 280;
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function shuffle(a, rnd = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fmtTime = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// Детерминированный генератор случайных чисел: вызов дня одинаков для всех
export function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Подсветка артикля: de — синий, het — оранжевый
export const nlHtml = (nl) => {
  const m = /^(de|het)\s+(.+)$/.exec(nl);
  return m ? `<span class="art-${m[1]}">${m[1]}</span> ${esc(m[2])}` : esc(nl);
};

export const ICON = {
  speak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>',
  turtle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15c0-4 3.5-7 8-7s8 3 8 7H4z"/><path d="M20 15h1.5a1.5 1.5 0 0 0 0-3H20"/><path d="M7 15v3M17 15v3"/></svg>',
  rec: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>',
};
export const speakBtn = (text, extra = '') => `<button type="button" class="icon-btn ${extra}" data-speak="${esc(text)}" aria-label="Произнести">${ICON.speak}</button>`;

/* ---------- Локальное состояние ---------- */
const KEY = 'neodeo:v2';
const fresh = () => ({ known: {}, best: {}, level: null, xp: 0, streak: { last: null, count: 0 }, homeLevel: null, seen: {} });
export const state = Object.assign(fresh(), (() => {
  try {
    const v2 = JSON.parse(localStorage.getItem(KEY));
    if (v2) return v2;
    const v1 = JSON.parse(localStorage.getItem('neodeo:v1')); // перенос со старой версии
    return v1 ? { known: v1.known || {}, best: v1.best || {}, streak: v1.streak || { last: null, count: 0 } } : {};
  } catch { return {}; }
})());
if (!state.seen || typeof state.seen !== 'object') state.seen = {};
export const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* приватный режим */ } };
export function resetLocal() { Object.assign(state, fresh()); saveLocal(); emit('change'); }

/**
 * Выбирает n заданий без повторов: сначала те, что ещё не показывались,
 * затем те, что показывались давнее всего. Порядок показа хранится в state.seen.
 */
export function pickFresh(key, pool, n, idOf = (x) => x.id) {
  const byKey = new Map(pool.map((x) => [idOf(x), x]));
  const order = (state.seen[key] || []).filter((id) => byKey.has(id)); // от старых к новым
  const shown = new Set(order);
  const unseen = shuffle(pool.filter((x) => !shown.has(idOf(x))));
  const picked = [...unseen, ...order.map((id) => byKey.get(id))].slice(0, n);
  const ids = new Set(picked.map(idOf));
  state.seen[key] = [...order.filter((id) => !ids.has(id)), ...ids];
  saveLocal();
  return shuffle(picked);
}

/* ---------- Простая шина событий ---------- */
const bus = new EventTarget();
export const on = (name, fn) => bus.addEventListener(name, fn);
export const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));

/* ---------- Сервер ---------- */
export const session = { user: null, online: false, day: ymd(new Date()), challenge: null, ready: null };

export async function api(action, body, params = {}) {
  const qs = new URLSearchParams({ a: action, ...params });
  let r;
  try {
    r = await fetch(`api.php?${qs}`, body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' }
      : { credentials: 'same-origin' });
  } catch {
    session.online = false;
    throw new Error('Нет связи с сервером');
  }
  const data = await r.json().catch(() => null);
  if (!data) { session.online = false; throw new Error('Сервер недоступен. Откройте сайт через PHP-сервер (Herd или php -S).'); }
  session.online = true;
  if (!r.ok) { const e = new Error(data.error || 'Ошибка сервера'); e.status = r.status; throw e; }
  return data;
}

function applyUser(user, challenge) {
  session.user = user;
  session.challenge = challenge ?? null;
  if (user) {
    state.known = { ...(user.progress?.known || {}) };
    state.best = { ...(user.progress?.best || {}) };
    state.level = user.level || state.level;
    state.xp = user.xp;
    saveLocal();
  }
  emit('user');
  emit('change');
}

export async function initSession() {
  try {
    const d = await api('me');
    session.day = d.day;
    applyUser(d.user, d.challenge);
  } catch { emit('user'); }
}

const guestPayload = () => ({ progress: { known: state.known, best: state.best }, level: state.level, xp: state.xp });

export async function register(username, password) {
  const d = await api('register', { username, password, ...guestPayload() });
  applyUser(d.user, d.challenge);
}
export async function login(username, password) {
  const local = { known: state.known, best: state.best };
  const d = await api('login', { username, password });
  applyUser(d.user, d.challenge);
  // Объединяем то, что было выучено в гостевом режиме, с аккаунтом
  if (Object.keys(local.known).length || Object.keys(local.best).length) {
    const s = await api('sync', { progress: local }).catch(() => null);
    if (s) { state.known = { ...s.progress.known }; state.best = { ...s.progress.best }; saveLocal(); emit('change'); }
  }
}
export async function logout() {
  await api('logout', {}).catch(() => {});
  session.user = null;
  session.challenge = null;
  resetLocal();
  emit('user');
}

let syncT;
function scheduleSync() {
  if (!session.user) return;
  clearTimeout(syncT);
  syncT = setTimeout(() => {
    api('sync', { progress: { known: state.known, best: state.best }, level: state.level }).catch(() => {});
  }, 1200);
}

/* ---------- Прогресс и опыт ---------- */
export function touchStreak() {
  const today = ymd(new Date());
  if (state.streak.last === today) return;
  const y = new Date(); y.setDate(y.getDate() - 1);
  state.streak.count = state.streak.last === ymd(y) ? state.streak.count + 1 : 1;
  state.streak.last = today;
  saveLocal();
}
export function streakNow() {
  if (session.user) return session.user.streak;
  const y = new Date(); y.setDate(y.getDate() - 1);
  return [ymd(new Date()), ymd(y)].includes(state.streak.last) ? state.streak.count : 0;
}
export function setKnown(id, on) {
  if (on) state.known[id] = 1; else delete state.known[id];
  touchStreak();
  saveLocal();
  scheduleSync();
}
export function setBest(key, pct) {
  state.best[key] = Math.max(state.best[key] || 0, pct);
  saveLocal();
  scheduleSync();
}
export function setLevel(level) {
  state.level = level;
  state.homeLevel = level;
  saveLocal();
  scheduleSync();
  emit('change');
}
export const knownIn = (t) => t.words.filter((w) => state.known[w.id]).length;

let pendingXp = 0, xpT;
export function addXP(n) {
  if (!n) return;
  state.xp += n;
  touchStreak();
  saveLocal();
  emit('xp', n);
  if (!session.user) return;
  pendingXp += n;
  clearTimeout(xpT);
  xpT = setTimeout(flushXp, 1500);
}
async function flushXp() {
  const amount = pendingXp;
  pendingXp = 0;
  if (!amount || !session.user) return;
  try {
    const r = await api('xp', { amount });
    session.user.xp = r.xp;
    session.user.streak = r.streak;
    state.xp = r.xp + pendingXp;
    saveLocal();
    emit('xp', 0);
  } catch { /* не страшно: опыт останется локально */ }
}
window.addEventListener('pagehide', () => {
  if (pendingXp && session.user && navigator.sendBeacon) {
    navigator.sendBeacon('api.php?a=xp', new Blob([JSON.stringify({ amount: pendingXp })], { type: 'application/json' }));
    pendingXp = 0;
  }
});

/* ---------- Озвучка (Web Speech API) ---------- */
let nlVoice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices();
  nlVoice = vs.find((v) => v.lang === 'nl-NL') || vs.find((v) => v.lang?.toLowerCase().startsWith('nl')) || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }

export function speak(text, { rate = 0.9, btn = null } = {}) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) { toast('Браузер не поддерживает озвучку'); resolve(); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'nl-NL';
    if (nlVoice) u.voice = nlVoice;
    u.rate = rate;
    btn?.classList.add('speaking');
    const done = () => { btn?.classList.remove('speaking'); resolve(); };
    u.onend = done; u.onerror = done;
    setTimeout(done, 9000);
    speechSynthesis.speak(u);
  });
}
export const stopSpeaking = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); };

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-speak]');
  if (b) { e.stopPropagation(); speak(b.dataset.speak, { btn: b, rate: b.dataset.rate ? +b.dataset.rate : 0.9 }); }
}, true);

/* ---------- Распознавание речи ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canRecognize = !!SR;
export const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

export function recognize({ onInterim } = {}) {
  let rec;
  const promise = new Promise((resolve, reject) => {
    rec = new SR();
    rec.lang = 'nl-NL';
    rec.interimResults = true;
    rec.maxAlternatives = 4;
    rec.continuous = false;
    let finals = [];
    rec.onresult = (e) => {
      const res = e.results[e.results.length - 1];
      if (res.isFinal) finals = [...res].map((a) => a.transcript);
      else onInterim?.(res[0].transcript);
    };
    rec.onerror = (e) => reject(Object.assign(new Error(e.error), { code: e.error }));
    rec.onend = () => resolve(finals);
    rec.start();
  });
  return { promise, stop: () => { try { rec.stop(); } catch { /* уже остановлено */ } } };
}

export const SR_ERRORS = {
  'not-allowed': 'Нет доступа к микрофону. Разрешите его в настройках браузера.',
  'service-not-allowed': 'Распознавание речи недоступно в этом браузере.',
  'no-speech': 'Ничего не услышал. Попробуйте говорить громче.',
  'audio-capture': 'Микрофон не найден.',
  network: 'Для распознавания нужен интернет.',
  aborted: 'Запись остановлена.',
};

// Сравнение сказанного с эталоном: по словам, с допуском на мелкие опечатки распознавания
const NUM = ['nul', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf', 'dertien', 'veertien', 'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien', 'twintig'];
const tokens = (s) => s.toLowerCase().replace(/[.,!?¿¡…"'’«»:;()-]/g, ' ').split(/\s+/).filter(Boolean)
  .map((w) => (/^\d+$/.test(w) && NUM[+w] ? NUM[+w] : w.replace(/^één$/, 'een')));
function lev(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[a.length][b.length];
}
const same = (a, b) => a === b || (a.length >= 4 && lev(a, b) <= 1) || (a.length >= 8 && lev(a, b) <= 2);

export function compareSpeech(target, heard) {
  const t = tokens(target), h = tokens(heard);
  const dp = Array.from({ length: t.length + 1 }, () => Array(h.length + 1).fill(0));
  for (let i = 1; i <= t.length; i++) for (let j = 1; j <= h.length; j++) {
    dp[i][j] = same(t[i - 1], h[j - 1]) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  }
  const hit = new Set();
  for (let i = t.length, j = h.length; i > 0 && j > 0;) {
    if (same(t[i - 1], h[j - 1])) { hit.add(i - 1); i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
  }
  // Лишние слова немного снижают оценку
  const extra = Math.max(0, h.length - hit.size);
  const pct = t.length ? Math.max(0, Math.round(((hit.size - extra * 0.25) / t.length) * 100)) : 0;
  return { pct, hit, words: target.split(/\s+/) };
}

/* ---------- Запись своего голоса ---------- */
export async function startRecording(maxMs = 8000) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mr = new MediaRecorder(stream);
  const chunks = [];
  mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((resolve) => {
    mr.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve(URL.createObjectURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })));
    };
  });
  mr.start();
  const t = setTimeout(() => mr.state === 'recording' && mr.stop(), maxMs);
  return { done, stop: () => { clearTimeout(t); if (mr.state === 'recording') mr.stop(); } };
}

/* ---------- Тост ---------- */
let toastT;
export function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 2000);
}

/* ---------- Плавная смена контента: fade out → замена → fade in ---------- */
export async function swap(el, update) {
  el.classList.add('fx', 'fade-out');
  await wait(DUR);
  update();
  el.classList.remove('fade-out');
  el.classList.add('fade-in-start');
  void el.offsetWidth;
  el.classList.remove('fade-in-start');
}
export function animateBars(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$('[data-w]', root).forEach((i) => { i.style.width = i.dataset.w + '%'; });
    $$('.ring[data-p]', root).forEach((r) => r.style.setProperty('--p', r.dataset.p));
  }));
}
