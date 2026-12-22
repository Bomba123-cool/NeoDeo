// Делит курс на бесплатную часть (попадает в код сайта) и платную (NeoDeo Plus).
// Платная часть хранится на сервере и скачивается только при активной подписке
// или промокоде, поэтому её нет в собранных файлах сайта.
// Используется и в сборке (vite.config.js), и в скрипте выгрузки (scripts/premium-pack.mjs).

export const FREE_LEVELS = ['A1', 'A2'];
export const PREMIUM_LEVELS = ['B1', 'B2'];
const isFree = (level) => FREE_LEVELS.includes(level);

// Сколько слов платных уровней оставить открытыми для теста на уровень
const PLACEMENT_SAMPLE = 30;

function sample(list, n) {
  if (list.length <= n) return list;
  const step = list.length / n;
  return Array.from({ length: n }, (_, i) => list[Math.floor(i * step)]);
}

// C — модуль курса (nl.js или en/index.js), songs — песни (только у нидерландского)
export function splitCourse(C, songs = []) {
  const topics = C.TOPICS_RAW;
  const free = {
    LEVELS: C.LEVELS,
    GAPS: C.GAPS,
    PLACEMENT: C.PLACEMENT,
    PLACEMENT_PASS: C.PLACEMENT_PASS,
    TOPICS_RAW: topics.filter((t) => isFree(t.level)),
    SENTENCES_RAW: Object.fromEntries(Object.entries(C.SENTENCES_RAW).map(([l, list]) => [l, isFree(l) ? list : []])),
    GRAMMAR: C.GRAMMAR.filter((g) => isFree(g.level)),
    TEXTS: [],
    SONGS: [],
  };

  const pack = {
    TOPICS_RAW: topics.filter((t) => !isFree(t.level)),
    SENTENCES_RAW: Object.fromEntries(Object.entries(C.SENTENCES_RAW).filter(([l]) => !isFree(l))),
    GRAMMAR: C.GRAMMAR.filter((g) => !isFree(g.level)),
    TEXTS: C.TEXTS,
    SONGS: songs,
  };

  // Витрина: только названия, чтобы показать, что откроет подписка
  const catalog = {
    topics: pack.TOPICS_RAW.map(({ id, level, icon, title, nl, words }) => ({ id, level, icon, title, nl, count: words.length })),
    grammar: pack.GRAMMAR.map(({ id, level, icon, title, summary }) => ({ id, level, icon, title, summary })),
    texts: pack.TEXTS.map(({ id, level, kind, icon, title, nl }) => ({ id, level, kind, icon, title, nl })),
    songs: pack.SONGS.map(({ id, title, artist, year, level, icon, theme }) => ({ id, title, artist, year, level, icon, theme })),
    sentences: Object.fromEntries(Object.entries(pack.SENTENCES_RAW).map(([l, list]) => [l, list.length])),
    // Немного слов B1–B2 для теста на уровень (без них тест не смог бы проверить эти уровни)
    placementWords: Object.fromEntries(PREMIUM_LEVELS.map((l) => [
      l,
      sample(pack.TOPICS_RAW.filter((t) => t.level === l).flatMap((t) => t.words.map(([w, ru], i) => [`${t.id}:${i}`, w, ru])), PLACEMENT_SAMPLE),
    ])),
  };
  return { free, pack, catalog };
}

// Курс для приложения (App Store, Google Play): только уровни A1–A2, без витрины платных уроков.
// ids — номера тем B1–B2 и число слов в них, без названий: по ним при синхронизации
// сохраняется прогресс, который человек набрал на сайте.
export function appCourse({ free, catalog }) {
  const only = (byLevel) => Object.fromEntries(Object.entries(byLevel).filter(([l]) => isFree(l)));
  return {
    free: {
      ...free,
      LEVELS: free.LEVELS.filter((l) => isFree(l.id)),
      GAPS: only(free.GAPS),
      PLACEMENT: only(free.PLACEMENT),
      SENTENCES_RAW: only(free.SENTENCES_RAW),
    },
    catalog: {
      topics: [], grammar: [], texts: [], songs: [], sentences: {}, placementWords: {},
      ids: catalog.topics.map(({ id, count }) => [id, count]),
    },
  };
}
