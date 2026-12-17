// Незаконченное: упражнения, брошенные на середине, и отложенные задания на произношение
import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import { Hourglass, Mic, Play, X, ListChecks } from 'lucide-react';
import { useStore, dropLater } from '../lib/store.js';
import { PageHeader, Empty } from '../components/ui.jsx';
import { pl } from '../lib/utils.js';
import { t, UI_LANG } from '../i18n/index.js';

function when(at) {
  const d = new Date(at);
  const now = new Date();
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  const time = d.toLocaleTimeString(UI_LANG.locale, { hour: '2-digit', minute: '2-digit' });
  if (diff <= 0) return t('сегодня в {time}', { time });
  if (diff === 1) return t('вчера в {time}', { time });
  return d.toLocaleDateString(UI_LANG.locale, { day: 'numeric', month: 'long' });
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
      <PageHeader title={t('Незаконченное')} subtitle={t('Упражнения, которые вы не довели до конца, и задания на произношение, отложенные на потом.')} />
      {list.length === 0 ? (
        <Empty icon={<Hourglass size={34} />} title={t('Всё закончено')} text={t('Если выйти из упражнения на середине или нажать «Не могу говорить сейчас», оставшиеся задания появятся здесь.')}>
          <Link to="/learn" className="btn btn-primary">{t('Перейти к курсу')}</Link>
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
                        ? t('Отложено {tasks} на произношение', { tasks: pl(speak, 'задание', 'задания', 'заданий') })
                        : t('Осталось {tasks}', { tasks: pl(e.items.length, 'задание', 'задания', 'заданий') }) + (speak ? t(', из них на произношение — {n}', { n: speak }) : '')}
                      {' · '}{when(e.at)}
                    </span>
                  </div>
                  <div className="later-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(e.path, { state: { resume: true } })}>
                      <Play size={15} /> {t('Продолжить')}
                    </button>
                    <button type="button" className="icon-btn icon-btn-sm" onClick={() => dropLater(e.key)} aria-label={t('Убрать «{title}» из незаконченного', { title: e.title })} title={t('Убрать')}>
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
