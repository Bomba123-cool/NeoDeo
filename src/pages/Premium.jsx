// NeoDeo Plus: что даёт подписка, оплата через Polar, промокоды и управление подпиской
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { motion } from 'motion/react';
import { Crown, Check, Gift, CreditCard, LogIn, UserPlus, Loader2, ShieldCheck } from 'lucide-react';
import { PageHeader, Empty, Spinner } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { backend, accountsEnabled, paymentsReady, humanError } from '../lib/backend.js';
import { usePremium, refreshPremium, applyPremiumInfo } from '../lib/premium.js';
import { CATALOG } from '../data/index.js';
import { COURSE } from '../data/course.js';
import { toast } from '../lib/toast.js';
import { cx, pl } from '../lib/utils.js';
import { PLUS_NAME } from '../components/Plus.jsx';
import { t, UI_LANG, fmtDate as fmtDay } from '../i18n/index.js';

// Цены должны совпадать с товарами в Polar (см. docs/PAYMENTS.md)
// Сумма в евро в формате языка интерфейса: «4,99 €» / «€4.99»
const eur = (n) => n.toLocaleString(UI_LANG.locale, { style: 'currency', currency: 'EUR', currencyDisplay: 'narrowSymbol' });
const PLANS = [
  { id: 'month', title: t('Месяц'), price: eur(4.99), per: t('в месяц'), note: t('Можно отменить в любой момент') },
  { id: 'year', title: t('Год'), price: eur(39.99), per: t('в год'), note: t('Выгоднее на треть: {price} в месяц', { price: eur(3.33) }), best: true },
];

// «15 декабря 2027» — без «г.» (в украинском «р.»), чтобы после даты можно было ставить точку
const fmtDate = (ts) => fmtDay(ts, { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\s*[гр]\.$/, ''); // i18n-ignore

export default function Premium() {
  const { user, ready } = useAuth();
  const p = usePremium();
  const [params, setParams] = useSearchParams();
  const paid = params.get('paid') === '1';
  const info = p.info;
  const active = !!info?.active;

  if (!accountsEnabled) return <Empty icon={<Crown size={34} />} title={PLUS_NAME} text={t('Подписка появится, когда сайт подключится к серверу.')} />;
  if (!ready) return <Spinner />;

  return (
    <div className="premium">
      <PageHeader eyebrow={<><Crown size={14} /> {t('Подписка')}</>} title={PLUS_NAME} subtitle={COURSE.music ? t('Весь курс целиком: уровни B1–B2, тексты, диалоги и песни.') : t('Весь курс целиком: уровни B1–B2, тексты, диалоги.')} />
      {paid && active && <ClearPaid onDone={() => setParams({}, { replace: true })} />}
      {paid && !active && user && <PaymentWait user={user} onTimeout={() => setParams({}, { replace: true })} />}
      {active ? <Status info={info} /> : null}
      {!active && (user ? <Buy /> : <SignInFirst />)}
      {user && !active && <Promo user={user} />}
      <Features />
      <p className="muted small premium-legal">
        <ShieldCheck size={14} /> {t('Оплату принимает Polar — он же выставляет чек и рассчитывает налоги. NeoDeo не видит и не хранит данные карты.')}{' '}
        {t('Подписка продлевается автоматически; отменить её можно в любой момент — доступ сохранится до конца оплаченного периода.')}{' '}
        {t('Подробнее — в {link}.', { link: <Link to="/privacy" className="link">{t('политике конфиденциальности')}</Link> })}
      </p>
    </div>
  );
}

// Оплата подтвердилась — убираем ?paid=1 из адреса и благодарим
function ClearPaid({ onDone }) {
  const done = useRef(onDone);
  useEffect(() => { toast(t('Спасибо! NeoDeo Plus активна'), { kind: 'success' }); done.current(); }, []);
  return null;
}

// После оплаты: ждём уведомление от Polar (обычно несколько секунд)
function PaymentWait({ user, onTimeout }) {
  const [slow, setSlow] = useState(false);
  const done = useRef(onTimeout);
  done.current = onTimeout;
  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      refreshPremium(user, { force: true });
      if (n === 10) setSlow(true);
      if (n >= 40) { clearInterval(t); done.current(); }
    }, 3000);
    refreshPremium(user, { force: true });
    return () => clearInterval(t);
  }, [user]);
  return (
    <div className="card plus-wait">
      <Loader2 size={22} className="spin" />
      <div>
        <b>{t('Спасибо! Подтверждаем оплату…')}</b>
        <p className="muted small">{slow ? t('Это занимает дольше обычного. Можно закрыть страницу — доступ откроется сам, как только платёж подтвердится.') : t('Обычно это занимает несколько секунд.')}</p>
      </div>
    </div>
  );
}

function Status({ info }) {
  const [busy, setBusy] = useState(false);
  const sub = info.subscription;
  const viaSub = info.source === 'subscription' && sub;
  const manage = async () => {
    setBusy(true);
    try { location.href = await backend.payment('portal'); setTimeout(() => setBusy(false), 6000); } catch (e) { toast(humanError(e), { kind: 'error' }); setBusy(false); }
  };
  let text;
  if (info.forever) text = t('Доступ открыт навсегда по промокоду.');
  else if (viaSub && sub.cancel_at_period_end) text = t('Подписка отменена. Доступ сохранится до {date}.', { date: fmtDate(sub.current_period_end) });
  else if (viaSub) text = sub.interval === 'year' ? t('Подписка на год, следующее списание — {date}.', { date: fmtDate(sub.current_period_end) }) : t('Подписка на месяц, следующее списание — {date}.', { date: fmtDate(sub.current_period_end) });
  else text = t('Доступ по промокоду до {date}.', { date: fmtDate(info.until) });
  return (
    <motion.div className="card plus-status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <span className="plus-banner-icon"><Check size={22} /></span>
      <div className="grow">
        <b>{t('{name} активна', { name: PLUS_NAME })}</b>
        <p className="muted small">{text}</p>
      </div>
      {sub && <button type="button" className="btn btn-secondary" disabled={busy} onClick={manage}><CreditCard size={16} /> {busy ? t('Открываем…') : t('Управлять подпиской')}</button>}
    </motion.div>
  );
}

function Features() {
  const by = (l) => CATALOG.topics.filter((t) => t.level === l);
  const words = (l) => by(l).reduce((n, t) => n + t.count, 0);
  const levelText = (l) => t('{topics}, {words}, {lessons} грамматики и {sentences}', { topics: pl(by(l).length, 'тема', 'темы', 'тем'), words: pl(words(l), 'слово', 'слова', 'слов'), lessons: pl(CATALOG.grammar.filter((g) => g.level === l).length, 'урок', 'урока', 'уроков'), sentences: pl(CATALOG.sentences[l] || 0, 'предложение', 'предложения', 'предложений') });
  const items = [
    { icon: '📗', title: t('Уровень B1'), text: levelText('B1') },
    { icon: '📘', title: t('Уровень B2'), text: levelText('B2') },
    { icon: '📖', title: t('Тексты и диалоги'), text: t('{texts} всех уровней с переводом каждого слова и вопросами', { texts: pl(CATALOG.texts.length, 'текст', 'текста', 'текстов') }) },
    ...(CATALOG.songs.length ? [{ icon: '🎵', title: t('Музыка'), text: t('{songs} с разбором слов и упражнениями', { songs: pl(CATALOG.songs.length, 'песня', 'песни', 'песен') }) }] : []),
    { icon: '⚔️', title: t('Дуэли B1–B2'), text: t('Вызывайте друзей на задания продвинутых уровней') },
  ];
  return (
    <section className="plus-features">
      {items.map((f) => (
        <div key={f.title} className="plus-feature">
          <span className="plus-feature-icon">{f.icon}</span>
          <span><b>{f.title}</b><span className="muted small block">{f.text}</span></span>
        </div>
      ))}
      <p className="muted small plus-free">{t('Бесплатно навсегда: уровни A1–A2, повторение слов, тест на уровень, друзья и «Вызов дня».')}</p>
    </section>
  );
}

function SignInFirst() {
  return (
    <div className="card plus-signin">
      <b>{t('Чтобы оформить подписку или ввести промокод, войдите в аккаунт')}</b>
      <p className="muted small">{t('Подписка привязывается к аккаунту и работает на всех ваших устройствах.')}</p>
      <div className="row gap-s wrap">
        <Link to="/auth?mode=login&next=/premium" className="btn btn-primary"><LogIn size={16} /> {t('Войти')}</Link>
        <Link to="/auth?mode=register&next=/premium" className="btn btn-secondary"><UserPlus size={16} /> {t('Создать аккаунт')}</Link>
      </div>
    </div>
  );
}

function Buy() {
  const [plan, setPlan] = useState('year');
  const [busy, setBusy] = useState(false);
  if (!paymentsReady) {
    return <div className="card plus-soon"><b>{t('Оплата появится совсем скоро')}</b><p className="muted small">{t('Если у вас есть промокод, введите его ниже.')}</p></div>;
  }
  const buy = async () => {
    setBusy(true);
    // Кнопка снова активна, если человек вернулся кнопкой «Назад» со страницы оплаты
    try { location.href = await backend.payment('checkout', plan); setTimeout(() => setBusy(false), 6000); } catch (e) { toast(humanError(e), { kind: 'error' }); setBusy(false); }
  };
  const chosen = PLANS.find((x) => x.id === plan);
  return (
    <section className="plus-buy">
      <div className="plus-plans" role="radiogroup" aria-label={t('Срок подписки')}>
        {PLANS.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={plan === x.id} className={cx('plus-plan', plan === x.id && 'on')} onClick={() => setPlan(x.id)}>
            {x.best && <span className="plus-plan-best">{t('Выгоднее')}</span>}
            <span className="plus-plan-title">{x.title}</span>
            <span className="plus-plan-price">{x.price} <small>{x.per}</small></span>
            <span className="muted small">{x.note}</span>
          </button>
        ))}
      </div>
      <button type="button" className="btn btn-primary btn-lg plus-cta" disabled={busy} onClick={buy}>
        <Crown size={18} /> {busy ? t('Открываем оплату…') : t('Оформить за {price} {per}', { price: chosen.price, per: chosen.per })}
      </button>
    </section>
  );
}

function Promo({ user }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const input = useRef(null);
  const submit = async (e) => {
    e.preventDefault();
    const c = code.trim();
    if (c.replace(/[^a-z0-9]/gi, '').length < 6) { setErr(t('Введите промокод целиком, например NEO-ABCD-EFGH.')); input.current?.focus(); return; }
    // Коды скидок Polar сюда не подходят — их вводят на странице оплаты
    if (!/^NEO/i.test(c.replace(/[^a-z0-9]/gi, ''))) { setErr(t('Здесь вводятся только коды NeoDeo вида NEO-XXXX-XXXX. Код скидки на оплату введите на странице оплаты после кнопки «Оформить».')); input.current?.focus(); return; }
    setBusy(true); setErr('');
    try {
      const info = await backend.redeemPromo(c);
      toast(info.forever ? t('Промокод активирован — доступ открыт навсегда!') : t('Промокод активирован!'), { kind: 'success' });
      setCode('');
      await applyPremiumInfo(info, user);
    } catch (x) { setErr(humanError(x)); } finally { setBusy(false); }
  };
  return (
    <form className="card plus-promo" onSubmit={submit}>
      <b className="row gap-s"><Gift size={18} className="c-accent" /> {t('Есть промокод NeoDeo?')}</b>
      <div className="row gap-s">
        <input ref={input} className={cx('input grow', err && 'invalid')} value={code} onChange={(e) => setCode(e.target.value)} placeholder="NEO-XXXX-XXXX"
          autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={20} aria-label={t('Промокод')} />
        <button type="submit" className="btn btn-secondary" disabled={busy}>{busy ? '…' : t('Активировать')}</button>
      </div>
      {err && <span className="field-err">{err}</span>}
    </form>
  );
}
