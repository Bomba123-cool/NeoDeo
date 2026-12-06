// Курс нидерландского: собирает все файлы контента в один модуль
import { A1 } from './a1.js';
import { LEVELS, TOPICS_MORE, SENTENCES as S_BASE, GAPS, PLACEMENT, PLACEMENT_PASS } from './levels.js';
import { TOPICS_EXTRA, SENTENCES_EXTRA } from './extra.js';
import { TOPICS_VOCAB } from './vocab.js';
import { GRAMMAR } from './grammar.js';
import { TEXTS } from './texts.js';

export { LEVELS, GAPS, PLACEMENT, PLACEMENT_PASS, GRAMMAR, TEXTS };
export const TOPICS_RAW = [...A1.map((t) => ({ ...t, level: 'A1' })), ...TOPICS_MORE, ...TOPICS_EXTRA, ...TOPICS_VOCAB];
export const SENTENCES_RAW = Object.fromEntries(Object.keys(S_BASE).map((l) => [l, [...S_BASE[l], ...(SENTENCES_EXTRA[l] || [])]]));
