// Вызов друзьям: друзья по нику, кто в сети, дуэли и недельные гонки
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import {
  UserPlus, Swords, Flag, Check, X, Clock, Search, Trophy, Users, UserMinus, Play, Hourglass, Crown, Sparkles,
} from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { backend, humanError } from '../lib/backend.js';
import { refreshSocial, seenText, claimSocialRewards, DUEL_WIN_XP } from '../lib/social.js';
import { toast } from '../lib/toast.js';
import { useStore } from '../lib/store.js';
import { Avatar } from '../components/Avatar.jsx';
import { PageHeader, Empty, Spinner, Modal, LevelBadge } from '../components/ui.jsx';
import { PublicProfile } from '../components/PublicProfile.jsx';
import { COURSES, LANG } from '../data/course.js';
import { LEVEL_IDS, isFreeLevel, shownLevel } from '../data/index.js';
import { usePlus } from '../components/Plus.jsx';
import { pl, fmtTime, cx } from '../lib/utils.js';
import { t } from '../i18n/index.js';
import { IS_APP } from '../lib/app.js';

const rise = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, height: 0, marginTop: 0 } };

function timeLeft(iso) {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return t('время вышло');
  const h = Math.floor(ms / 3600e3);
  return h >= 1 ? t('осталось {time}', { time: pl(h, 'час', 'часа', 'часов') }) : t('осталось {n} мин', { n: Math.max(1, Math.round(ms / 60000)) });
}
function daysLeftInWeek() {
  const d = new Date();
  const left = 7 - ((d.getDay() + 6) % 7);
  return left <= 1 ? t('последний день') : t('ещё {days}', { days: pl(left, 'день', 'дня', 'дней') });
}

export default function Friends() {
  const { user, ready } = useAuth();
  if (!ready) return <div><PageHeader title={t('Вызов друзьям')} /><Spinner /></div>;
  if (!user) {
    return (
      <div>
        <PageHeader title={t('Вызов друзьям')} subtitle={t('Добавляйте друзей, смотрите, кто сейчас занимается, и соревнуйтесь в дуэлях и недельных гонках.')} />
        <Empty icon={<Swords size={34} />} title={t('Нужен аккаунт')} text={t('Друзья и вызовы работают через аккаунт: так друг сможет найти вас по нику.')}>
          <Link to="/auth" className="btn btn-primary">{t('Войти или создать аккаунт')}</Link>
        </Empty>
      </div>
    );
  }
  return <FriendsInner />;
}

function FriendsInner() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(null);
  const [nick, setNick] = useState('');
  const [msg, setMsg] = useState(null);
  const [duelWith, setDuelWith] = useState(null);
  const [profileOf, setProfileOf] = useState(null);
  const [confirmRemove, setConfirmRemove] = useState(null);

  const load = useCallback(async () => {
    try {
      const [f, d, r, s] = await Promise.all([backend.friendsList(), backend.duelsList(), backend.racesList(), backend.friendSuggestions()]);
      setData({ f, d, r, s }); setErr('');
      for (const g of claimSocialRewards({ friends: f, duels: d, races: r })) {
        if (g.kind === 'duel') toast(t('Победа в дуэли с {name}! +{xp} XP', { name: g.name, xp: DUEL_WIN_XP }), { kind: 'success', icon: '🏆', ms: 4500 });
        else toast(t('Вы выиграли недельную гонку у {name}!', { name: g.name }), { kind: 'success', icon: '🏁', ms: 4500 });
      }
    } catch (e) { setErr(humanError(e)); }
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  const act = async (key, fn, done) => {
    setBusy(key);
    try {
      const r = await fn();
      if (done) toast(typeof done === 'function' ? done(r) : done, { kind: 'ok' });
      await load();
      refreshSocial();
    } catch (e) { toast(humanError(e), { kind: 'error' }); }
    setBusy(null);
  };

  const sendRequest = async (name) => {
    const n = name.trim();
    if (!n) return;
    setBusy('req'); setMsg(null);
    try {
      const r = await backend.friendRequest(n);
      setMsg({ ok: true, text: r.status === 'friends' ? t('Вы с {name} теперь друзья!', { name: n }) : t('Заявка для {name} отправлена. Как только примут — вы появитесь друг у друга в списке.', { name: n }) });
      setNick('');
      await load();
      refreshSocial();
    } catch (e) { setMsg({ ok: false, text: humanError(e) }); }
    setBusy(null);
  };

  const raceWith = useMemo(() => new Set((data?.r.current || []).map((x) => x.friend)), [data]);

  if (err && !data) return <div><PageHeader title={t('Вызов друзьям')} /><Empty icon={<Users size={34} />} title={t('Не удалось загрузить')} text={err}><button type="button" className="btn btn-primary" onClick={load}>{t('Повторить')}</button></Empty></div>;
  if (!data) return <div><PageHeader title={t('Вызов друзьям')} /><Spinner /></div>;

  const { f, d, r, s } = data;
  const online = f.friends.filter((x) => x.online).length;
  const inbox = f.incoming.length + d.incoming.length + r.current.filter((x) => x.status === 'pending' && !x.creator).length;

  return (
    <div className={cx('friends', f.friends.length > 0 && 'has-friends')}>
      <PageHeader
        title={t('Вызов друзьям')}
        subtitle={f.friends.length
          ? (online
            ? t('{friends}, {n} сейчас в сети.', { friends: pl(f.friends.length, 'друг', 'друга', 'друзей'), n: online })
            : t('{friends}, сейчас никого нет в сети.', { friends: pl(f.friends.length, 'друг', 'друга', 'друзей') }))
          : t('Добавьте друга по нику или выберите из подсказок — и бросьте ему вызов.')}
        actions={<Link to="/leaders" className="btn btn-secondary btn-sm"><Trophy size={15} /> {t('Рейтинг')}</Link>}
      />

      {/* ---------- Входящие ---------- */}
      <AnimatePresence initial={false}>
        {inbox > 0 && (
          <motion.section {...rise} className="card inbox">
            <h2 className="card-title"><Sparkles size={18} /> {t('Вас ждут')}</h2>
            <ul className="f-list">
              {d.incoming.map((x) => (
                <li key={x.id} className="f-row">
                  <Avatar name={x.username} avatar={x.avatar} size={42} />
                  <div className="f-main">
                    <b>{t('{name} вызывает на дуэль', { name: x.username })}</b>
                    <span className="muted small">{COURSES[x.lang]?.flag} {x.level} · {t('10 заданий на время')} · {timeLeft(x.expires_at)}</span>
                  </div>
                  <div className="f-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/duel/${x.id}`)}><Play size={15} /> {t('Играть')}</button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={t('Отклонить дуэль')} title={t('Отклонить')} disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.duelClose(x.id), t('Дуэль отклонена'))}><X size={18} /></button>
                  </div>
                </li>
              ))}
              {r.current.filter((x) => x.status === 'pending' && !x.creator).map((x) => (
                <li key={x.id} className="f-row">
                  <Avatar name={x.username} avatar={x.avatar} size={42} />
                  <div className="f-main">
                    <b>{t('{name} зовёт в недельную гонку', { name: x.username })}</b>
                    <span className="muted small">{t('Кто наберёт больше опыта до воскресенья')} · {daysLeftInWeek()}</span>
                  </div>
                  <div className="f-actions">
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.raceRespond(x.id, true), t('Гонка началась! 🏁'))}><Flag size={15} /> {t('Принять')}</button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={t('Отклонить гонку')} title={t('Отклонить')} disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.raceRespond(x.id, false))}><X size={18} /></button>
                  </div>
                </li>
              ))}
              {f.incoming.map((x) => (
                <li key={x.id} className="f-row">
                  <Avatar name={x.username} avatar={x.avatar} size={42} xp={x.xp} />
                  <div className="f-main">
                    <b>{t('{name} хочет дружить', { name: x.username })}</b>
                    <span className="muted small"><LevelBadge level={x.level || 'A1'} /> {x.xp} XP</span>
                  </div>
                  <div className="f-actions">
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.friendRespond(x.id, true), t('{name} теперь ваш друг!', { name: x.username }))}><Check size={15} /> {t('Принять')}</button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={t('Отклонить заявку')} title={t('Отклонить')} disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.friendRespond(x.id, false))}><X size={18} /></button>
                  </div>
                </li>
              ))}
            </ul>
          </motion.section>
        )}
      </AnimatePresence>

      <div className="friends-grid">
        <div className="friends-col">
          {/* ---------- Друзья ---------- */}
          <section className="card">
            <h2 className="card-title"><Users size={18} /> {t('Друзья')}</h2>
            {f.friends.length === 0 ? (
              <p className="muted">{t('Пока никого. Добавьте друга по нику справа — или выберите кого-то из подсказок.')}</p>
            ) : (
              <ul className="f-list">
                {f.friends.map((x) => (
                  <li key={x.id} className="f-row">
                    <button type="button" className="f-ava" onClick={() => setProfileOf(x.username)} aria-label={t('Профиль {name}', { name: x.username })}>
                      <Avatar name={x.username} avatar={x.avatar} size={46} xp={x.xp} online={x.online} />
                    </button>
                    <div className="f-main">
                      <button type="button" className="f-name" onClick={() => setProfileOf(x.username)}>{x.username}</button>
                      <span className={cx('small', x.online ? 'c-ok' : 'muted')}>{seenText(x.online, x.last_seen)}</span>
                      <span className="muted small">
                        {t('{xp} XP за неделю', { xp: x.week_xp })}{x.streak ? ` · 🔥 ${x.streak}` : ''}
                        {(x.wins || x.losses) ? <> · {t('дуэли {wins}:{losses}', { wins: <b className="c-ok">{x.wins}</b>, losses: <b className="c-bad">{x.losses}</b> })}</> : null}
                      </span>
                    </div>
                    <div className="f-actions">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setDuelWith(x)}><Swords size={15} /> {t('Дуэль')}</button>
                      {!raceWith.has(x.id) && (
                        <button type="button" className="btn btn-secondary btn-sm" disabled={busy === `race:${x.id}`}
                          onClick={() => act(`race:${x.id}`, () => backend.raceCreate(x.id), t('Вызов на гонку отправлен {name}', { name: x.username }))}><Flag size={15} /> {t('Гонка')}</button>
                      )}
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={t('Удалить {name} из друзей', { name: x.username })} title={t('Удалить из друзей')}
                        onClick={() => setConfirmRemove(x)}><UserMinus size={17} /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ---------- Гонки недели ---------- */}
          {r.current.filter((x) => x.status === 'active' || x.creator).length > 0 && (
            <section className="card">
              <h2 className="card-title"><Flag size={18} /> {t('Гонки недели')} <span className="muted small">· {daysLeftInWeek()}</span></h2>
              <ul className="race-list">
                {r.current.filter((x) => x.status === 'active' || x.creator).map((x) => {
                  const max = Math.max(1, x.my_xp, x.their_xp);
                  const lead = x.my_xp > x.their_xp ? 'me' : x.my_xp < x.their_xp ? 'them' : null;
                  return (
                    <li key={x.id} className="race">
                      <div className="race-head">
                        <b>{t('Вы против {name}', { name: x.username })}</b>
                        <span className="muted small">{x.status === 'pending' ? t('ждём, когда примет вызов') : lead === 'me' ? t('вы впереди 🏆') : lead === 'them' ? t('впереди {name}', { name: x.username }) : t('пока поровну')}</span>
                      </div>
                      <div className="race-track">
                        <span className="race-who">{t('Вы')}</span>
                        <div className="race-bar me"><motion.span initial={{ width: 0 }} animate={{ width: `${(x.my_xp / max) * 100}%` }} transition={{ duration: 0.8 }} /></div>
                        <b>{x.my_xp}</b>
                      </div>
                      <div className="race-track">
                        <span className="race-who">{x.username}</span>
                        <div className="race-bar them"><motion.span initial={{ width: 0 }} animate={{ width: `${(x.their_xp / max) * 100}%` }} transition={{ duration: 0.8 }} /></div>
                        <b>{x.their_xp}</b>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* ---------- Ждём ответа ---------- */}
          {(d.outgoing.length > 0 || f.outgoing.length > 0) && (
            <section className="card">
              <h2 className="card-title"><Hourglass size={18} /> {t('Ждём ответа')}</h2>
              <ul className="f-list">
                {d.outgoing.map((x) => (
                  <li key={x.id} className="f-row">
                    <Avatar name={x.username} avatar={x.avatar} size={38} />
                    <div className="f-main">
                      <b>{t('Дуэль с {name}', { name: x.username })}</b>
                      <span className="muted small">{t('Ваш результат: {score}/10 за {time}', { score: x.my_score, time: fmtTime(x.my_ms) })} · {timeLeft(x.expires_at)}</span>
                    </div>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.duelClose(x.id), t('Дуэль отменена'))}>{t('Отменить')}</button>
                  </li>
                ))}
                {f.outgoing.map((x) => (
                  <li key={x.id} className="f-row">
                    <Avatar name={x.username} avatar={x.avatar} size={38} xp={x.xp} />
                    <div className="f-main">
                      <b>{x.username}</b>
                      <span className="muted small"><Clock size={12} /> {t('заявка в друзья отправлена')}</span>
                    </div>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.friendRemove(x.id), t('Заявка отозвана'))}>{t('Отозвать')}</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* ---------- История ---------- */}
          {(d.history.length > 0 || r.past.length > 0) && (
            <section className="card">
              <h2 className="card-title"><Crown size={18} /> {t('История')}</h2>
              <ul className="history">
                {d.history.slice(0, 12).map((x) => (
                  <li key={x.id} className={cx('hist', x.result && `hist-${x.result}`)}>
                    <span className="hist-mark">{x.result === 'win' ? '🏆' : x.result === 'loss' ? '💪' : x.result === 'draw' ? '🤝' : '⌛'}</span>
                    <span className="hist-text">
                      {t('Дуэль с {name}', { name: <b>{x.username}</b> })}
                      <span className="muted small">
                        {x.state === 'done' ? `${x.my_score}:${x.their_score} · ${x.result === 'win' ? t('победа, +{xp} XP', { xp: DUEL_WIN_XP }) : x.result === 'loss' ? t('поражение') : t('ничья')}`
                          : x.state === 'expired' ? t('время вышло') : x.state === 'declined' ? t('отклонена') : t('отменена')}
                      </span>
                    </span>
                  </li>
                ))}
                {r.past.map((x) => (
                  <li key={x.id} className={cx('hist', `hist-${x.result}`)}>
                    <span className="hist-mark">{x.result === 'win' ? '🏁' : x.result === 'loss' ? '💪' : '🤝'}</span>
                    <span className="hist-text">
                      {t('Гонка с {name}', { name: <b>{x.username}</b> })}
                      <span className="muted small">{x.my_xp} : {x.their_xp} XP · {x.result === 'win' ? t('победа') : x.result === 'loss' ? t('поражение') : t('ничья')}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="friends-col">
          {/* ---------- Добавить друга ---------- */}
          <section className="card add-friend">
            <h2 className="card-title"><UserPlus size={18} /> {t('Добавить друга')}</h2>
            <form className="row gap-s" onSubmit={(e) => { e.preventDefault(); sendRequest(nick); }}>
              <div className="input-icon">
                <Search size={16} />
                <input className="input" value={nick} onChange={(e) => { setNick(e.target.value); setMsg(null); }} placeholder={t('Ник друга')} maxLength={20}
                  autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label={t('Ник друга')} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={!nick.trim() || busy === 'req'}>{t('Добавить')}</button>
            </form>
            {msg && <p className={cx('small mt-s', msg.ok ? 'c-ok' : 'c-bad')} role="status">{msg.text}</p>}
          </section>

          {s.length > 0 && (
            <section className="card">
              <h2 className="card-title"><Users size={18} /> {t('Возможно, вам будет интересно')}</h2>
              <ul className="f-list">
                {s.map((x) => (
                  <li key={x.id} className="f-row">
                    <button type="button" className="f-ava" onClick={() => setProfileOf(x.username)} aria-label={t('Профиль {name}', { name: x.username })}>
                      <Avatar name={x.username} avatar={x.avatar} size={38} xp={x.xp} />
                    </button>
                    <div className="f-main">
                      <button type="button" className="f-name" onClick={() => setProfileOf(x.username)}>{x.username}</button>
                      <span className="muted small">{x.level || 'A1'} · {x.xp} XP</span>
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy === 'req'} onClick={() => sendRequest(x.username)}>
                      <UserPlus size={15} /> {t('Добавить')}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card how">
            <h2 className="card-title">{t('Как устроены вызовы')}</h2>
            <p><b>{t('⚔️ Дуэль.')}</b> {t('Вы проходите 10 заданий на время, друг получает те же задания и 48 часов на ответ. Побеждает тот, у кого больше правильных ответов, а при равенстве — кто быстрее. Победителю +{xp} XP.', { xp: DUEL_WIN_XP })}</p>
            <p><b>{t('🏁 Недельная гонка.')}</b> {t('Кто наберёт больше опыта с понедельника по воскресенье. Прогресс обоих виден в реальном времени.')}</p>
            <p className="muted small">{t('Статус «в сети» видят только друзья. Его можно скрыть в настройках.')}</p>
          </section>
        </div>
      </div>

      <DuelSetup friend={duelWith} onClose={() => setDuelWith(null)} />
      <PublicProfile username={profileOf} onClose={() => { setProfileOf(null); load(); }} />
      <Modal
        open={!!confirmRemove} onClose={() => setConfirmRemove(null)} title={t('Удалить из друзей?')}
        actions={<>
          <button type="button" className="btn btn-secondary" onClick={() => setConfirmRemove(null)}>{t('Отмена')}</button>
          <button type="button" className="btn btn-danger" onClick={() => { const x = confirmRemove; setConfirmRemove(null); act(`rm:${x.id}`, () => backend.friendRemove(x.id), t('{name} удалён из друзей', { name: x.username })); }}>{t('Удалить')}</button>
        </>}
      >
        <p>{t('{name} пропадёт из списка друзей, а незавершённые дуэли и гонки с ним отменятся. Добавить снова можно в любой момент.', { name: confirmRemove?.username ?? '' })}</p>
      </Modal>
    </div>
  );
}

// Выбор уровня дуэли
function DuelSetup({ friend, onClose }) {
  const navigate = useNavigate();
  const { open } = usePlus();
  const prefLevel = shownLevel(useStore((s) => s.profile.level)) || 'A1';
  const myLevel = open || isFreeLevel(prefLevel) ? prefLevel : 'A2';
  const [level, setLevel] = useState(myLevel);
  useEffect(() => { if (friend) setLevel(myLevel); }, [friend, myLevel]);
  return (
    <Modal
      open={!!friend} onClose={onClose} title={friend ? t('Дуэль с {name}', { name: friend.username }) : ''}
      actions={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>{t('Отмена')}</button>
        <button type="button" className="btn btn-primary" onClick={() => navigate(`/duel/new/${encodeURIComponent(friend.id)}/${level}?name=${encodeURIComponent(friend.username)}`)}>
          <Swords size={16} /> {t('Начать')}
        </button>
      </>}
    >
      <p className="muted">{t('Сначала вы проходите 10 заданий на время, потом друг получает такие же. Язык дуэли — {lang}.', { lang: COURSES[LANG].acc })}</p>
      <div className="level-pick" role="radiogroup" aria-label={t('Уровень заданий')}>
        {LEVEL_IDS.map((l) => (
          <button key={l} type="button" role="radio" aria-checked={level === l} disabled={!open && !isFreeLevel(l)} title={!IS_APP && !open && !isFreeLevel(l) ? t('Уровни B1–B2 — с подпиской NeoDeo Plus') : undefined} className={cx('level-opt', level === l && 'on')} onClick={() => setLevel(l)}>
            <b>{l}{!open && !isFreeLevel(l) ? ' 🔒' : ''}</b><span>{{ A1: t('Начальный'), A2: t('Базовый'), B1: t('Средний'), B2: t('Выше среднего') }[l]}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
