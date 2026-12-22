// Озвучка (speechSynthesis), распознавание речи и запись своего голоса
import { COURSE } from '../data/course.js';
import { t } from '../i18n/index.js';
import { IS_APP } from './app.js';
import { nativeSpeech } from './native.js';   // голос телефона — только в приложении

const BCP = COURSE.speech;                 // nl-NL или en-GB
const PREFIX = BCP.slice(0, 2);

const hasTTS = !nativeSpeech && typeof window !== 'undefined' && 'speechSynthesis' in window;
let voices = [];
const listeners = new Set();

function loadVoices() {
  if (!hasTTS) return;
  voices = speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().replace('_', '-').startsWith(PREFIX));
  listeners.forEach((fn) => fn(voices));
}
if (nativeSpeech) {
  nativeSpeech.voices(PREFIX).then((list) => { voices = list; listeners.forEach((fn) => fn(voices)); }).catch(() => {});
}
if (hasTTS) {
  loadVoices();
  speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

export const canSpeak = hasTTS || !!nativeSpeech;
export const getVoices = () => voices;
export function onVoices(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// Настройки озвучки берутся из стора (задаются через configureSpeech)
const conf = { rate: 0.9, voice: '' };
export function configureSpeech({ rate, voice }) {
  if (rate) conf.rate = rate;
  conf.voice = voice || '';
}

function pickVoice() {
  if (conf.voice) {
    const v = voices.find((x) => x.voiceURI === conf.voice);
    if (v) return v;
  }
  return voices.find((v) => v.lang?.replace('_', '-') === BCP) || voices.find((v) => /en-US/.test(v.lang) && PREFIX === 'en') || voices[0] || null;
}

// Голос телефона: без выбранного голоса система берёт свой голос для этого языка
async function speakNative(text, rate) {
  const voice = conf.voice ? voices.find((v) => v.voiceURI === conf.voice)?.index : undefined;
  try { await nativeSpeech.speak({ text, lang: BCP, rate, voice }); return true; } catch { return false; }
}

export function speak(text, { rate, slow = false } = {}) {
  if (nativeSpeech && text) return speakNative(text, rate ?? (slow ? Math.max(0.5, conf.rate - 0.3) : conf.rate));
  return new Promise((resolve) => {
    if (!hasTTS || !text) return resolve(false);
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = BCP;
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = rate ?? (slow ? Math.max(0.5, conf.rate - 0.3) : conf.rate);
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(true); } };
    u.onend = finish;
    u.onerror = finish;
    setTimeout(finish, 12000);
    speechSynthesis.speak(u);
  });
}
export const stopSpeaking = () => { if (nativeSpeech) nativeSpeech.stop(); else if (hasTTS) speechSynthesis.cancel(); };

/* ---------- Распознавание речи ---------- */
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export let canRecognize = nativeSpeech ? true : !!SR && !IS_APP;
nativeSpeech?.canRecognize().then((ok) => { canRecognize = ok; });
export const canRecord = typeof navigator !== 'undefined' && !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

export function recognize({ onInterim } = {}) {
  if (nativeSpeech) return nativeSpeech.recognize({ lang: BCP, onInterim });
  let rec;
  const promise = new Promise((resolve, reject) => {
    rec = new SR();
    rec.lang = BCP;
    rec.interimResults = true;
    rec.maxAlternatives = 4;
    rec.continuous = false;
    let finals = [];
    let interim = '';
    rec.onresult = (e) => {
      const res = e.results[e.results.length - 1];
      if (res.isFinal) finals = [...res].map((a) => a.transcript);
      else { interim = res[0].transcript; onInterim?.(interim); }
    };
    rec.onerror = (e) => reject(Object.assign(new Error(e.error), { code: e.error }));
    // Некоторые браузеры заканчивают без окончательного результата: тогда берём последний промежуточный
    rec.onend = () => resolve(finals.length ? finals : interim.trim() ? [interim] : []);
    rec.start();
  });
  return { promise, stop: () => { try { rec.stop(); } catch { /* уже остановлено */ } } };
}

export const SR_ERRORS = {
  'not-allowed': IS_APP ? t('Нет доступа к микрофону. Разрешите его для NeoDeo в настройках телефона.') : t('Нет доступа к микрофону. Разрешите его в настройках браузера.'),
  'service-not-allowed': IS_APP ? t('Распознавание речи недоступно на этом телефоне.') : t('Распознавание речи недоступно в этом браузере.'),
  'no-speech': t('Ничего не слышно. Попробуйте говорить громче и ближе к микрофону.'),
  'audio-capture': t('Микрофон не найден.'),
  network: t('Для распознавания речи нужен интернет.'),
  aborted: t('Запись остановлена.'),
};

function lev(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[a.length][b.length];
}
// Одно и то же слово с мелкой ошибкой; длину берём у эталона
const same = (a, b) => a === b || (a.length >= 4 && lev(a, b) <= 1) || (a.length >= 8 && lev(a, b) <= 2);

/* ---------- Сравнение написанного с ответом (поле ввода) ---------- */
// Строгое: каждое неверное слово считается и пропущенным, и лишним.
const NUM = ['nul', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf', 'dertien', 'veertien', 'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien', 'twintig'];
const typedTokens = (s) =>
  s.toLowerCase().replace(/[.,!?¿¡…"'’«»:;()-]/g, ' ').split(/\s+/).filter(Boolean)
    .map((w) => (/^\d+$/.test(w) && NUM[+w] ? NUM[+w] : w.replace(/^één$/, 'een')));

export function compareTyped(target, typed) {
  const t = typedTokens(target), h = typedTokens(typed);
  const dp = Array.from({ length: t.length + 1 }, () => Array(h.length + 1).fill(0));
  for (let i = 1; i <= t.length; i++) for (let j = 1; j <= h.length; j++) {
    dp[i][j] = same(t[i - 1], h[j - 1]) ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  }
  let hits = 0;
  for (let i = t.length, j = h.length; i > 0 && j > 0;) {
    if (same(t[i - 1], h[j - 1])) { hits++; i--; j--; }
    else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
  }
  const extra = Math.max(0, h.length - hits);
  return { pct: t.length ? Math.max(0, Math.round(((hits - extra * 0.25) / t.length) * 100)) : 0 };
}

/* ---------- Сравнение сказанного с эталоном (микрофон) ---------- */
// Распознавание записывает фразу по-своему: цифрами («2» вместо «two»), сокращениями
// («what's» вместо «what is»), словами, которые звучат одинаково («too» вместо «two»),
// слитно или раздельно («good bye»). Поэтому обе строки сначала приводятся к общему виду,
// а потом сравниваются по словам с допуском на мелкие ошибки распознавания.

const EN_ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function enNumber(n) {
  if (n < 20) return [EN_ONES[n]];
  if (n < 100) return [EN_TENS[Math.floor(n / 10)], ...(n % 10 ? [EN_ONES[n % 10]] : [])];
  if (n < 1000) return [EN_ONES[Math.floor(n / 100)], 'hundred', ...(n % 100 ? ['and', ...enNumber(n % 100)] : [])];
  if (n < 1e6) {
    const rest = n % 1000;
    return [...enNumber(Math.floor(n / 1000)), 'thousand', ...(rest ? [...(rest < 100 ? ['and'] : []), ...enNumber(rest)] : [])];
  }
  return [String(n)];
}
const EN_ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
function enOrdinal(n) {
  const w = enNumber(n), last = w.pop();
  return [...w, EN_ORD[last] || (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`)];
}

const NL_ONES = ['nul', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien',
  'elf', 'twaalf', 'dertien', 'veertien', 'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien'];
const NL_TENS = ['', '', 'twintig', 'dertig', 'veertig', 'vijftig', 'zestig', 'zeventig', 'tachtig', 'negentig'];
function nlNumber(n) {
  if (n < 20) return NL_ONES[n];
  if (n < 100) {
    const u = n % 10, tens = NL_TENS[Math.floor(n / 10)];
    return u ? `${NL_ONES[u]}${NL_ONES[u].endsWith('e') ? 'ën' : 'en'}${tens}` : tens;   // tweeëntwintig
  }
  if (n < 1000) return `${n >= 200 ? NL_ONES[Math.floor(n / 100)] : ''}honderd${n % 100 ? nlNumber(n % 100) : ''}`;
  if (n < 10000 && n % 1000 === 0) return `${n >= 2000 ? NL_ONES[n / 1000] : ''}duizend`;
  return String(n);
}

// Сокращения английского: целые слова и окончания. «'s» и «'d» неоднозначны (is/has, would/had)
const EN_WHOLE = new Map(Object.entries({
  "can't": ['can', 'not'], cannot: ['can', 'not'], "won't": ['will', 'not'], "shan't": ['shall', 'not'],
  "ain't": ['is', 'not'], "let's": ['let', 'us'], gonna: ['going', 'to'], wanna: ['want', 'to'], gotta: ['got', 'to'],
  its: ['it', "'s"], whose: ['who', "'s"],
}));
const EN_SUFFIX = [["n't", 'not'], ["'m", 'am'], ["'re", 'are'], ["'ve", 'have'], ["'ll", 'will'], ["'d", "'d"], ["'s", "'s"]];
const EITHER = new Map([["'s", ['is', 'has']], ["'d", ['would', 'had']]]);

// Слова, которые звучат одинаково, и британское/американское написание: первое — общий вид
const EN_SOUND = new Map([
  'two too to', 'four for fore', 'one won', 'eight ate', 'no know', 'new knew', 'right write', 'hear here',
  'there their', 'where wear', 'by buy bye', 'hi high', 'see sea c', 'meet meat', 'son sun', 'week weak',
  'our hour', 'whole hole', 'wait weight', 'night knight', 'piece peace', 'plain plane', 'male mail',
  'sale sail', 'tale tail', 'flower flour', 'pair pear', 'bare bear', 'dear deer', 'fair fare', 'break brake',
  'steal steel', 'weather whether', 'sell cell', 'some sum', 'be bee b', 'i eye', 'blue blew', 'made maid',
  'road rode rowed', 'knows nose', 'not knot', 'would wood', 'aloud allowed', 'board bored', 'sent cent scent',
  'flu flew', 'passed past', 'poor pour', 'rain reign', 'route root', 'scene seen', 'sight site', 'through threw',
  'waist waste', 'way weigh', 'which witch', 'sweet suite', 'heal heel', 'higher hire', 'lesson lessen',
  'stair stare', 'tea tee t', 'why y', 'you u', 'are r', 'oh o owe', 'queue cue q', 'okay ok',
  'mum mom', 'check cheque', 'program programme', 'tire tyre', 'jewellery jewelry', 'maths math', 'grey gray',
  'learned learnt', 'spelled spelt', 'burned burnt', 'dreamed dreamt', 'doughnut donut', 'plough plow',
  'mister mr', 'missis mrs missus', 'doctor dr',
].flatMap((g) => { const [first, ...rest] = g.split(' '); return [[first, first], ...rest.map((w) => [w, first])]; }));

const letters = (s) => s.replace(/[^\p{L}\p{N}]/gu, '');

// Одна часть английского слова → слова в полной форме
function enRaw(part) {
  let p = part.replace(/^[^\p{L}\p{N}£$€']+|[^\p{L}\p{N}%']+$/gu, '').replace(/^'+|'+$/g, '');
  if (!p) return [];
  if (/^(\p{L}\.)+\p{L}$/u.test(p)) p = p.replace(/\./g, '');          // o.k. → ok, a.m. → am
  let m;
  if (/^\d+$/.test(p)) return enNumber(+p);
  if ((m = p.match(/^(\d+)(?:st|nd|rd|th)$/))) return enOrdinal(+m[1]);
  if ((m = p.match(/^(\d{1,2}):(\d\d)$/))) {
    const mm = +m[2];
    return [...enNumber(+m[1]), ...(mm === 0 ? ['oclock'] : mm < 10 ? ['oh', ...enNumber(mm)] : enNumber(mm))];
  }
  if ((m = p.match(/^([£$€])(\d+)(?:\.(\d\d?))?$/))) {
    const n = +m[2], unit = { '£': 'pound', $: 'dollar', '€': 'euro' }[m[1]];
    return [...enNumber(n), n === 1 ? unit : `${unit}s`, ...(m[3] ? enNumber(+m[3].padEnd(2, '0')) : [])];
  }
  if ((m = p.match(/^(\d+)%$/))) return [...enNumber(+m[1]), 'percent'];
  if ((m = p.match(/^(\d+)\.(\d+)$/))) return [...enNumber(+m[1]), 'point', ...[...m[2]].flatMap((d) => enNumber(+d))];
  if (EN_WHOLE.has(p)) return EN_WHOLE.get(p);
  for (const [suf, tok] of EN_SUFFIX) {
    if (p.length > suf.length && p.endsWith(suf)) return [letters(p.slice(0, -suf.length)), tok].filter(Boolean);
  }
  return [letters(p)].filter(Boolean);
}
function enKey(r) {
  if (EITHER.has(r)) return r;
  const k = r.length >= 5 ? r.replace(/([^aeiouy])re(s?)$/, '$1er$2') : r;    // centre → center
  return EN_SOUND.get(k) || k;
}

// Строка → слова в общем виде: { k: для сравнения, r: как есть (для слитного написания), w: номер слова }
function speechTokens(text, lang) {
  const out = [];
  const en = lang === 'en';
  const words = String(text || '').replace(en ? /(\d),(?=\d{3}\b)/g : /(\d)\.(?=\d{3}\b)/g, '$1').split(/\s+/).filter(Boolean);
  words.forEach((word, w) => {
    const low = word.toLowerCase().replace(/[’‘`´ʼ]/g, "'");
    if (en) {
      for (const part of low.split(/[-–—/]+/)) for (const r of enRaw(part)) out.push({ k: enKey(r), r, w });
    } else {
      for (const part of low.split(/[^\p{L}\p{N}]+/u)) {
        if (!part) continue;
        const r = /^\d+$/.test(part) ? nlNumber(+part) : part === 'één' ? 'een' : part;
        out.push({ k: r, r, w });
      }
    }
  });
  return out;
}

const sameKey = (a, b) => (EITHER.has(a) ? a === b || EITHER.get(a).includes(b) : EITHER.has(b) ? EITHER.get(b).includes(a) : same(a, b));
const bare = (x) => x.r.replace(/'/g, '');

// Выравнивание по словам; слово эталона может совпасть с двумя услышанными и наоборот
function align(t, h) {
  const W = 1024;   // счёт = совпавшие слова эталона * W + использованные услышанные
  const m11 = (i, j) => sameKey(t[i - 1].k, h[j - 1].k);
  const m12 = (i, j) => j >= 2 && same(bare(t[i - 1]), bare(h[j - 2]) + bare(h[j - 1]));
  const m21 = (i, j) => i >= 2 && same(bare(t[i - 2]) + bare(t[i - 1]), bare(h[j - 1]));
  const dp = Array.from({ length: t.length + 1 }, () => Array(h.length + 1).fill(0));
  for (let i = 1; i <= t.length; i++) for (let j = 1; j <= h.length; j++) {
    let v = Math.max(dp[i - 1][j], dp[i][j - 1]);
    if (m11(i, j)) v = Math.max(v, dp[i - 1][j - 1] + W + 1);
    if (m12(i, j)) v = Math.max(v, dp[i - 1][j - 2] + W + 2);
    if (m21(i, j)) v = Math.max(v, dp[i - 2][j - 1] + 2 * W + 1);
    dp[i][j] = v;
  }
  const hit = new Set();
  for (let i = t.length, j = h.length; i > 0 && j > 0;) {
    const v = dp[i][j];
    if (m11(i, j) && v === dp[i - 1][j - 1] + W + 1) { hit.add(i - 1); i--; j--; }
    else if (m21(i, j) && v === dp[i - 2][j - 1] + 2 * W + 1) { hit.add(i - 1); hit.add(i - 2); i -= 2; j--; }
    else if (m12(i, j) && v === dp[i - 1][j - 2] + W + 2) { hit.add(i - 1); i--; j -= 2; }
    else if (v === dp[i - 1][j]) i--;
    else j--;
  }
  const v = dp[t.length][h.length];
  return { hit, matched: Math.floor(v / W), used: v % W };
}

export function compareSpeech(target, heard, lang = PREFIX) {
  const words = String(target || '').split(/\s+/).filter(Boolean);
  const t = speechTokens(target, lang), h = speechTokens(heard, lang);
  const { hit, matched, used } = align(t, h);
  // Неверно распознанное слово — один промах; лишние слова сверх эталона — небольшой штраф
  const extra = Math.max(0, (h.length - used) - (t.length - matched));
  const pct = t.length ? Math.max(0, Math.round(((matched - extra * 0.25) / t.length) * 100)) : 0;
  const wordHit = new Set(words.map((_, i) => i).filter((i) => t.every((x, ti) => x.w !== i || hit.has(ti))));
  return { pct, hit: wordHit, words };
}

// Лучший вариант среди альтернатив распознавания
export function bestMatch(target, alternatives, lang = PREFIX) {
  let best = { pct: 0, hit: new Set(), words: String(target || '').split(/\s+/).filter(Boolean), heard: '' };
  for (const alt of alternatives) {
    const r = compareSpeech(target, alt, lang);
    if (r.pct > best.pct || !best.heard) best = { ...r, heard: alt };
  }
  return best;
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
