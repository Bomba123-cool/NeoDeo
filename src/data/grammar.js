// Уроки грамматики. Разметка в тексте: **жирный**.
// Упражнения:
//   { t: 'choice', q: 'предложение с ___', a: 'ответ', o: ['неверные'], ru: 'перевод' }
//   { t: 'type',   q: 'предложение с ___', a: ['варианты ответа'], ru: 'перевод', hint }
//   { t: 'order',  nl: 'правильное предложение', ru: 'перевод', alts: ['другие допустимые варианты'] }

export const GRAMMAR = [
  /* ============================== A1 ============================== */
  {
    id: 'articles', level: 'A1', icon: '🔤', title: 'Артикли de и het',
    summary: 'Два определённых артикля и один неопределённый — с чего начинается каждое существительное.',
    sections: [
      {
        h: 'Два артикля',
        p: 'Слова общего рода (бывшие мужской и женский) получают **de**, слова среднего рода — **het**. Примерно две трети существительных — с de.',
        ex: [['de man', 'мужчина'], ['de vrouw', 'женщина'], ['het kind', 'ребёнок'], ['het huis', 'дом']],
      },
      {
        h: 'Когда всегда het',
        p: 'Уменьшительные слова на **-je**, слова на **-ment** и **-isme**, глаголы в роли существительного и названия языков.',
        ex: [['het meisje', 'девочка'], ['het document', 'документ'], ['het eten', 'еда'], ['het Nederlands', 'нидерландский язык']],
      },
      {
        h: 'Когда всегда de',
        p: 'Все слова во **множественном числе**, слова на **-heid**, **-ing**, **-tie**, а также названия людей и профессий.',
        ex: [['de kinderen', 'дети'], ['de vrijheid', 'свобода'], ['de woning', 'жильё'], ['de politie', 'полиция']],
      },
      {
        h: 'Неопределённый артикль een',
        p: '**een** («какой-то, один») одинаков для обоих родов. Во множественном числе он просто исчезает.',
        ex: [['een huis', '(какой-то) дом'], ['een fiets', '(какой-то) велосипед'], ['huizen', 'дома']],
      },
    ],
    tip: 'Учите слово сразу с артиклем: не «huis», а «het huis». На сайте de выделен синим, het — оранжевым.',
    exercises: [
      { t: 'choice', q: '___ meisje', a: 'het', o: ['de'], ru: 'девочка' },
      { t: 'choice', q: '___ kinderen', a: 'de', o: ['het'], ru: 'дети' },
      { t: 'choice', q: '___ vrijheid', a: 'de', o: ['het'], ru: 'свобода' },
      { t: 'choice', q: '___ huis is groot.', a: 'Het', o: ['De'], ru: 'Дом большой.' },
      { t: 'choice', q: '___ Nederlands is niet moeilijk.', a: 'Het', o: ['De'], ru: 'Нидерландский несложный.' },
      { t: 'choice', q: 'Ik heb ___ kat.', a: 'een', o: ['het', 'de een'], ru: 'У меня есть кошка.' },
      { t: 'choice', q: '___ woning is klein.', a: 'De', o: ['Het'], ru: 'Квартира маленькая.' },
      { t: 'choice', q: '___ document is klaar.', a: 'Het', o: ['De'], ru: 'Документ готов.' },
    ],
  },
  {
    id: 'pronouns', level: 'A1', icon: '🙋', title: 'Местоимения, zijn и hebben',
    summary: 'Личные местоимения и два самых важных глагола: zijn (быть) и hebben (иметь).',
    sections: [
      {
        h: 'Личные местоимения',
        table: {
          head: ['', 'Единственное', 'Множественное'],
          rows: [
            ['1-е лицо', 'ik — я', 'wij / we — мы'],
            ['2-е лицо', 'jij / je — ты; u — вы (вежл.)', 'jullie — вы'],
            ['3-е лицо', 'hij — он; zij / ze — она; het — оно', 'zij / ze — они'],
          ],
        },
        p: 'Краткие формы **we, je, ze** безударные — в обычной речи их используют постоянно.',
      },
      {
        h: 'zijn — быть',
        table: {
          head: ['', 'zijn'],
          rows: [['ik', 'ben'], ['jij / u', 'bent'], ['hij / zij / het', 'is'], ['wij / jullie / zij', 'zijn']],
        },
        p: 'В отличие от русского, связку пропускать нельзя: «Я студент» — Ik **ben** student.',
        ex: [['Ik ben moe.', 'Я устал(а).'], ['Zij is lerares.', 'Она учительница.']],
      },
      {
        h: 'hebben — иметь',
        table: {
          head: ['', 'hebben'],
          rows: [['ik', 'heb'], ['jij / u', 'hebt'], ['hij / zij / het', 'heeft'], ['wij / jullie / zij', 'hebben']],
        },
        p: '«У меня есть» по-нидерландски звучит как «я имею»: Ik **heb**…',
        ex: [['Ik heb een broer.', 'У меня есть брат.'], ['Hebben jullie tijd?', 'У вас есть время?']],
      },
    ],
    tip: 'Возраст выражают через zijn: Ik ben twintig (jaar). А «мне холодно» — Ik heb het koud.',
    exercises: [
      { t: 'choice', q: 'Ik ___ student.', a: 'ben', o: ['is', 'bent', 'heb'], ru: 'Я студент.' },
      { t: 'choice', q: 'Hij ___ een auto.', a: 'heeft', o: ['hebt', 'heb', 'is'], ru: 'У него есть машина.' },
      { t: 'choice', q: 'Wij ___ moe.', a: 'zijn', o: ['is', 'bent', 'hebben'], ru: 'Мы устали.' },
      { t: 'choice', q: 'Jij ___ een zus.', a: 'hebt', o: ['heeft', 'heb', 'hebben'], ru: 'У тебя есть сестра.' },
      { t: 'choice', q: '___ jullie tijd?', a: 'Hebben', o: ['Heeft', 'Hebt', 'Zijn'], ru: 'У вас есть время?' },
      { t: 'choice', q: 'Zij ___ twintig jaar.', a: 'is', o: ['heeft', 'ben', 'hebt'], ru: 'Ей двадцать лет.' },
      { t: 'type', q: 'Ik ___ twee kinderen.', a: ['heb'], ru: 'У меня двое детей.', hint: 'hebben' },
      { t: 'order', nl: 'Ik ben twintig jaar.', ru: 'Мне двадцать лет.' },
    ],
  },
  {
    id: 'present', level: 'A1', icon: '⏱️', title: 'Настоящее время',
    summary: 'Спряжение в настоящем времени строится от основы глагола — это самая простая часть грамматики.',
    sections: [
      {
        h: 'Как найти основу',
        p: 'Отбросьте **-en**: werken → **werk**. Двойная согласная упрощается: zitten → **zit**. Долгая гласная пишется двумя буквами: wonen → **woon**, lopen → **loop**. Буквы v и z в конце меняются на f и s: leven → **leef**, lezen → **lees**.',
        ex: [['werken → ik werk', 'работать → я работаю'], ['zitten → ik zit', 'сидеть → я сижу'], ['wonen → ik woon', 'жить → я живу'], ['lezen → ik lees', 'читать → я читаю']],
      },
      {
        h: 'Окончания',
        table: {
          head: ['Лицо', 'Форма', 'Пример'],
          rows: [['ik', 'основа', 'ik werk'], ['jij, u, hij, zij, het', 'основа + t', 'hij werkt'], ['wij, jullie, zij', 'инфинитив', 'wij werken']],
        },
      },
      {
        h: 'Вопрос с jij',
        p: 'Если jij/je стоит **после** глагола, окончание -t пропадает: Jij werkt → **Werk jij?** С hij и zij так не происходит: Werkt hij?',
        ex: [['Werk jij vandaag?', 'Ты работаешь сегодня?'], ['Woon je in Utrecht?', 'Ты живёшь в Утрехте?']],
      },
    ],
    tip: 'Если основа уже кончается на -t, второе t не добавляют: ik zit, jij zit, hij zit.',
    exercises: [
      { t: 'choice', q: 'Hij ___ in Amsterdam.', a: 'woont', o: ['woon', 'wonen', 'woonen'], ru: 'Он живёт в Амстердаме.' },
      { t: 'choice', q: 'Ik ___ een boek.', a: 'lees', o: ['leest', 'lezen', 'leez'], ru: 'Я читаю книгу.' },
      { t: 'choice', q: '___ jij Nederlands?', a: 'Spreek', o: ['Spreekt', 'Spreken', 'Sprek'], ru: 'Ты говоришь по-нидерландски?' },
      { t: 'choice', q: 'Wij ___ thee.', a: 'drinken', o: ['drink', 'drinkt', 'drinkte'], ru: 'Мы пьём чай.' },
      { t: 'choice', q: 'Zij ___ op kantoor.', a: 'werkt', o: ['werk', 'werken', 'werkte'], ru: 'Она работает в офисе.' },
      { t: 'choice', q: 'Jij ___ op de bank.', a: 'zit', o: ['zitt', 'zitten', 'zitte'], ru: 'Ты сидишь на диване.' },
      { t: 'type', q: 'Ik ___ in Rotterdam.', a: ['woon'], ru: 'Я живу в Роттердаме.', hint: 'wonen' },
      { t: 'type', q: 'Hij ___ in Gent.', a: ['leeft'], ru: 'Он живёт в Генте.', hint: 'leven' },
    ],
  },
  {
    id: 'wordorder', level: 'A1', icon: '🔀', title: 'Порядок слов и вопросы',
    summary: 'Главное правило нидерландского: в обычном предложении глагол стоит на втором месте.',
    sections: [
      {
        h: 'Глагол на втором месте',
        p: 'Что бы ни стояло в начале — подлежащее, время или место, — глагол всегда **второй**. Если первое место заняло не подлежащее, подлежащее встаёт **после** глагола (инверсия).',
        ex: [['Ik werk vandaag.', 'Я работаю сегодня.'], ['Vandaag werk ik.', 'Сегодня я работаю.'], ['In Utrecht woont mijn zus.', 'В Утрехте живёт моя сестра.']],
      },
      {
        h: 'Вопросы «да/нет»',
        p: 'Глагол ставится на **первое** место: Je spreekt Nederlands → **Spreek** je Nederlands?',
        ex: [['Heb je een fiets?', 'У тебя есть велосипед?'], ['Komt hij morgen?', 'Он придёт завтра?']],
      },
      {
        h: 'Вопросы с вопросительным словом',
        p: 'Вопросительное слово — на первом месте, глагол — на втором.',
        ex: [['Waar woon je?', 'Где ты живёшь?'], ['Wat drink je?', 'Что ты пьёшь?'], ['Wanneer begint de les?', 'Когда начинается урок?']],
      },
    ],
    tip: 'Сначала «когда», потом «куда»: Ik ga morgen naar Amsterdam.',
    exercises: [
      { t: 'order', nl: 'Vandaag werk ik thuis.', ru: 'Сегодня я работаю дома.', alts: ['Ik werk vandaag thuis.'] },
      { t: 'order', nl: 'Waar woon je?', ru: 'Где ты живёшь?' },
      { t: 'order', nl: 'Spreek je Nederlands?', ru: 'Ты говоришь по-нидерландски?' },
      { t: 'order', nl: 'Morgen ga ik naar Amsterdam.', ru: 'Завтра я еду в Амстердам.', alts: ['Ik ga morgen naar Amsterdam.'] },
      { t: 'choice', q: 'Какой порядок слов правильный?', a: 'Morgen ga ik naar school.', o: ['Morgen ik ga naar school.', 'Morgen naar school ik ga.'] },
      { t: 'choice', q: 'Выберите правильный вопрос:', a: 'Woon je in Leiden?', o: ['Je woon in Leiden?', 'Woon in Leiden je?'] },
      { t: 'choice', q: 'Wanneer ___ de film?', a: 'begint', o: ['de film begint', 'begin'], ru: 'Когда начинается фильм?' },
      { t: 'order', nl: 'Wat drink je graag?', ru: 'Что ты любишь пить?' },
    ],
  },
  {
    id: 'negation', level: 'A1', icon: '🚫', title: 'Отрицание: niet и geen',
    summary: 'geen — для существительных без определённого артикля, niet — во всех остальных случаях.',
    sections: [
      {
        h: 'geen — «нет, никакой»',
        p: '**geen** заменяет een или стоит перед существительным без артикля.',
        ex: [['Ik heb geen auto.', 'У меня нет машины.'], ['Ik drink geen koffie.', 'Я не пью кофе.'], ['Wij hebben geen tijd.', 'У нас нет времени.']],
      },
      {
        h: 'niet',
        p: '**niet** отрицает глагол, прилагательное, наречие или существительное с de/het/mijn. Обычно niet стоит в конце, но **перед** прилагательным, предлогом и вторым глаголом.',
        ex: [['Ik werk niet.', 'Я не работаю.'], ['Het huis is niet groot.', 'Дом небольшой.'], ['Ik ga niet naar huis.', 'Я не иду домой.'], ['Ik zie de fiets niet.', 'Я не вижу велосипед.']],
      },
    ],
    tip: '«Ничего» — niets (в разговорной речи niks), «никогда» — nooit, «никто» — niemand.',
    exercises: [
      { t: 'choice', q: 'Ik heb ___ fiets.', a: 'geen', o: ['niet'], ru: 'У меня нет велосипеда.' },
      { t: 'choice', q: 'Ik werk vandaag ___.', a: 'niet', o: ['geen'], ru: 'Я сегодня не работаю.' },
      { t: 'choice', q: 'Het is ___ koud.', a: 'niet', o: ['geen'], ru: 'Не холодно.' },
      { t: 'choice', q: 'Wij hebben ___ kinderen.', a: 'geen', o: ['niet'], ru: 'У нас нет детей.' },
      { t: 'choice', q: 'Ik begrijp het ___.', a: 'niet', o: ['geen'], ru: 'Я этого не понимаю.' },
      { t: 'choice', q: 'Hij drinkt ___ melk.', a: 'geen', o: ['niet'], ru: 'Он не пьёт молоко.' },
      { t: 'choice', q: 'Ik zie de bus ___.', a: 'niet', o: ['geen'], ru: 'Я не вижу автобус.' },
      { t: 'order', nl: 'Ik heb geen tijd.', ru: 'У меня нет времени.' },
    ],
  },

  /* ============================== A2 ============================== */
  {
    id: 'perfectum', level: 'A2', icon: '⏪', title: 'Прошедшее время: perfectum',
    summary: 'Perfectum — главное прошедшее время разговорной речи: hebben или zijn + причастие.',
    sections: [
      {
        h: 'Как образуется',
        p: 'Вспомогательный глагол **hebben** или **zijn** стоит на втором месте, причастие — в **конце** предложения.',
        ex: [['Ik heb gewerkt.', 'Я работал(а).'], ['Wij hebben pizza gegeten.', 'Мы ели пиццу.'], ['Zij is naar huis gegaan.', 'Она пошла домой.']],
      },
      {
        h: 'Причастие правильных глаголов',
        p: '**ge + основа + t/d**. Если последний звук основы есть в слове **’t kofschip** (t, k, f, s, ch, p), пишем -t, иначе -d.',
        ex: [['werken → gewerkt', 'работать'], ['maken → gemaakt', 'делать'], ['wonen → gewoond', 'жить'], ['spelen → gespeeld', 'играть']],
      },
      {
        h: 'Неправильные глаголы',
        p: 'У многих частых глаголов причастие кончается на -en, а гласная меняется. Их нужно запомнить.',
        table: {
          head: ['Инфинитив', 'Причастие', 'Перевод'],
          rows: [
            ['eten', 'gegeten', 'есть'], ['drinken', 'gedronken', 'пить'], ['zien', 'gezien', 'видеть'],
            ['gaan', 'gegaan', 'идти'], ['komen', 'gekomen', 'приходить'], ['schrijven', 'geschreven', 'писать'],
            ['zijn', 'geweest', 'быть'], ['hebben', 'gehad', 'иметь'],
          ],
        },
      },
      {
        h: 'hebben или zijn?',
        p: 'Большинство глаголов — с **hebben**. С **zijn** — движение к цели и изменение состояния: gaan, komen, vertrekken, worden, beginnen, а также zijn и blijven.',
        ex: [['Ik ben naar Amsterdam gegaan.', 'Я съездил(а) в Амстердам.'], ['Hij is ziek geworden.', 'Он заболел.'], ['Wij zijn thuis gebleven.', 'Мы остались дома.']],
      },
    ],
    tip: 'Приставки be-, ge-, her-, ont-, ver- не получают ge-: betalen → betaald, vertellen → verteld.',
    exercises: [
      { t: 'choice', q: 'Ik heb gisteren ___.', a: 'gewerkt', o: ['gewerkd', 'werkte', 'gewerken'], ru: 'Вчера я работал(а).' },
      { t: 'choice', q: 'Wij ___ naar Parijs gegaan.', a: 'zijn', o: ['hebben', 'worden'], ru: 'Мы съездили в Париж.' },
      { t: 'choice', q: 'Hij heeft een brief ___.', a: 'geschreven', o: ['geschrijfd', 'schreef', 'geschrijven'], ru: 'Он написал письмо.' },
      { t: 'choice', q: 'Ik ___ koffie gedronken.', a: 'heb', o: ['ben', 'word'], ru: 'Я выпил(а) кофе.' },
      { t: 'choice', q: 'Zij heeft in Berlijn ___.', a: 'gewoond', o: ['gewoont', 'woonde', 'gewonen'], ru: 'Она жила в Берлине.' },
      { t: 'choice', q: 'Ik heb de rekening ___.', a: 'betaald', o: ['gebetaald', 'betaalt', 'betalen'], ru: 'Я оплатил(а) счёт.' },
      { t: 'type', q: 'Wij hebben tv ___.', a: ['gekeken'], ru: 'Мы смотрели телевизор.', hint: 'kijken' },
      { t: 'order', nl: 'Ik heb gisteren pizza gegeten.', ru: 'Вчера я ел(а) пиццу.', alts: ['Gisteren heb ik pizza gegeten.'] },
    ],
  },
  {
    id: 'adjending', level: 'A2', icon: '🎨', title: 'Прилагательные: окончание -e',
    summary: 'Прилагательное перед существительным почти всегда получает -e. Есть одно важное исключение.',
    sections: [
      {
        h: 'Правило',
        p: 'Перед существительным прилагательное получает **-e**: de grote stad, het grote huis, mooie bloemen.',
        ex: [['de rode fiets', 'красный велосипед'], ['het oude huis', 'старый дом'], ['grote steden', 'большие города']],
      },
      {
        h: 'Исключение: een + het-слово',
        p: 'Если слово с **het** стоит с **een**, geen, elk или без артикля в единственном числе — окончания **нет**.',
        ex: [['een groot huis', 'большой дом'], ['geen nieuw boek', 'никакой новой книги'], ['lekker brood', 'вкусный хлеб'], ['het grote huis', 'этот большой дом']],
      },
      {
        h: 'После глагола',
        p: 'После zijn, worden, lijken окончания нет: Het huis is **groot**.',
      },
      {
        h: 'Орфография',
        p: 'Долгая гласная в открытом слоге пишется одной буквой, после краткой согласная удваивается, f/s превращаются в v/z: groot → **grote**, wit → **witte**, lief → **lieve**, grijs → **grijze**.',
      },
    ],
    tip: 'Прилагательные на -en (open, gesloten) и материалы на -en (houten) окончание не получают: een open deur.',
    exercises: [
      { t: 'choice', q: 'de ___ fiets', a: 'rode', o: ['rood', 'roode'], ru: 'красный велосипед' },
      { t: 'choice', q: 'een ___ huis', a: 'groot', o: ['grote', 'groote'], ru: 'большой дом' },
      { t: 'choice', q: 'het ___ huis', a: 'grote', o: ['groot', 'groote'], ru: 'этот большой дом' },
      { t: 'choice', q: 'Het huis is ___.', a: 'groot', o: ['grote'], ru: 'Дом большой.' },
      { t: 'choice', q: 'een ___ jas', a: 'mooie', o: ['mooi'], ru: 'красивая куртка' },
      { t: 'choice', q: '___ brood', a: 'Lekker', o: ['Lekkere'], ru: 'вкусный хлеб' },
      { t: 'choice', q: 'de ___ auto', a: 'witte', o: ['wit', 'wite'], ru: 'белая машина' },
      { t: 'choice', q: 'een ___ kind', a: 'lief', o: ['lieve', 'liefe'], ru: 'милый ребёнок' },
    ],
  },
  {
    id: 'comparison', level: 'A2', icon: '📊', title: 'Степени сравнения',
    summary: 'Сравнение строится через -er и -st — даже у длинных прилагательных.',
    sections: [
      {
        h: 'Сравнительная степень',
        p: 'Добавьте **-er**; «чем» — **dan**. После r вставляется d: duur → **duurder**.',
        ex: [['groot → groter', 'большой → больше'], ['Mijn huis is kleiner dan jouw huis.', 'Мой дом меньше твоего.'], ['Deze jas is duurder.', 'Эта куртка дороже.']],
      },
      {
        h: 'Превосходная степень',
        p: 'Добавьте **-st**. Перед существительным — de/het + **-ste**, после глагола — **het** + -st.',
        ex: [['de snelste trein', 'самый быстрый поезд'], ['Dit boek is het mooist.', 'Эта книга самая красивая.']],
      },
      {
        h: 'Неправильные формы',
        table: {
          head: ['', 'Сравн.', 'Превосх.', 'Перевод'],
          rows: [['goed', 'beter', 'best', 'хороший'], ['veel', 'meer', 'meest', 'много'], ['weinig', 'minder', 'minst', 'мало'], ['graag', 'liever', 'liefst', 'охотно']],
        },
      },
      {
        h: 'Такой же, как',
        p: '«Такой же, как» — **even … als**, «не такой, как» — **niet zo … als**.',
        ex: [['Hij is even oud als ik.', 'Он моего возраста.'], ['Het is niet zo koud als gisteren.', 'Не так холодно, как вчера.']],
      },
    ],
    tip: '«Я больше люблю чай» — Ik drink liever thee. «Больше всего» — het liefst.',
    exercises: [
      { t: 'choice', q: 'Amsterdam is ___ dan Utrecht.', a: 'groter', o: ['grootst', 'meer groot', 'groot'], ru: 'Амстердам больше Утрехта.' },
      { t: 'choice', q: 'Deze fiets is ___ dan die.', a: 'duurder', o: ['duurer', 'duurst', 'meer duur'], ru: 'Этот велосипед дороже того.' },
      { t: 'choice', q: 'Dit is de ___ trein.', a: 'snelste', o: ['sneller', 'snelst', 'meest snelle'], ru: 'Это самый быстрый поезд.' },
      { t: 'choice', q: 'Ik drink ___ thee dan koffie.', a: 'liever', o: ['beter', 'meer graag', 'graager'], ru: 'Я больше люблю чай, чем кофе.' },
      { t: 'choice', q: 'Hij is even oud ___ ik.', a: 'als', o: ['dan', 'of'], ru: 'Он моего возраста.' },
      { t: 'choice', q: 'Zij spreekt ___ Nederlands dan ik.', a: 'beter', o: ['goeder', 'best', 'meer goed'], ru: 'Она говорит по-нидерландски лучше меня.' },
      { t: 'type', q: 'Vandaag is het ___ dan gisteren.', a: ['kouder'], ru: 'Сегодня холоднее, чем вчера.', hint: 'koud' },
      { t: 'type', q: 'Dit is het ___ restaurant van de stad.', a: ['beste'], ru: 'Это лучший ресторан города.', hint: 'goed' },
    ],
  },
  {
    id: 'separable', level: 'A2', icon: '✂️', title: 'Отделяемые глаголы',
    summary: 'У многих глаголов приставка «отрывается» и уходит в конец предложения.',
    sections: [
      {
        h: 'Что это',
        p: 'У многих глаголов есть ударная приставка: **op**staan, **aan**komen, **mee**gaan, **op**bellen. В настоящем времени она отделяется и уходит в конец.',
        ex: [['Ik sta om zeven uur op.', 'Я встаю в семь (opstaan).'], ['Ga je mee?', 'Пойдёшь с нами? (meegaan)'], ['Ik bel je morgen op.', 'Я позвоню тебе завтра (opbellen).']],
      },
      {
        h: 'В perfectum',
        p: '**ge-** встаёт между приставкой и корнем: opgestaan, aangekomen, opgebeld.',
        ex: [['De trein is aangekomen.', 'Поезд прибыл.'], ['Ik heb hem opgebeld.', 'Я ему позвонил(а).']],
      },
      {
        h: 'Со вторым глаголом',
        p: 'Если в предложении есть модальный глагол, отделяемый глагол стоит в конце **целиком**: Ik wil morgen vroeg **opstaan**.',
      },
    ],
    tip: 'Неотделяемые приставки be-, ver-, ont-, her-, ge- безударны: begrijpen → ik begrijp (ничего не отделяется).',
    exercises: [
      { t: 'choice', q: 'Ik sta om zeven uur ___.', a: 'op', o: ['aan', 'mee', 'uit'], ru: 'Я встаю в семь часов.' },
      { t: 'choice', q: 'De trein komt om tien uur ___.', a: 'aan', o: ['op', 'af', 'mee'], ru: 'Поезд прибывает в десять.' },
      { t: 'choice', q: 'Ga je ___ naar de film?', a: 'mee', o: ['op', 'aan', 'uit'], ru: 'Пойдёшь с нами в кино?' },
      { t: 'choice', q: 'Ik heb mijn moeder ___.', a: 'opgebeld', o: ['geopbeld', 'opbelde', 'opgebelt'], ru: 'Я позвонил(а) маме.' },
      { t: 'choice', q: 'Ik wil morgen vroeg ___.', a: 'opstaan', o: ['sta op', 'opgestaan', 'opstaat'], ru: 'Я хочу завтра встать рано.' },
      { t: 'choice', q: 'Hij ___ het niet.', a: 'begrijpt', o: ['grijpt be', 'begrijp'], ru: 'Он этого не понимает.' },
      { t: 'order', nl: 'Ik stap in Utrecht over.', ru: 'Я делаю пересадку в Утрехте.', alts: ['In Utrecht stap ik over.'] },
      { t: 'order', nl: 'Ik bel je morgen op.', ru: 'Я позвоню тебе завтра.', alts: ['Morgen bel ik je op.'] },
    ],
  },

  /* ============================== B1 ============================== */
  {
    id: 'subclauses', level: 'B1', icon: '🧱', title: 'Придаточные предложения',
    summary: 'В придаточном предложении спрягаемый глагол уходит в самый конец.',
    sections: [
      {
        h: 'Подчинительные союзы',
        p: 'После **dat, omdat, als, toen, hoewel, terwijl, of, voordat, nadat, zodat** глагол стоит в конце придаточного.',
        ex: [['Ik weet dat hij ziek is.', 'Я знаю, что он болен.'], ['Ik blijf thuis omdat het regent.', 'Я остаюсь дома, потому что идёт дождь.'], ['Ik weet niet of ze komt.', 'Не знаю, придёт ли она.']],
      },
      {
        h: 'Несколько глаголов',
        p: 'Все глаголы собираются в конце. Спрягаемый может стоять первым или последним из них — допустимы оба варианта.',
        ex: [['…omdat ik moet werken.', '…потому что мне надо работать.'], ['…dat hij is gekomen / gekomen is.', '…что он пришёл.']],
      },
      {
        h: 'Придаточное в начале',
        p: 'Если предложение начинается с придаточного, главное начинается с глагола: «глагол, запятая, глагол».',
        ex: [['Als ik tijd heb, bel ik je.', 'Если будет время, я тебе позвоню.'], ['Omdat het regent, blijven we thuis.', 'Так как идёт дождь, мы остаёмся дома.']],
      },
      {
        h: 'want или omdat',
        p: 'Оба значат «потому что», но после **want** порядок обычный: …want ik **ben** ziek. Так же ведут себя en, maar, of («или»), dus.',
      },
    ],
    tip: 'Союз-«якорь» (omdat, dat, als…) отправляет глагол в конец. Союз-«связка» (en, maar, want, of, dus) ничего не меняет.',
    exercises: [
      { t: 'order', nl: 'Ik blijf thuis omdat ik ziek ben.', ru: 'Я остаюсь дома, потому что болею.' },
      { t: 'order', nl: 'Ik denk dat hij gelijk heeft.', ru: 'Я думаю, что он прав.' },
      { t: 'choice', q: 'Выберите правильное предложение:', a: 'Hij zegt dat hij geen tijd heeft.', o: ['Hij zegt dat hij heeft geen tijd.', 'Hij zegt dat heeft hij geen tijd.'] },
      { t: 'choice', q: 'Ik ga niet mee, ___ ik ben moe.', a: 'want', o: ['omdat', 'dat'], ru: 'Я не пойду, потому что устал(а).' },
      { t: 'choice', q: 'Ik ga niet mee, ___ ik moe ben.', a: 'omdat', o: ['want', 'maar'], ru: 'Я не пойду, потому что устал(а).' },
      { t: 'choice', q: 'Als ik tijd heb, ___', a: 'bel ik je.', o: ['ik bel je.', 'ik je bel.'], ru: 'Если будет время, я тебе позвоню.' },
      { t: 'choice', q: 'Ik vraag me af ___ hij komt.', a: 'of', o: ['dat', 'als', 'want'], ru: 'Интересно, придёт ли он.' },
      { t: 'order', nl: 'Toen ik klein was, woonde ik in Moskou.', ru: 'Когда я был(а) маленьким(-ой), я жил(а) в Москве.', alts: ['Ik woonde in Moskou toen ik klein was.'] },
    ],
  },
  {
    id: 'imperfectum', level: 'B1', icon: '📜', title: 'Imperfectum',
    summary: 'Простое прошедшее время для рассказов и описания прошлого.',
    sections: [
      {
        h: 'Правильные глаголы',
        p: 'Основа + **-te/-ten** или **-de/-den**. Снова помогает ’t kofschip: глухой звук в конце основы → -te.',
        table: { head: ['', 'werken', 'wonen'], rows: [['ik / jij / hij', 'werkte', 'woonde'], ['wij / jullie / zij', 'werkten', 'woonden']] },
      },
      {
        h: 'Неправильные глаголы',
        table: {
          head: ['Инфинитив', 'Ед. ч.', 'Мн. ч.'],
          rows: [
            ['zijn', 'was', 'waren'], ['hebben', 'had', 'hadden'], ['gaan', 'ging', 'gingen'], ['komen', 'kwam', 'kwamen'],
            ['zien', 'zag', 'zagen'], ['eten', 'at', 'aten'], ['doen', 'deed', 'deden'], ['kunnen', 'kon', 'konden'],
          ],
        },
      },
      {
        h: 'Perfectum или imperfectum?',
        p: 'Perfectum сообщает факт («я это сделал»), imperfectum описывает обстоятельства и рассказывает историю: Toen ik klein **was**, **woonde** ik in Moskou.',
      },
    ],
    tip: 'Глаголы на -ven/-zen: основа кончается на f/s, но окончание -de: leven → leefde, reizen → reisde.',
    exercises: [
      { t: 'choice', q: 'Gisteren ___ ik thuis.', a: 'werkte', o: ['werkde', 'werk', 'gewerkt'], ru: 'Вчера я работал(а) дома.' },
      { t: 'choice', q: 'Wij ___ toen in Leiden.', a: 'woonden', o: ['woonde', 'woonten', 'wonen'], ru: 'Тогда мы жили в Лейдене.' },
      { t: 'choice', q: 'Toen ik jong ___, speelde ik veel buiten.', a: 'was', o: ['ben', 'waren', 'is'], ru: 'В детстве я много играл(а) на улице.' },
      { t: 'choice', q: 'Zij ___ een nieuwe fiets.', a: 'had', o: ['hadden', 'heb', 'hebte'], ru: 'У неё был новый велосипед.' },
      { t: 'choice', q: 'Vorig jaar ___ we naar Spanje.', a: 'gingen', o: ['ging', 'gaan', 'gaanden'], ru: 'В прошлом году мы ездили в Испанию.' },
      { t: 'choice', q: 'Hij ___ om acht uur thuis.', a: 'kwam', o: ['komde', 'kwamen', 'kom'], ru: 'Он пришёл домой в восемь.' },
      { t: 'type', q: 'Vroeger ___ ik veel.', a: ['reisde'], ru: 'Раньше я много путешествовал(а).', hint: 'reizen' },
      { t: 'type', q: 'Gisteren ___ wij een film.', a: ['zagen'], ru: 'Вчера мы посмотрели фильм.', hint: 'zien' },
    ],
  },
  {
    id: 'relative', level: 'B1', icon: '🔗', title: 'Относительные местоимения',
    summary: 'die, dat, wie и wat — нидерландские слова для «который».',
    sections: [
      {
        h: 'die или dat',
        p: 'Для слов с **de** и для множественного числа — **die**, для слов с **het** — **dat**. Глагол в придаточном уходит в конец.',
        ex: [['De man die daar staat, is mijn buurman.', 'Мужчина, который там стоит, — мой сосед.'], ['Het boek dat ik lees, is spannend.', 'Книга, которую я читаю, захватывающая.'], ['De boeken die ik heb gekocht…', 'Книги, которые я купил(а)…']],
      },
      {
        h: 'С предлогом',
        p: 'О людях после предлога говорят **wie**: de vrouw met wie ik werk. О вещах — **waar + предлог**: de stoel waarop ik zit.',
        ex: [['de collega met wie ik praat', 'коллега, с которым я разговариваю'], ['het huis waarin ik woon', 'дом, в котором я живу']],
      },
      {
        h: 'wat',
        p: '**wat** ставится после alles, iets, niets, het enige и после целого предложения.',
        ex: [['Alles wat hij zegt, is waar.', 'Всё, что он говорит, — правда.'], ['Hij komt niet, wat jammer is.', 'Он не придёт, что очень жаль.']],
      },
    ],
    tip: 'Уменьшительные слова — тоже het: het meisje dat daar zit.',
    exercises: [
      { t: 'choice', q: 'De vrouw ___ daar woont, is lerares.', a: 'die', o: ['dat', 'wie', 'wat'], ru: 'Женщина, которая там живёт, — учительница.' },
      { t: 'choice', q: 'Het huis ___ ik koop, is oud.', a: 'dat', o: ['die', 'wat', 'wie'], ru: 'Дом, который я покупаю, старый.' },
      { t: 'choice', q: 'De kinderen ___ buiten spelen, zijn blij.', a: 'die', o: ['dat', 'wat'], ru: 'Дети, которые играют на улице, рады.' },
      { t: 'choice', q: 'Alles ___ je zegt, klopt.', a: 'wat', o: ['dat', 'die'], ru: 'Всё, что ты говоришь, верно.' },
      { t: 'choice', q: 'De man met ___ ik praat, is Belg.', a: 'wie', o: ['die', 'wat'], ru: 'Мужчина, с которым я говорю, — бельгиец.' },
      { t: 'choice', q: 'Het meisje ___ zingt, is mijn zus.', a: 'dat', o: ['die', 'wie'], ru: 'Девочка, которая поёт, — моя сестра.' },
      { t: 'choice', q: 'Dit is de stoel ___ ik altijd zit.', a: 'waarop', o: ['die op', 'op die', 'waarin'], ru: 'Это стул, на котором я всегда сижу.' },
      { t: 'order', nl: 'Het boek dat ik lees, is spannend.', ru: 'Книга, которую я читаю, захватывающая.' },
    ],
  },
  {
    id: 'modals', level: 'B1', icon: '🎛️', title: 'Модальные глаголы и te',
    summary: 'kunnen, moeten, willen, mogen, zullen и конструкции с te + инфинитив.',
    sections: [
      {
        h: 'Модальные глаголы',
        table: {
          head: ['', 'ik / jij / hij', 'wij'],
          rows: [
            ['kunnen — мочь', 'kan / kunt (kan) / kan', 'kunnen'],
            ['moeten — быть должным', 'moet', 'moeten'],
            ['willen — хотеть', 'wil / wilt / wil', 'willen'],
            ['mogen — иметь право', 'mag', 'mogen'],
            ['zullen — будущее, предложение', 'zal / zult (zal) / zal', 'zullen'],
          ],
        },
        p: 'Второй глагол стоит в конце в форме инфинитива **без te**.',
        ex: [['Ik kan goed zwemmen.', 'Я хорошо плаваю.'], ['Mag ik hier roken?', 'Здесь можно курить?'], ['Zullen we gaan?', 'Пойдём?']],
      },
      {
        h: 'te + инфинитив',
        p: 'После многих других глаголов нужен **te**: proberen, beginnen, vergeten, hopen, van plan zijn. Для цели — **om … te**.',
        ex: [['Ik probeer Nederlands te spreken.', 'Я стараюсь говорить по-нидерландски.'], ['Vergeet niet de deur dicht te doen.', 'Не забудь закрыть дверь.'], ['Ik leer Nederlands om hier te werken.', 'Я учу нидерландский, чтобы работать здесь.']],
      },
      {
        h: 'Без te',
        p: 'Кроме модальных, te не нужен после **gaan, blijven, komen, laten, zien, horen**: Ik ga slapen. Hij blijft zitten.',
      },
    ],
    tip: '«Не нужно» — niet hoeven te: Je hoeft niet te komen. А «je moet niet komen» значит «тебе нельзя приходить».',
    exercises: [
      { t: 'choice', q: 'Ik ___ morgen werken.', a: 'moet', o: ['moeten', 'moetten'], ru: 'Завтра мне надо работать.' },
      { t: 'choice', q: 'Ik probeer elke dag te ___.', a: 'lezen', o: ['leest', 'lees', 'gelezen'], ru: 'Я стараюсь читать каждый день.' },
      { t: 'choice', q: 'Ik ga vanavond ___.', a: 'koken', o: ['te koken', 'kook', 'gekookt'], ru: 'Сегодня вечером я буду готовить.' },
      { t: 'choice', q: 'Je hoeft niet ___ komen.', a: 'te', o: ['om', 'aan'], ru: 'Тебе не нужно приходить.' },
      { t: 'choice', q: 'Ik spaar geld ___ een auto te kopen.', a: 'om', o: ['te', 'voor', 'dat'], ru: 'Я коплю деньги, чтобы купить машину.' },
      { t: 'choice', q: '___ ik binnenkomen?', a: 'Mag', o: ['Mogen', 'Magt'], ru: 'Можно войти?' },
      { t: 'type', q: 'Wij ___ morgen niet komen.', a: ['kunnen'], ru: 'Мы не сможем прийти завтра.', hint: 'kunnen' },
      { t: 'order', nl: 'Ik leer Nederlands om hier te werken.', ru: 'Я учу нидерландский, чтобы здесь работать.' },
    ],
  },

  /* ============================== B2 ============================== */
  {
    id: 'conditional', level: 'B2', icon: '🌗', title: 'Условные предложения',
    summary: 'zou + инфинитив, нереальное прошлое и сожаления: «если бы…».',
    sections: [
      {
        h: 'zou + инфинитив',
        p: 'Для вежливых просьб и нереальных условий в настоящем: **zou/zouden** + инфинитив в конце.',
        ex: [['Ik zou graag een koffie willen.', 'Я бы хотел(а) кофе.'], ['Als ik rijk was, zou ik reizen.', 'Если бы я был(а) богат(а), я бы путешествовал(а).'], ['Zou je me kunnen helpen?', 'Не мог(ла) бы ты мне помочь?']],
      },
      {
        h: 'Нереальное прошлое',
        p: 'То, что могло случиться, но не случилось: **als + had/was … причастие, dan had/was …**. Вариант с zou hebben тоже правилен, но в речи короткий звучит чаще.',
        ex: [['Als ik dat had geweten, was ik gekomen.', 'Если бы я это знал(а), я бы пришёл (пришла).'], ['Als het niet had geregend, hadden we gewandeld.', 'Если бы не дождь, мы бы погуляли.']],
      },
      {
        h: 'Сожаление: had … maar',
        p: '«Если бы только…» — **Had ik maar…** / **Was ik maar…**',
        ex: [['Had ik maar meer tijd!', 'Если бы только у меня было больше времени!'], ['Was ik maar thuis gebleven.', 'Лучше бы я остался (осталась) дома.']],
      },
    ],
    tip: 'Без als: Had ik het geweten, dan was ik gekomen — инверсия работает как als.',
    exercises: [
      { t: 'choice', q: 'Als ik meer tijd had, ___ ik vaker sporten.', a: 'zou', o: ['zal', 'wil', 'ga'], ru: 'Будь у меня больше времени, я бы чаще занимался(-лась) спортом.' },
      { t: 'choice', q: '___ je me kunnen helpen?', a: 'Zou', o: ['Zal', 'Wilt'], ru: 'Не мог(ла) бы ты мне помочь?' },
      { t: 'choice', q: 'Als ik dat had geweten, ___ ik eerder gekomen.', a: 'was', o: ['had', 'ben', 'zou'], ru: 'Знай я это, я бы пришёл (пришла) раньше.' },
      { t: 'choice', q: 'Had ik maar meer ___!', a: 'geslapen', o: ['slapen', 'sliep', 'geslaapt'], ru: 'Если бы только я больше спал(а)!' },
      { t: 'choice', q: 'Als het mooi weer ___, gingen we naar het strand.', a: 'was', o: ['is', 'zou', 'waren'], ru: 'Будь хорошая погода, мы бы пошли на пляж.' },
      { t: 'choice', q: 'Ik ___ graag een tafel willen reserveren.', a: 'zou', o: ['zal', 'wil', 'had'], ru: 'Я бы хотел(а) забронировать столик.' },
      { t: 'order', nl: 'Als ik rijk was, zou ik reizen.', ru: 'Если бы я был(а) богат(а), я бы путешествовал(а).', alts: ['Ik zou reizen als ik rijk was.'] },
      { t: 'type', q: 'Als ik jou ___, zou ik het doen.', a: ['was'], ru: 'На твоём месте я бы это сделал(а).', hint: 'zijn' },
    ],
  },
  {
    id: 'er', level: 'B2', icon: '📍', title: 'Слово er',
    summary: 'Маленькое er выполняет четыре разные роли — одна из самых сложных тем.',
    sections: [
      {
        h: 'er = там',
        p: 'Заменяет уже названное место.',
        ex: [['Ben je in Gent geweest? Ja, ik ben er vorig jaar geweest.', 'Ты был(а) в Генте? Да, я был(а) там в прошлом году.']],
      },
      {
        h: 'er + количество',
        p: 'С числом или словами veel, weinig, een paar er заменяет существительное.',
        ex: [['Hoeveel kinderen heb je? Ik heb er twee.', 'Сколько у тебя детей? У меня их двое.']],
      },
      {
        h: 'Формальное подлежащее',
        p: 'С неопределённым подлежащим er значит «есть, имеется». Также в пассиве без подлежащего.',
        ex: [['Er staat een man voor de deur.', 'У двери стоит мужчина.'], ['Er is geen melk meer.', 'Молока больше нет.'], ['Er wordt hier veel gelachen.', 'Здесь много смеются.']],
      },
      {
        h: 'er + предлог',
        p: 'Вместо «предлог + het» говорят **er + предлог**: ervan, erop, erover. В предложении er и предлог часто разделяются.',
        ex: [['Ik denk erover na.', 'Я об этом подумаю.'], ['Het hangt ervan af.', 'Это зависит от обстоятельств.'], ['Ik heb er geen zin in.', 'Мне этого не хочется.']],
      },
    ],
    tip: 'С met получается ermee, с tot — ertoe: Wat doe je ermee? — Что ты с этим делаешь?',
    exercises: [
      { t: 'choice', q: 'Hoeveel broers heb je? Ik heb ___ drie.', a: 'er', o: ['het', 'ze', 'die'], ru: 'Сколько у тебя братьев? У меня их трое.' },
      { t: 'choice', q: '___ ligt een boek op tafel.', a: 'Er', o: ['Het', 'Hij'], ru: 'На столе лежит книга.' },
      { t: 'choice', q: 'Het hangt ___ af.', a: 'ervan', o: ['erop', 'ermee', 'erover'], ru: 'Это зависит от обстоятельств.' },
      { t: 'choice', q: 'Ik heb ___ geen zin in.', a: 'er', o: ['het', 'hem'], ru: 'Мне этого не хочется.' },
      { t: 'choice', q: 'Wat doe je ___?', a: 'ermee', o: ['ermet', 'met het', 'erom'], ru: 'Что ты с этим делаешь?' },
      { t: 'choice', q: 'Ben je in Brugge geweest? Ja, ik ben ___ vorig jaar geweest.', a: 'er', o: ['het', 'hem'], ru: 'Ты был(а) в Брюгге? Да, в прошлом году.' },
      { t: 'choice', q: 'Ik kijk ___ naar uit.', a: 'er', o: ['het', 'hem', 'zich'], ru: 'Я этого с нетерпением жду.' },
      { t: 'order', nl: 'Er is geen melk meer.', ru: 'Молока больше нет.' },
    ],
  },
  {
    id: 'passive', level: 'B2', icon: '🔄', title: 'Пассив',
    summary: 'Страдательный залог: worden + причастие, а в perfectum — zijn + причастие.',
    sections: [
      {
        h: 'Настоящее время и imperfectum',
        p: '**worden / werd** + причастие в конце. Исполнителя вводит **door**.',
        ex: [['Het huis wordt verkocht.', 'Дом продаётся.'], ['De brief werd door de directeur geschreven.', 'Письмо было написано директором.']],
      },
      {
        h: 'Perfectum',
        p: 'В perfectum пассива worden исчезает: **zijn + причастие**.',
        ex: [['Het huis is verkocht.', 'Дом продан.'], ['De vergadering is uitgesteld.', 'Совещание перенесено.']],
      },
      {
        h: 'Безличный пассив',
        p: 'Если подлежащего нет, предложение начинается с **er**.',
        ex: [['Er wordt veel gediscussieerd.', 'Много спорят.'], ['Er werd gedanst en gezongen.', 'Танцевали и пели.']],
      },
      {
        h: 'С модальным глаголом',
        p: 'Модальный глагол + причастие + worden: Dit moet **gedaan worden** / **worden gedaan**.',
        ex: [['Het formulier moet worden ingevuld.', 'Бланк нужно заполнить.']],
      },
    ],
    tip: 'В официальных текстах пассив повсюду: Uw aanvraag wordt behandeld — Ваше заявление рассматривается.',
    exercises: [
      { t: 'choice', q: 'Het huis ___ volgend jaar verkocht.', a: 'wordt', o: ['werd', 'heeft'], ru: 'Дом продадут в следующем году.' },
      { t: 'choice', q: 'De brief is ___ de directeur geschreven.', a: 'door', o: ['van', 'met', 'bij'], ru: 'Письмо написано директором.' },
      { t: 'choice', q: 'De vergadering is gisteren ___.', a: 'uitgesteld', o: ['uitgestelt', 'geuitsteld', 'uitstellen'], ru: 'Совещание вчера перенесли.' },
      { t: 'choice', q: 'Er ___ veel gelachen.', a: 'wordt', o: ['heeft', 'worden'], ru: 'Много смеются.' },
      { t: 'choice', q: 'Het formulier moet ___ ingevuld.', a: 'worden', o: ['wordt', 'werd'], ru: 'Бланк нужно заполнить.' },
      { t: 'choice', q: 'Gisteren ___ de winnaar bekendgemaakt.', a: 'werd', o: ['wordt', 'worden'], ru: 'Вчера объявили победителя.' },
      { t: 'choice', q: 'Uw aanvraag wordt ___.', a: 'behandeld', o: ['behandelt', 'gebehandeld', 'behandelen'], ru: 'Ваше заявление рассматривается.' },
      { t: 'order', nl: 'Het huis is verkocht.', ru: 'Дом продан.' },
    ],
  },
];
