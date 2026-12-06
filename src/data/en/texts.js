// Английские тексты и диалоги. lines: [кто (или ''), английский, русский]
// questions: [вопрос, [правильный ответ, ...неверные]] — варианты перемешиваются при показе.

export const TEXTS = [
  /* ============================== A1 ============================== */
  {
    id: 'meeting', level: 'A1', kind: 'dialog', icon: '🤝', title: 'Знакомство', nl: 'Nice to meet you',
    lines: [
      ['Tom', 'Hi! I\'m Tom. What\'s your name?', 'Привет! Я Том. Как тебя зовут?'],
      ['Anna', 'Hello, Tom. My name is Anna.', 'Привет, Том. Меня зовут Анна.'],
      ['Tom', 'Nice to meet you, Anna. Where are you from?', 'Приятно познакомиться, Анна. Откуда ты?'],
      ['Anna', 'I\'m from Russia, but I live in Manchester now.', 'Я из России, но сейчас живу в Манчестере.'],
      ['Tom', 'Cool! What do you do?', 'Здорово! Чем ты занимаешься?'],
      ['Anna', 'I work in a hospital. I\'m a nurse.', 'Я работаю в больнице. Я медсестра.'],
      ['Tom', 'Is your English good?', 'Ты хорошо говоришь по-английски?'],
      ['Anna', 'Not bad. I study every day!', 'Неплохо. Я занимаюсь каждый день!'],
    ],
    glossary: [['nice to meet you', 'приятно познакомиться'], ['cool', 'здорово'], ['now', 'сейчас'], ['nurse', 'медсестра'], ['not bad', 'неплохо'], ['study', 'заниматься, учиться']],
    questions: [
      ['Где живёт Анна?', ['В Манчестере', 'В России', 'В Лондоне', 'В Ливерпуле']],
      ['Кем работает Анна?', ['Медсестрой', 'Учительницей', 'Врачом', 'Продавцом']],
      ['Как часто Анна занимается английским?', ['Каждый день', 'Раз в неделю', 'По выходным', 'Пока не занимается']],
    ],
  },
  {
    id: 'cafe', level: 'A1', kind: 'dialog', icon: '☕', title: 'В кафе', nl: 'At the café',
    lines: [
      ['Waiter', 'Good morning! What can I get you?', 'Доброе утро! Что вам принести?'],
      ['Customer', 'Can I have a coffee with milk, please?', 'Можно мне кофе с молоком, пожалуйста?'],
      ['Waiter', 'Of course. Small or large?', 'Конечно. Маленький или большой?'],
      ['Customer', 'Large, please. And a croissant.', 'Большой, пожалуйста. И круассан.'],
      ['Waiter', 'Anything else?', 'Что-нибудь ещё?'],
      ['Customer', 'No, thank you. How much is it?', 'Нет, спасибо. Сколько с меня?'],
      ['Waiter', 'That\'s five pounds twenty.', 'С вас пять фунтов двадцать.'],
      ['Customer', 'Here you are. Can I pay by card?', 'Вот, пожалуйста. Можно картой?'],
      ['Waiter', 'Yes, no problem. Have a nice day!', 'Да, без проблем. Хорошего дня!'],
    ],
    glossary: [['What can I get you?', 'Что вам принести?'], ['large', 'большой'], ['anything else', 'что-нибудь ещё'], ['pound', 'фунт'], ['Here you are.', 'Вот, пожалуйста.'], ['pay by card', 'платить картой']],
    questions: [
      ['Что заказал посетитель?', ['Большой кофе с молоком и круассан', 'Чай и круассан', 'Маленький кофе', 'Сок и пирожное']],
      ['Сколько стоит заказ?', ['5,20 фунта', '2,50 фунта', '5,50 фунта', '20 фунтов']],
      ['Как посетитель платит?', ['Картой', 'Наличными', 'Телефоном', 'Не платит']],
    ],
  },
  {
    id: 'myday', level: 'A1', kind: 'text', icon: '🌅', title: 'Мой день', nl: 'My day',
    lines: [
      ['', 'My name is Kate and I live in Bristol.', 'Меня зовут Кейт, я живу в Бристоле.'],
      ['', 'I get up at seven o\'clock every day.', 'Каждый день я встаю в семь часов.'],
      ['', 'I take a shower and have breakfast.', 'Я принимаю душ и завтракаю.'],
      ['', 'For breakfast I usually eat toast and drink tea.', 'На завтрак я обычно ем тосты и пью чай.'],
      ['', 'I go to work by bus. I work in a shop.', 'Я езжу на работу на автобусе. Я работаю в магазине.'],
      ['', 'In the evening I cook dinner and read a book.', 'Вечером я готовлю ужин и читаю книгу.'],
      ['', 'On Saturdays I meet my friends in the park.', 'По субботам я встречаюсь с друзьями в парке.'],
      ['', 'I go to bed at eleven.', 'Я ложусь спать в одиннадцать.'],
    ],
    glossary: [['get up', 'вставать'], ['take a shower', 'принимать душ'], ['usually', 'обычно'], ['by bus', 'на автобусе'], ['meet', 'встречаться'], ['go to bed', 'ложиться спать']],
    questions: [
      ['Во сколько Кейт встаёт?', ['В семь', 'В шесть', 'В восемь', 'В одиннадцать']],
      ['Где работает Кейт?', ['В магазине', 'В больнице', 'В офисе', 'В школе']],
      ['Что Кейт делает по субботам?', ['Встречается с друзьями в парке', 'Работает', 'Готовит ужин', 'Читает дома']],
    ],
  },

  /* ============================== A2 ============================== */
  {
    id: 'flat', level: 'A2', kind: 'dialog', icon: '🔑', title: 'Ищем квартиру', nl: 'Looking for a flat',
    lines: [
      ['Agent', 'Hello, this is Green Homes. How can I help you?', 'Здравствуйте, агентство Green Homes. Чем могу помочь?'],
      ['Ivan', 'Hi, I\'m calling about the flat on King Street.', 'Здравствуйте, я звоню по поводу квартиры на Кинг-стрит.'],
      ['Agent', 'Yes, it\'s still available. It has two bedrooms and a balcony.', 'Да, она ещё свободна. В ней две спальни и балкон.'],
      ['Ivan', 'How much is the rent?', 'Сколько стоит аренда?'],
      ['Agent', 'It\'s nine hundred pounds a month, bills not included.', 'Девятьсот фунтов в месяц, без коммунальных платежей.'],
      ['Ivan', 'Is it furnished?', 'Она меблирована?'],
      ['Agent', 'Yes, there\'s a sofa, beds and a new kitchen.', 'Да, есть диван, кровати и новая кухня.'],
      ['Ivan', 'Great. Can I see it on Friday?', 'Отлично. Можно посмотреть её в пятницу?'],
      ['Agent', 'Sure. Is three o\'clock OK?', 'Конечно. В три часа удобно?'],
      ['Ivan', 'Perfect. See you then!', 'Отлично. До встречи!'],
    ],
    glossary: [['available', 'свободный, доступный'], ['rent', 'арендная плата'], ['a month', 'в месяц'], ['bills', 'коммунальные платежи'], ['included', 'включено'], ['furnished', 'меблированный']],
    questions: [
      ['Сколько спален в квартире?', ['Две', 'Одна', 'Три', 'Четыре']],
      ['Сколько стоит аренда?', ['900 фунтов в месяц без платежей', '900 фунтов с платежами', '1900 фунтов', '90 фунтов в неделю']],
      ['Когда Иван посмотрит квартиру?', ['В пятницу в три', 'Сегодня в три', 'В субботу', 'В пятницу утром']],
    ],
  },
  {
    id: 'weekend', level: 'A2', kind: 'text', icon: '🏞️', title: 'Выходные за городом', nl: 'A weekend away',
    lines: [
      ['', 'Last weekend we went to the Lake District with our friends.', 'В прошлые выходные мы с друзьями ездили в Озёрный край.'],
      ['', 'We left early on Saturday morning and drove for four hours.', 'Мы выехали рано утром в субботу и ехали четыре часа.'],
      ['', 'The weather was terrible: it rained all day.', 'Погода была ужасная: весь день шёл дождь.'],
      ['', 'So we visited a small museum and had lunch in an old pub.', 'Поэтому мы сходили в маленький музей и пообедали в старом пабе.'],
      ['', 'On Sunday the sun came out, and we walked up a hill.', 'В воскресенье выглянуло солнце, и мы поднялись на холм.'],
      ['', 'The view was amazing! We took a lot of photos.', 'Вид был потрясающий! Мы сделали много фотографий.'],
      ['', 'We were tired but happy when we got home.', 'Домой мы вернулись уставшими, но счастливыми.'],
    ],
    glossary: [['the Lake District', 'Озёрный край (национальный парк в Англии)'], ['drive', 'ехать на машине'], ['terrible', 'ужасный'], ['come out', 'выглянуть (о солнце)'], ['view', 'вид'], ['amazing', 'потрясающий']],
    questions: [
      ['Какая погода была в субботу?', ['Весь день шёл дождь', 'Было солнечно', 'Шёл снег', 'Было жарко']],
      ['Что они делали в субботу?', ['Ходили в музей и паб', 'Поднимались на холм', 'Купались в озере', 'Сидели в машине']],
      ['Каким было настроение по возвращении?', ['Устали, но счастливы', 'Были разочарованы', 'Были злы', 'Совсем не устали']],
    ],
  },
  {
    id: 'gp', level: 'A2', kind: 'dialog', icon: '🩺', title: 'У врача', nl: 'At the GP',
    lines: [
      ['Doctor', 'Good morning. What seems to be the problem?', 'Доброе утро. На что жалуетесь?'],
      ['Patient', 'I\'ve had a sore throat and a fever for three days.', 'Уже три дня у меня болит горло и температура.'],
      ['Doctor', 'Do you have a cough?', 'Кашель есть?'],
      ['Patient', 'Yes, a little. And I feel very tired.', 'Да, немного. И я очень устаю.'],
      ['Doctor', 'Let me have a look. Open your mouth, please.', 'Давайте посмотрим. Откройте рот, пожалуйста.'],
      ['Doctor', 'It\'s a throat infection. I\'ll give you a prescription.', 'Это инфекция горла. Я выпишу вам рецепт.'],
      ['Patient', 'Do I need to stay at home?', 'Мне нужно оставаться дома?'],
      ['Doctor', 'Yes, rest for a few days and drink a lot of water.', 'Да, отдыхайте несколько дней и пейте много воды.'],
    ],
    glossary: [['What seems to be the problem?', 'На что жалуетесь?'], ['sore throat', 'боль в горле'], ['fever', 'температура (жар)'], ['have a look', 'посмотреть'], ['prescription', 'рецепт'], ['rest', 'отдыхать']],
    questions: [
      ['Как долго пациент болеет?', ['Три дня', 'Неделю', 'Один день', 'Месяц']],
      ['Что сказал врач?', ['Это инфекция горла', 'Это грипп', 'Это аллергия', 'Всё в порядке']],
      ['Что советует врач?', ['Отдыхать и пить много воды', 'Сразу выйти на работу', 'Заниматься спортом', 'Ничего не есть']],
    ],
  },

  /* ============================== B1 ============================== */
  {
    id: 'interview', level: 'B1', kind: 'dialog', icon: '💼', title: 'Собеседование', nl: 'A job interview',
    lines: [
      ['Manager', 'Thanks for coming in. Could you tell me a bit about yourself?', 'Спасибо, что пришли. Расскажите немного о себе.'],
      ['Olga', 'Sure. I\'ve been working as a designer for five years.', 'Конечно. Я работаю дизайнером уже пять лет.'],
      ['Manager', 'Why are you interested in this position?', 'Почему вас интересует эта должность?'],
      ['Olga', 'I\'d like to work in a bigger team and develop my skills.', 'Я хотела бы работать в большой команде и развивать свои навыки.'],
      ['Manager', 'What would you say is your biggest strength?', 'Какая ваша самая сильная сторона?'],
      ['Olga', 'I\'m very organised, and I never miss a deadline.', 'Я очень организованная и никогда не срываю сроки.'],
      ['Manager', 'And a weakness?', 'А слабая сторона?'],
      ['Olga', 'Sometimes I find it hard to say no, but I\'m working on it.', 'Иногда мне трудно отказывать, но я над этим работаю.'],
      ['Manager', 'Great. We\'ll let you know by the end of the week.', 'Отлично. Мы сообщим вам до конца недели.'],
    ],
    glossary: [['a bit', 'немного'], ['position', 'должность'], ['develop', 'развивать'], ['strength', 'сильная сторона'], ['weakness', 'слабость'], ['let you know', 'сообщить вам']],
    questions: [
      ['Сколько лет Ольга работает дизайнером?', ['Пять лет', 'Два года', 'Десять лет', 'Год']],
      ['Почему её интересует должность?', ['Хочет работать в большой команде и расти', 'Из-за высокой зарплаты', 'Офис рядом с домом', 'Её уволили']],
      ['Какая у Ольги слабость?', ['Ей трудно отказывать', 'Она опаздывает', 'Она срывает сроки', 'Она неорганизованная']],
    ],
  },
  {
    id: 'queue', level: 'B1', kind: 'text', icon: '🫖', title: 'Британские привычки', nl: 'British habits',
    lines: [
      ['', 'When I moved to England, a few things surprised me.', 'Когда я переехал в Англию, меня удивили несколько вещей.'],
      ['', 'First of all, people queue everywhere: at bus stops, in shops, even at the bar.', 'Во-первых, люди везде стоят в очереди: на остановках, в магазинах, даже у барной стойки.'],
      ['', 'If you push in, nobody will shout, but everyone will give you a look.', 'Если вы влезете без очереди, никто не закричит, но все на вас посмотрят.'],
      ['', 'Secondly, the British apologise all the time, even when it isn\'t their fault.', 'Во-вторых, британцы постоянно извиняются, даже когда они не виноваты.'],
      ['', 'And then there\'s the weather: it\'s the perfect topic for small talk.', 'А ещё погода: это идеальная тема для светской беседы.'],
      ['', 'At first I found it strange, but now I do it myself.', 'Сначала мне это казалось странным, но теперь я сам так делаю.'],
      ['', 'Yesterday I said sorry to a door. I think I\'ve become British!', 'Вчера я извинился перед дверью. Кажется, я стал британцем!'],
    ],
    glossary: [['queue', 'стоять в очереди'], ['push in', 'влезать без очереди'], ['give somebody a look', 'выразительно посмотреть'], ['fault', 'вина'], ['small talk', 'светская беседа'], ['at first', 'сначала']],
    questions: [
      ['Что происходит, если влезть без очереди?', ['Все выразительно смотрят', 'Все кричат', 'Вызывают полицию', 'Ничего, всем всё равно']],
      ['Когда британцы извиняются?', ['Постоянно, даже без вины', 'Только при серьёзной ошибке', 'Никогда', 'Только на работе']],
      ['Как автор относится к этим привычкам сейчас?', ['Сам так делает', 'Они его раздражают', 'Он их не замечает', 'Он уехал из Англии']],
    ],
  },
  {
    id: 'complaint', level: 'B1', kind: 'dialog', icon: '📦', title: 'Жалоба в магазин', nl: 'Making a complaint',
    lines: [
      ['Assistant', 'Customer service, how can I help?', 'Служба поддержки, чем могу помочь?'],
      ['Max', 'Hi. I ordered a coffee machine last week, but it arrived broken.', 'Здравствуйте. Я заказал кофемашину на прошлой неделе, но она пришла сломанной.'],
      ['Assistant', 'I\'m really sorry to hear that. Do you have your order number?', 'Мне очень жаль. У вас есть номер заказа?'],
      ['Max', 'Yes, it\'s 4 5 8 2 1.', 'Да, 4 5 8 2 1.'],
      ['Assistant', 'Thank you. Would you like a refund or a replacement?', 'Спасибо. Вы хотите вернуть деньги или получить замену?'],
      ['Max', 'A replacement, please. How long will it take?', 'Замену, пожалуйста. Сколько это займёт?'],
      ['Assistant', 'It should arrive within three working days. A courier will pick up the broken one.', 'Она должна прийти в течение трёх рабочих дней. Курьер заберёт сломанную.'],
      ['Max', 'That\'s great, thanks for your help.', 'Отлично, спасибо за помощь.'],
    ],
    glossary: [['customer service', 'служба поддержки'], ['order', 'заказывать; заказ'], ['refund', 'возврат денег'], ['replacement', 'замена'], ['within', 'в течение'], ['courier', 'курьер']],
    questions: [
      ['Что случилось с кофемашиной?', ['Пришла сломанной', 'Не пришла', 'Пришла не того цвета', 'Пришла без инструкции']],
      ['Что выбрал Макс?', ['Замену', 'Возврат денег', 'Скидку', 'Ремонт']],
      ['Когда придёт новая кофемашина?', ['В течение трёх рабочих дней', 'Завтра', 'Через месяц', 'Через неделю']],
    ],
  },

  /* ============================== B2 ============================== */
  {
    id: 'remote', level: 'B2', kind: 'text', icon: '🏡', title: 'Удалённая работа', nl: 'Working from home',
    lines: [
      ['', 'Since the pandemic, millions of people have been working from home at least part of the week.', 'После пандемии миллионы людей работают из дома хотя бы часть недели.'],
      ['', 'Supporters claim that remote work saves time and money and improves work-life balance.', 'Сторонники утверждают, что удалённая работа экономит время и деньги и улучшает баланс работы и жизни.'],
      ['', 'Critics, on the other hand, argue that it can lead to loneliness and weaker team spirit.', 'Критики, напротив, считают, что она может привести к одиночеству и ослабить командный дух.'],
      ['', 'Many companies have therefore opted for a hybrid model, combining office days with home days.', 'Поэтому многие компании выбрали гибридную модель, совмещая дни в офисе с днями дома.'],
      ['', 'Research suggests that productivity depends less on location than on clear goals and trust.', 'Исследования показывают, что продуктивность зависит не столько от места, сколько от ясных целей и доверия.'],
      ['', 'Whatever the future holds, it is unlikely that we will ever return to the old nine-to-five routine.', 'Что бы ни ждало нас в будущем, вряд ли мы когда-нибудь вернёмся к старому графику с девяти до пяти.'],
    ],
    glossary: [['at least', 'по крайней мере'], ['claim', 'утверждать'], ['work-life balance', 'баланс работы и личной жизни'], ['opt for', 'выбирать'], ['productivity', 'продуктивность'], ['unlikely', 'маловероятный']],
    questions: [
      ['Что, по мнению критиков, плохо в удалённой работе?', ['Одиночество и слабый командный дух', 'Высокие расходы', 'Слишком много свободного времени', 'Плохой интернет']],
      ['Какую модель выбрали многие компании?', ['Гибридную', 'Полностью удалённую', 'Только офисную', 'Четырёхдневную неделю']],
      ['От чего, по исследованиям, зависит продуктивность?', ['От ясных целей и доверия', 'От места работы', 'От зарплаты', 'От длины рабочего дня']],
    ],
  },
  {
    id: 'debate', level: 'B2', kind: 'dialog', icon: '🎙️', title: 'Спор о соцсетях', nl: 'A debate on social media',
    lines: [
      ['Host', 'Tonight\'s question: should social media be banned for under-sixteens?', 'Сегодняшний вопрос: нужно ли запретить соцсети для тех, кому нет шестнадцати?'],
      ['Sarah', 'Absolutely. The evidence linking heavy use to anxiety in teenagers is hard to ignore.', 'Безусловно. Данные о связи активного использования с тревожностью у подростков сложно игнорировать.'],
      ['James', 'I see your point, but a ban would be almost impossible to enforce.', 'Я понимаю вашу мысль, но запрет почти невозможно будет соблюдать.'],
      ['Sarah', 'That\'s not a reason to do nothing. We regulate alcohol, after all.', 'Это не повод ничего не делать. В конце концов, мы же регулируем алкоголь.'],
      ['James', 'True, but social media also helps young people stay in touch and find support.', 'Верно, но соцсети ещё и помогают молодёжи поддерживать связь и находить поддержку.'],
      ['Host', 'So is there a middle ground?', 'Так есть ли компромисс?'],
      ['James', 'I\'d argue for better education and stricter rules for the platforms themselves.', 'Я бы выступил за лучшее просвещение и более строгие правила для самих платформ.'],
      ['Sarah', 'On that, at least, we agree.', 'Хотя бы в этом мы согласны.'],
    ],
    glossary: [['ban', 'запрещать'], ['evidence', 'данные, доказательства'], ['anxiety', 'тревожность'], ['enforce', 'обеспечивать соблюдение'], ['stay in touch', 'поддерживать связь'], ['middle ground', 'компромисс']],
    questions: [
      ['Какова позиция Сары?', ['Она за запрет', 'Она против любых правил', 'У неё нет мнения', 'Она за запрет для взрослых']],
      ['Какой довод приводит Джеймс против запрета?', ['Его почти невозможно соблюдать', 'Он слишком дорогой', 'Подростки не пользуются соцсетями', 'Это незаконно']],
      ['В чём они в итоге согласны?', ['В пользе просвещения и строгих правил для платформ', 'В полном запрете', 'Что ничего делать не нужно', 'Ни в чём']],
    ],
  },
  {
    id: 'email', level: 'B2', kind: 'text', icon: '✉️', title: 'Официальное письмо', nl: 'A formal email',
    lines: [
      ['', 'Dear Sir or Madam,', 'Уважаемые господа,'],
      ['', 'I am writing with reference to the job advertisement published on your website on 3 March.', 'Пишу вам по поводу вакансии, опубликованной на вашем сайте 3 марта.'],
      ['', 'I would like to apply for the position of project coordinator.', 'Я хотел бы откликнуться на должность координатора проектов.'],
      ['', 'I have over six years of experience in managing international teams.', 'У меня более шести лет опыта руководства международными командами.'],
      ['', 'Please find enclosed my CV and two letters of recommendation.', 'Прилагаю моё резюме и два рекомендательных письма.'],
      ['', 'I would be grateful for the opportunity to discuss my application in more detail.', 'Я был бы признателен за возможность подробнее обсудить мою кандидатуру.'],
      ['', 'I look forward to hearing from you.', 'С нетерпением жду вашего ответа.'],
      ['', 'Yours faithfully, Pavel Smirnov', 'С уважением, Павел Смирнов'],
    ],
    glossary: [['with reference to', 'ссылаясь на, по поводу'], ['advertisement', 'объявление'], ['apply for', 'подавать заявку на'], ['enclosed', 'приложенный'], ['grateful', 'признательный'], ['Yours faithfully', 'с уважением (если имя адресата неизвестно)']],
    questions: [
      ['Зачем Павел пишет письмо?', ['Откликается на вакансию', 'Жалуется на услугу', 'Отказывается от работы', 'Просит повышения']],
      ['Что он приложил к письму?', ['Резюме и два рекомендательных письма', 'Только резюме', 'Диплом', 'Ничего']],
      ['Почему письмо заканчивается «Yours faithfully»?', ['Имя адресата неизвестно', 'Это письмо другу', 'Так пишут только в США', 'Это ошибка']],
    ],
  },
];
