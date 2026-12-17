// Метка «Новое» у новых разделов: пропадает после первого визита или через 21 день
import { useSyncExternalStore } from 'react';
import { NEW, UPDATES } from '../data/whatsnew.js';
import { today, addDays } from '../lib/utils.js';
import { t } from '../i18n/index.js';

const KEY = 'neodeo:new-seen';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
let seen = read();
const subs = new Set();
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* приватный режим */ } subs.forEach((fn) => fn()); };
const useSeen = () => useSyncExternalStore((fn) => { subs.add(fn); return () => subs.delete(fn); }, () => seen, () => seen);

const fresh = (id) => !!NEW[id] && today() <= addDays(NEW[id], 21);
export const isNew = (id, s = seen) => fresh(id) && !s[id];
export function markSeen(id) {
  if (!NEW[id] || seen[id]) return;
  seen = { ...seen, [id]: 1 };
  write();
}

export function NewBadge({ id, dot = false }) {
  const s = useSeen();
  if (!isNew(id, s)) return null;
  return dot ? <span className="new-dot" aria-label={t('Новое')} /> : <span className="new-badge">{t('Новое')}</span>;
}

// Последнее обновление, которое человек ещё не закрыл
export function useLatestUpdate() {
  const s = useSeen();
  const u = UPDATES[0];
  return u && !s[`update:${u.id}`] && today() <= addDays(u.id, 21) ? u : null;
}
export function dismissUpdate(id) { seen = { ...seen, [`update:${id}`]: 1 }; write(); }
