// Вызов дня: 10 одинаковых для всех заданий на время
import { useEffect, useState } from 'react';
import { Avatar } from '../components/Avatar.jsx';
import { PublicProfile } from '../components/PublicProfile.jsx';
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { Target, Timer, Trophy, ArrowRight, Lock } from 'lucide-react';
import { Session } from '../exercises/Session.jsx';
import { challengeItems, CHALLENGE_LEN } from '../exercises/generators.js';
import { PageHeader } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { backend, accountsEnabled, humanError } from '../lib/backend.js';
import { useStore, setState, bumpStat } from '../lib/store.js';
import { amsterdamDay, seeded, fmtTime } from '../lib/utils.js';
import { t, UI_LANG } from '../i18n/index.js';

export default function Challenge() {
  const day = amsterdamDay();
  const { user } = useAuth();
  const mine = useStore((s) => s.done[`challenge:${day}`]);
  const best = useStore((s) => s.best[`challenge:${day}`]);
  const [board, setBoard] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null);
  useEffect(() => {
    if (!accountsEnabled) return;
    backend.challengeBoard().then(setBoard).catch((e) => setErr(humanError(e)));
  }, [user]);
  return (
    <div>
      <PageHeader title={t('Вызов дня')} subtitle={t('Каждый день — новые 10 заданий, одинаковые для всех. В рейтинг идёт первая попытка: точность важнее скорости.')} />
      <motion.div className="card challenge-hero" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="ch-icon"><Target size={34} /></div>
        <div className="grow">
          <h2>{new Date().toLocaleDateString(UI_LANG.locale, { day: 'numeric', month: 'long' })}</h2>
          <p className="muted">{t('{n} заданий: словарь и грамматика уровней A1–A2.', { n: CHALLENGE_LEN })} {mine ? t('Ваш результат сегодня: {pct}%.', { pct: best ?? 0 }) : t('Вы ещё не проходили вызов сегодня.')}</p>
          {!user && accountsEnabled && <p className="small muted"><Lock size={13} /> {t('Чтобы попасть в рейтинг, {login}.', { login: <Link to="/auth?mode=login" className="link">{t('войдите')}</Link> })}</p>}
        </div>
        <Link to="/challenge/play" className="btn btn-primary btn-lg">{mine ? t('Пройти ещё раз') : t('Начать')} <ArrowRight size={18} /></Link>
      </motion.div>

      {accountsEnabled && (
        <>
          <h3 className="section-title">{t('Лучшие сегодня')}</h3>
          {err && <p className="muted">{err}</p>}
          {board && <ChallengeBoard board={board} onOpen={setOpen} />}
          <PublicProfile username={open} onClose={() => setOpen(null)} />
        </>
      )}
    </div>
  );
}

export function ChallengeBoard({ board, onOpen }) {
  if (!board.rows.length) return <p className="muted">{t('Сегодня ещё никто не проходил вызов. Станьте первым!')}</p>;
  return (
    <div className="board">
      {board.rows.map((r) => (
        <button type="button" key={`${r.rank}:${r.username}`} className={`board-row board-btn${r.me ? ' me' : ''}`} onClick={() => onOpen?.(r.username)} disabled={!onOpen}>
          <span className={`rank r${r.rank}`}>{r.rank}</span>
          <Avatar name={r.username} avatar={r.avatar} size={30} />
          <span className="board-name">{r.username}</span>
          <span className="board-val">{r.score}/{r.total}</span>
          <span className="board-sub"><Timer size={13} /> {fmtTime(r.ms)}</span>
        </button>
      ))}
      {board.me && !board.rows.some((r) => r.me) && (
        <div className="board-row me"><span className="rank">{board.me.rank}</span><span className="board-name">{t('Вы')}</span><span className="board-val">{board.me.score}/{board.me.total}</span></div>
      )}
    </div>
  );
}

export function ChallengePlay() {
  const day = amsterdamDay();
  const { user } = useAuth();
  const [rank, setRank] = useState(null);
  return (
    <Session
      title={t('Вызов дня')}
      back="/challenge"
      make={() => challengeItems(day, seeded(`neodeo:${day}`))}
      timer
      retryMistakes={false}
      later={false}
      storeKey={`challenge:${day}`}
      onFinish={async (r) => {
        setState((s) => ({ ...s, done: { ...s.done, [`challenge:${day}`]: day } }), { silent: true });
        bumpStat('challenges');
        if (!user) return;
        try { setRank(await backend.submitChallenge(r.correct, r.total, Math.round(r.ms))); }
        catch (e) { setRank({ error: humanError(e) }); }
      }}
      resultExtra={() => (
        !user ? <p className="small muted">{t('Войдите в аккаунт, чтобы результат попал в рейтинг.')}</p>
          : !rank ? <p className="small muted">{t('Отправляем результат…')}</p>
            : rank.error ? <p className="small muted">{rank.error}</p>
              : <p className="ok-text"><Trophy size={16} /> {rank.first ? t('Ваше место сегодня: {rank} из {players}', { rank: rank.rank, players: rank.players }) : t('В рейтинге учитывается первая попытка (место {rank}).', { rank: rank.rank })}</p>
      )}
      doneLabel={t('К рейтингу')}
      doneTo="/leaders?tab=challenge"
    />
  );
}
