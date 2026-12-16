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
import { LEVEL_IDS, isFreeLevel } from '../data/index.js';
import { usePlus } from '../components/Plus.jsx';
import { pl, fmtTime, cx } from '../lib/utils.js';

const rise = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, height: 0, marginTop: 0 } };

function timeLeft(iso) {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return 'время вышло';
  const h = Math.floor(ms / 3600e3);
  return h >= 1 ? `осталось ${pl(h, 'час', 'часа', 'часов')}` : `осталось ${Math.max(1, Math.round(ms / 60000))} мин`;
}
function daysLeftInWeek() {
  const d = new Date();
  const left = 7 - ((d.getDay() + 6) % 7);
  return left <= 1 ? 'последний день' : `ещё ${pl(left, 'день', 'дня', 'дней')}`;
}

export default function Friends() {
  const { user, ready } = useAuth();
  if (!ready) return <div><PageHeader title="Вызов друзьям" /><Spinner /></div>;
  if (!user) {
    return (
      <div>
        <PageHeader title="Вызов друзьям" subtitle="Добавляйте друзей, смотрите, кто сейчас занимается, и соревнуйтесь в дуэлях и недельных гонках." />
        <Empty icon={<Swords size={34} />} title="Нужен аккаунт" text="Друзья и вызовы работают через аккаунт: так друг сможет найти вас по нику.">
          <Link to="/auth" className="btn btn-primary">Войти или создать аккаунт</Link>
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
        if (g.kind === 'duel') toast(`Победа в дуэли с ${g.name}! +${DUEL_WIN_XP} XP`, { kind: 'success', icon: '🏆', ms: 4500 });
        else toast(`Вы выиграли недельную гонку у ${g.name}!`, { kind: 'success', icon: '🏁', ms: 4500 });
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
      setMsg({ ok: true, text: r.status === 'friends' ? `Вы с ${n} теперь друзья!` : `Заявка для ${n} отправлена. Как только примут — вы появитесь друг у друга в списке.` });
      setNick('');
      await load();
      refreshSocial();
    } catch (e) { setMsg({ ok: false, text: humanError(e) }); }
    setBusy(null);
  };

  const raceWith = useMemo(() => new Set((data?.r.current || []).map((x) => x.friend)), [data]);

  if (err && !data) return <div><PageHeader title="Вызов друзьям" /><Empty icon={<Users size={34} />} title="Не удалось загрузить" text={err}><button type="button" className="btn btn-primary" onClick={load}>Повторить</button></Empty></div>;
  if (!data) return <div><PageHeader title="Вызов друзьям" /><Spinner /></div>;

  const { f, d, r, s } = data;
  const online = f.friends.filter((x) => x.online).length;
  const inbox = f.incoming.length + d.incoming.length + r.current.filter((x) => x.status === 'pending' && !x.creator).length;

  return (
    <div className={cx('friends', f.friends.length > 0 && 'has-friends')}>
      <PageHeader
        title="Вызов друзьям"
        subtitle={f.friends.length ? `${pl(f.friends.length, 'друг', 'друга', 'друзей')}, ${online ? `${online} сейчас в сети` : 'сейчас никого нет в сети'}.` : 'Добавьте друга по нику или выберите из подсказок — и бросьте ему вызов.'}
        actions={<Link to="/leaders" className="btn btn-secondary btn-sm"><Trophy size={15} /> Рейтинг</Link>}
      />

      {/* ---------- Входящие ---------- */}
      <AnimatePresence initial={false}>
        {inbox > 0 && (
          <motion.section {...rise} className="card inbox">
            <h2 className="card-title"><Sparkles size={18} /> Вас ждут</h2>
            <ul className="f-list">
              {d.incoming.map((x) => (
                <li key={x.id} className="f-row">
                  <Avatar name={x.username} avatar={x.avatar} size={42} />
                  <div className="f-main">
                    <b>{x.username} вызывает на дуэль</b>
                    <span className="muted small">{COURSES[x.lang]?.flag} {x.level} · 10 заданий на время · {timeLeft(x.expires_at)}</span>
                  </div>
                  <div className="f-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(`/duel/${x.id}`)}><Play size={15} /> Играть</button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label="Отклонить дуэль" title="Отклонить" disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.duelClose(x.id), 'Дуэль отклонена')}><X size={18} /></button>
                  </div>
                </li>
              ))}
              {r.current.filter((x) => x.status === 'pending' && !x.creator).map((x) => (
                <li key={x.id} className="f-row">
                  <Avatar name={x.username} avatar={x.avatar} size={42} />
                  <div className="f-main">
                    <b>{x.username} зовёт в недельную гонку</b>
                    <span className="muted small">Кто наберёт больше опыта до воскресенья · {daysLeftInWeek()}</span>
                  </div>
                  <div className="f-actions">
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.raceRespond(x.id, true), 'Гонка началась! 🏁')}><Flag size={15} /> Принять</button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label="Отклонить гонку" title="Отклонить" disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.raceRespond(x.id, false))}><X size={18} /></button>
                  </div>
                </li>
              ))}
              {f.incoming.map((x) => (
                <li key={x.id} className="f-row">
                  <Avatar name={x.username} avatar={x.avatar} size={42} xp={x.xp} />
                  <div className="f-main">
                    <b>{x.username} хочет дружить</b>
                    <span className="muted small"><LevelBadge level={x.level || 'A1'} /> {x.xp} XP</span>
                  </div>
                  <div className="f-actions">
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.friendRespond(x.id, true), `${x.username} теперь ваш друг!`)}><Check size={15} /> Принять</button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label="Отклонить заявку" title="Отклонить" disabled={busy === x.id}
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
            <h2 className="card-title"><Users size={18} /> Друзья</h2>
            {f.friends.length === 0 ? (
              <p className="muted">Пока никого. Добавьте друга по нику справа — или выберите кого-то из подсказок.</p>
            ) : (
              <ul className="f-list">
                {f.friends.map((x) => (
                  <li key={x.id} className="f-row">
                    <button type="button" className="f-ava" onClick={() => setProfileOf(x.username)} aria-label={`Профиль ${x.username}`}>
                      <Avatar name={x.username} avatar={x.avatar} size={46} xp={x.xp} online={x.online} />
                    </button>
                    <div className="f-main">
                      <button type="button" className="f-name" onClick={() => setProfileOf(x.username)}>{x.username}</button>
                      <span className={cx('small', x.online ? 'c-ok' : 'muted')}>{seenText(x.online, x.last_seen)}</span>
                      <span className="muted small">
                        {x.week_xp} XP за неделю{x.streak ? ` · 🔥 ${x.streak}` : ''}
                        {(x.wins || x.losses) ? <> · дуэли <b className="c-ok">{x.wins}</b>:<b className="c-bad">{x.losses}</b></> : null}
                      </span>
                    </div>
                    <div className="f-actions">
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setDuelWith(x)}><Swords size={15} /> Дуэль</button>
                      {!raceWith.has(x.id) && (
                        <button type="button" className="btn btn-secondary btn-sm" disabled={busy === `race:${x.id}`}
                          onClick={() => act(`race:${x.id}`, () => backend.raceCreate(x.id), `Вызов на гонку отправлен ${x.username}`)}><Flag size={15} /> Гонка</button>
                      )}
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Удалить ${x.username} из друзей`} title="Удалить из друзей"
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
              <h2 className="card-title"><Flag size={18} /> Гонки недели <span className="muted small">· {daysLeftInWeek()}</span></h2>
              <ul className="race-list">
                {r.current.filter((x) => x.status === 'active' || x.creator).map((x) => {
                  const max = Math.max(1, x.my_xp, x.their_xp);
                  const lead = x.my_xp > x.their_xp ? 'me' : x.my_xp < x.their_xp ? 'them' : null;
                  return (
                    <li key={x.id} className="race">
                      <div className="race-head">
                        <b>Вы против {x.username}</b>
                        <span className="muted small">{x.status === 'pending' ? 'ждём, когда примет вызов' : lead === 'me' ? 'вы впереди 🏆' : lead === 'them' ? `впереди ${x.username}` : 'пока поровну'}</span>
                      </div>
                      <div className="race-track">
                        <span className="race-who">Вы</span>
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
              <h2 className="card-title"><Hourglass size={18} /> Ждём ответа</h2>
              <ul className="f-list">
                {d.outgoing.map((x) => (
                  <li key={x.id} className="f-row">
                    <Avatar name={x.username} avatar={x.avatar} size={38} />
                    <div className="f-main">
                      <b>Дуэль с {x.username}</b>
                      <span className="muted small">Ваш результат: {x.my_score}/10 за {fmtTime(x.my_ms)} · {timeLeft(x.expires_at)}</span>
                    </div>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.duelClose(x.id), 'Дуэль отменена')}>Отменить</button>
                  </li>
                ))}
                {f.outgoing.map((x) => (
                  <li key={x.id} className="f-row">
                    <Avatar name={x.username} avatar={x.avatar} size={38} xp={x.xp} />
                    <div className="f-main">
                      <b>{x.username}</b>
                      <span className="muted small"><Clock size={12} /> заявка в друзья отправлена</span>
                    </div>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy === x.id}
                      onClick={() => act(x.id, () => backend.friendRemove(x.id), 'Заявка отозвана')}>Отозвать</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* ---------- История ---------- */}
          {(d.history.length > 0 || r.past.length > 0) && (
            <section className="card">
              <h2 className="card-title"><Crown size={18} /> История</h2>
              <ul className="history">
                {d.history.slice(0, 12).map((x) => (
                  <li key={x.id} className={cx('hist', x.result && `hist-${x.result}`)}>
                    <span className="hist-mark">{x.result === 'win' ? '🏆' : x.result === 'loss' ? '💪' : x.result === 'draw' ? '🤝' : '⌛'}</span>
                    <span className="hist-text">
                      Дуэль с <b>{x.username}</b>
                      <span className="muted small">
                        {x.state === 'done' ? `${x.my_score}:${x.their_score} · ${x.result === 'win' ? `победа, +${DUEL_WIN_XP} XP` : x.result === 'loss' ? 'поражение' : 'ничья'}`
                          : x.state === 'expired' ? 'время вышло' : x.state === 'declined' ? 'отклонена' : 'отменена'}
                      </span>
                    </span>
                  </li>
                ))}
                {r.past.map((x) => (
                  <li key={x.id} className={cx('hist', `hist-${x.result}`)}>
                    <span className="hist-mark">{x.result === 'win' ? '🏁' : x.result === 'loss' ? '💪' : '🤝'}</span>
                    <span className="hist-text">
                      Гонка с <b>{x.username}</b>
                      <span className="muted small">{x.my_xp} : {x.their_xp} XP · {x.result === 'win' ? 'победа' : x.result === 'loss' ? 'поражение' : 'ничья'}</span>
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
            <h2 className="card-title"><UserPlus size={18} /> Добавить друга</h2>
            <form className="row gap-s" onSubmit={(e) => { e.preventDefault(); sendRequest(nick); }}>
              <div className="input-icon">
                <Search size={16} />
                <input className="input" value={nick} onChange={(e) => { setNick(e.target.value); setMsg(null); }} placeholder="Ник друга" maxLength={20}
                  autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label="Ник друга" />
              </div>
              <button type="submit" className="btn btn-primary" disabled={!nick.trim() || busy === 'req'}>Добавить</button>
            </form>
            {msg && <p className={cx('small mt-s', msg.ok ? 'c-ok' : 'c-bad')} role="status">{msg.text}</p>}
          </section>

          {s.length > 0 && (
            <section className="card">
              <h2 className="card-title"><Users size={18} /> Возможно, вам будет интересно</h2>
              <ul className="f-list">
                {s.map((x) => (
                  <li key={x.id} className="f-row">
                    <button type="button" className="f-ava" onClick={() => setProfileOf(x.username)} aria-label={`Профиль ${x.username}`}>
                      <Avatar name={x.username} avatar={x.avatar} size={38} xp={x.xp} />
                    </button>
                    <div className="f-main">
                      <button type="button" className="f-name" onClick={() => setProfileOf(x.username)}>{x.username}</button>
                      <span className="muted small">{x.level || 'A1'} · {x.xp} XP</span>
                    </div>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy === 'req'} onClick={() => sendRequest(x.username)}>
                      <UserPlus size={15} /> Добавить
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card how">
            <h2 className="card-title">Как устроены вызовы</h2>
            <p><b>⚔️ Дуэль.</b> Вы проходите 10 заданий на время, друг получает те же задания и 48 часов на ответ. Побеждает тот, у кого больше правильных ответов, а при равенстве — кто быстрее. Победителю +{DUEL_WIN_XP} XP.</p>
            <p><b>🏁 Недельная гонка.</b> Кто наберёт больше опыта с понедельника по воскресенье. Прогресс обоих виден в реальном времени.</p>
            <p className="muted small">Статус «в сети» видят только друзья. Его можно скрыть в настройках.</p>
          </section>
        </div>
      </div>

      <DuelSetup friend={duelWith} onClose={() => setDuelWith(null)} />
      <PublicProfile username={profileOf} onClose={() => { setProfileOf(null); load(); }} />
      <Modal
        open={!!confirmRemove} onClose={() => setConfirmRemove(null)} title="Удалить из друзей?"
        actions={<>
          <button type="button" className="btn btn-secondary" onClick={() => setConfirmRemove(null)}>Отмена</button>
          <button type="button" className="btn btn-danger" onClick={() => { const x = confirmRemove; setConfirmRemove(null); act(`rm:${x.id}`, () => backend.friendRemove(x.id), `${x.username} удалён из друзей`); }}>Удалить</button>
        </>}
      >
        <p>{confirmRemove?.username} пропадёт из списка друзей, а незавершённые дуэли и гонки с ним отменятся. Добавить снова можно в любой момент.</p>
      </Modal>
    </div>
  );
}

// Выбор уровня дуэли
function DuelSetup({ friend, onClose }) {
  const navigate = useNavigate();
  const { open } = usePlus();
  const prefLevel = useStore((s) => s.profile.level) || 'A1';
  const myLevel = open || isFreeLevel(prefLevel) ? prefLevel : 'A2';
  const [level, setLevel] = useState(myLevel);
  useEffect(() => { if (friend) setLevel(myLevel); }, [friend, myLevel]);
  return (
    <Modal
      open={!!friend} onClose={onClose} title={friend ? `Дуэль с ${friend.username}` : ''}
      actions={<>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Отмена</button>
        <button type="button" className="btn btn-primary" onClick={() => navigate(`/duel/new/${encodeURIComponent(friend.id)}/${level}?name=${encodeURIComponent(friend.username)}`)}>
          <Swords size={16} /> Начать
        </button>
      </>}
    >
      <p className="muted">Сначала вы проходите 10 заданий на время, потом друг получает такие же. Язык дуэли — {COURSES[LANG].acc}.</p>
      <div className="level-pick" role="radiogroup" aria-label="Уровень заданий">
        {LEVEL_IDS.map((l) => (
          <button key={l} type="button" role="radio" aria-checked={level === l} disabled={!open && !isFreeLevel(l)} title={!open && !isFreeLevel(l) ? 'Уровни B1–B2 — с подпиской NeoDeo Plus' : undefined} className={cx('level-opt', level === l && 'on')} onClick={() => setLevel(l)}>
            <b>{l}{!open && !isFreeLevel(l) ? ' 🔒' : ''}</b><span>{{ A1: 'Начальный', A2: 'Базовый', B1: 'Средний', B2: 'Выше среднего' }[l]}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
