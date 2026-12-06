// Интервальное повторение (упрощённый SM-2).
// Карточка: { i: интервал в днях, e: лёгкость, d: дата следующего повтора, r: повторов, l: ошибок }
import { addDays, today } from './utils.js';

export const MAX_EASE = 2.8;
export const MIN_EASE = 1.3;

export function newCard(day = today()) {
  return { i: 0, e: 2.3, d: day, r: 0, l: 0 };
}

// grade: 'again' (ошибка) | 'hard' (с опечаткой/подсказкой) | 'good'
export function review(card, grade, day = today()) {
  const c = { ...(card || newCard(day)) };
  if (grade === 'again') {
    c.l += 1;
    c.e = Math.max(MIN_EASE, +(c.e - 0.2).toFixed(2));
    c.i = 0;
    c.d = day; // вернётся в сегодняшнюю очередь
    return c;
  }
  c.r += 1;
  if (grade === 'hard') c.e = Math.max(MIN_EASE, +(c.e - 0.05).toFixed(2));
  else c.e = Math.min(MAX_EASE, +(c.e + 0.05).toFixed(2));
  if (c.i === 0) c.i = grade === 'hard' ? 1 : 2;
  else if (c.i < 3) c.i = grade === 'hard' ? 3 : 4;
  else c.i = Math.round(c.i * (grade === 'hard' ? 1.2 : c.e));
  c.i = Math.min(c.i, 365);
  c.d = addDays(day, c.i);
  return c;
}

export const isDue = (card, day = today()) => !!card && card.d <= day;
export const strength = (card) => (!card ? 0 : card.i >= 21 ? 3 : card.i >= 4 ? 2 : 1); // 1 — свежее, 3 — прочно
