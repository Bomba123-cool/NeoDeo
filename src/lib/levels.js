// Уровень игрока по общему опыту, звания и рамки для аватарки.
// Уровень n начинается с 25·(n−1)² XP: 2-й — с 25, 5-й — с 400, 10-й — с 2025, 20-й — с 9025.
import { t } from '../i18n/index.js';

export const levelStart = (n) => 25 * (n - 1) ** 2;

export function playerLevel(xp = 0) {
  const x = Math.max(0, Math.floor(xp || 0));
  const level = Math.floor(Math.sqrt(x / 25)) + 1;
  const from = levelStart(level), to = levelStart(level + 1);
  return { level, from, to, progress: (x - from) / (to - from), left: to - x, title: titleOf(level), frame: frameOf(level) };
}

export const TITLES = [
  [1, t('Новичок')], [3, t('Ученик')], [6, t('Знаток слов')], [10, t('Полиглот')], [15, t('Мастер')], [20, t('Эксперт')], [30, t('Легенда')],
];
export const titleOf = (level) => TITLES.filter(([l]) => level >= l).pop()[1];

// Рамки открываются на уровнях; последние две — с анимацией
export const FRAMES = [
  { id: 'bronze', level: 5, name: t('Бронзовая') },
  { id: 'silver', level: 10, name: t('Серебряная') },
  { id: 'gold', level: 15, name: t('Золотая') },
  { id: 'emerald', level: 20, name: t('Изумрудная') },
  { id: 'diamond', level: 25, name: t('Бриллиантовая') },
  { id: 'legend', level: 30, name: t('Легендарная') },
];
export const frameOf = (level) => FRAMES.filter((f) => level >= f.level).pop() || null;
