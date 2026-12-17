// Сгенерировано scripts/i18n-sync.mjs — не редактировать вручную.
import p0 from './grammar.js';
import p1 from './levels.js';
import p2 from './texts.js';
import p3 from './words-a1.js';
import p4 from './words-a2.js';
import p5 from './words-b1.js';
import p6 from './words-b2.js';

const dict = {};
for (const part of [p0, p1, p2, p3, p4, p5, p6]) for (const [k, v] of Object.entries(part)) if (v) dict[k] = v;
export default dict;
