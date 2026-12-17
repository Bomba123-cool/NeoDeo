// Рейтинг пользователей
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Flame, Trophy } from 'lucide-react';
import { PageHeader, Segmented, Spinner, Empty, LevelBadge } from '../components/ui.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { PublicProfile } from '../components/PublicProfile.jsx';
import { backend, accountsEnabled, humanError } from '../lib/backend.js';
import { useAuth } from '../lib/auth.jsx';
import { ChallengeBoard } from './Challenge.jsx';
import { t } from '../i18n/index.js';

const TABS = [{ value: 'week', label: t('Неделя') }, { value: 'all', label: t('Всё время') }, { value: 'challenge', label: t('Вызов дня') }];

export default function Leaders() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'week';
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null);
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
        <PageHeader title={t('Рейтинг')} />
        <Empty icon={<Trophy size={34} />} title={t('Рейтинг скоро появится')} text={t('Сервер аккаунтов ещё не подключён. Ваш прогресс сохраняется на этом устройстве.')} />
      </div>
    );
  }
  return (
    <div>
      <PageHeader title={t('Рейтинг')} subtitle={t('Соревнуйтесь с другими учениками: опыт за неделю, за всё время и результаты вызова дня.')} />
      <Segmented className="level-seg" label={t('Период')} value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} options={TABS} />
      {!user && (
        <div className="card cta-inline">
          <span>{t('Создайте бесплатный аккаунт, чтобы попасть в рейтинг.')}</span>
          <Link to="/auth?mode=register" className="btn btn-primary btn-sm">{t('Создать')}</Link>
        </div>
      )}
      <AnimatePresence mode="wait">
        <motion.div key={tab + String(!!data)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {err ? <p className="muted">{err}</p>
            : !data ? <Spinner />
              : tab === 'challenge' ? <ChallengeBoard board={data} onOpen={setOpen} />
                : !data.rows.length ? <Empty title={t('Пока пусто')} text={t('Здесь появятся ученики, набравшие опыт.')} />
                  : (
                    <>
                      <div className="podium">
                        {[1, 0, 2].map((i) => data.rows[i] && (
                          <button type="button" key={i} className={`podium-col p${i + 1}${data.rows[i].me ? ' me' : ''}`} onClick={() => setOpen(data.rows[i].username)}>
                            <Avatar name={data.rows[i].username} avatar={data.rows[i].avatar} size={i === 0 ? 64 : 52} xp={data.rows[i].total ?? null} />
                            <b>{data.rows[i].username}</b>
                            <span className="muted small">{data.rows[i].xp} XP</span>
                            <div className="podium-step">{i + 1}</div>
                          </button>
                        ))}
                      </div>
                      <div className="board">
                        {data.rows.slice(3).map((r) => (
                          <button type="button" key={r.rank} className={`board-row board-btn${r.me ? ' me' : ''}`} onClick={() => setOpen(r.username)}>
                            <span className="rank">{r.rank}</span>
                            <Avatar name={r.username} avatar={r.avatar} size={30} xp={r.total ?? null} />
                            <span className="board-name">{r.username} <LevelBadge level={r.level} /></span>
                            {r.streak > 0 && <span className="board-sub"><Flame size={13} /> {r.streak}</span>}
                            <span className="board-val">{r.xp} XP</span>
                          </button>
                        ))}
                        {data.me && data.me.rank > 50 && (
                          <div className="board-row me"><span className="rank">{data.me.rank}</span><span className="board-name">{t('Вы')}</span><span className="board-val">{data.me.xp} XP</span></div>
                        )}
                      </div>
                    </>
                  )}
        </motion.div>
      </AnimatePresence>
      <PublicProfile username={open} onClose={() => setOpen(null)} />
    </div>
  );
}
