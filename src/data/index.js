// Единая точка доступа к учебному контенту выбранного языка.
// Курс подгружается отдельным файлом, поэтому второй язык не утяжеляет сайт.
import { LANG } from './course.js';
import { pictureFor } from './pictures.js';
import { FREE_LEVELS } from './split.js';

// Бесплатная часть курса и витрина платной (см. data/split.js и vite.config.js)
const { free: C, catalog } = LANG === 'en' ? await import('virtual:neodeo-course/en') : await import('virtual:neodeo-course/nl');
const { LEVELS, GAPS, PLACEMENT, PLACEMENT_PASS, GRAMMAR, TEXTS, SONGS } = C;

export { LEVELS, GAPS, PLACEMENT, PLACEMENT_PASS, GRAMMAR, TEXTS, SONGS };
export { FREE_LEVELS, PREMIUM_LEVELS } from './split.js';
export const LEVEL_IDS = LEVELS.map((l) => l.id);
export const CATALOG = catalog;
export const isFreeLevel = (level) => FREE_LEVELS.includes(level);

// Всё ниже — изменяемые списки: после покупки подписки в них добавляются платные уроки
// (installPack), поэтому другие модули должны читать их при каждом обращении.
const order = LEVEL_IDS;
const prepTopic = (t) => ({
  ...t,
  words: t.words.map(([nl, ru, tr = ''], i) => ({ id: `${t.id}:${i}`, nl, ru, tr, img: pictureFor(ru), topic: t.id, level: t.level })),
});
const byLevel = (a, b) => order.indexOf(a.level) - order.indexOf(b.level);
const prepSentences = (list) => list.map(([nl, ru, ...alts]) => ({ id: nl, nl, ru, alts }));

export const TOPICS = C.TOPICS_RAW.map(prepTopic).sort(byLevel);
export const WORDS = TOPICS.flatMap((t) => t.words);
export const WORD = Object.fromEntries(WORDS.map((w) => [w.id, w]));
export const TOPIC = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
export const topicsOf = (level) => TOPICS.filter((t) => t.level === level);
export const levelInfo = (id) => LEVELS.find((l) => l.id === id);
export const wordsOf = (level) => WORDS.filter((w) => w.level === level);

export const SENTENCES = Object.fromEntries(LEVEL_IDS.map((l) => [l, prepSentences(C.SENTENCES_RAW[l] || [])]));

export const GRAMMAR_BY_ID = Object.fromEntries(GRAMMAR.map((g) => [g.id, g]));
export const TEXT_BY_ID = {};
export const SONG_BY_ID = {};
export const grammarOf = (level) => GRAMMAR.filter((g) => g.level === level);
export const textsOf = (level) => TEXTS.filter((t) => t.level === level);

// Словарь для перевода слова по нажатию в текстах
const lookup = new Map();
function addLookup(words, texts) {
  for (const w of words) {
    const key = w.nl.toLowerCase().replace(/^(de|het)\s+/, '').replace(/[.!?]$/, '');
    if (!key.includes(' ') && !lookup.has(key)) lookup.set(key, w.ru);
  }
  for (const t of texts) for (const [nl, ru] of t.glossary) {
    const key = nl.toLowerCase().replace(/^(de|het)\s+/, '');
    if (!lookup.has(key)) lookup.set(key, ru);
  }
}
addLookup(WORDS, TEXTS);

/* ---------- Платные уроки (NeoDeo Plus) ---------- */
const CAT_TOPIC = new Map(catalog.topics.map((t) => [t.id, t]));
const CAT_GRAMMAR = new Map(catalog.grammar.map((g) => [g.id, g]));
const CAT_TEXT = new Map(catalog.texts.map((t) => [t.id, t]));
const CAT_SONG = new Map(catalog.songs.map((s) => [s.id, s]));
export const lockedTopic = (id) => CAT_TOPIC.get(id);
export const lockedGrammar = (id) => CAT_GRAMMAR.get(id);
export const lockedText = (id) => CAT_TEXT.get(id);
export const lockedSong = (id) => CAT_SONG.get(id);

let installed = false;
export const packInstalled = () => installed;

// Слово из курса, даже если его урок сейчас закрыт (чтобы не потерять прогресс при синхронизации)
export function knownWordId(id) {
  if (WORD[id]) return true;
  const i = String(id).lastIndexOf(':');
  const t = i > 0 && CAT_TOPIC.get(id.slice(0, i));
  const n = Number(id.slice(i + 1));
  return !!t && Number.isInteger(n) && n >= 0 && n < t.count;
}

// Слова закрытых уровней для теста на уровень
export const placementWords = (level) =>
  (catalog.placementWords[level] || []).map(([id, nl, ru]) => WORD[id] || { id, nl, ru, level });

// Добавляет скачанные платные уроки в общие списки. Возвращает false, если пакет не подошёл.
export function installPack(pack) {
  if (installed || !pack || !Array.isArray(pack.TOPICS_RAW)) return false;
  const topics = pack.TOPICS_RAW.filter((t) => t && t.id && !TOPIC[t.id] && Array.isArray(t.words)).map(prepTopic);
  TOPICS.push(...topics);
  TOPICS.sort(byLevel);
  for (const t of topics) {
    TOPIC[t.id] = t;
    for (const w of t.words) { WORDS.push(w); WORD[w.id] = w; }
  }
  for (const [l, list] of Object.entries(pack.SENTENCES_RAW || {})) {
    if (SENTENCES[l] && Array.isArray(list)) SENTENCES[l] = prepSentences(list);
  }
  for (const g of pack.GRAMMAR || []) if (!GRAMMAR_BY_ID[g.id]) { GRAMMAR.push(g); GRAMMAR_BY_ID[g.id] = g; }
  GRAMMAR.sort(byLevel);
  for (const t of pack.TEXTS || []) if (!TEXT_BY_ID[t.id]) { TEXTS.push(t); TEXT_BY_ID[t.id] = t; }
  TEXTS.sort(byLevel);
  for (const s of pack.SONGS || []) if (!SONG_BY_ID[s.id]) { SONGS.push(s); SONG_BY_ID[s.id] = s; }
  addLookup(topics.flatMap((t) => t.words), pack.TEXTS || []);
  installed = true;
  return true;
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
  { id: 'words500', icon: '🧠', title: 'Ходячий словарь', desc: 'Выучите 500 слов' },
  { id: 'streak14', icon: '🌋', title: 'Две недели огня', desc: 'Занимайтесь 14 дней подряд' },
  { id: 'streak100', icon: '👑', title: 'Сто дней', desc: 'Занимайтесь 100 дней подряд' },
  { id: 'perfect10', icon: '🎖️', title: 'Перфекционист', desc: 'Пройдите 10 упражнений на 100%' },
  { id: 'combo10', icon: '⚡', title: 'Комбо ×10', desc: '10 правильных ответов подряд' },
  { id: 'combo25', icon: '🌪️', title: 'Неудержимый', desc: '25 правильных ответов подряд' },
  { id: 'answers1000', icon: '✍️', title: 'Тысяча ответов', desc: 'Ответьте на 1000 заданий' },
  { id: 'xp5000', icon: '💠', title: 'Пятитысячник', desc: 'Наберите 5000 XP' },
  { id: 'xp10000', icon: '🌟', title: 'Звезда', desc: 'Наберите 10 000 XP' },
  { id: 'level10', icon: '🏅', title: 'Десятый уровень', desc: 'Достигните 10-го уровня профиля' },
  { id: 'friend', icon: '🤝', title: 'Не один', desc: 'Добавьте первого друга' },
  { id: 'friends5', icon: '👥', title: 'Своя компания', desc: 'Соберите 5 друзей' },
  { id: 'duel', icon: '⚔️', title: 'Дуэлянт', desc: 'Сыграйте первую дуэль' },
  { id: 'duelwin5', icon: '🗡️', title: 'Гроза дуэлей', desc: 'Победите в 5 дуэлях' },
  { id: 'racewin', icon: '🏁', title: 'Гонщик', desc: 'Выиграйте недельную гонку' },
  { id: 'quests', icon: '📋', title: 'Исполнительный', desc: 'Выполните все задания дня' },
  { id: 'quests10', icon: '🗓️', title: 'Железная дисциплина', desc: 'Выполните все задания дня 10 раз' },
  { id: 'chest', icon: '🎁', title: 'Кладоискатель', desc: 'Откройте сундук за серию' },
  { id: 'night', icon: '🦉', title: 'Сова', desc: 'Позанимайтесь после полуночи' },
  { id: 'early', icon: '🐦', title: 'Жаворонок', desc: 'Позанимайтесь до 7 утра' },
  { id: 'song', icon: '🎵', title: 'Меломан', desc: 'Разберите песню в разделе «Музыка»' },
  { id: 'bilingual', icon: '🌍', title: 'Два языка', desc: 'Выучите по 10 слов в нидерландском и английском' },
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
