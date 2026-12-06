// Незаконченное: упражнения, брошенные на середине, и отложенные задания на произношение
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import { Hourglass, Mic, Play, X, ListChecks } from 'lucide-react';
import { useStore, dropLater } from '../lib/store.js';
import { PageHeader, Empty } from '../components/ui.jsx';
import { pl } from '../lib/utils.js';

function when(at) {
  const d = new Date(at);
  const now = new Date();
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  if (diff <= 0) return `сегодня в ${time}`;
  if (diff === 1) return `вчера в ${time}`;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

export default function Unfinished() {
  const navigate = useNavigate();
  const later = useStore((s) => s.later);
  const list = useMemo(
    () => Object.entries(later || {}).map(([key, e]) => ({ key, ...e })).sort((a, b) => b.at - a.at),
    [later],
  );

  return (
    <div>
      <PageHeader title="Незаконченное" subtitle="Упражнения, которые вы не довели до конца, и задания на произношение, отложенные на потом." />
      {list.length === 0 ? (
        <Empty icon={<Hourglass size={34} />} title="Всё закончено" text="Если выйти из упражнения на середине или нажать «Не могу говорить сейчас», оставшиеся задания появятся здесь.">
          <Link to="/learn" className="btn btn-primary">Перейти к курсу</Link>
        </Empty>
      ) : (
        <ul className="later-list">
          <AnimatePresence initial={false}>
            {list.map((e) => {
              const speak = e.items.filter((it) => it.kind === 'speak').length;
              const onlySpeak = speak === e.items.length;
              return (
                <motion.li
                  key={e.key}
                  layout
                  className="card later-item"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0, padding: 0 }}
                >
                  <span className={onlySpeak ? 'tile-icon t-pink' : 'tile-icon t-blue'}>
                    {onlySpeak ? <Mic size={20} /> : <ListChecks size={20} />}
                  </span>
                  <div className="later-text">
                    <b>{e.title}</b>
                    <span className="muted small">
                      {onlySpeak
                        ? `Отложено ${pl(speak, 'задание', 'задания', 'заданий')} на произношение`
                        : `Осталось ${pl(e.items.length, 'задание', 'задания', 'заданий')}${speak ? `, из них на произношение — ${speak}` : ''}`}
                      {' · '}{when(e.at)}
                    </span>
                  </div>
                  <div className="later-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(e.path, { state: { resume: true } })}>
                      <Play size={15} /> Продолжить
                    </button>
                    <button type="button" className="icon-btn icon-btn-sm" onClick={() => dropLater(e.key)} aria-label={`Убрать «${e.title}» из незаконченного`} title="Убрать">
                      <X size={18} />
                    </button>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
