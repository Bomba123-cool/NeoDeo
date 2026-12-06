// Проверка сравнения речи с эталоном: так распознавание браузера записывает сказанное.
// Запуск: npm run test:speech
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
const { compareSpeech, bestMatch, compareTyped } = await import('../src/lib/speech.js');

let failed = 0;
const check = (ok, msg) => { if (!ok) { failed++; console.log(`  ✗ ${msg}`); } };

// [эталон, что услышал браузер] — должно засчитываться (70% и выше; в скобках — точное значение)
const PASS = {
  en: [
    ['What is your name?', "what's your name", 100],
    ['It is cold today.', "It's cold today", 100],
    ['We are from Russia.', "we're from Russia", 100],
    ['I do not understand.', "I don't understand", 100],
    ["I don't understand.", 'I do not understand', 100],
    ['I have two children.', 'I have 2 children', 100],
    ['I would like a cup of tea.', "I'd like a cup of tea", 100],
    ['She has never been to Paris.', "she's never been to Paris", 100],
    ['If I had known, I would have helped you.', "if I'd known I'd have helped you", 100],
    ['Where is the station?', "where's the station", 100],
    ["It's raining cats and dogs.", 'it is raining cats and dogs', 100],
    ['I get up at seven.', 'I get up at 7', 100],
    ['I live in London.', 'I live in London.', 100],
    ['two', '2', 100], ['two', 'too', 100], ['two', 'to', 100],
    ['four', 'for', 100], ['four', '4', 100], ['eight', '8', 100], ['twenty', '20', 100],
    ['bye', 'buy', 100], ['hi', 'high', 100], ['queue', 'Q', 100], ['flour', 'flower', 100],
    ['goodbye', 'good bye', 100], ['goodbye', 'good-bye', 100],
    ['T-shirt', 'tshirt', 100], ['T-shirt', 'T shirt', 100], ['T-shirt', 'tee shirt', 100],
    ['shopping centre', 'shopping center', 100], ['theatre', 'theater', 100], ['programme', 'program', 100],
    ['hundred', '100', 75],
    ['constructor', 'constructor', 100], ['toString valueOf', 'tostring valueof', 100],
    ['My brother is a doctor.', 'my brother is a', 80],
    ['The cat is under the table.', 'the cat is on the table', 83],
  ],
  nl: [
    ['Ik woon in Amsterdam.', 'ik woon in Amsterdam', 100],
    ['Ik heb twee kinderen.', 'ik heb 2 kinderen', 100],
    ['dertig', '30', 100], ['tweeëntwintig', '22', 100], ['honderd', '100', 100],
    ['één', 'een', 100], ['één', '1', 100],
    ['Goedemorgen!', 'goede morgen', 100],
    ['Hij wordt morgen dertig.', 'hij word morgen 30', 100],
    ['Wij eten vandaag vis.', 'wij eten vandaag mis', 75],
  ],
};
// Не должно засчитываться (меньше 70%)
const FAIL = {
  en: [
    ['I live in London.', 'I love my dog'],
    ['What is your name?', 'where is the station'],
    ['two', 'three'],
    ['My brother is a doctor.', 'my mother is a teacher'],
    ['I would like a cup of tea.', 'a cup of tea'],
    ['Today is Friday.', 'today is not Friday it is Saturday and I am at home'],
    ['It is cold today.', ''],
  ],
  nl: [
    ['Ik woon in Amsterdam.', 'ik werk in Rotterdam'],
    ['dertig', '13'],
    ['Wij eten vandaag vis.', 'ik eet'],
  ],
};

for (const lang of ['en', 'nl']) {
  console.log(`Речь, ${lang}:`);
  for (const [target, heard, want] of PASS[lang]) {
    const { pct } = compareSpeech(target, heard, lang);
    check(pct === want, `«${target}» ← «${heard}»: ${pct}%, ожидалось ${want}%`);
  }
  for (const [target, heard] of FAIL[lang]) {
    const { pct } = compareSpeech(target, heard, lang);
    check(pct < 70, `«${target}» ← «${heard}»: ${pct}%, а должно быть меньше 70%`);
  }
}

// Подсветка слов: каждое слово эталона отмечено по своим частям
{
  const r = compareSpeech("I'd like a cup of tea.", 'I would like a cup of tea', 'en');
  check(r.words.length === 6 && r.hit.size === 6, `подсветка: все 6 слов должны совпасть, совпало ${r.hit.size}`);
  const r2 = compareSpeech('My brother is a doctor.', 'my mother is a doctor', 'en');
  check(!r2.hit.has(1) && r2.hit.has(0) && r2.hit.has(4), 'подсветка: «brother» должно быть отмечено как ошибка');
}

// Из нескольких вариантов распознавания берётся лучший
{
  const r = bestMatch('What is your name?', ['what is your aim', "what's your name"], 'en');
  check(r.pct === 100 && r.heard === "what's your name", `лучший вариант: ${r.pct}% «${r.heard}»`);
  const empty = bestMatch('Hello', [], 'en');
  check(empty.pct === 0 && empty.heard === '', 'без вариантов — 0%');
}

// Проверка написанного осталась прежней (строгой)
{
  check(compareTyped('What is your name?', "what's your name").pct === 69, 'письменная проверка: «what\'s» по-прежнему 69%');
  check(compareTyped('I do not understand.', "I don't understand").pct === 38, 'письменная проверка: «don\'t» по-прежнему 38%');
  check(compareTyped('Ik heb twee kinderen.', 'ik heb 2 kinderen').pct === 100, 'письменная проверка: цифры в нидерландском');
}

if (failed) { console.log(`\nОшибок: ${failed}`); process.exit(1); }
console.log('\nВсе проверки речи пройдены.');
