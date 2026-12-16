// Служебные страницы: отписка, политика конфиденциальности, 404
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { MailX, Compass } from 'lucide-react';
import { backend, accountsEnabled } from '../lib/backend.js';
import { PageHeader, Empty, Spinner } from '../components/ui.jsx';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function Unsubscribe() {
  const [params] = useSearchParams();
  const token = params.get('t') || '';
  const [state, setState] = useState(UUID_RE.test(token) && accountsEnabled ? 'loading' : 'bad');
  useEffect(() => {
    if (state !== 'loading') return;
    backend.unsubscribe(token).then((ok) => setState(ok ? 'ok' : 'bad')).catch(() => setState('bad'));
  }, [state, token]);
  return (
    <div className="auth-page">
      <div className="card auth-card center">
        {state === 'loading' ? <Spinner /> : (
          <>
            <div className="big-icon"><MailX size={36} /></div>
            <h1>{state === 'ok' ? 'Вы отписались' : 'Ссылка недействительна'}</h1>
            <p className="muted">{state === 'ok'
              ? 'Мы больше не будем присылать напоминания. Включить их снова можно в настройках.'
              : 'Возможно, ссылка устарела. Отключить напоминания можно в настройках аккаунта.'}</p>
            <Link to="/settings#reminders" className="btn btn-secondary">Открыть настройки</Link>
          </>
        )}
      </div>
    </div>
  );
}

export function Privacy() {
  return (
    <article className="prose">
      <PageHeader back="/" title="Политика конфиденциальности" subtitle="Коротко и по делу: какие данные мы храним и зачем." />
      <section className="card">
        <h2>Что мы храним</h2>
        <ul>
          <li><b>Без аккаунта</b> — прогресс и настройки хранятся только в вашем браузере (localStorage) и никуда не отправляются.</li>
          <li><b>С аккаунтом</b> — адрес почты, имя пользователя, хеш пароля (сам пароль мы не видим), учебный прогресс, настройки, цели и расписание напоминаний.</li>
          <li>В публичном рейтинге видны только имя пользователя, уровень, серия дней и опыт. Почта не показывается никому.</li>
        </ul>
        <h2>Зачем</h2>
        <ul>
          <li>Чтобы синхронизировать прогресс между устройствами и вести рейтинг.</li>
          <li>Чтобы отправлять напоминания о занятиях — только если вы их включили. Отписаться можно по ссылке в любом письме или в настройках.</li>
        </ul>
        <h2>Кому передаются данные</h2>
        <p>Данные хранятся у провайдера базы данных Supabase (серверы в ЕС), письма отправляются через почтовый сервис. Мы не продаём данные и не используем рекламные трекеры и сторонние счётчики.</p>
        <h2>Подписка NeoDeo Plus</h2>
        <p>Оплату подписки принимает сервис Polar (polar.sh): он продаёт подписку от своего имени, выставляет чеки и рассчитывает налоги. Данные карты вводятся на странице Polar — NeoDeo их не видит и не хранит. Polar получает адрес почты вашего аккаунта и его внутренний номер, чтобы привязать оплату к аккаунту. Мы храним только состояние подписки: активна ли она и до какого числа. Отменить подписку можно в любой момент на странице NeoDeo Plus.</p>
        <h2>Распознавание речи и озвучка</h2>
        <p>Озвучка и распознавание речи работают средствами вашего браузера. Запись голоса в упражнении «Речь» не покидает ваше устройство. Некоторые браузеры (например, Chrome) для распознавания отправляют звук на свои серверы — это решает браузер, а не NeoDeo.</p>
        <h2>Ваши права</h2>
        <p>В настройках можно скачать все свои данные, изменить их или навсегда удалить аккаунт вместе со всем прогрессом.</p>
      </section>
    </article>
  );
}

export function NotFound() {
  return (
    <Empty icon={<Compass size={36} />} title="Страница не найдена" text="Похоже, такой страницы нет.">
      <Link to="/" className="btn btn-primary">На главную</Link>
    </Empty>
  );
}
