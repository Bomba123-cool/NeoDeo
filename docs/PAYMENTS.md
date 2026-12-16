# NeoDeo Plus: как подключить оплату

Подписка работает так:

1. Человек нажимает «Оформить» на странице NeoDeo Plus.
2. Функция `polar` на сервере Supabase создаёт страницу оплаты в Polar и отправляет человека туда.
3. После оплаты Polar присылает уведомление в функцию `polar-webhook`.
4. Функция проверяет подпись уведомления и записывает подписку в базу.
5. Сайт видит активную подписку и скачивает платные уроки. Без подписки сервер их не отдаёт, а в публичной сборке сайта их нет совсем.

Polar — продавец от своего имени (Merchant of Record): он принимает карты, выставляет чеки и платит НДС в ЕС. Фирма для этого не нужна. Комиссия — 5 % + 0,50 $ с платежа, плюс 1,5 % за карты не из США.

> **Важно про секреты.** Токен Polar, секрет вебхука и ключи Supabase вы вводите только сами: в панели Polar, в панели Supabase или в терминале. Не присылайте их в чат и не сохраняйте в репозитории.

---

## Шаг 1. Тренировка в песочнице Polar (без настоящих денег)

1. Зарегистрируйтесь на <https://sandbox.polar.sh> и создайте организацию NeoDeo.
2. **Products → New product**, два товара:
   - «NeoDeo Plus — месяц»: Recurring, Monthly, 4,99 EUR;
   - «NeoDeo Plus — год»: Recurring, Yearly, 39,99 EUR.

   У каждого товара скопируйте **Product ID** — это не секрет.
3. **Settings → Developers → New token** (Organization Access Token):
   - права только `checkouts:write` и `customer_sessions:write`;
   - срок действия — 1 год.

   Скопируйте токен. Он показывается один раз.
4. **Settings → Webhooks → Add endpoint**:
   - URL: `https://meltwihctnumpkrisjet.supabase.co/functions/v1/polar-webhook`;
   - Format: **Raw**;
   - события: все `subscription.*` (created, active, updated, canceled, uncanceled, revoked, past_due).

   Скопируйте **Secret** (начинается с `whsec_`).

## Шаг 2. Настройки функций в Supabase

Откройте **Supabase → Project Settings → Edge Functions → Secrets** и добавьте:

| Имя | Значение |
|---|---|
| `POLAR_ACCESS_TOKEN` | токен из шага 1.3 |
| `POLAR_WEBHOOK_SECRET` | секрет `whsec_…` из шага 1.4 |
| `POLAR_SERVER` | `sandbox` (позже `production`) |
| `POLAR_PRODUCT_MONTH` | ID товара «месяц» |
| `POLAR_PRODUCT_YEAR` | ID товара «год» |
| `SITE_URL` | адрес сайта, сейчас `https://bomba123-cool.github.io/NeoDeo/` |
| `ALLOWED_ORIGINS` | `http://localhost:5173` (для проверки на компьютере) |

## Шаг 3. База и функции (делает Claude, с вашего разрешения)

- **Миграция `0005_premium.sql`.** Добавляет таблицы подписок и промокодов и функции к ним. Тесты: `npm run test:db`.
- **Загрузка платных уроков в базу.** Команда `npm run premium:pack` создаёт `.premium/upload.sql`, этот файл выполняется в базе. Повторяйте после каждого изменения уроков B1–B2, текстов или песен.
- **Развёртывание функций.** Команда:

  ```
  npx supabase@3.5.0 functions deploy polar polar-webhook --project-ref meltwihctnumpkrisjet
  ```

## Шаг 4. Проверка в песочнице

1. На GitHub: **Settings → Secrets and variables → Actions → Variables**, добавьте `VITE_PAYMENTS_READY` = `true`. Сайт пересоберётся.
2. Оформите подписку тестовой картой `4242 4242 4242 4242` (любая будущая дата, любой CVC).
3. Через несколько секунд на странице NeoDeo Plus должно появиться «NeoDeo Plus активна», а уровни B1–B2 должны открыться.
4. «Управлять подпиской» → отмените подписку. Доступ должен сохраниться до конца периода.

## Шаг 5. Настоящие платежи

1. Создайте организацию на <https://polar.sh> (не sandbox). Пройдите проверку личности и подключите выплаты (Stripe Connect Express).
2. Повторите в ней шаги 1.2–1.4: новые товары, токен и вебхук.
3. В секретах Supabase замените все значения на новые, а `POLAR_SERVER` поставьте `production`.

## Промокоды для семьи

1. Войдите администратором и подтвердите вход кодом из приложения.
2. **Админ-панель → Промокоды NeoDeo Plus.** Подпись «Семья», срок «Навсегда», сколько человек — например, 5.
3. Отправьте код вида `NEO-ABCD-EFGH`. Его вводят на странице NeoDeo Plus после входа в аккаунт.

Отключённый код больше не принимается, но у тех, кто его уже ввёл, доступ остаётся. Ввод кода ограничен: 10 попыток в час.

---

## Переезд на Cloudflare Pages и домен neodeo.nl

Бесплатный GitHub Pages не публикует закрытые репозитории, поэтому план такой:

1. На <https://dash.cloudflare.com> добавьте сайт `neodeo.nl` (тариф Free). Cloudflare покажет два своих nameserver'а.
2. В TransIP у домена замените nameserver'ы на эти два. Записи Resend (`resend._domainkey`, `send`, `rsend`, `_dmarc`) создайте заново в DNS Cloudflare.
3. **Workers & Pages → Create → Pages → Connect to Git** → репозиторий NeoDeo:
   - Build command: `npm run build`;
   - Output: `dist`;
   - Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_EMAIL_READY`, `VITE_PAYMENTS_READY`, `NODE_VERSION` = `24`.
4. **Custom domains → neodeo.nl.**
5. После переезда обновите:
   - Supabase → Authentication → URL Configuration: Site URL и Redirect URLs → `https://neodeo.nl`;
   - секрет `SITE_URL` у функций → `https://neodeo.nl`;
   - вебхук в Polar менять не нужно: адрес Supabase тот же.
6. Только после этого сделайте репозиторий закрытым и отключите публикацию на GitHub Pages. Тесты в GitHub Actions продолжат работать.
