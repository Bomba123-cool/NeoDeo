// Праздничные окна: новое достижение, новый уровень.
// Пока идёт упражнение, окна ждут его конца, чтобы не мешать отвечать.
import { useEffect, useSyncExternalStore } from 'react';

let snap = { queue: [], busy: 0 };
const subs = new Set();
const set = (patch) => { snap = { ...snap, ...patch }; subs.forEach((fn) => fn()); };
const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };

export function celebrate(item) {
  if (snap.queue.some((x) => x.type === item.type && x.id === item.id)) return;
  set({ queue: [...snap.queue, item].slice(-8) });
}
export const dismissCelebration = () => set({ queue: snap.queue.slice(1) });
export const useCelebrations = () => useSyncExternalStore(subscribe, () => snap, () => snap);

// Упражнение в процессе: окна откладываются. После конца ещё пауза, чтобы сначала увидеть свой результат
const SEE_RESULT = 2500;
export function useBusy(on) {
  useEffect(() => {
    if (!on) return undefined;
    set({ busy: snap.busy + 1 });
    return () => { setTimeout(() => set({ busy: Math.max(0, snap.busy - 1) }), SEE_RESULT); };
  }, [on]);
}
