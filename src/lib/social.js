// Статус «в сети» и счётчики для значка «Вызов друзьям».
// Пока вкладка открыта и видна, раз в минуту сообщаем серверу, что мы на месте.
import { useSyncExternalStore } from 'react';
import { backend } from './backend.js';
import { addXP, bumpStat, claimOnce, setStatMax } from './store.js';
import { t, UI_LANG } from '../i18n/index.js';

export const DUEL_WIN_XP = 25;

// Итоги вызовов, которые пришли, пока вас не было: победа в дуэли, где вы играли первым
// (друг ответил позже), и победа в недельной гонке. Каждая награда выдаётся один раз.
export function claimSocialRewards({ friends, duels, races }) {
  if (friends) setStatMax('friends', friends.friends.length);
  const got = [];
  const since = Date.now() - 14 * 864e5;
  for (const h of duels?.history || []) {
    if (h.challenger && h.result === 'win' && Date.parse(h.at) > since && claimOnce(`duel:${h.id}`)) {
      addXP(DUEL_WIN_XP);
      bumpStat('duelWins');
      got.push({ kind: 'duel', name: h.username });
    }
  }
  for (const p of races?.past || []) {
    if (p.result === 'win' && claimOnce(`race:${p.id}`)) {
      bumpStat('raceWins');
      got.push({ kind: 'race', name: p.username });
    }
  }
  return got;
}

let counts = { requests: 0, duels: 0, races: 0 };
const subs = new Set();
const emit = () => subs.forEach((fn) => fn());

export const socialTotal = (c = counts) => (c.requests || 0) + (c.duels || 0) + (c.races || 0);
export function useSocialCounts() {
  return useSyncExternalStore((fn) => { subs.add(fn); return () => subs.delete(fn); }, () => counts, () => counts);
}

let timer = null;
let active = false;
export async function refreshSocial() {
  if (!active || document.visibilityState !== 'visible') return;
  try {
    const c = await backend.touchPresence();
    if (c && typeof c === 'object') { counts = { requests: +c.requests || 0, duels: +c.duels || 0, races: +c.races || 0 }; emit(); }
  } catch { /* сеть пропала — попробуем через минуту */ }
}
const onVisible = () => { if (document.visibilityState === 'visible') refreshSocial(); };

export function startPresence() {
  if (active) return;
  active = true;
  refreshSocial();
  timer = setInterval(refreshSocial, 60000);
  document.addEventListener('visibilitychange', onVisible);
}
export function stopPresence() {
  active = false;
  clearInterval(timer);
  document.removeEventListener('visibilitychange', onVisible);
  counts = { requests: 0, duels: 0, races: 0 };
  emit();
}

// «в сети», «был(а) 5 мин назад», «вчера», «12 марта»
export function seenText(online, lastSeen) {
  if (online) return t('в сети');
  if (!lastSeen) return t('не в сети');
  const ms = Date.now() - Date.parse(lastSeen);
  const min = Math.round(ms / 60000);
  if (min < 60) return t('был(а) {n} мин назад', { n: Math.max(1, min) });
  const h = Math.round(min / 60);
  if (h < 24) return t('был(а) {n} ч назад', { n: h });
  const d = new Date(lastSeen);
  const days = Math.round(ms / 86400000);
  if (days < 2) return t('был(а) вчера в {time}', { time: d.toLocaleTimeString(UI_LANG.locale, { hour: '2-digit', minute: '2-digit' }) });
  return t('был(а) {date}', { date: d.toLocaleDateString(UI_LANG.locale, { day: 'numeric', month: 'long' }) });
}
