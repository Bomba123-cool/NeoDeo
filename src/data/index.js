// Единая точка доступа к учебному контенту выбранного языка.
// Курс подгружается отдельным файлом, поэтому второй язык не утяжеляет сайт.
import { LANG, PACK_KEY } from './course.js';
import { t } from '../i18n/index.js';
import { pictureFor } from './pictures.js';
import { FREE_LEVELS } from './split.js';
import { IS_APP } from '../lib/app.js';

// Бесплатная часть курса и витрина платной (см. data/split.js и vite.config.js).
// Курс выбирается по изучаемому языку и языку объяснений (data/localize.js).
async function loadCourse(key) {
  switch (key) {
    case 'en': return import('virtual:neodeo-course/en');
    case 'nl-uk': return import('virtual:neodeo-course/nl-uk');
    case 'en-uk': return import('virtual:neodeo-course/en-uk');
    case 'nl-en': return import('virtual:neodeo-course/nl-en');
    default: return import('virtual:neodeo-course/nl');
  }
}
const { free: C, catalog } = await loadCourse(PACK_KEY);
const { LEVELS, GAPS, PLACEMENT, PLACEMENT_PASS, GRAMMAR, TEXTS, SONGS } = C;

export { LEVELS, GAPS, PLACEMENT, PLACEMENT_PASS, GRAMMAR, TEXTS, SONGS };
export { FREE_LEVELS, PREMIUM_LEVELS } from './split.js';
export const LEVEL_IDS = LEVELS.map((l) => l.id);
export const CATALOG = catalog;
export const isFreeLevel = (level) => FREE_LEVELS.includes(level);
// Уровень для показа. В приложении нет B1–B2: ученику с таким уровнем показываем старший из имеющихся,
// а в профиле его уровень остаётся прежним.
export const shownLevel = (level) => (!level || LEVEL_IDS.includes(level) ? level : LEVEL_IDS.at(-1));

// Всё ниже — изменяемые списки: после покупки подписки в них добавляются платные уроки
// (installPack), поэтому другие модули должны читать их при каждом обращении.
const order = LEVEL_IDS;
const prepTopic = (t) => ({
  ...t,
  // ru — перевод на языке объяснений; 4-й элемент — русский перевод для подбора картинки (data/localize.js)
  words: t.words.map(([nl, ru, tr = '', pic = ru], i) => ({ id: `${t.id}:${i}`, nl, ru, tr, img: pictureFor(pic), topic: t.id, level: t.level })),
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
const WORD_COUNT = new Map(catalog.ids || catalog.topics.map((t) => [t.id, t.count]));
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
  const count = i > 0 ? WORD_COUNT.get(id.slice(0, i)) : 0;
  const n = Number(id.slice(i + 1));
  return !!count && Number.isInteger(n) && n >= 0 && n < count;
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
  { id: 'first', icon: '🌱', title: t('Первый шаг'), desc: t('Завершите первое упражнение') },
  { id: 'words10', icon: '📗', title: t('10 слов'), desc: t('Выучите 10 слов') },
  { id: 'words50', icon: '📘', title: t('50 слов'), desc: t('Выучите 50 слов') },
  { id: 'words150', icon: '📙', title: t('150 слов'), desc: t('Выучите 150 слов') },
  { id: 'words300', icon: '📚', title: t('Словарный запас'), desc: t('Выучите 300 слов') },
  { id: 'streak3', icon: '🔥', title: t('Три дня подряд'), desc: t('Занимайтесь 3 дня подряд') },
  { id: 'streak7', icon: '⚡', title: t('Неделя без пропусков'), desc: t('Занимайтесь 7 дней подряд') },
  { id: 'streak30', icon: '🏆', title: t('Месяц силы воли'), desc: t('Занимайтесь 30 дней подряд') },
  { id: 'perfect', icon: '💯', title: t('Без ошибок'), desc: t('Пройдите упражнение на 100%') },
  { id: 'grammar5', icon: '🧩', title: t('Грамматист'), desc: t('Пройдите 5 уроков грамматики') },
  { id: 'reader3', icon: '📖', title: t('Читатель'), desc: t('Прочитайте 3 текста') },
  { id: 'speaker', icon: '🎙️', title: t('Голос'), desc: t('10 раз произнесите фразу на 80% и выше') },
  { id: 'review100', icon: '🔁', title: t('Память'), desc: t('Сделайте 100 повторений') },
  { id: 'challenge', icon: '🎯', title: t('Вызов принят'), desc: t('Пройдите «Вызов дня»') },
  { id: 'goal', icon: '✅', title: t('Цель дня'), desc: t('Выполните дневную цель') },
  { id: 'xp1000', icon: '💎', title: t('Тысячник'), desc: t('Наберите 1000 XP') },
  { id: 'words500', icon: '🧠', title: t('Ходячий словарь'), desc: t('Выучите 500 слов') },
  { id: 'streak14', icon: '🌋', title: t('Две недели огня'), desc: t('Занимайтесь 14 дней подряд') },
  { id: 'streak100', icon: '👑', title: t('Сто дней'), desc: t('Занимайтесь 100 дней подряд') },
  { id: 'perfect10', icon: '🎖️', title: t('Перфекционист'), desc: t('Пройдите 10 упражнений на 100%') },
  { id: 'combo10', icon: '⚡', title: t('Комбо ×10'), desc: t('10 правильных ответов подряд') },
  { id: 'combo25', icon: '🌪️', title: t('Неудержимый'), desc: t('25 правильных ответов подряд') },
  { id: 'answers1000', icon: '✍️', title: t('Тысяча ответов'), desc: t('Ответьте на 1000 заданий') },
  { id: 'xp5000', icon: '💠', title: t('Пятитысячник'), desc: t('Наберите 5000 XP') },
  { id: 'xp10000', icon: '🌟', title: t('Звезда'), desc: t('Наберите 10 000 XP') },
  { id: 'level10', icon: '🏅', title: t('Десятый уровень'), desc: t('Достигните 10-го уровня профиля') },
  { id: 'friend', icon: '🤝', title: t('Не один'), desc: t('Добавьте первого друга') },
  { id: 'friends5', icon: '👥', title: t('Своя компания'), desc: t('Соберите 5 друзей') },
  { id: 'duel', icon: '⚔️', title: t('Дуэлянт'), desc: t('Сыграйте первую дуэль') },
  { id: 'duelwin5', icon: '🗡️', title: t('Гроза дуэлей'), desc: t('Победите в 5 дуэлях') },
  { id: 'racewin', icon: '🏁', title: t('Гонщик'), desc: t('Выиграйте недельную гонку') },
  { id: 'quests', icon: '📋', title: t('Исполнительный'), desc: t('Выполните все задания дня') },
  { id: 'quests10', icon: '🗓️', title: t('Железная дисциплина'), desc: t('Выполните все задания дня 10 раз') },
  { id: 'chest', icon: '🎁', title: t('Кладоискатель'), desc: t('Откройте сундук за серию') },
  { id: 'night', icon: '🦉', title: t('Сова'), desc: t('Позанимайтесь после полуночи') },
  { id: 'early', icon: '🐦', title: t('Жаворонок'), desc: t('Позанимайтесь до 7 утра') },
  { id: 'song', icon: '🎵', title: t('Меломан'), desc: t('Разберите песню в разделе «Музыка»') },
  { id: 'bilingual', icon: '🌍', title: t('Два языка'), desc: t('Выучите по 10 слов в нидерландском и английском') },
  // Текстов и песен в приложении нет — эти достижения там получить нельзя
].filter((a) => !IS_APP || !['reader3', 'song'].includes(a.id));

export const GOALS = [
  { id: 'move', icon: '🏡', title: t('Переезд'), desc: LANG === 'en' ? t('Жить и работать за границей') : t('Жить в Нидерландах или Бельгии') },
  { id: 'work', icon: '💼', title: t('Работа'), desc: t('Найти работу или общаться с коллегами') },
  { id: 'study', icon: '🎓', title: t('Учёба'), desc: t('Учиться в вузе или на курсах') },
  { id: 'exam', icon: '📝', title: t('Экзамен'), desc: LANG === 'en' ? t('IELTS, TOEFL, Cambridge или ЕГЭ') : t('Inburgering, NT2 или CNaVT') },
  { id: 'travel', icon: '✈️', title: t('Путешествия'), desc: t('Свободно чувствовать себя в поездках') },
  { id: 'family', icon: '❤️', title: t('Семья и друзья'), desc: t('Говорить с близкими на их языке') },
  { id: 'fun', icon: '🧠', title: t('Для себя'), desc: t('Тренировать мозг и узнавать новое') },
];

export const DAILY_GOALS = [
  { xp: 20, title: t('Спокойно'), desc: t('≈ 5 минут в день') },
  { xp: 50, title: t('Регулярно'), desc: t('≈ 10 минут в день') },
  { xp: 100, title: t('Серьёзно'), desc: t('≈ 20 минут в день') },
  { xp: 150, title: t('Интенсив'), desc: t('≈ 30 минут в день') },
];
