// Рейтинг пользователей
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Flame, Trophy } from 'lucide-react';
import { PageHeader, Segmented, Spinner, Empty, LevelBadge } from '../components/ui.jsx';
import { Avatar } from '../components/Layout.jsx';
import { backend, accountsEnabled, humanError } from '../lib/backend.js';
import { useAuth } from '../lib/auth.jsx';
import { ChallengeBoard } from './Challenge.jsx';

const TABS = [{ value: 'week', label: 'Неделя' }, { value: 'all', label: 'Всё время' }, { value: 'challenge', label: 'Вызов дня' }];

export default function Leaders() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'week';
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!accountsEnabled) return undefined;
    let alive = true;
    setData(null); setErr('');
    (tab === 'challenge' ? backend.challengeBoard() : backend.leaderboard(tab))
      .then((d) => alive && setData(d))
      .catch((e) => alive && setErr(humanError(e)));
    return () => { alive = false; };
  }, [tab, user]);

  if (!accountsEnabled) {
    return (
      <div>
        <PageHeader title="Рейтинг" />
        <Empty icon={<Trophy size={34} />} title="Рейтинг скоро появится" text="Сервер аккаунтов ещё не подключён. Ваш прогресс сохраняется на этом устройстве." />
      </div>
    );
  }
  return (
    <div>
      <PageHeader title="Рейтинг" subtitle="Соревнуйтесь с другими учениками: опыт за неделю, за всё время и результаты вызова дня." />
      <Segmented className="level-seg" label="Период" value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} options={TABS} />
      {!user && (
        <div className="card cta-inline">
          <span>Создайте бесплатный аккаунт, чтобы попасть в рейтинг.</span>
          <Link to="/auth?mode=register" className="btn btn-primary btn-sm">Создать</Link>
        </div>
      )}
      <AnimatePresence mode="wait">
        <motion.div key={tab + String(!!data)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {err ? <p className="muted">{err}</p>
            : !data ? <Spinner />
              : tab === 'challenge' ? <ChallengeBoard board={data} />
                : !data.rows.length ? <Empty title="Пока пусто" text="Здесь появятся ученики, набравшие опыт." />
                  : (
                    <>
                      <div className="podium">
                        {[1, 0, 2].map((i) => data.rows[i] && (
                          <div key={i} className={`podium-col p${i + 1}${data.rows[i].me ? ' me' : ''}`}>
                            <Avatar name={data.rows[i].username} size={i === 0 ? 64 : 52} />
                            <b>{data.rows[i].username}</b>
                            <span className="muted small">{data.rows[i].xp} XP</span>
                            <div className="podium-step">{i + 1}</div>
                          </div>
                        ))}
                      </div>
                      <div className="board">
                        {data.rows.slice(3).map((r) => (
                          <div key={r.rank} className={`board-row${r.me ? ' me' : ''}`}>
                            <span className="rank">{r.rank}</span>
                            <Avatar name={r.username} size={30} />
                            <span className="board-name">{r.username} <LevelBadge level={r.level} /></span>
                            {r.streak > 0 && <span className="board-sub"><Flame size={13} /> {r.streak}</span>}
                            <span className="board-val">{r.xp} XP</span>
                          </div>
                        ))}
                        {data.me && data.me.rank > 50 && (
                          <div className="board-row me"><span className="rank">{data.me.rank}</span><span className="board-name">Вы</span><span className="board-val">{data.me.xp} XP</span></div>
                        )}
                      </div>
                    </>
                  )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
