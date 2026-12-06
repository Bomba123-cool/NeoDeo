// Интервальное повторение
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Repeat2, Brain, Sprout, TreeDeciduous, ArrowRight, Dumbbell } from 'lucide-react';
import { useStore, dueIds, knownCount, getState } from '../lib/store.js';
import { PageHeader, Empty } from '../components/ui.jsx';
import { Session } from '../exercises/Session.jsx';
import { reviewItems, practiceKnownItems } from '../exercises/generators.js';
import { addDays, today, pl } from '../lib/utils.js';
import { strength } from '../lib/srs.js';

const DAY = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export default function Review() {
  const s = useStore();
  const due = dueIds(s);
  const known = knownCount(s);
  const cards = Object.values(s.srs);
  const groups = [1, 2, 3].map((n) => cards.filter((c) => strength(c) === n).length);
  const t = today();
  const forecast = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(t, i);
    const n = cards.filter((c) => (i === 0 ? c.d <= d : c.d === d)).length;
    const [y, m, dd] = d.split('-').map(Number);
    return { d, n, label: i === 0 ? 'сег.' : DAY[new Date(y, m - 1, dd).getDay()] };
  });
  const max = Math.max(1, ...forecast.map((f) => f.n));

  return (
    <div>
      <PageHeader title="Повторение" subtitle="Слова возвращаются именно тогда, когда вы начинаете их забывать. Так они переходят в долговременную память." />
      {known === 0 ? (
        <Empty icon={<Sprout size={34} />} title="Пока нечего повторять" text="Пройдите урок любой темы — выученные слова появятся здесь.">
          <Link to="/learn" className="btn btn-primary">Перейти к курсу</Link>
        </Empty>
      ) : (
        <>
          <motion.div className="card review-hero" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="review-count">
              <Repeat2 size={30} />
              <div>
                <b>{due.length}</b>
                <span>{due.length ? `${pl(due.length, 'слово', 'слова', 'слов').replace(/^\d+ /, '')} на сегодня` : 'на сегодня всё повторено'}</span>
              </div>
            </div>
            {due.length > 0 ? (
              <Link to="/review/session" className="btn btn-primary btn-lg">Повторить <ArrowRight size={18} /></Link>
            ) : (
              <Link to="/review/practice" className="btn btn-secondary btn-lg"><Dumbbell size={18} /> Свободная тренировка</Link>
            )}
          </motion.div>

          <div className="strength-grid">
            <div className="card st-card"><Sprout size={22} className="c-s1" /><b>{groups[0]}</b><span>новые</span></div>
            <div className="card st-card"><Brain size={22} className="c-s2" /><b>{groups[1]}</b><span>закрепляются</span></div>
            <div className="card st-card"><TreeDeciduous size={22} className="c-s3" /><b>{groups[2]}</b><span>прочно</span></div>
          </div>

          <h3 className="section-title">Прогноз на неделю</h3>
          <div className="card forecast">
            {forecast.map((f) => (
              <div key={f.d} className="fc-col">
                <span className="fc-n">{f.n || ''}</span>
                <motion.span className="fc-bar" initial={{ height: 0 }} animate={{ height: `${(f.n / max) * 100}%` }} transition={{ duration: 0.5 }} />
                <span className="fc-label">{f.label}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function ReviewSession() {
  const navigate = useNavigate();
  return (
    <Session
      title="Повторение"
      back="/review"
      make={() => {
        const ids = dueIds(getState()).slice(0, Math.max(10, getState().settings.sessionLen + 4));
        return reviewItems(ids);
      }}
      srs
      countReviews
      emptyText="На сегодня всё повторено!"
      xpPer={8}
      onFinish={() => {}}
      doneLabel="Готово"
      doneTo="/review"
      key="review"
    />
  );
}

export function ReviewPractice() {
  return <Session title="Свободная тренировка" back="/review" make={() => practiceKnownItems(10)} srs countReviews xpPer={6} doneTo="/review" />;
}
