// Уроки английской грамматики. Разметка в тексте: **жирный**.
// Формат упражнений тот же, что и у нидерландского курса (см. data/grammar.js).

export const GRAMMAR = [
  /* ============================== A1 ============================== */
  {
    id: 'articles', level: 'A1', icon: '🔤', title: 'Артикли a, an и the',
    summary: 'В русском артиклей нет, а в английском без них не обходится почти ни одно существительное.',
    sections: [
      {
        h: 'Неопределённый артикль a / an',
        p: '**a / an** значит «какой-то, один». Его ставят перед исчисляемым существительным в единственном числе, когда говорят о нём впервые. **an** — перед гласным **звуком**.',
        ex: [['a cat', '(какая-то) кошка'], ['an apple', 'яблоко'], ['an hour', 'час (h не читается)'], ['a university', 'университет (звук «ю»)']],
      },
      {
        h: 'Определённый артикль the',
        p: '**the** значит «тот самый». Его ставят, когда понятно, о чём речь: предмет уже упоминали или он единственный.',
        ex: [['I have a cat. The cat is black.', 'У меня есть кошка. Эта кошка чёрная.'], ['the sun', 'солнце'], ['Close the door, please.', 'Закрой дверь, пожалуйста.']],
      },
      {
        h: 'Когда артикль не нужен',
        p: 'Без артикля: имена, большинство стран и городов, неисчисляемые и множественные существительные в общем смысле, а также после **my, your, this**.',
        ex: [['I like coffee.', 'Я люблю кофе.'], ['Cats are clever.', 'Кошки умные.'], ['my car', 'моя машина'], ['London', 'Лондон']],
      },
    ],
    tip: 'Если не знаете, какой артикль, спросите себя: «какой-то» — a/an, «тот самый» — the.',
    exercises: [
      { t: 'choice', q: 'I have ___ apple.', a: 'an', o: ['a', 'the'], ru: 'У меня есть яблоко.' },
      { t: 'choice', q: 'She is ___ teacher.', a: 'a', o: ['an', 'the'], ru: 'Она учительница.' },
      { t: 'choice', q: '___ sun is hot today.', a: 'The', o: ['A', 'An'], ru: 'Солнце сегодня жаркое.' },
      { t: 'choice', q: 'I waited for ___ hour.', a: 'an', o: ['a', 'the'], ru: 'Я ждал час.' },
      { t: 'choice', q: 'I like ___ music.', a: '—', o: ['a', 'the'], ru: 'Я люблю музыку (вообще).' },
      { t: 'choice', q: 'I saw a dog. ___ dog was big.', a: 'The', o: ['A', 'An'], ru: 'Я видел собаку. Собака была большая.' },
      { t: 'choice', q: 'He goes to ___ university.', a: 'a', o: ['an', '—'], ru: 'Он учится в университете.' },
      { t: 'type', q: 'This is ___ umbrella.', a: ['an'], ru: 'Это зонт.', hint: 'a или an?' },
    ],
  },
  {
    id: 'tobe', level: 'A1', icon: '🙋', title: 'Местоимения и глагол to be',
    summary: 'Глагол «быть», без которого английское предложение не строится, даже когда в русском он не нужен.',
    sections: [
      {
        h: 'Личные местоимения',
        p: 'В английском местоимение нельзя пропустить: не «люблю кофе», а **I** like coffee. **You** — и «ты», и «вы».',
        table: { head: ['Русский', 'Английский'], rows: [['я', 'I'], ['ты, вы', 'you'], ['он', 'he'], ['она', 'she'], ['оно (предмет, животное)', 'it'], ['мы', 'we'], ['они', 'they']] },
      },
      {
        h: 'to be: am, is, are',
        p: 'В русском «Я врач», а в английском обязательно глагол: **I am** a doctor. В речи формы сокращают: I\'m, you\'re, he\'s.',
        table: { head: ['Кто', 'Форма'], rows: [['I', 'am'], ['he, she, it', 'is'], ['you, we, they', 'are']] },
        ex: [['I am tired.', 'Я устал.'], ['She is from Spain.', 'Она из Испании.'], ['They are at home.', 'Они дома.']],
      },
      {
        h: 'Вопрос и отрицание',
        p: 'В вопросе глагол меняется местами с подлежащим, в отрицании добавляется **not**.',
        ex: [['Are you ready?', 'Ты готов?'], ['Is he a student?', 'Он студент?'], ['I am not hungry.', 'Я не голоден.'], ["It isn't expensive.", 'Это недорого.']],
      },
    ],
    tip: 'Предмет или животное — it. Даже про ребёнка, если пол неизвестен, иногда говорят it.',
    exercises: [
      { t: 'choice', q: 'I ___ a student.', a: 'am', o: ['is', 'are'], ru: 'Я студент.' },
      { t: 'choice', q: 'She ___ my sister.', a: 'is', o: ['am', 'are'], ru: 'Она моя сестра.' },
      { t: 'choice', q: 'We ___ from Russia.', a: 'are', o: ['is', 'am'], ru: 'Мы из России.' },
      { t: 'choice', q: '___ you tired?', a: 'Are', o: ['Is', 'Am'], ru: 'Ты устал?' },
      { t: 'choice', q: 'The book is on the table. ___ is new.', a: 'It', o: ['He', 'She'], ru: 'Книга на столе. Она новая.' },
      { t: 'type', q: 'They ___ at work.', a: ['are'], ru: 'Они на работе.' },
      { t: 'type', q: 'He ___ not hungry.', a: ['is'], ru: 'Он не голоден.' },
      { t: 'order', nl: 'Is your brother a doctor?', ru: 'Твой брат врач?' },
    ],
  },
  {
    id: 'present', level: 'A1', icon: '⏱️', title: 'Present Simple',
    summary: 'Настоящее время для привычек, фактов и того, что происходит регулярно.',
    sections: [
      {
        h: 'Образование',
        p: 'Глагол в начальной форме, но после **he, she, it** добавляется **-s**. После -s, -sh, -ch, -o — **-es**.',
        table: { head: ['Кто', 'work', 'go'], rows: [['I, you, we, they', 'work', 'go'], ['he, she, it', 'works', 'goes']] },
      },
      {
        h: 'Когда используется',
        p: 'Привычки и регулярные действия, факты, расписания. Часто со словами **always, usually, often, sometimes, never, every day**.',
        ex: [['I drink coffee every morning.', 'Я пью кофе каждое утро.'], ['She works in a bank.', 'Она работает в банке.'], ['Water boils at 100 degrees.', 'Вода кипит при 100 градусах.']],
      },
      {
        h: 'Отрицание и вопрос с do / does',
        p: 'Отрицание: **don\'t / doesn\'t** + глагол. Вопрос: **Do / Does** в начале. После does окончание -s у глагола исчезает!',
        ex: [["I don't eat meat.", 'Я не ем мясо.'], ["He doesn't like tea.", 'Он не любит чай.'], ['Do you speak English?', 'Ты говоришь по-английски?'], ['Does she live here?', 'Она живёт здесь?']],
      },
    ],
    tip: 'Частая ошибка: «She don\'t» или «Does she lives». Правильно: she doesn\'t, does she live.',
    exercises: [
      { t: 'choice', q: 'She ___ in London.', a: 'lives', o: ['live', 'living'], ru: 'Она живёт в Лондоне.' },
      { t: 'choice', q: 'I ___ coffee every day.', a: 'drink', o: ['drinks', 'drinking'], ru: 'Я пью кофе каждый день.' },
      { t: 'choice', q: 'He ___ like fish.', a: "doesn't", o: ["don't", "isn't"], ru: 'Он не любит рыбу.' },
      { t: 'choice', q: '___ they work on Sundays?', a: 'Do', o: ['Does', 'Are'], ru: 'Они работают по воскресеньям?' },
      { t: 'choice', q: 'Does she ___ English?', a: 'speak', o: ['speaks', 'speaking'], ru: 'Она говорит по-английски?' },
      { t: 'type', q: 'My father ___ to work by car. (go)', a: ['goes'], ru: 'Мой отец ездит на работу на машине.' },
      { t: 'type', q: 'We ___ watch TV in the morning. (не)', a: ["don't", 'do not'], ru: 'Мы не смотрим телевизор по утрам.' },
      { t: 'order', nl: 'I usually get up at seven.', ru: 'Обычно я встаю в семь.' },
    ],
  },
  {
    id: 'wordorder', level: 'A1', icon: '🔀', title: 'Порядок слов и вопросы',
    summary: 'В английском порядок слов строгий: подлежащее, сказуемое, дополнение.',
    sections: [
      {
        h: 'Подлежащее — сказуемое — дополнение',
        p: 'В русском можно сказать «Кофе я люблю». В английском порядок фиксирован: **кто — что делает — что**. Место и время — в конце.',
        ex: [['I love coffee.', 'Я люблю кофе.'], ['She reads books in the evening.', 'Вечером она читает книги.'], ['We play tennis on Sundays.', 'По воскресеньям мы играем в теннис.']],
      },
      {
        h: 'Наречия частоты',
        p: '**always, usually, often, sometimes, never** ставятся перед смысловым глаголом, но после **am / is / are**.',
        ex: [['I always drink tea.', 'Я всегда пью чай.'], ['She is never late.', 'Она никогда не опаздывает.']],
      },
      {
        h: 'Вопросы с вопросительным словом',
        p: 'Схема: **вопросительное слово + do/does (или be) + подлежащее + глагол**.',
        ex: [['Where do you live?', 'Где ты живёшь?'], ['What does he do?', 'Чем он занимается?'], ['Why are you sad?', 'Почему ты грустишь?']],
      },
    ],
    tip: 'Запомните формулу вопроса: Q-word + do + you + verb? — Where do you work?',
    exercises: [
      { t: 'order', nl: 'Where do you live?', ru: 'Где ты живёшь?' },
      { t: 'order', nl: 'She always drinks green tea.', ru: 'Она всегда пьёт зелёный чай.' },
      { t: 'order', nl: 'What does your sister do?', ru: 'Чем занимается твоя сестра?' },
      { t: 'order', nl: 'We play football on Saturdays.', ru: 'По субботам мы играем в футбол.' },
      { t: 'choice', q: 'Какой порядок слов правильный?', a: 'I often go to the cinema.', o: ['I go often to the cinema.', 'Often I go the cinema to.'], ru: 'Я часто хожу в кино.' },
      { t: 'choice', q: 'Какой порядок слов правильный?', a: 'He is never late.', o: ['He never is late.', 'Never he is late.'], ru: 'Он никогда не опаздывает.' },
      { t: 'choice', q: 'Где правильный вопрос?', a: 'When does the film start?', o: ['When the film starts?', 'When does start the film?'], ru: 'Когда начинается фильм?' },
      { t: 'type', q: 'Where ___ you work?', a: ['do'], ru: 'Где ты работаешь?' },
    ],
  },
  {
    id: 'thereis', level: 'A1', icon: '📍', title: 'There is / there are',
    summary: 'Как сказать, что где-то что-то есть или находится.',
    sections: [
      {
        h: 'Есть, находится',
        p: '**There is** — для одного предмета, **there are** — для нескольких. Русское «В комнате есть стол» по-английски: There is a table in the room.',
        ex: [['There is a park near my house.', 'Рядом с моим домом есть парк.'], ['There are two cafés in this street.', 'На этой улице два кафе.']],
      },
      {
        h: 'Отрицание и вопрос',
        p: 'Отрицание: **there isn\'t / there aren\'t** (часто с **any**). Вопрос: **Is there…? / Are there…?**',
        ex: [["There isn't any milk.", 'Молока нет.'], ["There aren't any chairs.", 'Стульев нет.'], ['Is there a bank near here?', 'Здесь поблизости есть банк?']],
      },
      {
        h: 'some и any',
        p: '**some** — в утверждениях, **any** — в вопросах и отрицаниях.',
        ex: [['There are some apples.', 'Есть несколько яблок.'], ['Are there any questions?', 'Есть вопросы?']],
      },
    ],
    tip: 'В английском предложение обычно начинается с there, а место — в конце: There is a cat on the sofa.',
    exercises: [
      { t: 'choice', q: 'There ___ a cat on the sofa.', a: 'is', o: ['are', 'be'], ru: 'На диване кошка.' },
      { t: 'choice', q: 'There ___ three bedrooms.', a: 'are', o: ['is', 'have'], ru: 'Здесь три спальни.' },
      { t: 'choice', q: '___ there a bank near here?', a: 'Is', o: ['Are', 'Do'], ru: 'Здесь есть банк поблизости?' },
      { t: 'choice', q: "There aren't ___ eggs.", a: 'any', o: ['some', 'a'], ru: 'Яиц нет.' },
      { t: 'choice', q: 'There are ___ books on the shelf.', a: 'some', o: ['any', 'a'], ru: 'На полке несколько книг.' },
      { t: 'type', q: 'There ___ a lot of people here.', a: ['are'], ru: 'Здесь много людей.' },
      { t: 'order', nl: 'There is a park near my house.', ru: 'Рядом с моим домом есть парк.' },
      { t: 'order', nl: 'Are there any questions?', ru: 'Есть вопросы?' },
    ],
  },

  /* ============================== A2 ============================== */
  {
    id: 'pastsimple', level: 'A2', icon: '⏪', title: 'Past Simple',
    summary: 'Прошедшее время для законченных действий: вчера, на прошлой неделе, в 2010 году.',
    sections: [
      {
        h: 'Правильные глаголы',
        p: 'Добавляем **-ed**: work → worked, live → lived, stop → stopped. Форма одна для всех лиц.',
        ex: [['I worked yesterday.', 'Я работал вчера.'], ['She lived in Paris.', 'Она жила в Париже.']],
      },
      {
        h: 'Неправильные глаголы',
        p: 'Самые частые глаголы образуют прошедшее время по-своему. Их нужно выучить.',
        table: { head: ['Глагол', 'Past Simple'], rows: [['go — идти', 'went'], ['have — иметь', 'had'], ['see — видеть', 'saw'], ['buy — покупать', 'bought'], ['eat — есть', 'ate'], ['be — быть', 'was / were']] },
      },
      {
        h: 'Отрицание и вопрос с did',
        p: '**didn\'t** + начальная форма, вопрос — **Did** в начале. После did глагол возвращается в начальную форму!',
        ex: [["I didn't see him.", 'Я его не видел.'], ['Did you go to the party?', 'Ты ходил на вечеринку?'], ['What did she buy?', 'Что она купила?']],
      },
    ],
    tip: 'Слова-маркеры: yesterday, last week, ago, in 2010. Если они есть, нужен Past Simple.',
    exercises: [
      { t: 'choice', q: 'I ___ to the cinema yesterday.', a: 'went', o: ['go', 'goed'], ru: 'Вчера я ходил в кино.' },
      { t: 'choice', q: 'She ___ a new phone last week.', a: 'bought', o: ['buyed', 'buys'], ru: 'На прошлой неделе она купила новый телефон.' },
      { t: 'choice', q: 'Did you ___ the film?', a: 'see', o: ['saw', 'seen'], ru: 'Ты смотрел фильм?' },
      { t: 'choice', q: 'We ___ at home last night.', a: 'were', o: ['was', 'are'], ru: 'Вчера вечером мы были дома.' },
      { t: 'choice', q: 'He ___ call me.', a: "didn't", o: ["doesn't", "wasn't"], ru: 'Он мне не позвонил.' },
      { t: 'type', q: 'They ___ in London for two years. (live)', a: ['lived'], ru: 'Они два года жили в Лондоне.' },
      { t: 'type', q: 'I ___ pizza for dinner. (eat)', a: ['ate'], ru: 'Я ел пиццу на ужин.' },
      { t: 'order', nl: 'What did you do yesterday?', ru: 'Что ты делал вчера?' },
    ],
  },
  {
    id: 'presentperfect', level: 'A2', icon: '✅', title: 'Present Perfect',
    summary: 'Связь прошлого с настоящим: опыт, результат, «уже», «ещё не», «никогда».',
    sections: [
      {
        h: 'Образование',
        p: '**have / has** + третья форма глагола (V3). У правильных глаголов V3 = -ed, у неправильных — своя форма: go → gone, see → seen, do → done.',
        ex: [['I have finished.', 'Я закончил.'], ['She has lost her keys.', 'Она потеряла ключи.']],
      },
      {
        h: 'Опыт: ever, never',
        p: 'Когда важно, что это было в жизни, а не когда именно.',
        ex: [['Have you ever been to London?', 'Ты когда-нибудь был в Лондоне?'], ['I have never eaten sushi.', 'Я никогда не ел суши.']],
      },
      {
        h: 'already, yet, just, for, since',
        p: '**already** — уже, **yet** — ещё не / уже (в вопросах), **just** — только что. **for** — в течение (for two years), **since** — с момента (since 2020).',
        ex: [["I haven't finished yet.", 'Я ещё не закончил.'], ['She has just left.', 'Она только что ушла.'], ['We have lived here since 2020.', 'Мы живём здесь с 2020 года.']],
      },
    ],
    tip: 'Если названо точное время в прошлом (yesterday, in 2019), Present Perfect не используют, только Past Simple.',
    exercises: [
      { t: 'choice', q: 'Have you ever ___ to Paris?', a: 'been', o: ['be', 'was'], ru: 'Ты когда-нибудь был в Париже?' },
      { t: 'choice', q: 'She ___ just left.', a: 'has', o: ['have', 'is'], ru: 'Она только что ушла.' },
      { t: 'choice', q: "I haven't done my homework ___.", a: 'yet', o: ['already', 'just'], ru: 'Я ещё не сделал домашнее задание.' },
      { t: 'choice', q: 'We have lived here ___ ten years.', a: 'for', o: ['since', 'during'], ru: 'Мы живём здесь десять лет.' },
      { t: 'choice', q: 'I ___ him yesterday.', a: 'saw', o: ['have seen', 'seen'], ru: 'Я видел его вчера.' },
      { t: 'type', q: 'He has ___ his keys. (lose)', a: ['lost'], ru: 'Он потерял ключи.' },
      { t: 'type', q: 'I have known her ___ 2015.', a: ['since'], ru: 'Я знаю её с 2015 года.' },
      { t: 'order', nl: 'I have never eaten sushi.', ru: 'Я никогда не ел суши.' },
    ],
  },
  {
    id: 'comparison', level: 'A2', icon: '📏', title: 'Сравнение',
    summary: 'Больше, лучше, самый: степени сравнения прилагательных.',
    sections: [
      {
        h: 'Короткие прилагательные',
        p: 'Сравнительная степень: **-er + than**. Превосходная: **the -est**. Big → bigger → the biggest.',
        ex: [['My car is faster than yours.', 'Моя машина быстрее твоей.'], ['This is the biggest city in Europe.', 'Это самый большой город в Европе.']],
      },
      {
        h: 'Длинные прилагательные',
        p: 'Для слов из двух и больше слогов: **more** и **the most**.',
        ex: [['This book is more interesting.', 'Эта книга интереснее.'], ['She is the most beautiful woman here.', 'Она самая красивая женщина здесь.']],
      },
      {
        h: 'Исключения и as … as',
        p: 'good → better → the best, bad → worse → the worst, far → further. «Такой же, как» — **as … as**.',
        ex: [['This is the best day of my life!', 'Это лучший день в моей жизни!'], ['He is as tall as his father.', 'Он такой же высокий, как его отец.']],
      },
    ],
    tip: 'Прилагательные на -y меняют её на -i: happy → happier → the happiest.',
    exercises: [
      { t: 'choice', q: 'My brother is ___ than me.', a: 'older', o: ['more old', 'oldest'], ru: 'Мой брат старше меня.' },
      { t: 'choice', q: 'This is ___ restaurant in town.', a: 'the best', o: ['the better', 'the goodest'], ru: 'Это лучший ресторан в городе.' },
      { t: 'choice', q: 'English is ___ than Chinese.', a: 'easier', o: ['more easy', 'easyer'], ru: 'Английский легче китайского.' },
      { t: 'choice', q: 'This film is ___ interesting than the book.', a: 'more', o: ['most', 'much'], ru: 'Этот фильм интереснее книги.' },
      { t: 'choice', q: 'Today is ___ than yesterday.', a: 'worse', o: ['badder', 'more bad'], ru: 'Сегодня хуже, чем вчера.' },
      { t: 'type', q: 'He is as tall ___ his father.', a: ['as'], ru: 'Он такой же высокий, как его отец.' },
      { t: 'type', q: 'It is the ___ day of the year. (hot)', a: ['hottest'], ru: 'Это самый жаркий день в году.' },
      { t: 'order', nl: 'London is bigger than Manchester.', ru: 'Лондон больше Манчестера.' },
    ],
  },
  {
    id: 'future', level: 'A2', icon: '🔮', title: 'Будущее: will и going to',
    summary: 'Два главных способа говорить о будущем и разница между ними.',
    sections: [
      {
        h: 'will',
        p: 'Решение, принятое в момент речи, обещание, прогноз «по ощущениям». **will** + начальная форма, отрицание — **won\'t**.',
        ex: [["It's cold. I'll close the window.", 'Холодно. Я закрою окно.'], ['I will help you.', 'Я тебе помогу.'], ["I think it won't rain.", 'Думаю, дождя не будет.']],
      },
      {
        h: 'be going to',
        p: 'Планы и намерения, решённые заранее, и прогноз по явным признакам.',
        ex: [["We're going to buy a house.", 'Мы собираемся купить дом.'], ["Look at the clouds! It's going to rain.", 'Посмотри на тучи! Сейчас пойдёт дождь.']],
      },
      {
        h: 'Present Continuous для договорённостей',
        p: 'Если всё уже договорено (билеты куплены, встреча назначена), часто используют **am/is/are + -ing**.',
        ex: [["I'm meeting Tom tomorrow.", 'Завтра я встречаюсь с Томом.'], ["We're flying to Rome on Friday.", 'В пятницу мы летим в Рим.']],
      },
    ],
    tip: 'Решил прямо сейчас — will. Решил заранее — going to.',
    exercises: [
      { t: 'choice', q: 'The phone is ringing. I ___ answer it.', a: "'ll", o: ["'m going to", "'m"], ru: 'Звонит телефон. Я отвечу.' },
      { t: 'choice', q: 'We ___ visit my parents next weekend. We decided last month.', a: 'are going to', o: ['will', 'are'], ru: 'Мы навестим родителей в следующие выходные.' },
      { t: 'choice', q: "Look at those clouds! It ___ rain.", a: "'s going to", o: ["'ll", 'is'], ru: 'Посмотри на те тучи! Сейчас пойдёт дождь.' },
      { t: 'choice', q: 'I promise I ___ tell anyone.', a: "won't", o: ["don't", "am not"], ru: 'Обещаю, я никому не скажу.' },
      { t: 'choice', q: "I ___ Tom at 6. It's in my calendar.", a: "'m meeting", o: ["'ll meet", 'meet'], ru: 'В шесть я встречаюсь с Томом.' },
      { t: 'type', q: 'She is going ___ study medicine.', a: ['to'], ru: 'Она собирается изучать медицину.' },
      { t: 'type', q: 'I think he ___ win. (will)', a: ['will', "'ll"], ru: 'Думаю, он победит.' },
      { t: 'order', nl: 'What are you going to do tomorrow?', ru: 'Что ты собираешься делать завтра?' },
    ],
  },

  /* ============================== B1 ============================== */
  {
    id: 'conditionals', level: 'B1', icon: '🔁', title: 'Условные предложения 0 и 1',
    summary: 'Если… то…: реальные условия в настоящем и будущем.',
    sections: [
      {
        h: 'Нулевой тип: факты',
        p: 'Всегда верные вещи: **if + Present Simple, Present Simple**.',
        ex: [['If you heat ice, it melts.', 'Если нагреть лёд, он тает.'], ['If I drink coffee late, I can\'t sleep.', 'Если я пью кофе поздно, я не могу уснуть.']],
      },
      {
        h: 'Первый тип: реальное будущее',
        p: '**if + Present Simple, will + глагол**. Внимание: после if **не** ставят will, даже если речь о будущем!',
        ex: [['If it rains, we will stay at home.', 'Если пойдёт дождь, мы останемся дома.'], ["If you don't hurry, you'll miss the bus.", 'Если не поторопишься, опоздаешь на автобус.']],
      },
      {
        h: 'unless, when, as soon as',
        p: '**unless** = if not. После **when, as soon as, before, after** в значении будущего тоже используют Present Simple.',
        ex: [["I won't go unless you come with me.", 'Я не пойду, если ты не пойдёшь со мной.'], ['I will call you as soon as I arrive.', 'Я позвоню, как только приеду.']],
      },
    ],
    tip: 'Самая частая ошибка: «If it will rain…». Правильно: If it rains, … will …',
    exercises: [
      { t: 'choice', q: 'If it ___, we will stay at home.', a: 'rains', o: ['will rain', 'rained'], ru: 'Если пойдёт дождь, мы останемся дома.' },
      { t: 'choice', q: 'If you heat water, it ___.', a: 'boils', o: ['will boiling', 'boiled'], ru: 'Если нагреть воду, она закипает.' },
      { t: 'choice', q: "I'll call you when I ___ home.", a: 'get', o: ['will get', 'got'], ru: 'Я позвоню, когда доберусь домой.' },
      { t: 'choice', q: "You'll be late ___ you hurry.", a: 'unless', o: ['if', 'when'], ru: 'Ты опоздаешь, если не поторопишься.' },
      { t: 'choice', q: 'If she studies hard, she ___ the exam.', a: 'will pass', o: ['passes will', 'would passed'], ru: 'Если она будет усердно заниматься, она сдаст экзамен.' },
      { t: 'type', q: "If you don't eat, you ___ be hungry.", a: ['will', "'ll"], ru: 'Если не поешь, будешь голодным.' },
      { t: 'type', q: 'I will text you as soon as I ___. (arrive)', a: ['arrive'], ru: 'Я напишу, как только приеду.' },
      { t: 'order', nl: 'If it rains, we will stay at home.', ru: 'Если пойдёт дождь, мы останемся дома.', alts: ["If it rains, we'll stay at home."] },
    ],
  },
  {
    id: 'relative', level: 'B1', icon: '🔗', title: 'Придаточные с who, which, that',
    summary: 'Как сказать «человек, который…» и «книга, которую…».',
    sections: [
      {
        h: 'who и which',
        p: '**who** — для людей, **which** — для предметов и животных. **that** подходит для обоих в разговорной речи.',
        ex: [['The woman who lives next door is a nurse.', 'Женщина, которая живёт по соседству, — медсестра.'], ['The book which I bought is great.', 'Книга, которую я купил, отличная.']],
      },
      {
        h: 'whose, where, when',
        p: '**whose** — чей, **where** — где (о месте), **when** — когда (о времени).',
        ex: [['The man whose car was stolen called the police.', 'Мужчина, у которого угнали машину, вызвал полицию.'], ['This is the café where we met.', 'Это кафе, где мы познакомились.']],
      },
      {
        h: 'Когда слово можно опустить',
        p: 'Если who/which/that — дополнение (а не подлежащее), его часто опускают: The film (that) we watched was boring.',
        ex: [['The film we watched was boring.', 'Фильм, который мы смотрели, был скучным.'], ['The people I met were friendly.', 'Люди, с которыми я познакомился, были приветливыми.']],
      },
    ],
    tip: 'Если после «который» сразу идёт глагол (who lives), слово опускать нельзя.',
    exercises: [
      { t: 'choice', q: 'The man ___ lives here is a pilot.', a: 'who', o: ['which', 'where'], ru: 'Мужчина, который живёт здесь, — пилот.' },
      { t: 'choice', q: 'The car ___ I bought is red.', a: 'which', o: ['who', 'whose'], ru: 'Машина, которую я купил, красная.' },
      { t: 'choice', q: 'This is the town ___ I was born.', a: 'where', o: ['which', 'when'], ru: 'Это город, где я родился.' },
      { t: 'choice', q: 'The girl ___ father is a doctor is my friend.', a: 'whose', o: ['who', 'which'], ru: 'Девочка, чей отец врач, — моя подруга.' },
      { t: 'choice', q: 'Где «который» можно опустить?', a: 'The book that I read was good.', o: ['The man that called me was rude.', 'The dog that bit me was big.'], ru: 'Подсказка: «который» — дополнение.' },
      { t: 'type', q: 'I remember the day ___ we met.', a: ['when'], ru: 'Я помню день, когда мы познакомились.' },
      { t: 'type', q: 'People ___ smoke often cough.', a: ['who', 'that'], ru: 'Люди, которые курят, часто кашляют.' },
      { t: 'order', nl: 'The film we watched was boring.', ru: 'Фильм, который мы смотрели, был скучным.' },
    ],
  },
  {
    id: 'modals', level: 'B1', icon: '🗝️', title: 'Модальные глаголы',
    summary: 'can, must, have to, should, may, might — умение, долг, совет и вероятность.',
    sections: [
      {
        h: 'can / could',
        p: '**can** — умею, могу, можно. **could** — мог (в прошлом) или вежливая просьба.',
        ex: [['I can swim.', 'Я умею плавать.'], ['Could you help me?', 'Не могли бы вы мне помочь?']],
      },
      {
        h: 'must, have to, should',
        p: '**must** — должен (по своему убеждению), **have to** — приходится (обстоятельства), **should** — стоит, следует (совет). **mustn\'t** — нельзя, **don\'t have to** — не обязательно.',
        ex: [['I must stop smoking.', 'Я должен бросить курить.'], ['I have to work on Saturday.', 'Мне приходится работать в субботу.'], ['You should see a doctor.', 'Тебе стоит сходить к врачу.'], ["You mustn't smoke here.", 'Здесь нельзя курить.']],
      },
      {
        h: 'may, might',
        p: 'Вероятность: **may** — возможно, **might** — может быть (менее уверенно).',
        ex: [['It may rain later.', 'Позже, возможно, пойдёт дождь.'], ['I might go to the party.', 'Может быть, я пойду на вечеринку.']],
      },
    ],
    tip: 'После модальных глаголов (кроме have to) не бывает to и -s: she can swim, а не «she cans to swim».',
    exercises: [
      { t: 'choice', q: 'You ___ see a doctor.', a: 'should', o: ['should to', 'must to'], ru: 'Тебе стоит сходить к врачу.' },
      { t: 'choice', q: '___ you open the window, please?', a: 'Could', o: ['Must', 'Should'], ru: 'Не могли бы вы открыть окно?' },
      { t: 'choice', q: "You ___ smoke in the hospital.", a: "mustn't", o: ["don't have to", "needn't to"], ru: 'В больнице курить нельзя.' },
      { t: 'choice', q: "It's Sunday. I ___ get up early.", a: "don't have to", o: ["mustn't", "can't"], ru: 'Сегодня воскресенье. Мне не обязательно рано вставать.' },
      { t: 'choice', q: 'She ___ speak three languages.', a: 'can', o: ['cans', 'can to'], ru: 'Она говорит на трёх языках.' },
      { t: 'type', q: 'Take an umbrella. It ___ rain. (возможно)', a: ['may', 'might'], ru: 'Возьми зонт. Возможно, пойдёт дождь.' },
      { t: 'type', q: 'I ___ to wear a uniform at work. (приходится)', a: ['have'], ru: 'Мне приходится носить форму на работе.' },
      { t: 'order', nl: 'You should drink more water.', ru: 'Тебе стоит пить больше воды.' },
    ],
  },
  {
    id: 'passive', level: 'B1', icon: '🔄', title: 'Пассивный залог',
    summary: 'Когда важно действие, а не тот, кто его совершил: «дом построен», «письмо отправлено».',
    sections: [
      {
        h: 'Образование',
        p: '**be + третья форма (V3)**. Время показывает глагол be.',
        table: { head: ['Время', 'Пример'], rows: [['Present Simple', 'English is spoken here.'], ['Past Simple', 'The house was built in 1900.'], ['Present Perfect', 'The letter has been sent.'], ['Future', 'The results will be published.']] },
      },
      {
        h: 'Когда используется',
        p: 'Когда исполнитель неизвестен, неважен или очевиден. Если его нужно назвать — через **by**.',
        ex: [['My bike was stolen.', 'У меня украли велосипед.'], ['Hamlet was written by Shakespeare.', '«Гамлет» написан Шекспиром.']],
      },
      {
        h: 'Вопрос и отрицание',
        p: 'Работают как у глагола be.',
        ex: [['Was the problem solved?', 'Проблема была решена?'], ["The work isn't finished yet.", 'Работа ещё не закончена.']],
      },
    ],
    tip: 'В новостях и официальных текстах пассив встречается постоянно: A man was arrested… The road will be closed…',
    exercises: [
      { t: 'choice', q: 'The house ___ built in 1900.', a: 'was', o: ['is', 'were'], ru: 'Дом был построен в 1900 году.' },
      { t: 'choice', q: 'English ___ spoken all over the world.', a: 'is', o: ['are', 'was being'], ru: 'На английском говорят по всему миру.' },
      { t: 'choice', q: 'My car has been ___.', a: 'stolen', o: ['stole', 'steal'], ru: 'Мою машину угнали.' },
      { t: 'choice', q: 'The results will ___ tomorrow.', a: 'be announced', o: ['announced', 'be announce'], ru: 'Результаты объявят завтра.' },
      { t: 'choice', q: 'The Mona Lisa was painted ___ Leonardo da Vinci.', a: 'by', o: ['from', 'with'], ru: '«Мону Лизу» написал Леонардо да Винчи.' },
      { t: 'type', q: 'The letters ___ sent yesterday.', a: ['were'], ru: 'Письма отправили вчера.' },
      { t: 'type', q: 'This bridge was ___ in 1890. (build)', a: ['built'], ru: 'Этот мост построили в 1890 году.' },
      { t: 'order', nl: 'The road will be closed tomorrow.', ru: 'Завтра дорогу закроют.' },
    ],
  },

  /* ============================== B2 ============================== */
  {
    id: 'unreal', level: 'B2', icon: '💭', title: 'Нереальные условия и wish',
    summary: 'Второй и третий тип условных предложений, wish и if only.',
    sections: [
      {
        h: 'Второй тип: нереальное настоящее',
        p: '**if + Past Simple, would + глагол**. Это мечты и гипотезы. С be часто используют **were** для всех лиц.',
        ex: [['If I had more money, I would buy a house.', 'Если бы у меня было больше денег, я бы купил дом.'], ['If I were you, I would accept the offer.', 'На твоём месте я бы принял предложение.']],
      },
      {
        h: 'Третий тип: нереальное прошлое',
        p: '**if + Past Perfect, would have + V3**. Сожаление о том, что уже не изменить.',
        ex: [['If I had known, I would have helped you.', 'Если бы я знал, я бы тебе помог.'], ["If we hadn't missed the train, we wouldn't have been late.", 'Если бы мы не пропустили поезд, мы бы не опоздали.']],
      },
      {
        h: 'wish / if only',
        p: 'О настоящем: **wish + Past Simple**. О прошлом: **wish + Past Perfect**.',
        ex: [['I wish I spoke French.', 'Жаль, что я не говорю по-французски.'], ['I wish I had studied harder.', 'Жаль, что я не учился усерднее.'], ['If only I had more time!', 'Если бы только у меня было больше времени!']],
      },
    ],
    tip: 'Вспомните русское «бы»: если оно есть, по-английски нужен второй или третий тип.',
    exercises: [
      { t: 'choice', q: 'If I ___ rich, I would travel the world.', a: 'were', o: ['am', 'will be'], ru: 'Если бы я был богат, я бы путешествовал по миру.' },
      { t: 'choice', q: 'If I had known, I ___ you.', a: 'would have told', o: ['would tell', 'told'], ru: 'Если бы я знал, я бы тебе сказал.' },
      { t: 'choice', q: 'I wish I ___ taller.', a: 'were', o: ['am', 'will be'], ru: 'Жаль, что я не выше.' },
      { t: 'choice', q: 'I wish I ___ that.', a: "hadn't said", o: ["didn't say", "haven't said"], ru: 'Жаль, что я это сказал.' },
      { t: 'choice', q: 'What ___ you do if you won the lottery?', a: 'would', o: ['will', 'did'], ru: 'Что бы ты сделал, если бы выиграл в лотерею?' },
      { t: 'type', q: 'If she ___ harder, she would have passed. (study)', a: ['had studied'], ru: 'Если бы она занималась усерднее, она бы сдала.' },
      { t: 'type', q: 'If I ___ you, I would apologise.', a: ['were', 'was'], ru: 'На твоём месте я бы извинился.' },
      { t: 'order', nl: 'If I had more time, I would learn Spanish.', ru: 'Если бы у меня было больше времени, я бы выучил испанский.', alts: ["If I had more time, I'd learn Spanish."] },
    ],
  },
  {
    id: 'reported', level: 'B2', icon: '📣', title: 'Косвенная речь',
    summary: 'Как передать чужие слова: «Он сказал, что…», «Она спросила, где…».',
    sections: [
      {
        h: 'Сдвиг времён',
        p: 'Если глагол «сказал» в прошедшем времени, время в передаваемых словах «сдвигается» на шаг назад.',
        table: { head: ['Прямая речь', 'Косвенная речь'], rows: [['"I work here."', 'He said (that) he worked there.'], ['"I am tired."', 'She said she was tired.'], ['"I will call."', 'He said he would call.'], ['"I have finished."', 'She said she had finished.']] },
      },
      {
        h: 'Вопросы',
        p: 'В косвенном вопросе **обычный порядок слов** и нет do/did. Вопросы «да/нет» вводятся через **if / whether**.',
        ex: [['She asked me where I lived.', 'Она спросила, где я живу.'], ['He asked if I was hungry.', 'Он спросил, голоден ли я.']],
      },
      {
        h: 'Просьбы и приказы',
        p: '**tell / ask + кого-то + to + глагол**.',
        ex: [['She told me to wait.', 'Она велела мне подождать.'], ['He asked me not to be late.', 'Он попросил меня не опаздывать.']],
      },
    ],
    tip: 'say — без дополнения (He said that…), tell — обязательно кому (He told me that…).',
    exercises: [
      { t: 'choice', q: '"I am tired." → She said she ___ tired.', a: 'was', o: ['is', 'has been'], ru: 'Она сказала, что устала.' },
      { t: 'choice', q: 'He asked me where I ___.', a: 'lived', o: ['do live', 'did I live'], ru: 'Он спросил, где я живу.' },
      { t: 'choice', q: 'She ___ me that she was busy.', a: 'told', o: ['said', 'spoke'], ru: 'Она сказала мне, что занята.' },
      { t: 'choice', q: 'He asked ___ I liked jazz.', a: 'if', o: ['that', 'what'], ru: 'Он спросил, люблю ли я джаз.' },
      { t: 'choice', q: '"I will help you." → He said he ___ help me.', a: 'would', o: ['will', 'can'], ru: 'Он сказал, что поможет мне.' },
      { t: 'type', q: 'The teacher told us ___ be quiet.', a: ['to'], ru: 'Учитель велел нам вести себя тихо.' },
      { t: 'type', q: '"I have finished." → She said she ___ finished.', a: ['had'], ru: 'Она сказала, что закончила.' },
      { t: 'order', nl: 'She asked me what time it was.', ru: 'Она спросила меня, который час.' },
    ],
  },
  {
    id: 'gerund', level: 'B2', icon: '🧷', title: 'Герундий или инфинитив',
    summary: 'enjoy doing или want to do: какую форму выбрать после глагола.',
    sections: [
      {
        h: 'После этих глаголов: -ing',
        p: '**enjoy, mind, avoid, finish, suggest, keep, give up, can\'t help, look forward to** + глагол с -ing. И после любого предлога.',
        ex: [['I enjoy cooking.', 'Мне нравится готовить.'], ['Do you mind waiting?', 'Вы не против подождать?'], ['She is good at drawing.', 'Она хорошо рисует.']],
      },
      {
        h: 'После этих глаголов: to + глагол',
        p: '**want, decide, hope, plan, promise, refuse, manage, afford, learn** + to + глагол.',
        ex: [['I decided to leave.', 'Я решил уйти.'], ['We can\'t afford to buy a car.', 'Мы не можем позволить себе купить машину.']],
      },
      {
        h: 'Меняется смысл',
        p: '**stop doing** — перестать делать, **stop to do** — остановиться, чтобы сделать. **remember doing** — помнить, что делал; **remember to do** — не забыть сделать.',
        ex: [['He stopped smoking.', 'Он бросил курить.'], ['He stopped to smoke.', 'Он остановился покурить.'], ['Remember to lock the door.', 'Не забудь запереть дверь.']],
      },
    ],
    tip: 'Начните со списка из 10 глаголов с -ing (enjoy, mind, avoid…). Остальное чаще идёт с to.',
    exercises: [
      { t: 'choice', q: 'I enjoy ___ to music.', a: 'listening', o: ['to listen', 'listen'], ru: 'Мне нравится слушать музыку.' },
      { t: 'choice', q: 'She decided ___ abroad.', a: 'to move', o: ['moving', 'move'], ru: 'Она решила переехать за границу.' },
      { t: 'choice', q: 'Would you mind ___ the window?', a: 'closing', o: ['to close', 'close'], ru: 'Вы не могли бы закрыть окно?' },
      { t: 'choice', q: "Don't forget ___ the milk.", a: 'to buy', o: ['buying', 'buy'], ru: 'Не забудь купить молоко.' },
      { t: 'choice', q: 'He gave up ___ last year.', a: 'smoking', o: ['to smoke', 'smoke'], ru: 'В прошлом году он бросил курить.' },
      { t: 'type', q: "I'm looking forward to ___ you. (see)", a: ['seeing'], ru: 'С нетерпением жду встречи с тобой.' },
      { t: 'type', q: 'We managed ___ the problem. (solve)', a: ['to solve'], ru: 'Нам удалось решить проблему.' },
      { t: 'order', nl: 'I stopped to buy some water.', ru: 'Я остановился, чтобы купить воды.' },
    ],
  },
];
