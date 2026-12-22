# Приложение NeoDeo для App Store и Google Play

Приложение — это тот же сайт, собранный отдельно (`npm run build:app`) и вложенный в оболочку Capacitor.
Внутри только бесплатные уровни A1–A2: подписки, промокодов, текстов, музыки и админ-панели в нём нет.
После каждой сборки `scripts/check-app.mjs` проверяет, что слов про подписку в файлах не осталось.

| Что | Значение |
| --- | --- |
| Имя пакета (Bundle ID) | `nl.neodeo.app` — после первой публикации изменить нельзя |
| Версия | 1.0 (номер сборки 1); каждая следующая загрузка требует больший номер |
| Android | 8.0 и новее, проект в `android/` |
| iPhone | iOS 16 и новее, проект в `ios/`; на iPad работает как приложение для iPhone |
| Картинки | папка `store/` |

## Как собрать

```bash
npm run build:app
```

```bash
npx cap sync
```

- **Android:** `cd android`, затем `./gradlew bundleRelease`. Файл: `android/app/build/outputs/bundle/release/app-release.aab`.
  Для загрузки он должен быть подписан: ключ и `android/keystore.properties` создаются один раз, в git они не попадают.
  Ключ нужно хранить в двух местах.
- **iPhone:** открыть `ios/App/App.xcodeproj` в Xcode, выбрать свою команду (Team), затем Product → Archive.

## Что нужно сделать до публикации

1. Применить `supabase/migrations/0007_moderation.sql` к рабочей базе. Без этого жалобы и блокировка не работают.
2. Выложить на сайт обновлённую страницу `https://neodeo.nl/#/privacy`: на неё ссылаются оба магазина.
3. Завести публичную почту для поддержки. Магазины показывают её всем, а Apple требует контакт в сервисах, где видны чужие имена и фото.
4. Открыть аккаунты разработчика:
   - Apple Developer Program — 99 $ в год. Нужны совершеннолетие, настоящее имя и двухфакторная защита. https://developer.apple.com/programs/enroll/
   - Google Play Console — 25 $ один раз, с 18 лет. https://support.google.com/googleplay/android-developer/answer/6112435
5. Для нового личного аккаунта Google провести закрытый тест: не меньше 12 человек 14 дней подряд. https://support.google.com/googleplay/android-developer/answer/14151465
6. Создать обычный тестовый аккаунт в NeoDeo для проверяющих и вписать его в поле для проверки в самом магазине (не в этот файл).

## Ответы на анкеты

**Какие данные собираются** (одинаково для Apple и Google; всё связано с аккаунтом, для рекламы и слежки не используется, передаётся по шифрованному соединению):
почта; имя пользователя; фото (если поставили аватарку); прогресс и результаты; текст жалоб.
Записи голоса NeoDeo не получает: речь распознаёт сам телефон (Apple или Google).
Гость может заниматься без аккаунта, тогда прогресс хранится только на телефоне.

**Удаление аккаунта:** в приложении — «Настройки» → «Данные» → «Удалить аккаунт»; ссылка для Google — `https://neodeo.nl/#/privacy`.

**Возрастной рейтинг:** насилия, азартных игр и покупок нет. Пользователи видят имена, фото и результаты друг друга, переписки нет; есть жалобы и блокировка.

**Реклама:** нет. **Шифрование (Apple):** только стандартное HTTPS, это уже указано в проекте. **Категория:** Образование.

**Комментарий для проверяющих Apple (на английском):**

> NeoDeo teaches Dutch and English to beginners (A1–A2). All content in the app is free; there are no purchases. The app works without an account; an account adds sync, friends and the leaderboard. It uses native text-to-speech, speech recognition for pronunciation exercises, and the share sheet for exporting data. Users can see each other's names and avatars: open any profile from the leaderboard to report or block a person. Reports are reviewed by the administrator, who can remove photos and ban accounts. Account deletion: Settings → Data → Delete account.

## Тексты для магазинов

### Русский

- **Название:** `NeoDeo: нидерландский с нуля`
- **Подзаголовок (Apple):** `Слова, грамматика, речь: A1–A2`
- **Краткое описание (Google):** `Нидерландский и английский с нуля: слова, грамматика, произношение. Бесплатно.`
- **Ключевые слова (Apple):** `голландский,английский,язык,учить,слова,грамматика,карточки,произношение,курс,inburgering,Нидерланды`

> NeoDeo помогает выучить нидерландский или английский с нуля до уровня A2. Объяснения — на русском, украинском или английском.
>
> • Более 500 слов по темам, с картинками и озвучкой
> • Понятная грамматика с примерами и упражнениями
> • Произношение: скажите фразу вслух, и телефон проверит
> • Умное повторение: слова возвращаются, пока не запомнятся
> • Цель дня, серия дней и достижения
> • Вызов дня, рейтинг и дуэли с друзьями
>
> Можно начать без регистрации. С аккаунтом прогресс сохраняется и на телефоне, и на сайте neodeo.nl.
>
> Без рекламы. Все уроки в приложении бесплатные.

### Українська

- **Назва:** `NeoDeo: нідерландська з нуля`
- **Підзаголовок (Apple):** `Слова, граматика, вимова A1–A2`
- **Короткий опис (Google):** `Нідерландська й англійська з нуля: слова, граматика, вимова. Безкоштовно.`
- **Ключові слова (Apple):** `голландська,англійська,мова,вчити,слова,граматика,картки,вимова,курс,inburgering,Нідерланди`

> NeoDeo допомагає вивчити нідерландську або англійську з нуля до рівня A2. Пояснення — українською, російською або англійською.
>
> • Понад 500 слів за темами, з картинками й озвученням
> • Зрозуміла граматика з прикладами та вправами
> • Вимова: скажіть фразу вголос, і телефон перевірить
> • Розумне повторення: слова повертаються, доки не запам’ятаються
> • Ціль дня, серія днів і досягнення
> • Виклик дня, рейтинг і дуелі з друзями
>
> Можна почати без реєстрації. З акаунтом прогрес зберігається і на телефоні, і на сайті neodeo.nl.
>
> Без реклами. Усі уроки в застосунку безкоштовні.

### English

В английском интерфейсе есть только курс нидерландского.

- **Name:** `NeoDeo: Learn Dutch`
- **Subtitle (Apple):** `Words, grammar, speaking A1–A2`
- **Short description (Google):** `Learn Dutch from zero: words, grammar, pronunciation and smart review. Free.`
- **Keywords (Apple):** `netherlands,language,vocabulary,flashcards,pronunciation,beginner,course,inburgering,nederlands`

> NeoDeo takes you from zero to A2 in Dutch, with clear explanations in English.
>
> • 500+ words by topic, with pictures and audio
> • Clear grammar with examples and exercises
> • Pronunciation: say a phrase out loud and your phone checks it
> • Smart review that brings words back until they stick
> • Daily goal, streaks and achievements
> • Daily challenge, leaderboard and duels with friends
>
> Start without signing up. With an account, your progress syncs between the app and neodeo.nl.
>
> No ads. Every lesson in the app is free.
