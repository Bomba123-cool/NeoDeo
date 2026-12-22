// Вход, регистрация, восстановление и смена пароля
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, EyeOff, MailCheck, Loader2, Check, X } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { backend, accountsEnabled, humanError } from '../lib/backend.js';
import { getState } from '../lib/store.js';
import { checkEmail, checkUsername, passwordScore } from '../lib/validate.js';
import { PasswordMeter } from './Settings.jsx';
import { toast } from '../lib/toast.js';
import { cx, debounce } from '../lib/utils.js';
import { t } from '../i18n/index.js';
import { IS_APP, SITE } from '../lib/app.js';
import { useMfaGate } from '../components/MfaGate.jsx';

function PasswordInput({ value, onChange, autoComplete, label = t('Пароль'), invalid, name }) {
  const [show, setShow] = useState(false);
  return (
    <label className="field"><span>{label}</span>
      <div className="input-wrap">
        <input className={cx('input', invalid && 'invalid')} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} name={name}
          autoComplete={autoComplete} minLength={8} maxLength={72} required />
        <button type="button" className="input-eye" onClick={() => setShow((s) => !s)} aria-label={show ? t('Скрыть пароль') : t('Показать пароль')}>
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </label>
  );
}

function CheckEmail({ email }) {
  const [wait, setWait] = useState(60);
  useEffect(() => { const t = setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000); return () => clearInterval(t); }, []);
  return (
    <div className="center">
      <div className="big-icon ok"><MailCheck size={38} /></div>
      <h2>{t('Проверьте почту')}</h2>
      <p className="muted">{t('Мы отправили письмо на {email}. Откройте ссылку из письма в этом же браузере, чтобы подтвердить аккаунт.', { email: <b>{email}</b> })}</p>
      <p className="small muted">{t('Письма нет? Проверьте папку «Спам».')}</p>
      <button type="button" className="btn btn-secondary" disabled={wait > 0}
        onClick={async () => { try { await backend.resendConfirmation(email); toast(t('Письмо отправлено ещё раз')); setWait(60); } catch (e) { toast(humanError(e), { kind: 'error' }); } }}>
        {wait > 0 ? t('Отправить ещё раз через {sec} с', { sec: wait }) : t('Отправить ещё раз')}
      </button>
    </div>
  );
}

export function RegisterForm({ onDone, compact }) {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [pw, setPw] = useState('');
  const [agree, setAgree] = useState(false);
  const [hp, setHp] = useState(''); // ловушка для ботов
  const [busy, setBusy] = useState(false);
  const [avail, setAvail] = useState(null); // null | 'checking' | true | false
  const [touched, setTouched] = useState({});
  const [sent, setSent] = useState(null);
  const check = useRef(debounce(async (name) => {
    try { setAvail(await backend.usernameAvailable(name)); } catch { setAvail(null); }
  }, 450)).current;
  useEffect(() => {
    if (!username || checkUsername(username)) { setAvail(null); return; }
    setAvail('checking');
    check(username.trim());
  }, [username, check]);

  const eErr = checkEmail(email);
  const uErr = checkUsername(username);
  const sc = passwordScore(pw);
  const valid = !eErr && !uErr && sc.ok && agree && avail !== false;

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ email: 1, username: 1, pw: 1 });
    if (!valid || busy) return;
    if (hp) return;
    setBusy(true);
    const p = getState().profile;
    try {
      const r = await backend.signUp({
        email: email.trim(), password: pw, username: username.trim(),
        meta: {
          level: p.level, goals: p.goals, daily_goal: p.dailyGoal, study_days: p.studyDays,
          reminder_hour: p.reminderHour, email_reminders: p.emailReminders, timezone: p.timezone,
        },
      });
      if (r.needsConfirm) setSent(email.trim());
      else { toast(t('Аккаунт создан! Добро пожаловать 🎉'), { kind: 'success' }); onDone?.(); }
    } catch (ex) {
      toast(humanError(ex), { kind: 'error', ms: 5000 });
      await new Promise((r) => setTimeout(r, 1200));
    }
    setBusy(false);
  };

  if (sent) return <CheckEmail email={sent} />;
  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="field"><span>{t('Почта')}</span>
        <input className={cx('input', touched.email && eErr && 'invalid')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched((t) => ({ ...t, email: 1 }))} name="email" autoComplete="username" maxLength={254} required />
        {touched.email && eErr && <span className="field-err">{eErr}</span>}
      </label>
      <label className="field"><span>{t('Имя пользователя')} <small className="muted">{t('— видно в рейтинге')}</small></span>
        <div className="input-wrap">
          <input className={cx('input', touched.username && (uErr || avail === false) && 'invalid')} value={username} onChange={(e) => setUsername(e.target.value)} onBlur={() => setTouched((t) => ({ ...t, username: 1 }))} name="nickname" autoComplete="nickname" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={20} required />
          <span className="input-status">
            {avail === 'checking' && <Loader2 size={16} className="spin" />}
            {avail === true && <Check size={16} className="c-ok" />}
            {avail === false && <X size={16} className="c-bad" />}
          </span>
        </div>
        {(touched.username && uErr) ? <span className="field-err">{uErr}</span> : avail === false ? <span className="field-err">{t('Это имя уже занято')}</span> : <span className="field-hint">{t('3–20 символов: буквы, цифры, _ . -')}</span>}
      </label>
      <PasswordInput value={pw} onChange={setPw} name="password" autoComplete="new-password" invalid={touched.pw && !sc.ok} />
      {pw && <PasswordMeter sc={sc} />}
      <input className="hp" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} aria-hidden="true" name="website" />
      <label className="check-field">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>{t('Я согласен(на) с {link}', { link: IS_APP ? <a href={`${SITE}#/privacy`} className="link">{t('политикой конфиденциальности')}</a> : <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="link">{t('политикой конфиденциальности')}</Link> })}</span>
      </label>
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy || !valid}>
        {busy ? <Loader2 size={18} className="spin" /> : null} {t('Создать бесплатный аккаунт')}
      </button>
      {!compact && <p className="small muted center">{t('Уже есть аккаунт?')} <Link to="/auth?mode=login" className="link">{t('Войти')}</Link></p>}
    </form>
  );
}

function LoginForm() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    // Берём значения прямо из формы: автозаполнение «Паролей» на iPhone
    // иногда вставляет текст так, что React не получает событие ввода
    const fd = new FormData(e.currentTarget);
    const id = String(fd.get('email') ?? email).trim();
    const pass = String(fd.get('password') ?? pw);
    setEmail(id); setPw(pass);
    if (id && !id.includes('@')) {
      setErr(t('Для входа нужна почта, а не имя пользователя. Если телефон подставил имя, сотрите его и введите почту — пароль подставится сам.'));
      return;
    }
    const eErr = checkEmail(id);
    if (eErr) { setErr(eErr); return; }
    if (!pass) { setErr(t('Введите пароль.')); return; }
    setErr('');
    setBusy(true);
    try {
      await backend.signIn({ email: id, password: pass });
      toast(t('С возвращением!'), { kind: 'success' });
      navigate(safeNext(new URLSearchParams(location.hash.split('?')[1] || '')) || '/');
    } catch (ex) {
      if (/not confirmed/i.test(ex?.message || '')) setUnconfirmed(true);
      setErr(humanError(ex));
      await new Promise((r) => setTimeout(r, 1000));
    }
    setBusy(false);
  };
  if (unconfirmed) return <CheckEmail email={email.trim()} />;
  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="field"><span>{t('Почта')}</span>
        <input className={cx('input', err && 'invalid')} type="email" name="email" value={email} onChange={(e) => { setEmail(e.target.value); setErr(''); }}
          autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="email" maxLength={254} required autoFocus />
      </label>
      <PasswordInput value={pw} onChange={(v) => { setPw(v); setErr(''); }} name="password" autoComplete="current-password" />
      {err && <p className="field-err" role="alert">{err}</p>}
      <div className="row between small">
        {/* Ссылка из письма работает в том же браузере, где её запросили, поэтому из приложения открываем сайт */}
        {IS_APP ? <a href={`${SITE}#/auth?mode=reset`} className="link">{t('Забыли пароль?')}</a> : <Link to="/auth?mode=reset" className="link">{t('Забыли пароль?')}</Link>}
      </div>
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>
        {busy && <Loader2 size={18} className="spin" />} {t('Войти')}
      </button>
      <p className="small muted center">{t('Нет аккаунта?')} <Link to="/auth?mode=register" className="link">{t('Создать бесплатно')}</Link></p>
    </form>
  );
}

function ResetForm() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (checkEmail(email) || busy) return;
    setBusy(true);
    try { await backend.resetPassword(email.trim()); setSent(true); }
    catch (ex) { toast(humanError(ex), { kind: 'error' }); }
    setBusy(false);
  };
  if (sent) {
    return (
      <div className="center">
        <div className="big-icon ok"><MailCheck size={38} /></div>
        <h2>{t('Письмо отправлено')}</h2>
        <p className="muted">{t('Если аккаунт с адресом {email} существует, вы получите письмо со ссылкой для смены пароля.', { email: <b>{email}</b> })}</p>
        <Link to="/auth?mode=login" className="btn btn-secondary">{t('Вернуться ко входу')}</Link>
      </div>
    );
  }
  return (
    <form className="form" onSubmit={submit}>
      <p className="muted">{t('Укажите почту — мы пришлём ссылку для смены пароля.')}</p>
      <label className="field"><span>{t('Почта')}</span>
        <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoCapitalize="none" maxLength={254} required autoFocus />
      </label>
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy || !!checkEmail(email)}>{t('Отправить ссылку')}</button>
      <p className="small muted center"><Link to="/auth?mode=login" className="link">{t('Назад ко входу')}</Link></p>
    </form>
  );
}

function UpdateForm() {
  const navigate = useNavigate();
  const { setRecovery } = useAuth();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const mfa = useMfaGate();
  const sc = passwordScore(pw);
  const submit = async (e) => {
    e.preventDefault();
    if (!sc.ok || pw !== pw2 || busy || !mfa.ready) return;
    setBusy(true);
    try { await mfa.confirm(); await backend.updatePassword(pw); setRecovery(false); toast(t('Пароль обновлён'), { kind: 'success' }); navigate('/'); }
    catch (ex) { toast(humanError(ex), { kind: 'error' }); }
    setBusy(false);
  };
  return (
    <form className="form" onSubmit={submit}>
      <PasswordInput value={pw} onChange={setPw} autoComplete="new-password" label={t('Новый пароль')} />
      {pw && <PasswordMeter sc={sc} />}
      <PasswordInput value={pw2} onChange={setPw2} autoComplete="new-password" label={t('Повторите пароль')} invalid={pw2 && pw2 !== pw} />
      {mfa.field}
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={!sc.ok || pw !== pw2 || busy || !mfa.ready}>{t('Сохранить пароль')}</button>
    </form>
  );
}

// Куда вернуться после входа: только известные страницы сайта (без открытых редиректов)
const NEXT_PAGES = ['/delete-account', ...(IS_APP ? [] : ['/premium'])];
const safeNext = (params) => (NEXT_PAGES.includes(params.get('next')) ? params.get('next') : null);

const TITLES = { login: t('Вход'), register: t('Создать аккаунт'), reset: t('Восстановление пароля'), update: t('Новый пароль') };

export default function Auth() {
  const [params] = useSearchParams();
  const { user, recovery } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  let mode = TITLES[params.get('mode')] ? params.get('mode') : 'login';
  if (recovery) mode = 'update';
  if (!accountsEnabled) {
    return <div className="auth-page"><div className="card auth-card"><h1>{t('Аккаунты')}</h1><p className="muted">{t('Сервер аккаунтов ещё не подключён. Пока что прогресс хранится на этом устройстве.')}</p><Link to="/" className="btn btn-secondary">{t('На главную')}</Link></div></div>;
  }
  // pathname: пока страница входа исчезает с анимацией, адрес уже другой — не перенаправляем повторно
  if (user && mode !== 'update' && pathname === '/auth') return <Navigate to={safeNext(params) || '/profile'} replace />;
  return (
    <div className="auth-page">
      <motion.div className="card auth-card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Link to="/" className="logo auth-logo"><span className="logo-mark">N</span><span className="logo-text">Neo<b>Deo</b></span></Link>
        <h1>{TITLES[mode]}</h1>
        {mode === 'register' && <p className="muted">{t('Бесплатно для всех: синхронизация прогресса, рейтинг и напоминания.')}</p>}
        <AnimatePresence mode="wait">
          <motion.div key={mode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            {mode === 'login' && <LoginForm />}
            {mode === 'register' && <RegisterForm onDone={() => navigate(safeNext(params) || '/')} />}
            {mode === 'reset' && <ResetForm />}
            {mode === 'update' && <UpdateForm />}
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
