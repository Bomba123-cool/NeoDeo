// Задания дня и сундук за серию
import { useEffect } from 'react';
import {
  getState, dayStats, todayXP, addXP, claimOnce, isClaimed, bumpStat, currentStreak, knownCount, setQuests, useStore,
} from './store.js';
import { seeded, today, addDays } from './utils.js';
import { t } from '../i18n/index.js';

/* ---------- Задания дня ---------- */
// Каждый день — одно лёгкое, одно среднее и одно трудное задание.
// need — когда задание вообще выполнимо (например, повторять можно только выученные слова).
export const QUESTS = [
  { id: 'ex2', tier: 0, stat: 'exercises', n: 2, icon: '📘', text: t('Пройдите 2 упражнения') },
  { id: 'ans20', tier: 0, stat: 'answers', n: 20, icon: '✍️', text: t('Ответьте на 20 заданий') },
  { id: 'xp30', tier: 0, stat: 'xp', n: 30, icon: '✨', text: t('Наберите 30 XP') },
  { id: 'rev5', tier: 0, stat: 'reviews', n: 5, icon: '🔁', text: t('Повторите 5 слов'), need: (s) => knownCount(s) >= 10 },

  { id: 'cor25', tier: 1, stat: 'correct', n: 25, icon: '✅', text: t('Дайте 25 правильных ответов') },
  { id: 'new5', tier: 1, stat: 'words', n: 5, icon: '🆕', text: t('Выучите 5 новых слов') },
  { id: 'combo5', tier: 1, stat: 'combo', n: 5, icon: '⚡', text: t('Ответьте верно 5 раз подряд') },
  { id: 'rev15', tier: 1, stat: 'reviews', n: 15, icon: '🔁', text: t('Повторите 15 слов'), need: (s) => knownCount(s) >= 25 },

  { id: 'perfect', tier: 2, stat: 'perfect', n: 1, icon: '💯', text: t('Пройдите упражнение без ошибок') },
  { id: 'combo10', tier: 2, stat: 'combo', n: 10, icon: '🔥', text: t('Ответьте верно 10 раз подряд') },
  { id: 'ex4', tier: 2, stat: 'exercises', n: 4, icon: '🏋️', text: t('Пройдите 4 упражнения') },
  { id: 'xp100', tier: 2, stat: 'xp', n: 100, icon: '💎', text: t('Наберите 100 XP за день') },
  { id: 'duel', tier: 2, stat: 'duels', n: 1, icon: '⚔️', text: t('Сыграйте дуэль с другом'), need: (s) => (s.stats.friends || 0) > 0 },
];
const BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
export const REWARD = [10, 15, 25];
export const ALL_BONUS = 30;

function pick(s) {
  const rnd = seeded(`quests:${today()}`);
  return [0, 1, 2].map((tier) => {
    const pool = QUESTS.filter((q) => q.tier === tier && (!q.need || q.need(s)));
    return pool[Math.floor(rnd() * pool.length)].id;
  });
}

// Задания на сегодня: выбранные утром не меняются до конца дня
export function questIds(s = getState()) {
  return s.quests?.d === today() && s.quests.ids?.every((id) => BY_ID[id]) ? s.quests.ids : pick(s);
}
export function useEnsureQuests() {
  const stored = useStore((s) => s.quests?.d === today());
  useEffect(() => { if (!stored) setQuests(questIds()); }, [stored]);
}

const qKey = (id) => `q:${today()}:${id}`;
export function questList(s = getState()) {
  const day = dayStats(s);
  return questIds(s).map((id) => {
    const q = BY_ID[id];
    const value = Math.min(q.n, q.stat === 'xp' ? todayXP(s) : day[q.stat] || 0);
    return { ...q, value, done: value >= q.n, claimed: isClaimed(qKey(id), s), reward: REWARD[q.tier] };
  });
}
export const allQuestsClaimed = (s = getState()) => isClaimed(qKey('all'), s);
// Сколько наград ждёт: выполненные, но не забранные задания + сундук
export function rewardsWaiting(s = getState()) {
  return questList(s).filter((q) => q.done && !q.claimed).length + (chestInfo(s).ready ? 1 : 0);
}

// Забрать награду за задание. Возвращает { xp, bonus } или null
export function claimQuest(id) {
  const q = questList().find((x) => x.id === id);
  if (!q || !q.done || !claimOnce(qKey(id))) return null;
  addXP(q.reward);
  let bonus = 0;
  if (questList().every((x) => x.claimed) && claimOnce(qKey('all'))) {
    bonus = ALL_BONUS;
    addXP(bonus);
    bumpStat('questDays');
  }
  return { xp: q.reward, bonus };
}

/* ---------- Сундук за серию ---------- */
// Каждые 7 дней серии подряд — сундук с опытом. Пропущенный сундук сгорает, когда серия дорастёт до следующего.
export function chestInfo(s = getState()) {
  const streak = currentStreak(s);
  const k = Math.floor(streak / 7);
  const next = 7 * (k + 1) - streak;
  if (!k || !s.lastDay) return { ready: false, k, streak, next };
  const start = addDays(s.lastDay, -(streak - 1));
  const key = `chest:${start}:${k}`;
  return { ready: !isClaimed(key, s), key, k, streak, next, days: 7 * k };
}

// Открыть сундук: случайный опыт, больше за длинную серию. Возвращает XP или 0
export function openChest() {
  const c = chestInfo();
  if (!c.ready || !claimOnce(c.key)) return 0;
  const r = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  const base = Math.min(150, 30 + 15 * c.k);
  const xp = Math.round((base * (0.8 + r * 0.7)) / 5) * 5;
  addXP(xp);
  bumpStat('chests');
  return xp;
}
