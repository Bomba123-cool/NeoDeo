// Курс английского: собирает все файлы контента в один модуль
import { A1 } from './words-a1.js';
import { A2 } from './words-a2.js';
import { B1 } from './words-b1.js';
import { B2 } from './words-b2.js';
import { LEVELS, SENTENCES, GAPS, PLACEMENT, PLACEMENT_PASS } from './levels.js';
import { GRAMMAR } from './grammar.js';
import { TEXTS } from './texts.js';

export { LEVELS, GAPS, PLACEMENT, PLACEMENT_PASS, GRAMMAR, TEXTS };
export const TOPICS_RAW = [...A1, ...A2, ...B1, ...B2];
export const SENTENCES_RAW = SENTENCES;
