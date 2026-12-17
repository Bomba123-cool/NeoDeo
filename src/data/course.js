// Какой язык учит пользователь. Выбор хранится в localStorage; при смене языка
// страница перезагружается, и data/index.js подгружает нужный курс целиком.
// Язык объяснений (интерфейса) — отдельно, см. i18n/index.js.
import { UI, t } from '../i18n/index.js';

const KEY = 'neodeo:lang';

const ALL = {
  nl: {
    id: 'nl',
    flag: '🇳🇱',
    name: t('Нидерландский'),
    acc: t('нидерландский'),        // учить (что?)
    adv: t('по-нидерландски'),
    prep: t('на нидерландском'),
    speech: 'nl-NL',
    articles: true,               // de/het перед существительными
    music: true,
    greeting: ['Goedenacht', 'Goedemorgen', 'Goedemiddag', 'Goedenavond'],
  },
  en: {
    id: 'en',
    flag: '🇬🇧',
    name: t('Английский'),
    acc: t('английский'),
    adv: t('по-английски'),
    prep: t('на английском'),
    speech: 'en-GB',
    articles: false,
    music: false,
    greeting: ['Good night', 'Good morning', 'Good afternoon', 'Good evening'],
  },
};

// Курсы, доступные на языке интерфейса: с английского учат только нидерландский
export const COURSES_FOR = { ru: ['nl', 'en'], uk: ['nl', 'en'], en: ['nl'] };
export const COURSES = Object.fromEntries(COURSES_FOR[UI].map((id) => [id, ALL[id]]));

function readLang() {
  try {
    const v = localStorage.getItem(KEY);
    return COURSES[v] ? v : 'nl';
  } catch { return 'nl'; }
}

export const LANG = readLang();
export const COURSE = COURSES[LANG];

// Ключ курса с учётом языка объяснений: так называются платные пакеты на сервере
// (nl, en — с русского, как было до появления других языков; nl-uk, en-uk, nl-en)
export const PACK_KEY = UI === 'ru' ? LANG : `${LANG}-${UI}`;

// Был ли язык выбран явно (для первого запуска)
export const langChosen = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };

export function saveLang(lang) {
  if (!COURSES[lang]) return;
  try { localStorage.setItem(KEY, lang); } catch { /* приватный режим */ }
}
