// Публичный профиль ученика (открывается из рейтинга)
import { useEffect, useState } from 'react';
import { Flame, Sparkles, BookOpen, Trophy, UserPlus, Check, Clock } from 'lucide-react';
import { Modal, Spinner, LevelBadge } from './ui.jsx';
import { Avatar } from './Avatar.jsx';
import { backend, humanError } from '../lib/backend.js';
import { ACHIEVEMENTS } from '../data/index.js';
import { plural } from '../lib/utils.js';
import { playerLevel } from '../lib/levels.js';
import { seenText } from '../lib/social.js';
import { useAuth } from '../lib/auth.jsx';

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const fmtDate = (d) => { const [y, m, day] = String(d).split('-').map(Number); return `${day} ${MONTHS[m - 1]} ${y}`; };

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
          : data === null ? <p className="muted">Профиль не найден.</p>
            : (
              <div className="pp">
                <div className="pp-head">
                  <Avatar name={data.username} avatar={data.avatar} size={84} xp={data.xp} online={data.online ?? null} />
                  <div>
                    <div className="row gap-s wrap">
                      <LevelBadge level={data.level || 'A1'} />
                      <span className="tag">Ур. {playerLevel(data.xp).level} · {playerLevel(data.xp).title}</span>
                    </div>
                    <p className="muted small mt-s">С нами с {fmtDate(data.joined)}</p>
                    {data.relation === 'friends' && data.online != null && <p className={data.online ? 'small c-ok' : 'small muted'}>{seenText(data.online, data.last_seen)}</p>}
                  </div>
                </div>
                {user && data.relation !== 'self' && (
                  <div className="pp-friend">
                    {data.relation === 'friends' ? <span className="tag tag-ok"><Check size={14} /> Вы друзья</span>
                      : data.relation === 'sent' ? <span className="tag"><Clock size={14} /> Заявка отправлена</span>
                        : (
                          <button type="button" className="btn btn-primary btn-sm" onClick={addFriend} disabled={sending}>
                            <UserPlus size={15} /> {data.relation === 'incoming' ? 'Принять заявку' : 'Добавить в друзья'}
                          </button>
                        )}
                  </div>
                )}
                <div className="pp-stats">
                  <div><Sparkles size={16} className="c-xp" /><b>{data.xp}</b><span>XP</span></div>
                  <div><Flame size={16} className="c-streak" /><b>{data.streak}</b><span>{plural(data.streak, 'день', 'дня', 'дней')} подряд</span></div>
                  <div><BookOpen size={16} className="c-accent" /><b>{data.words}</b><span>{plural(data.words, 'слово', 'слова', 'слов')}</span></div>
                  <div><Trophy size={16} className="c-ok" /><b>{data.rank ? `#${data.rank}` : '—'}</b><span>в рейтинге</span></div>
                </div>
                {ach.length > 0 && (
                  <>
                    <h4 className="pp-sub">Достижения · {ach.length}</h4>
                    <div className="pp-ach">{ach.map((a) => <span key={a.id} className="tag" title={a.desc}>{a.icon} {a.title}</span>)}</div>
                  </>
                )}
              </div>
            )}
    </Modal>
  );
}
