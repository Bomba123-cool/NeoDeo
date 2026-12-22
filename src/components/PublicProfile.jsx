// Публичный профиль ученика (открывается из рейтинга)
import { useEffect, useState } from 'react';
import { Flame, Sparkles, BookOpen, Trophy, UserPlus, Check, Clock, Flag, Ban } from 'lucide-react';
import { Modal, Spinner, LevelBadge } from './ui.jsx';
import { Avatar } from './Avatar.jsx';
import { backend, humanError } from '../lib/backend.js';
import { ACHIEVEMENTS } from '../data/index.js';
import { plural } from '../lib/utils.js';
import { playerLevel } from '../lib/levels.js';
import { seenText } from '../lib/social.js';
import { useAuth } from '../lib/auth.jsx';
import { toast } from '../lib/toast.js';
import { t, UI_LANG } from '../i18n/index.js';

const fmtDate = (d) => { const [y, m, day] = String(d).split('-').map(Number); return new Date(y, m - 1, day).toLocaleDateString(UI_LANG.locale, { day: 'numeric', month: 'long', year: 'numeric' }); };

const REASONS = [
  { id: 'name', label: t('Обидное или неприличное имя') },
  { id: 'photo', label: t('Неприличное или чужое фото') },
  { id: 'cheating', label: t('Накрутка опыта') },
  { id: 'other', label: t('Другое') },
];

// Пожаловаться или заблокировать: жалобу разбирает администратор, блокировка действует сразу
function Safety({ name, blocked, onBlocked }) {
  const [mode, setMode] = useState(null); // report | block
  const [reason, setReason] = useState('name');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast(msg, { kind: 'success' }); setMode(null); setDetails(''); return true; } catch (e) { toast(humanError(e), { kind: 'error' }); return false; } finally { setBusy(false); }
  };
  if (mode === 'report') {
    return (
      <form className="pp-safety form" onSubmit={(e) => { e.preventDefault(); run(() => backend.reportUser(name, reason, details.trim()), t('Спасибо! Мы проверим жалобу.')); }}>
        <h4 className="pp-sub">{t('На что пожаловаться?')}</h4>
        <div role="radiogroup" aria-label={t('На что пожаловаться?')}>
          {REASONS.map((r) => (
            <label key={r.id} className="check-field"><input type="radio" name="reason" checked={reason === r.id} onChange={() => setReason(r.id)} /><span>{r.label}</span></label>
          ))}
        </div>
        <textarea className="input" rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={t('Подробности (необязательно)')} aria-label={t('Подробности (необязательно)')} />
        <div className="row gap-s">
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{t('Отправить жалобу')}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode(null)}>{t('Отмена')}</button>
        </div>
      </form>
    );
  }
  if (mode === 'block') {
    return (
      <div className="pp-safety">
        <p>{t('{name} не сможет звать вас в друзья и на дуэли, а вы не будете видеть этого человека в рейтинге. Он об этом не узнает.', { name: <b>{name}</b> })}</p>
        <div className="row gap-s">
          <button type="button" className="btn btn-danger btn-sm" disabled={busy}
            onClick={async () => { if (await run(() => backend.blockUser(name), t('{name} заблокирован(а)', { name }))) onBlocked(true); }}>{t('Заблокировать')}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode(null)}>{t('Отмена')}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="pp-safety row gap-s wrap">
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode('report')}><Flag size={15} /> {t('Пожаловаться')}</button>
      {blocked ? (
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy}
          onClick={async () => { if (await run(() => backend.unblockUser(name), t('{name} больше не заблокирован(а)', { name }))) onBlocked(false); }}><Ban size={15} /> {t('Разблокировать')}</button>
      ) : (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode('block')}><Ban size={15} /> {t('Заблокировать')}</button>
      )}
    </div>
  );
}

export function PublicProfile({ username, onClose }) {
  const [data, setData] = useState(undefined);
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const { user } = useAuth();
  const addFriend = async () => {
    setSending(true);
    try {
      const r = await backend.friendRequest(data.username);
      setData((d) => ({ ...d, relation: r.status === 'friends' ? 'friends' : 'sent' }));
    } catch (e) { setErr(humanError(e)); }
    setSending(false);
  };
  useEffect(() => {
    if (!username) return undefined;
    let alive = true;
    setData(undefined); setErr('');
    backend.publicProfile(username).then((d) => alive && setData(d)).catch((e) => alive && setErr(humanError(e)));
    return () => { alive = false; };
  }, [username]);

  const ach = data ? ACHIEVEMENTS.filter((a) => data.achievements?.includes(a.id)) : [];
  return (
    <Modal open={!!username} onClose={onClose} title={data?.username || username || ''}>
      {err ? <p className="muted">{err}</p>
        : data === undefined ? <Spinner />
          : data === null ? <p className="muted">{t('Профиль не найден.')}</p>
            : (
              <div className="pp">
                <div className="pp-head">
                  <Avatar name={data.username} avatar={data.avatar} size={84} xp={data.xp} online={data.online ?? null} />
                  <div>
                    <div className="row gap-s wrap">
                      <LevelBadge level={data.level || 'A1'} />
                      <span className="tag">{t('Ур. {n} · {title}', { n: playerLevel(data.xp).level, title: playerLevel(data.xp).title })}</span>
                    </div>
                    <p className="muted small mt-s">{t('С нами с {date}', { date: fmtDate(data.joined) })}</p>
                    {data.relation === 'friends' && data.online != null && <p className={data.online ? 'small c-ok' : 'small muted'}>{seenText(data.online, data.last_seen)}</p>}
                  </div>
                </div>
                {user && data.relation !== 'self' && !data.blocked && (
                  <div className="pp-friend">
                    {data.relation === 'friends' ? <span className="tag tag-ok"><Check size={14} /> {t('Вы друзья')}</span>
                      : data.relation === 'sent' ? <span className="tag"><Clock size={14} /> {t('Заявка отправлена')}</span>
                        : (
                          <button type="button" className="btn btn-primary btn-sm" onClick={addFriend} disabled={sending}>
                            <UserPlus size={15} /> {data.relation === 'incoming' ? t('Принять заявку') : t('Добавить в друзья')}
                          </button>
                        )}
                  </div>
                )}
                <div className="pp-stats">
                  <div><Sparkles size={16} className="c-xp" /><b>{data.xp}</b><span>XP</span></div>
                  <div><Flame size={16} className="c-streak" /><b>{data.streak}</b><span>{t('{days} подряд', { days: plural(data.streak, 'день', 'дня', 'дней') })}</span></div>
                  <div><BookOpen size={16} className="c-accent" /><b>{data.words}</b><span>{plural(data.words, 'слово', 'слова', 'слов')}</span></div>
                  <div><Trophy size={16} className="c-ok" /><b>{data.rank ? `#${data.rank}` : '—'}</b><span>{t('в рейтинге')}</span></div>
                </div>
                {ach.length > 0 && (
                  <>
                    <h4 className="pp-sub">{t('Достижения · {n}', { n: ach.length })}</h4>
                    <div className="pp-ach">{ach.map((a) => <span key={a.id} className="tag" title={a.desc}>{a.icon} {a.title}</span>)}</div>
                  </>
                )}
                {user && data.relation !== 'self' && (
                  <Safety key={data.username} name={data.username} blocked={!!data.blocked} onBlocked={(blocked) => setData((d) => ({ ...d, blocked, relation: null, online: null }))} />
                )}
              </div>
            )}
    </Modal>
  );
}
