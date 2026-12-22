// Служебные страницы: отписка, политика конфиденциальности, 404
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { MailX, Compass, Trash2, LogIn } from 'lucide-react';
import { backend, accountsEnabled } from '../lib/backend.js';
import { PageHeader, Empty, Spinner } from '../components/ui.jsx';
import { t } from '../i18n/index.js';
import { IS_APP } from '../lib/app.js';
import { useAuth } from '../lib/auth.jsx';
import { toast } from '../lib/toast.js';
import { DeleteModal } from './Settings.jsx';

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
            <h1>{state === 'ok' ? t('Вы отписались') : t('Ссылка недействительна')}</h1>
            <p className="muted">{state === 'ok'
              ? t('Мы больше не будем присылать напоминания. Включить их снова можно в настройках.')
              : t('Возможно, ссылка устарела. Отключить напоминания можно в настройках аккаунта.')}</p>
            <Link to="/settings#reminders" className="btn btn-secondary">{t('Открыть настройки')}</Link>
          </>
        )}
      </div>
    </div>
  );
}

export function Privacy() {
  return (
    <article className="prose">
      <PageHeader back="/" title={t('Политика конфиденциальности')} subtitle={t('Коротко и по делу: какие данные мы храним и зачем.')} />
      <section className="card">
        <h2>{t('Что мы храним')}</h2>
        <ul>
          <li>{t('{b} — прогресс и настройки хранятся только в вашем браузере (localStorage) и никуда не отправляются.', { b: <b>{t('Без аккаунта')}</b> })}</li>
          <li>{t('{b} — адрес почты, имя пользователя, хеш пароля (сам пароль мы не видим), учебный прогресс, настройки, цели и расписание напоминаний.', { b: <b>{t('С аккаунтом')}</b> })}</li>
          <li>{t('В публичном рейтинге видны только имя пользователя, уровень, серия дней и опыт. Почта не показывается никому.')}</li>
        </ul>
        <h2>{t('Зачем')}</h2>
        <ul>
          <li>{t('Чтобы синхронизировать прогресс между устройствами и вести рейтинг.')}</li>
          <li>{t('Чтобы отправлять напоминания о занятиях — только если вы их включили. Отписаться можно по ссылке в любом письме или в настройках.')}</li>
        </ul>
        <h2>{t('Кому передаются данные')}</h2>
        <p>{t('Данные хранятся у провайдера базы данных Supabase (серверы в ЕС), письма отправляются через почтовый сервис. Мы не продаём данные и не используем рекламные трекеры и сторонние счётчики.')}</p>
        {!IS_APP && <><h2>{t('Подписка NeoDeo Plus')}</h2>
        <p>{t('Оплату подписки принимает сервис Polar (polar.sh): он продаёт подписку от своего имени, выставляет чеки и рассчитывает налоги. Данные карты вводятся на странице Polar — NeoDeo их не видит и не хранит. Polar получает адрес почты вашего аккаунта и его внутренний номер, чтобы привязать оплату к аккаунту. Мы храним только состояние подписки: активна ли она и до какого числа. Отменить подписку можно в любой момент на странице NeoDeo Plus.')}</p></>}
        <h2>{t('Распознавание речи и озвучка')}</h2>
        <p>{t('Озвучка и распознавание речи работают средствами вашего браузера. Запись голоса в упражнении «Речь» не покидает ваше устройство. Некоторые браузеры (например, Chrome) для распознавания отправляют звук на свои серверы — это решает браузер, а не NeoDeo.')}</p>
        <h2>{t('Приложение для телефона')}</h2>
        <p>{t('Приложение NeoDeo работает по тем же правилам, что и сайт. Говорит и распознаёт речь сам телефон: для распознавания iPhone может отправлять звук в Apple, а Android — в Google. Микрофон включается, только когда вы нажимаете на кнопку записи, а камера и фото — только когда вы ставите аватарку. Мы не получаем записи голоса, не следим за вами в других приложениях и не показываем рекламу.')}</p>
        <h2>{t('Жалобы и блокировка')}</h2>
        <p>{t('Если вы пожаловались на другого ученика, мы храним вашу жалобу и видим, кто её отправил, — это нужно, чтобы её разобрать. Тот, на кого вы пожаловались или кого заблокировали, об этом не узнаёт.')}</p>
        <h2>{t('Ваши права')}</h2>
        <p>{t('В настройках можно скачать все свои данные, изменить их или навсегда удалить аккаунт вместе со всем прогрессом.')}</p>
        <h2>{t('Как удалить аккаунт')}</h2>
        <p>{t('Войдите в аккаунт на сайте или в приложении, откройте «Настройки» → «Данные» → «Удалить аккаунт» и подтвердите. Сразу удаляются почта, имя, фото, прогресс, результаты, друзья и жалобы на вас.')}</p>
        <p><Link to="/delete-account" className="btn btn-secondary"><Trash2 size={16} /> {t('Удалить аккаунт')}</Link></p>
      </section>
    </article>
  );
}

// Отдельная страница удаления: на неё ведёт ссылка из Google Play, приложение для этого не нужно
export function DeleteAccount() {
  const { user, profile, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <article className="prose">
      <PageHeader back="/" title={t('Удаление аккаунта NeoDeo')} subtitle={t('Аккаунт общий для сайта neodeo.nl и приложения NeoDeo. Удалить его можно прямо здесь, приложение для этого не нужно.')} />
      <section className="card">
        <h2>{t('Что удалится')}</h2>
        <p>{t('Сразу и навсегда: почта, имя, фото, прогресс, результаты, друзья и жалобы на вас. Восстановить их нельзя.')}</p>
        {!IS_APP && <p>{t('Если у вас есть подписка NeoDeo Plus, сначала отмените её: удаление аккаунта не останавливает списания.')}</p>}
        <h2>{t('Как удалить')}</h2>
        {user ? (
          <>
            <p>{t('Вы вошли как {name}.', { name: <b>{profile?.username || user.email}</b> })}</p>
            <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}><Trash2 size={16} /> {t('Удалить аккаунт')}</button>
          </>
        ) : (
          <>
            <p>{t('Войдите в аккаунт, который хотите удалить, — вы вернётесь на эту страницу. Если забыли пароль, его можно сбросить по почте.')}</p>
            <Link to="/auth?mode=login&next=/delete-account" className="btn btn-primary"><LogIn size={16} /> {t('Войти')}</Link>
          </>
        )}
      </section>
      <DeleteModal open={open} onClose={() => setOpen(false)} onConfirm={async () => { await deleteAccount(); toast(t('Аккаунт удалён')); navigate('/'); }} />
    </article>
  );
}

export function NotFound() {
  return (
    <Empty page icon={<Compass size={36} />} title={t('Страница не найдена')} text={t('Похоже, такой страницы нет.')}>
      <Link to="/" className="btn btn-primary">{t('На главную')}</Link>
    </Empty>
  );
}
