// Публичный профиль ученика (открывается из рейтинга)
import { useEffect, useState } from 'react';
import { Flame, Sparkles, BookOpen, Trophy } from 'lucide-react';
import { Modal, Spinner, LevelBadge } from './ui.jsx';
import { Avatar } from './Avatar.jsx';
import { backend, humanError } from '../lib/backend.js';
import { ACHIEVEMENTS } from '../data/index.js';
import { plural } from '../lib/utils.js';

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const fmtDate = (d) => { const [y, m, day] = String(d).split('-').map(Number); return `${day} ${MONTHS[m - 1]} ${y}`; };

export function PublicProfile({ username, onClose }) {
  const [data, setData] = useState(undefined);
  const [err, setErr] = useState('');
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
                  <Avatar name={data.username} avatar={data.avatar} size={84} />
                  <div>
                    <LevelBadge level={data.level || 'A1'} />
                    <p className="muted small mt-s">С нами с {fmtDate(data.joined)}</p>
                  </div>
                </div>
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
