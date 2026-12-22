// Праздничное окно: новые достижения или новый уровень профиля
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { useCelebrations, dismissCelebration } from '../lib/celebrate.js';
import { ACHIEVEMENTS } from '../data/index.js';
import { FRAMES, TITLES, titleOf, levelStart } from '../lib/levels.js';
import { useAuth } from '../lib/auth.jsx';
import { Confetti } from './ui.jsx';
import { Avatar } from './Avatar.jsx';
import { sfx } from '../lib/sounds.js';
import { pl } from '../lib/utils.js';
import { t } from '../i18n/index.js';

export function Celebration() {
  const { queue, busy } = useCelebrations();
  const head = busy ? null : queue[0];
  // Несколько достижений подряд показываем одним окном
  let n = 0;
  while (head?.type === 'ach' && n < queue.length && queue[n].type === 'ach') n++;
  const items = !head ? [] : head.type === 'ach' ? queue.slice(0, n) : [head];
  const btn = useRef(null);
  const close = () => { for (let i = 0; i < items.length; i++) dismissCelebration(); };

  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; });

  const key = head ? `${head.type}:${head.id}` : '';
  useEffect(() => {
    if (!key) return undefined;
    sfx.fanfare();
    const t = setTimeout(() => btn.current?.focus(), 50);
    const onKey = (e) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => { clearTimeout(t); document.removeEventListener('keydown', onKey); };
  }, [key]);

  return (
    <AnimatePresence>
      {head && (
        <motion.div key={key} className="celebrate-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: 0.15 } }}
          onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <Confetti count={36} />
          <motion.div className="celebrate" role="dialog" aria-modal="true" aria-labelledby="celebrate-title"
            initial={{ opacity: 0, scale: 0.8, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.15 } }}
            transition={{ type: 'spring', stiffness: 380, damping: 24 }}>
            {head.type === 'level' ? <LevelUp level={head.id} /> : <Achievements ids={items.map((x) => x.id)} />}
            <div className="celebrate-actions">
              <button ref={btn} type="button" className="btn btn-primary btn-lg" onClick={close}>{t('Отлично!')}</button>
              <Link to="/profile" className="link" onClick={close}>
                {head.type === 'level' ? t('Уровни и рамки') : t('Все достижения')} <ArrowRight size={14} />
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Achievements({ ids }) {
  const list = ids.map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter(Boolean);
  if (list.length === 1) {
    const [a] = list;
    return (
      <>
        <motion.span className="celebrate-icon" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.1 }}>{a.icon}</motion.span>
        <span className="eyebrow">{t('Новое достижение')}</span>
        <h2 id="celebrate-title">{a.title}</h2>
        <p className="muted">{a.desc}</p>
      </>
    );
  }
  return (
    <>
      <span className="eyebrow">{t('Новые достижения')}</span>
      <h2 id="celebrate-title">{t('Сразу {count}!', { count: pl(list.length, 'достижение', 'достижения', 'достижений') })}</h2>
      <div className="celebrate-list">
        {list.map((a, i) => (
          <motion.div key={a.id} className="celebrate-ach" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.06 }}>
            <span>{a.icon}</span><b>{a.title}</b><small className="muted">{a.desc}</small>
          </motion.div>
        ))}
      </div>
    </>
  );
}

function LevelUp({ level }) {
  const { user, profile } = useAuth();
  const frame = FRAMES.find((f) => f.level === level);
  const title = TITLES.find(([l]) => l === level);
  return (
    <>
      <motion.span className="celebrate-level" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.1 }}>
        {level}
      </motion.span>
      <span className="eyebrow">{t('Новый уровень')}</span>
      <h2 id="celebrate-title">{t('Уровень {level}', { level })}</h2>
      <p className="muted">{title ? t('Звание: {title} — новое!', { title: <b>{titleOf(level)}</b> }) : t('Звание: {title}', { title: <b>{titleOf(level)}</b> })}</p>
      {frame && (
        <div className="celebrate-frame">
          <Avatar name={user && profile?.username ? profile.username : t('Вы')} avatar={profile?.avatar} size={56} xp={levelStart(level)} />
          <span>{t('Открыта рамка для аватарки: {frame}', { frame: <b>{frame.name}</b> })}</span>
        </div>
      )}
    </>
  );
}
