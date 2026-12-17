// Курс одного языка (с переводом объяснений), поделённый на бесплатную и платную части
// (для Node-скриптов). Ключ курса: nl, en (с русского), nl-uk, en-uk, nl-en.
import { splitCourse } from '../../src/data/split.js';
import { localizeCourse, parseCourseKey, COURSE_KEYS } from '../../src/data/localize.js';

const key = new URL(import.meta.url).searchParams.get('lang') || 'nl';
if (!COURSE_KEYS.includes(key)) throw new Error(`Неизвестный курс ${key}`);
const { course, ui } = parseCourseKey(key);
const C = await import(course === 'en' ? '../../src/data/en/index.js' : '../../src/data/nl.js');
const songs = course === 'nl' ? (await import('../../src/data/songs.js')).SONGS : [];
const dict = ui === 'ru' ? {} : (await import(`../../src/i18n/content/${ui}/${course}/index.js`)).default;
export const missing = new Set();
const L = localizeCourse(C, songs, ui, dict, missing);
const s = splitCourse(L.C, L.songs);

export const free = s.free;
export const catalog = s.catalog;
export const pack = s.pack;
