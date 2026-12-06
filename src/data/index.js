// Единая точка доступа к учебному контенту выбранного языка.
// Курс подгружается отдельным файлом, поэтому второй язык не утяжеляет сайт.
import { LANG } from './course.js';
import { pictureFor } from './pictures.js';

const C = LANG === 'en' ? await import('./en/index.js') : await import('./nl.js');
const { LEVELS, GAPS, PLACEMENT, PLACEMENT_PASS, GRAMMAR, TEXTS } = C;

export { LEVELS, GAPS, PLACEMENT, PLACEMENT_PASS, GRAMMAR, TEXTS };
export const LEVEL_IDS = LEVELS.map((l) => l.id);

// Темы по уровням; внутри уровня — в порядке файлов
const order = LEVEL_IDS;
export const TOPICS = C.TOPICS_RAW
  .map((t) => ({
    ...t,
    words: t.words.map(([nl, ru, tr = ''], i) => ({ id: `${t.id}:${i}`, nl, ru, tr, img: pictureFor(ru), topic: t.id, level: t.level })),
  }))
  .sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));

export const WORDS = TOPICS.flatMap((t) => t.words);
export const WORD = Object.fromEntries(WORDS.map((w) => [w.id, w]));
export const TOPIC = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
export const topicsOf = (level) => TOPICS.filter((t) => t.level === level);
export const levelInfo = (id) => LEVELS.find((l) => l.id === id);
export const wordsOf = (level) => WORDS.filter((w) => w.level === level);

export const SENTENCES = Object.fromEntries(
  LEVEL_IDS.map((l) => [l, (C.SENTENCES_RAW[l] || []).map(([nl, ru, ...alts]) => ({ id: nl, nl, ru, alts }))]),
);

export const GRAMMAR_BY_ID = Object.fromEntries(GRAMMAR.map((g) => [g.id, g]));
export const TEXT_BY_ID = Object.fromEntries(TEXTS.map((t) => [t.id, t]));
export const grammarOf = (level) => GRAMMAR.filter((g) => g.level === level);
export const textsOf = (level) => TEXTS.filter((t) => t.level === level);

// Словарь для перевода слова по нажатию в текстах
const lookup = new Map();
for (const w of WORDS) {
  const key = w.nl.toLowerCase().replace(/^(de|het)\s+/, '').replace(/[.!?]$/, '');
  if (!key.includes(' ') && !lookup.has(key)) lookup.set(key, w.ru);
}
for (const t of TEXTS) for (const [nl, ru] of t.glossary) {
  const key = nl.toLowerCase().replace(/^(de|het)\s+/, '');
  if (!lookup.has(key)) lookup.set(key, ru);
}
export function translateWord(token, glossary = []) {
  const k = token.toLowerCase().replace(/[^a-zà-ÿ'-]/gi, '');
  if (!k) return null;
  for (const [nl, ru] of glossary) {
    const g = nl.toLowerCase().replace(/^(de|het)\s+/, '');
    if (g === k || g.split(/[\s/]+/).includes(k)) return { nl, ru };
  }
  const hit = lookup.get(k);
  return hit ? { nl: k, ru: hit } : null;
}

// Достижения
export const ACHIEVEMENTS = [
  { id: 'first', icon: '🌱', title: 'Первый шаг', desc: 'Завершите первое упражнение' },
  { id: 'words10', icon: '📗', title: '10 слов', desc: 'Выучите 10 слов' },
  { id: 'words50', icon: '📘', title: '50 слов', desc: 'Выучите 50 слов' },
  { id: 'words150', icon: '📙', title: '150 слов', desc: 'Выучите 150 слов' },
  { id: 'words300', icon: '📚', title: 'Словарный запас', desc: 'Выучите 300 слов' },
  { id: 'streak3', icon: '🔥', title: 'Три дня подряд', desc: 'Занимайтесь 3 дня подряд' },
  { id: 'streak7', icon: '⚡', title: 'Неделя без пропусков', desc: 'Занимайтесь 7 дней подряд' },
  { id: 'streak30', icon: '🏆', title: 'Месяц силы воли', desc: 'Занимайтесь 30 дней подряд' },
  { id: 'perfect', icon: '💯', title: 'Без ошибок', desc: 'Пройдите упражнение на 100%' },
  { id: 'grammar5', icon: '🧩', title: 'Грамматист', desc: 'Пройдите 5 уроков грамматики' },
  { id: 'reader3', icon: '📖', title: 'Читатель', desc: 'Прочитайте 3 текста' },
  { id: 'speaker', icon: '🎙️', title: 'Голос', desc: '10 раз произнесите фразу на 80% и выше' },
  { id: 'review100', icon: '🔁', title: 'Память', desc: 'Сделайте 100 повторений' },
  { id: 'challenge', icon: '🎯', title: 'Вызов принят', desc: 'Пройдите «Вызов дня»' },
  { id: 'goal', icon: '✅', title: 'Цель дня', desc: 'Выполните дневную цель' },
  { id: 'xp1000', icon: '💎', title: 'Тысячник', desc: 'Наберите 1000 XP' },
];

export const GOALS = [
  { id: 'move', icon: '🏡', title: 'Переезд', desc: LANG === 'en' ? 'Жить и работать за границей' : 'Жить в Нидерландах или Бельгии' },
  { id: 'work', icon: '💼', title: 'Работа', desc: 'Найти работу или общаться с коллегами' },
  { id: 'study', icon: '🎓', title: 'Учёба', desc: 'Учиться в вузе или на курсах' },
  { id: 'exam', icon: '📝', title: 'Экзамен', desc: LANG === 'en' ? 'IELTS, TOEFL, Cambridge или ЕГЭ' : 'Inburgering, NT2 или CNaVT' },
  { id: 'travel', icon: '✈️', title: 'Путешествия', desc: 'Свободно чувствовать себя в поездках' },
  { id: 'family', icon: '❤️', title: 'Семья и друзья', desc: 'Говорить с близкими на их языке' },
  { id: 'fun', icon: '🧠', title: 'Для себя', desc: 'Тренировать мозг и узнавать новое' },
];

export const DAILY_GOALS = [
  { xp: 20, title: 'Спокойно', desc: '≈ 5 минут в день' },
  { xp: 50, title: 'Регулярно', desc: '≈ 10 минут в день' },
  { xp: 100, title: 'Серьёзно', desc: '≈ 20 минут в день' },
  { xp: 150, title: 'Интенсив', desc: '≈ 30 минут в день' },
];
