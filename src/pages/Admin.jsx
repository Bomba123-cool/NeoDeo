// Админ-панель: статистика, поиск пользователей, блокировка, удаление, журнал.
// Все проверки прав — на сервере (функции admin_* требуют вход с кодом 2FA).
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ShieldCheck, ShieldAlert, Search, Users, UserPlus, Activity, Sparkles, Image, Ban, Trash2, RotateCcw, ScrollText, Copy, Bell, LockOpen, Gift, Flag, Check } from 'lucide-react';
import { PageHeader, Spinner, Empty, Modal, LevelBadge } from '../components/ui.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { useAuth } from '../lib/auth.jsx';
import { backend, accountsEnabled, humanError } from '../lib/backend.js';
import { toast } from '../lib/toast.js';
import { cx, debounce } from '../lib/utils.js';

const PAGE = 30;
const BANS = [{ h: 24, label: '24 часа' }, { h: 168, label: '7 дней' }, { h: 720, label: '30 дней' }, { h: 876000, label: 'Навсегда' }];
const ACTIONS = { delete: 'удалил(а) аккаунт', ban: 'заблокировал(а)', unban: 'разблокировал(а)', clear_avatar: 'убрал(а) аватарку у', promo_create: 'создал(а) промокод', promo_disable: 'отключил(а) промокод', report_close: 'разобрал(а) жалобу на' };
const REASONS = { name: 'Имя', photo: 'Фото', cheating: 'Накрутка опыта', other: 'Другое' };
const PROMO_DAYS = [{ v: 30, label: '30 дней' }, { v: 90, label: '3 месяца' }, { v: 365, label: '1 год' }, { v: 0, label: 'Навсегда' }];
const prettyCode = (c) => `${c.slice(0, 3)}-${c.slice(3, 7)}-${c.slice(7)}`;

const fmt = (ts) => (ts ? new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const fmtDay = (d) => (d ? String(d).split('-').reverse().join('.') : '—');
const forever = (ts) => ts && new Date(ts).getFullYear() > new Date().getFullYear() + 50;

export default function Admin() {
  const { user, ready } = useAuth();
  const [status, setStatus] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    setErr('');
    backend.adminStatus().then(setStatus).catch((e) => setErr(humanError(e)));
  }, []);
  useEffect(() => { if (user) load(); else setStatus(null); }, [user, load]);

  if (!accountsEnabled) return <Empty page icon={<ShieldAlert size={34} />} title="Сервер не подключён" />;
  if (!ready || (user && !status && !err)) return <Spinner />;
  if (!user) {
    return (
      <Empty page icon={<ShieldAlert size={34} />} title="Нужно войти" text="Админ-панель доступна только администратору.">
        <Link to="/auth?mode=login" className="btn btn-primary">Войти</Link>
      </Empty>
    );
  }
  if (err) return <Empty page icon={<ShieldAlert size={34} />} title="Не удалось проверить доступ" text={err} />;
  if (!status.admin) return <Empty page icon={<ShieldAlert size={34} />} title="Нет доступа" text="Эта страница только для администратора." />;
  if (status.aal !== 'aal2') return <MfaGate onDone={load} />;
  return <Dashboard />;
}

/* ---------- Вход с кодом из приложения ---------- */
function MfaGate({ onDone }) {
  const [state, setState] = useState(null);
  const [enroll, setEnroll] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    backend.mfaState().then(async (st) => {
      setState(st);
      if (!st.factor) setEnroll(await backend.mfaEnroll());
    }).catch((e) => setErr(humanError(e)));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) { setErr('Введите 6 цифр из приложения.'); return; }
    setBusy(true); setErr('');
    try {
      await backend.mfaVerify(enroll?.factorId || state.factor.id, code);
      toast(enroll ? 'Двухфакторная защита включена' : 'Вход подтверждён');
      onDone();
    } catch (x) { setErr(humanError(x)); setCode(''); } finally { setBusy(false); }
  };

  if (!state && !err) return <Spinner />;
  return (
    <div className="admin-gate">
      <div className="card">
        <ShieldCheck size={36} className="c-accent" />
        <h2>{enroll ? 'Включите двухфакторную защиту' : 'Подтвердите вход'}</h2>
        {enroll ? (
          <>
            <ol className="admin-steps">
              <li>Установите приложение-генератор кодов: Google Authenticator, Microsoft Authenticator, 1Password или Authy.</li>
              <li>Отсканируйте QR-код или введите ключ вручную.</li>
              <li>Введите 6 цифр, которые покажет приложение.</li>
            </ol>
            <img className="admin-qr" src={enroll.qr} alt="QR-код для приложения" width={200} height={200} />
            <div className="admin-secret">
              <code>{enroll.secret}</code>
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Скопировать ключ"
                onClick={() => navigator.clipboard?.writeText(enroll.secret).then(() => toast('Ключ скопирован'))}><Copy size={15} /></button>
            </div>
            <p className="muted small">Не теряйте доступ к приложению: без кода админ-панель не откроется. Никому не показывайте этот QR-код и ключ.</p>
          </>
        ) : (
          <p className="muted">Введите 6-значный код из приложения-генератора. Он меняется каждые 30 секунд.</p>
        )}
        <form onSubmit={submit} className="admin-code">
          <input className="input" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="000000"
            value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} aria-label="Код из приложения" autoFocus />
          <button type="submit" className="btn btn-primary" disabled={busy || code.length !== 6}>{busy ? 'Проверяем…' : 'Подтвердить'}</button>
        </form>
        {err && <p className="field-err" role="alert">{err}</p>}
      </div>
    </div>
  );
}

/* ---------- Панель ---------- */
function Dashboard() {
  const [stats, setStats] = useState(null);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [list, setList] = useState(null);
  const [log, setLog] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null);

  const refresh = useCallback(async (needle = query, keep = 0) => {
    setErr('');
    try {
      const [st, users, lg] = await Promise.all([backend.adminStats(), backend.adminUsers(needle, Math.max(PAGE, keep), 0), backend.adminLog()]);
      setStats(st); setList(users); setLog(lg);
    } catch (e) { setErr(humanError(e)); }
  }, [query]);

  useEffect(() => { refresh(query); }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  const [applySearch] = useState(() => debounce((v) => setQuery(v.trim()), 350));

  const more = async () => {
    try {
      const next = await backend.adminUsers(query, PAGE, list.rows.length);
      setList((l) => ({ total: next.total, rows: [...l.rows, ...next.rows] }));
    } catch (e) { toast(humanError(e), { kind: 'error' }); }
  };
  const done = async (msg) => {
    toast(msg);
    setOpen(null);
    await refresh(query, list?.rows.length || 0);
  };

  if (err && !stats) return <Empty page icon={<ShieldAlert size={34} />} title="Ошибка" text={err} />;
  if (!stats) return <Spinner />;

  const cards = [
    { icon: Users, label: 'Пользователей', value: stats.users },
    { icon: UserPlus, label: 'Новых за неделю', value: stats.new_week },
    { icon: Activity, label: 'Занимались сегодня', value: stats.active_today },
    { icon: Activity, label: 'За 7 дней', value: stats.active_week },
    { icon: Sparkles, label: 'XP у всех', value: stats.total_xp },
    { icon: Image, label: 'Своих фото', value: stats.photos },
    { icon: Bell, label: 'С напоминаниями', value: stats.reminders },
    { icon: Ban, label: 'Заблокировано', value: stats.banned },
  ];

  return (
    <div className="admin">
      <PageHeader title="Админ-панель" subtitle="Вход подтверждён кодом из приложения. Все действия записываются в журнал." eyebrow={<><ShieldCheck size={14} /> Администратор</>} />
      <div className="admin-stats">
        {cards.map(({ icon: Icon, label, value }) => (
          <div key={label} className="card admin-stat"><Icon size={18} /><b>{Number(value).toLocaleString('ru-RU')}</b><span>{label}</span></div>
        ))}
      </div>

      <Reports onOpen={(name) => { setQ(name); setQuery(name); }} />

      <div className="admin-search">
        <Search size={18} />
        <input className="input" type="search" placeholder="Поиск по имени или почте" value={q} maxLength={100}
          onChange={(e) => { setQ(e.target.value); applySearch(e.target.value); }} aria-label="Поиск пользователей" />
      </div>
      {err && <p className="field-err">{err}</p>}
      {!list ? <Spinner /> : !list.rows.length ? <p className="muted">Никого не нашли.</p> : (
        <>
          <p className="muted small">Найдено: {list.total}</p>
          <div className="board admin-list">
            {list.rows.map((u) => (
              <button type="button" key={u.id} className="board-row board-btn admin-row" onClick={() => setOpen(u)}>
                <Avatar name={u.username || u.email} avatar={u.avatar} size={38} />
                <span className="admin-who">
                  <b>{u.username || <i className="muted">без профиля</i>}</b>
                  <span className="muted small">{u.email}</span>
                </span>
                <span className="admin-flags">
                  {u.is_admin && <span className="tag tag-accent">Админ</span>}
                  {u.banned_until && <span className="tag tag-bad">Заблокирован</span>}
                  {!u.confirmed && <span className="tag">Почта не подтверждена</span>}
                </span>
                <span className="admin-meta muted small">{u.xp} XP · вход {fmt(u.last_sign_in_at)}</span>
              </button>
            ))}
          </div>
          {list.rows.length < list.total && <button type="button" className="btn btn-secondary mt-s" onClick={more}>Показать ещё</button>}
        </>
      )}

      <PromoCodes onChange={() => refresh(query, list?.rows.length || 0)} />

      <h3 className="section-title"><ScrollText size={18} /> Журнал действий</h3>
      {!log?.length ? <p className="muted small">Пока пусто.</p> : (
        <div className="board">
          {log.map((l, i) => (
            <div key={i} className="board-row">
              <span className="muted small admin-log-time">{fmt(l.at)}</span>
              <span className="grow small"><b>{l.admin || 'админ'}</b> {ACTIONS[l.action] || l.action} <b>{l.target_name || 'пользователя'}</b>{l.detail ? ` (${l.detail})` : ''}</span>
            </div>
          ))}
        </div>
      )}

      <UserModal user={open} onClose={() => setOpen(null)} onDone={done} />
    </div>
  );
}

/* ---------- Карточка пользователя и действия ---------- */
function UserModal({ user: u, onClose, onDone }) {
  const [hours, setHours] = useState(24);
  const [confirm, setConfirm] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { setConfirm(false); setTyped(''); setErr(''); setBusy(false); setHours(24); }, [u?.id]);
  if (!u) return <Modal open={false} onClose={onClose} />;

  const name = u.username || u.email;
  const run = async (fn, msg) => {
    setBusy(true); setErr('');
    try { await fn(); await onDone(msg); } catch (e) { setErr(humanError(e)); setBusy(false); }
  };
  const locked = u.is_admin;

  return (
    <Modal open={!!u} onClose={busy ? undefined : onClose} title={name}>
      <div className="admin-user">
        <div className="row gap-s">
          <Avatar name={name} avatar={u.avatar} size={64} />
          <div className="col">
            <span>{u.email}</span>
            <span className="row gap-s wrap mt-s">
              {u.level && <LevelBadge level={u.level} />}
              {u.is_admin && <span className="tag tag-accent">Админ</span>}
              {u.banned_until && <span className="tag tag-bad">Заблокирован {forever(u.banned_until) ? 'навсегда' : `до ${fmt(u.banned_until)}`}</span>}
            </span>
          </div>
        </div>
        <dl className="admin-dl">
          <dt>Регистрация</dt><dd>{fmt(u.created_at)}</dd>
          <dt>Последний вход</dt><dd>{fmt(u.last_sign_in_at)}</dd>
          <dt>Последнее занятие</dt><dd>{fmtDay(u.last_day)}</dd>
          <dt>Опыт / серия</dt><dd>{u.xp} XP · {u.streak} дн.</dd>
          <dt>Почта подтверждена</dt><dd>{u.confirmed ? 'да' : 'нет'}</dd>
        </dl>

        {locked ? (
          <p className="muted small">Это администратор: его нельзя заблокировать или удалить из панели.</p>
        ) : confirm ? (
          <div className="admin-danger">
            <p><b>Удалить аккаунт «{name}» навсегда?</b> Удалятся профиль, прогресс, опыт, результаты и фото. Отменить нельзя.</p>
            <label className="field"><span>Введите «{name}», чтобы подтвердить</span>
              <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
            </label>
            <div className="row gap-s">
              <button type="button" className="btn btn-ghost" onClick={() => setConfirm(false)} disabled={busy}>Отмена</button>
              <button type="button" className="btn btn-danger" disabled={busy || typed.trim() !== name}
                onClick={() => run(() => backend.adminDelete(u.id), `Аккаунт «${name}» удалён`)}><Trash2 size={16} /> Удалить навсегда</button>
            </div>
          </div>
        ) : (
          <div className="admin-actions">
            {u.banned_until ? (
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run(() => backend.adminBan(u.id, 0), `«${name}» разблокирован(а)`)}><LockOpen size={16} /> Разблокировать</button>
            ) : (
              <div className="row gap-s">
                <select className="select" value={hours} onChange={(e) => setHours(+e.target.value)} aria-label="Срок блокировки">
                  {BANS.map((b) => <option key={b.h} value={b.h}>{b.label}</option>)}
                </select>
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run(() => backend.adminBan(u.id, hours), `«${name}» заблокирован(а)`)}><Ban size={16} /> Заблокировать</button>
              </div>
            )}
            {u.avatar && (
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run(() => backend.adminClearAvatar(u.id), 'Аватарка убрана')}><RotateCcw size={16} /> Убрать аватарку</button>
            )}
            <button type="button" className="btn btn-danger-ghost" disabled={busy} onClick={() => setConfirm(true)}><Trash2 size={16} /> Удалить аккаунт</button>
            <p className="muted small">Блокировка завершает все сеансы: войти снова не получится, а уже открытая вкладка перестанет работать в течение часа.</p>
          </div>
        )}
        {err && <p className={cx('field-err')} role="alert">{err}</p>}
      </div>
    </Modal>
  );
}

/* ---------- Жалобы учеников ---------- */
// «Найти» показывает человека в списке ниже: там можно убрать фото, заблокировать или удалить
function Reports({ onOpen }) {
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(null);
  const load = useCallback(() => backend.adminReports().then(setList).catch(() => setList([])), []);
  useEffect(() => { load(); }, [load]);
  const close = async (r) => {
    setBusy(r.id);
    try { await backend.adminReportClose(r.id); toast('Жалоба разобрана'); await load(); } catch (e) { toast(humanError(e), { kind: 'error' }); }
    setBusy(null);
  };
  if (!list.length) return null;
  return (
    <>
      <h3 className="section-title"><Flag size={18} /> Жалобы: {list.length}</h3>
      <div className="board">
        {list.map((r) => (
          <div key={r.id} className="board-row">
            <Avatar name={r.target_name} avatar={r.target_avatar} size={38} />
            <span className="grow small">
              <b>{r.target_name}</b>{r.now_name && r.now_name !== r.target_name ? ` (теперь ${r.now_name})` : ''} — {REASONS[r.reason] || r.reason}{r.details ? `: ${r.details}` : ''}
              <span className="muted small block">{fmt(r.at)} · от {r.reporter || 'удалённого аккаунта'}</span>
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpen(r.now_name || r.target_name)}><Search size={15} /> Найти</button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy === r.id} onClick={() => close(r)}><Check size={15} /> Разобрано</button>
          </div>
        ))}
      </div>
    </>
  );
}

/* ---------- Промокоды NeoDeo Plus ---------- */
function PromoCodes({ onChange }) {
  const [list, setList] = useState(null);
  const [note, setNote] = useState('');
  const [days, setDays] = useState(0);
  const [uses, setUses] = useState(5);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const load = useCallback(() => backend.adminPromoList().then(setList).catch((e) => toast(humanError(e), { kind: 'error' })), []);
  useEffect(() => { load(); }, [load]);

  const copy = async (code) => {
    try { await navigator.clipboard.writeText(prettyCode(code)); toast('Промокод скопирован'); } catch { toast('Не удалось скопировать', { kind: 'error' }); }
  };
  const create = async (e) => {
    e.preventDefault();
    const n = Math.round(Number(uses));
    if (!(n >= 1 && n <= 100)) { toast('Сколько человек: от 1 до 100', { kind: 'error' }); return; }
    setBusy(true);
    try {
      const r = await backend.adminPromoCreate(note.trim(), days || null, n);
      setFresh(r.code); setNote('');
      await load(); onChange();
    } catch (x) { toast(humanError(x), { kind: 'error' }); } finally { setBusy(false); }
  };
  const disable = async (p) => {
    setConfirm(null);
    try { await backend.adminPromoDisable(p.id); toast('Промокод отключён'); await load(); onChange(); } catch (x) { toast(humanError(x), { kind: 'error' }); }
  };

  return (
    <>
      <h3 className="section-title"><Gift size={18} /> Промокоды NeoDeo Plus</h3>
      <form className="card admin-promo-form" onSubmit={create}>
        <label className="field grow"><span>Для кого (видно только вам)</span>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={60} placeholder="Например: Семья" />
        </label>
        <label className="field"><span>Срок</span>
          <select className="select" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {PROMO_DAYS.map((d) => <option key={d.v} value={d.v}>{d.label}</option>)}
          </select>
        </label>
        <label className="field admin-promo-uses"><span>Сколько человек</span>
          <input className="input" type="number" min={1} max={100} value={uses} onChange={(e) => setUses(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}><Gift size={16} /> {busy ? 'Создаём…' : 'Создать'}</button>
      </form>
      {fresh && (
        <div className="card admin-promo-fresh">
          <span className="grow">Новый промокод: <b className="mono">{prettyCode(fresh)}</b>. Отправьте его человеку — он вводит код на странице NeoDeo Plus.</span>
          <button type="button" className="btn btn-secondary" onClick={() => copy(fresh)}><Copy size={16} /> Скопировать</button>
        </div>
      )}
      {!list ? <Spinner /> : !list.length ? <p className="muted small">Промокодов пока нет.</p> : (
        <div className="board">
          {list.map((p) => (
            <div key={p.id} className={cx('board-row admin-promo-row', !p.active && 'off')}>
              <button type="button" className="mono admin-promo-code" onClick={() => copy(p.code)} title="Скопировать">{prettyCode(p.code)}</button>
              <span className="grow small">
                <b>{p.note || 'без подписи'}</b> · {p.days ? `${p.days} дн.` : 'навсегда'} · использовано {p.uses} из {p.max_uses}
                {p.users?.length > 0 && <span className="muted block">{p.users.join(', ')}</span>}
              </span>
              {p.active
                ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(p)}>Отключить</button>
                : <span className="tag">Отключён</span>}
            </div>
          ))}
        </div>
      )}
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Отключить промокод?"
        actions={<>
          <button type="button" className="btn btn-secondary" onClick={() => setConfirm(null)}>Отмена</button>
          <button type="button" className="btn btn-danger" onClick={() => disable(confirm)}>Отключить</button>
        </>}>
        <p>Новые люди не смогут ввести «{confirm?.note || (confirm && prettyCode(confirm.code))}». У тех, кто уже ввёл код, доступ сохранится.</p>
      </Modal>
    </>
  );
}
