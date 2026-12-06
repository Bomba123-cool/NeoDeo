// Какой язык учит пользователь. Выбор хранится в localStorage; при смене языка
// страница перезагружается, и data/index.js подгружает нужный курс целиком.
const KEY = 'neodeo:lang';

export const COURSES = {
  nl: {
    id: 'nl',
    flag: '🇳🇱',
    name: 'Нидерландский',
    acc: 'нидерландский',        // учить (что?)
    adv: 'по-нидерландски',
    prep: 'на нидерландском',
    speech: 'nl-NL',
    articles: true,               // de/het перед существительными
    music: true,
    greeting: ['Goedenacht', 'Goedemorgen', 'Goedemiddag', 'Goedenavond'],
  },
  en: {
    id: 'en',
    flag: '🇬🇧',
    name: 'Английский',
    acc: 'английский',
    adv: 'по-английски',
    prep: 'на английском',
    speech: 'en-GB',
    articles: false,
    music: false,
    greeting: ['Good night', 'Good morning', 'Good afternoon', 'Good evening'],
  },
};

function readLang() {
  try {
    const v = localStorage.getItem(KEY);
    return COURSES[v] ? v : 'nl';
  } catch { return 'nl'; }
}

export const LANG = readLang();
export const COURSE = COURSES[LANG];

// Был ли язык выбран явно (для первого запуска)
export const langChosen = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };

export function saveLang(lang) {
  if (!COURSES[lang]) return;
  try { localStorage.setItem(KEY, lang); } catch { /* приватный режим */ }
}
