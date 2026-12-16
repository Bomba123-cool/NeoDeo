// Курс одного языка, поделённый на бесплатную и платную части (для Node-скриптов).
import { splitCourse } from '../../src/data/split.js';

const lang = new URL(import.meta.url).searchParams.get('lang') === 'en' ? 'en' : 'nl';
const C = await import(lang === 'en' ? '../../src/data/en/index.js' : '../../src/data/nl.js');
const songs = lang === 'nl' ? (await import('../../src/data/songs.js')).SONGS : [];
const s = splitCourse(C, songs);

export const free = s.free;
export const catalog = s.catalog;
export const pack = s.pack;
