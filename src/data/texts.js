// Тексты и диалоги. lines: [кто (или ''), нидерландский, русский]
// questions: [вопрос, [правильный ответ, ...неверные]] — варианты перемешиваются при показе.

export const TEXTS = [
  /* ============================== A1 ============================== */
  {
    id: 'kennismaken', level: 'A1', kind: 'dialog', icon: '🤝', title: 'Знакомство', nl: 'Kennismaken',
    lines: [
      ['Pieter', 'Hallo! Ik ben Pieter. Hoe heet jij?', 'Привет! Я Питер. Как тебя зовут?'],
      ['Anna', 'Hoi, ik heet Anna.', 'Привет, меня зовут Анна.'],
      ['Pieter', 'Waar kom je vandaan, Anna?', 'Откуда ты, Анна?'],
      ['Anna', 'Ik kom uit Rusland, maar ik woon nu in Utrecht.', 'Я из России, но сейчас живу в Утрехте.'],
      ['Pieter', 'Leuk! Wat doe je in Utrecht?', 'Здорово! Чем ты занимаешься в Утрехте?'],
      ['Anna', 'Ik werk in een ziekenhuis. Ik ben verpleegkundige.', 'Я работаю в больнице. Я медсестра.'],
      ['Pieter', 'En spreek je al goed Nederlands?', 'А ты уже хорошо говоришь по-нидерландски?'],
      ['Anna', 'Een beetje. Ik leer elke dag!', 'Немного. Я занимаюсь каждый день!'],
    ],
    glossary: [['vandaan', 'откуда (waar … vandaan)'], ['leuk', 'здорово, приятно'], ['de verpleegkundige', 'медсестра'], ['elke dag', 'каждый день'], ['al', 'уже'], ['nu', 'сейчас']],
    questions: [
      ['Где живёт Анна?', ['В Утрехте', 'В России', 'В Амстердаме', 'В Роттердаме']],
      ['Кем работает Анна?', ['Медсестрой', 'Учительницей', 'Врачом', 'Продавцом']],
      ['Как часто Анна учит язык?', ['Каждый день', 'Раз в неделю', 'По выходным', 'Пока не учит']],
    ],
  },
  {
    id: 'supermarkt', level: 'A1', kind: 'dialog', icon: '🛒', title: 'В супермаркете', nl: 'In de supermarkt',
    lines: [
      ['Verkoper', 'Goedemiddag! Kan ik u helpen?', 'Добрый день! Могу я вам помочь?'],
      ['Klant', 'Ja, graag. Waar is de kaas?', 'Да, пожалуйста. Где сыр?'],
      ['Verkoper', 'De kaas ligt daar, naast de melk.', 'Сыр лежит вон там, рядом с молоком.'],
      ['Klant', 'Dank u wel. En hoeveel kost dit brood?', 'Спасибо. А сколько стоит этот хлеб?'],
      ['Verkoper', 'Dat brood kost twee euro vijftig.', 'Этот хлеб стоит два евро пятьдесят.'],
      ['Klant', 'Prima. Kan ik pinnen?', 'Отлично. Можно оплатить картой?'],
      ['Verkoper', 'Natuurlijk. Wilt u een tasje?', 'Конечно. Вам нужен пакет?'],
      ['Klant', 'Nee, dank u. Ik heb een tas.', 'Нет, спасибо. У меня есть сумка.'],
    ],
    glossary: [['naast', 'рядом с'], ['liggen', 'лежать'], ['pinnen', 'платить картой'], ['het tasje', 'пакетик'], ['de tas', 'сумка'], ['prima', 'отлично']],
    questions: [
      ['Где лежит сыр?', ['Рядом с молоком', 'Рядом с хлебом', 'У кассы', 'Среди фруктов']],
      ['Сколько стоит хлеб?', ['2,50 евро', '1,50 евро', '2,15 евро', '5 евро']],
      ['Как покупатель хочет заплатить?', ['Картой', 'Наличными', 'Купоном', 'Телефоном']],
    ],
  },
  {
    id: 'familie', level: 'A1', kind: 'text', icon: '🏠', title: 'Моя семья', nl: 'Mijn familie',
    lines: [
      ['', 'Ik heet Daan en ik ben tien jaar.', 'Меня зовут Даан, мне десять лет.'],
      ['', 'Ik woon met mijn ouders en mijn zus in Leiden.', 'Я живу с родителями и сестрой в Лейдене.'],
      ['', 'Mijn vader is kok en mijn moeder is lerares.', 'Мой папа — повар, а мама — учительница.'],
      ['', 'Mijn zus heet Lotte. Zij is zeven.', 'Мою сестру зовут Лотте. Ей семь.'],
      ['', 'We hebben ook een hond. Hij heet Max.', 'У нас ещё есть собака. Его зовут Макс.'],
      ['', 'Op zaterdag fietsen we samen naar opa en oma.', 'По субботам мы вместе едем на велосипедах к дедушке и бабушке.'],
      ['', 'Oma bakt altijd pannenkoeken. Lekker!', 'Бабушка всегда печёт блины. Вкуснотища!'],
    ],
    glossary: [['samen', 'вместе'], ['altijd', 'всегда'], ['de pannenkoek', 'блин'], ['ook', 'тоже, ещё'], ['bakken', 'печь, жарить'], ['de lerares', 'учительница']],
    questions: [
      ['Сколько лет Даану?', ['10', '7', '12', '17']],
      ['Кем работает мама Даана?', ['Учительницей', 'Поваром', 'Врачом', 'Медсестрой']],
      ['Что семья делает по субботам?', ['Едет к бабушке и дедушке', 'Ходит в кино', 'Гуляет в парке', 'Печёт блины дома']],
    ],
  },

  /* ============================== A2 ============================== */
  {
    id: 'huisarts', level: 'A2', kind: 'dialog', icon: '🩺', title: 'Запись к врачу', nl: 'Bij de huisarts',
    lines: [
      ['Assistente', 'Huisartsenpraktijk De Linde, goedemorgen.', 'Врачебная практика «Де Линде», доброе утро.'],
      ['Patiënt', 'Goedemorgen, ik wil graag een afspraak maken.', 'Доброе утро, я хотел(а) бы записаться на приём.'],
      ['Assistente', 'Wat zijn uw klachten?', 'На что жалуетесь?'],
      ['Patiënt', 'Ik heb al drie dagen koorts en keelpijn.', 'У меня уже три дня температура и болит горло.'],
      ['Assistente', 'Kunt u vanmiddag om half vier komen?', 'Можете прийти сегодня в половине четвёртого?'],
      ['Patiënt', 'Ja, dat past goed.', 'Да, мне подходит.'],
      ['Assistente', 'Wat is uw geboortedatum?', 'Ваша дата рождения?'],
      ['Patiënt', 'Twaalf maart negentienhonderdnegentig.', 'Двенадцатое марта девяностого года.'],
      ['Assistente', 'Dank u. Tot vanmiddag en beterschap!', 'Спасибо. До встречи — и выздоравливайте!'],
    ],
    glossary: [['de klacht', 'жалоба'], ['de koorts', 'температура, жар'], ['half vier', 'половина четвёртого (15:30)'], ['passen', 'подходить'], ['beterschap', 'выздоравливайте'], ['de geboortedatum', 'дата рождения'], ['vanmiddag', 'сегодня днём']],
    questions: [
      ['Сколько дней пациент болеет?', ['Три дня', 'Неделю', 'Один день', 'Две недели']],
      ['Во сколько назначен приём?', ['В 15:30', 'В 16:30', 'В 14:30', 'В 4:30']],
      ['Что значит «beterschap»?', ['Выздоравливайте', 'До свидания', 'Спасибо', 'Удачи']],
    ],
  },
  {
    id: 'werkdag', level: 'A2', kind: 'text', icon: '💼', title: 'Рабочий день Санне', nl: 'Een dag op het werk',
    lines: [
      ['', 'Sanne werkt bij een groot bedrijf in Rotterdam.', 'Санне работает в большой компании в Роттердаме.'],
      ['', 'Elke ochtend gaat ze met de trein naar kantoor.', 'Каждое утро она ездит в офис на поезде.'],
      ['', 'De reis duurt ongeveer veertig minuten, maar vandaag had de trein vertraging.', 'Дорога занимает около сорока минут, но сегодня поезд опоздал.'],
      ['', 'Daarom kwam ze te laat bij de vergadering.', 'Поэтому она опоздала на совещание.'],
      ['', 'Haar baas was niet boos: hij was zelf ook te laat!', 'Начальник не рассердился: он и сам опоздал!'],
      ['', '’s Middags eet Sanne een broodje met haar collega’s.', 'Днём Санне ест бутерброд с коллегами.'],
      ['', 'Op vrijdag werkt ze thuis. Dat vindt ze heel prettig.', 'По пятницам она работает дома. Ей это очень нравится.'],
    ],
    glossary: [['het bedrijf', 'компания'], ['duren', 'длиться'], ['daarom', 'поэтому'], ['zelf', 'сам'], ['’s middags', 'днём'], ['prettig', 'приятный'], ['het broodje', 'булочка, бутерброд']],
    questions: [
      ['Как Санне добирается до работы?', ['На поезде', 'На велосипеде', 'На машине', 'Пешком']],
      ['Почему она опоздала на совещание?', ['Поезд задержался', 'Проспала', 'Заболела', 'Забыла о совещании']],
      ['Где Санне работает по пятницам?', ['Дома', 'В офисе', 'В кафе', 'Не работает']],
    ],
  },
  {
    id: 'weekend', level: 'A2', kind: 'text', icon: '✉️', title: 'Письмо другу', nl: 'Weekend in Amsterdam',
    lines: [
      ['', 'Hoi Mark,', 'Привет, Марк!'],
      ['', 'Afgelopen weekend ben ik naar Amsterdam geweest.', 'В прошлые выходные я съездила в Амстердам.'],
      ['', 'Op zaterdag heb ik het Rijksmuseum bezocht. Het was erg druk, maar heel mooi.', 'В субботу я была в Рейксмузеуме. Народу было много, но очень красиво.'],
      ['', '’s Avonds hebben we gegeten in een klein restaurant bij de gracht.', 'Вечером мы ужинали в маленьком ресторане у канала.'],
      ['', 'Zondag hebben we een fietstocht gemaakt, maar het begon te regenen.', 'В воскресенье мы поехали кататься на велосипедах, но пошёл дождь.'],
      ['', 'We zijn helemaal nat geworden!', 'Мы промокли насквозь!'],
      ['', 'Volgend weekend wil ik naar Haarlem. Ga je mee?', 'В следующие выходные хочу в Харлем. Поедешь со мной?'],
      ['', 'Groetjes, Olga', 'Обнимаю, Ольга'],
    ],
    glossary: [['afgelopen', 'прошедший, прошлый'], ['bezoeken', 'посещать'], ['druk', 'людно, оживлённо'], ['de fietstocht', 'велопрогулка'], ['helemaal', 'совсем'], ['nat', 'мокрый'], ['groetjes', 'привет (в конце письма)']],
    questions: [
      ['Какой музей посетила Ольга?', ['Рейксмузеум', 'Музей Ван Гога', 'Дом Анны Франк', 'Стеделейк']],
      ['Что случилось в воскресенье?', ['Пошёл дождь', 'Закрылся музей', 'Сломался велосипед', 'Опоздал поезд']],
      ['Куда Ольга хочет поехать дальше?', ['В Харлем', 'В Роттердам', 'В Утрехт', 'Домой']],
    ],
  },

  /* ============================== B1 ============================== */
  {
    id: 'woning', level: 'B1', kind: 'text', icon: '🔑', title: 'Поиск жилья', nl: 'Een woning zoeken',
    lines: [
      ['', 'Wie in Nederland een huis zoekt, heeft geduld nodig.', 'Тому, кто ищет жильё в Нидерландах, нужно терпение.'],
      ['', 'Er zijn te weinig woningen, vooral in de grote steden.', 'Жилья слишком мало, особенно в больших городах.'],
      ['', 'Veel mensen huren eerst een kamer voordat ze een appartement vinden.', 'Многие сначала снимают комнату, прежде чем найти квартиру.'],
      ['', 'Voor een sociale huurwoning sta je soms jaren op een wachtlijst.', 'В очереди на социальное жильё иногда стоят годами.'],
      ['', 'Daarom kiezen sommige mensen voor een kleinere stad, waar de huren lager zijn.', 'Поэтому некоторые выбирают город поменьше, где аренда дешевле.'],
      ['', 'Let bij het huren goed op: vraag altijd om een schriftelijk contract.', 'Снимая жильё, будьте внимательны: всегда просите письменный договор.'],
      ['', 'Zonder contract kun je je vaak niet inschrijven bij de gemeente.', 'Без договора часто нельзя зарегистрироваться в муниципалитете.'],
    ],
    glossary: [['het geduld', 'терпение'], ['nodig hebben', 'нуждаться'], ['vooral', 'особенно'], ['de wachtlijst', 'очередь, лист ожидания'], ['schriftelijk', 'письменный'], ['letten op', 'обращать внимание на'], ['sommige', 'некоторые']],
    questions: [
      ['Почему трудно найти жильё?', ['Жилья слишком мало', 'Аренда запрещена', 'Нужен диплом', 'Все дома старые']],
      ['Почему некоторые переезжают в города поменьше?', ['Там дешевле аренда', 'Там больше работы', 'Там лучше погода', 'Там нет очередей']],
      ['Зачем нужен письменный договор?', ['Чтобы зарегистрироваться в муниципалитете', 'Чтобы получить скидку', 'Чтобы завести собаку', 'Чтобы платить реже']],
    ],
  },
  {
    id: 'sollicitatie', level: 'B1', kind: 'dialog', icon: '🧑‍💼', title: 'Собеседование', nl: 'Een sollicitatiegesprek',
    lines: [
      ['Manager', 'Vertel eens iets over uzelf.', 'Расскажите немного о себе.'],
      ['Kandidaat', 'Ik heb vijf jaar als boekhouder gewerkt in Sint-Petersburg.', 'Я пять лет работал бухгалтером в Санкт-Петербурге.'],
      ['Kandidaat', 'Twee jaar geleden ben ik naar Nederland verhuisd, omdat mijn partner hier werk vond.', 'Два года назад я переехал в Нидерланды, потому что мой партнёр нашёл здесь работу.'],
      ['Manager', 'Waarom wilt u bij ons werken?', 'Почему вы хотите работать у нас?'],
      ['Kandidaat', 'Uw bedrijf groeit snel en ik wil graag in een internationaal team werken.', 'Ваша компания быстро растёт, а я хотел бы работать в международной команде.'],
      ['Manager', 'Wat zijn uw sterke en zwakke punten?', 'Каковы ваши сильные и слабые стороны?'],
      ['Kandidaat', 'Ik ben nauwkeurig en werk hard, maar mijn Nederlands kan nog beter.', 'Я аккуратен и много работаю, но мой нидерландский мог бы быть и лучше.'],
      ['Manager', 'Eerlijk antwoord! We laten het u volgende week weten.', 'Честный ответ! Мы сообщим вам на следующей неделе.'],
    ],
    glossary: [['de boekhouder', 'бухгалтер'], ['verhuizen', 'переезжать'], ['groeien', 'расти'], ['nauwkeurig', 'точный, аккуратный'], ['laten weten', 'сообщить'], ['geleden', 'назад (о времени)'], ['zwak', 'слабый']],
    questions: [
      ['Кем работал кандидат?', ['Бухгалтером', 'Учителем', 'Программистом', 'Менеджером']],
      ['Почему он переехал в Нидерланды?', ['Партнёр нашёл там работу', 'Чтобы учиться', 'Из-за климата', 'Ради отпуска']],
      ['Какую слабую сторону он назвал?', ['Нидерландский язык', 'Опоздания', 'Неаккуратность', 'Плохую память']],
    ],
  },
  {
    id: 'fietsen', level: 'B1', kind: 'text', icon: '🚲', title: 'Страна велосипедов', nl: 'Fietsen in Nederland',
    lines: [
      ['', 'Nederland heeft meer fietsen dan inwoners: ongeveer 23 miljoen.', 'В Нидерландах велосипедов больше, чем жителей: около 23 миллионов.'],
      ['', 'Dat komt doordat het land vlak is en de afstanden klein zijn.', 'Это потому, что страна плоская, а расстояния небольшие.'],
      ['', 'Bovendien zijn er overal brede fietspaden.', 'Кроме того, повсюду есть широкие велодорожки.'],
      ['', 'Kinderen leren al jong fietsen en gaan vaak alleen naar school.', 'Дети рано учатся ездить на велосипеде и часто сами ездят в школу.'],
      ['', 'Toch is fietsen niet altijd makkelijk: het waait vaak hard.', 'И всё же ездить не всегда легко: часто дует сильный ветер.'],
      ['', 'Een bekende grap is dat je in Nederland altijd tegenwind hebt.', 'Есть известная шутка: в Нидерландах ветер всегда встречный.'],
      ['', 'Steeds meer mensen kopen daarom een elektrische fiets.', 'Поэтому всё больше людей покупают электровелосипеды.'],
    ],
    glossary: [['doordat', 'из-за того что'], ['vlak', 'плоский'], ['de afstand', 'расстояние'], ['bovendien', 'кроме того'], ['de tegenwind', 'встречный ветер'], ['steeds meer', 'всё больше'], ['het fietspad', 'велодорожка']],
    questions: [
      ['Сколько велосипедов в Нидерландах?', ['Около 23 миллионов', 'Около 10 миллионов', 'Около 2 миллионов', 'Около 50 миллионов']],
      ['Почему там удобно ездить на велосипеде?', ['Страна плоская, расстояния небольшие', 'Там нет машин', 'Там всегда тепло', 'Велосипеды бесплатные']],
      ['Почему люди покупают электровелосипеды?', ['Из-за сильного ветра', 'Они дешевле обычных', 'Обычные запрещены', 'Ради моды']],
    ],
  },

  /* ============================== B2 ============================== */
  {
    id: 'water', level: 'B2', kind: 'text', icon: '🌊', title: 'Жизнь с водой', nl: 'Leven met water',
    lines: [
      ['', 'Ongeveer een kwart van Nederland ligt onder de zeespiegel.', 'Около четверти территории Нидерландов лежит ниже уровня моря.'],
      ['', 'Zonder dijken, duinen en gemalen zou een groot deel van het land regelmatig overstromen.', 'Без дамб, дюн и насосных станций большая часть страны регулярно затоплялась бы.'],
      ['', 'Na de watersnoodramp van 1953, waarbij ruim achttienhonderd mensen omkwamen, werden de Deltawerken gebouwd.', 'После наводнения 1953 года, в котором погибли более тысячи восьмисот человек, были построены Дельта-сооружения.'],
      ['', 'Tegenwoordig staat het land voor een nieuwe uitdaging: door de klimaatverandering stijgt de zeespiegel.', 'Сегодня страна стоит перед новым вызовом: из-за изменения климата уровень моря поднимается.'],
      ['', 'In plaats van alleen hogere dijken te bouwen, geeft men rivieren nu ook meer ruimte.', 'Вместо того чтобы только строить более высокие дамбы, рекам теперь дают больше пространства.'],
      ['', 'Zo kan het water bij hevige regen veilig worden opgevangen.', 'Так при сильных дождях воду можно безопасно отвести.'],
      ['', 'Experts benadrukken dat waterbeheer een kwestie van eeuwen is, niet van jaren.', 'Эксперты подчёркивают, что управление водой — дело веков, а не лет.'],
    ],
    glossary: [['het gemaal', 'насосная станция'], ['de watersnoodramp', 'катастрофическое наводнение'], ['omkomen', 'погибать'], ['tegenwoordig', 'в наше время'], ['de ruimte', 'пространство'], ['opvangen', 'принимать, улавливать'], ['het waterbeheer', 'управление водными ресурсами'], ['hevig', 'сильный']],
    questions: [
      ['Какая часть страны лежит ниже уровня моря?', ['Около четверти', 'Около половины', 'Почти вся', 'Около десятой части']],
      ['Что построили после 1953 года?', ['Дельта-сооружения', 'Новые аэропорты', 'Велодорожки', 'Плавучие города']],
      ['Какой новый подход описан в тексте?', ['Давать рекам больше пространства', 'Переселять людей в горы', 'Осушать море', 'Запретить строительство']],
    ],
  },
  {
    id: 'thuiswerken', level: 'B2', kind: 'dialog', icon: '🏡', title: 'Спор об удалёнке', nl: 'Discussie: thuiswerken',
    lines: [
      ['Eva', 'Sinds de pandemie werk ik drie dagen per week thuis, en ik zou nooit meer terug willen.', 'После пандемии я работаю из дома три дня в неделю и ни за что не хотела бы возвращаться.'],
      ['Joris', 'Echt? Ik mis juist het contact met mijn collega’s.', 'Правда? А мне как раз не хватает общения с коллегами.'],
      ['Eva', 'Dat begrijp ik, maar ik bespaar elke dag twee uur reistijd.', 'Понимаю, но я каждый день экономлю два часа на дорогу.'],
      ['Joris', 'Dat is een groot voordeel, maar thuis loop ik het risico dat werk en privé door elkaar gaan lopen.', 'Это большой плюс, но дома я рискую, что работа и личная жизнь перемешаются.'],
      ['Eva', 'Daar heb je gelijk in. Ik zet mijn laptop om zes uur bewust uit.', 'Тут ты прав. Я сознательно выключаю ноутбук в шесть.'],
      ['Joris', 'Misschien is een combinatie het beste: een paar dagen thuis, een paar dagen op kantoor.', 'Может, лучше всего совмещать: пару дней дома, пару дней в офисе.'],
      ['Eva', 'Daar ben ik het helemaal mee eens.', 'С этим я полностью согласна.'],
    ],
    glossary: [['missen', 'скучать, не хватать'], ['juist', 'как раз'], ['besparen', 'экономить'], ['door elkaar lopen', 'перемешиваться'], ['bewust', 'сознательно'], ['het eens zijn met', 'соглашаться с'], ['het voordeel', 'преимущество']],
    questions: [
      ['Сколько дней в неделю Ева работает дома?', ['Три', 'Два', 'Пять', 'Один']],
      ['Чего не хватает Йорису?', ['Общения с коллегами', 'Тишины', 'Хорошего интернета', 'Свободного времени']],
      ['К какому выводу они приходят?', ['Лучше совмещать дом и офис', 'Работать только из дома', 'Работать только в офисе', 'Сократить рабочую неделю']],
    ],
  },
  {
    id: 'klachtbrief', level: 'B2', kind: 'text', icon: '📨', title: 'Официальная жалоба', nl: 'Een formele klachtbrief',
    lines: [
      ['', 'Geachte heer, mevrouw,', 'Уважаемые господа!'],
      ['', 'Op 3 maart heb ik via uw website een wasmachine besteld, die op 10 maart zou worden geleverd.', '3 марта я заказала на вашем сайте стиральную машину, которую должны были доставить 10 марта.'],
      ['', 'Tot mijn grote teleurstelling is de machine tot op heden niet bezorgd.', 'К моему большому разочарованию, машина до сих пор не доставлена.'],
      ['', 'Ik heb uw klantenservice inmiddels drie keer gebeld, maar niemand kon mij vertellen wanneer de levering zal plaatsvinden.', 'Я уже трижды звонила в вашу службу поддержки, но никто не смог сказать, когда будет доставка.'],
      ['', 'Ik verzoek u daarom de wasmachine uiterlijk 25 maart te leveren.', 'Поэтому прошу вас доставить стиральную машину не позднее 25 марта.'],
      ['', 'Indien dat niet mogelijk is, wil ik de koop ontbinden en het betaalde bedrag terugkrijgen.', 'Если это невозможно, я хочу расторгнуть покупку и вернуть уплаченную сумму.'],
      ['', 'In afwachting van uw reactie,', 'В ожидании вашего ответа,'],
      ['', 'Met vriendelijke groet, Irina Smirnova', 'С уважением, Ирина Смирнова'],
    ],
    glossary: [['leveren', 'доставлять, поставлять'], ['bezorgen', 'доставлять'], ['tot op heden', 'до сих пор'], ['inmiddels', 'уже, к этому времени'], ['uiterlijk', 'не позднее'], ['indien', 'если (офиц.)'], ['ontbinden', 'расторгать'], ['in afwachting van', 'в ожидании']],
    questions: [
      ['Что заказала Ирина?', ['Стиральную машину', 'Холодильник', 'Ноутбук', 'Диван']],
      ['Сколько раз она звонила в поддержку?', ['Три раза', 'Один раз', 'Пять раз', 'Ни разу']],
      ['Чего она хочет, если доставка невозможна?', ['Вернуть деньги', 'Скидку', 'Другую модель', 'Подарок']],
    ],
  },
];
