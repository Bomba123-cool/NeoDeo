// Сгенерировано scripts/i18n-sync.mjs — не редактировать вручную.
import p0 from './a1.js';
import p1 from './extra.js';
import p2 from './grammar.js';
import p3 from './levels.js';
import p4 from './songs.js';
import p5 from './texts.js';
import p6 from './vocab.js';

const dict = {};
for (const part of [p0, p1, p2, p3, p4, p5, p6]) for (const [k, v] of Object.entries(part)) if (v) dict[k] = v;
export default dict;
