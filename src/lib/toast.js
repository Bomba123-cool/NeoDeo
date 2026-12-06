// Всплывающие уведомления
import { useSyncExternalStore } from 'react';

let items = [];
const subs = new Set();
const notify = () => subs.forEach((fn) => fn());
let n = 0;

export function toast(text, { kind = 'info', icon = null, ms = 3200 } = {}) {
  const id = ++n;
  items = [...items.slice(-3), { id, text, kind, icon }];
  notify();
  setTimeout(() => dismiss(id), ms);
  return id;
}
export function dismiss(id) {
  items = items.filter((t) => t.id !== id);
  notify();
}
export function useToasts() {
  return useSyncExternalStore((fn) => { subs.add(fn); return () => subs.delete(fn); }, () => items, () => items);
}
