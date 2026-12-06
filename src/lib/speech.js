// Озвучка (speechSynthesis), распознавание речи и запись своего голоса
import { COURSE } from '../data/course.js';

const BCP = COURSE.speech;                 // nl-NL или en-GB
const PREFIX = BCP.slice(0, 2);

const hasTTS = typeof window !== 'undefined' && 'speechSynthesis' in window;
let voices = [];
const listeners = new Set();

function loadVoices() {
  if (!hasTTS) return;
  voices = speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().replace('_', '-').startsWith(PREFIX));
  listeners.forEach((fn) => fn(voices));
}
if (hasTTS) {
  loadVoices();
  speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

export const canSpeak = hasTTS;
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

export function speak(text, { rate, slow = false } = {}) {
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
export const stopSpeaking = () => { if (hasTTS) speechSynthesis.cancel(); };

/* ---------- Распознавание речи ---------- */
const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canRecognize = !!SR;
export const canRecord = typeof navigator !== 'undefined' && !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

export function recognize({ onInterim } = {}) {
  let rec;
  const promise = new Promise((resolve, reject) => {
    rec = new SR();
    rec.lang = BCP;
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
  'no-speech': 'Ничего не слышно. Попробуйте говорить громче и ближе к микрофону.',
  'audio-capture': 'Микрофон не найден.',
  network: 'Для распознавания речи нужен интернет.',
  aborted: 'Запись остановлена.',
};

// Сравнение сказанного с эталоном по словам, с допуском на мелкие ошибки распознавания
const NUM = ['nul', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf', 'dertien', 'veertien', 'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien', 'twintig'];
const tokens = (s) =>
  s.toLowerCase().replace(/[.,!?¿¡…"'’«»:;()-]/g, ' ').split(/\s+/).filter(Boolean)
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
  const extra = Math.max(0, h.length - hit.size);
  const pct = t.length ? Math.max(0, Math.round(((hit.size - extra * 0.25) / t.length) * 100)) : 0;
  return { pct, hit, words: target.split(/\s+/) };
}

// Лучший вариант среди альтернатив распознавания
export function bestMatch(target, alternatives) {
  let best = { pct: 0, hit: new Set(), words: target.split(/\s+/), heard: '' };
  for (const alt of alternatives) {
    const r = compareSpeech(target, alt);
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
