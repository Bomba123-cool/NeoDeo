// Разговор: переписка-сценка. Собеседник говорит, ученик выбирает уместный ответ.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { motion } from 'motion/react';
import { ArrowRight, Languages } from 'lucide-react';
import { talkById } from '../data/talks.js';
import { Result, SessionTop } from '../exercises/Session.jsx';
import { SpeakButton } from '../components/ui.jsx';
import { Neo } from '../components/Neo.jsx';
import { addXP, finishExercise, getState, markDone, recordAnswer } from '../lib/store.js';
import { currentStep } from '../lib/path.js';
import { useBusy } from '../lib/celebrate.js';
import { speak, stopSpeaking } from '../lib/speech.js';
import { sfx } from '../lib/sounds.js';
import { shuffle, cx } from '../lib/utils.js';
import { LANG } from '../data/course.js';
import { t } from '../i18n/index.js';

const say = (text) => { if (getState().settings.autoplay) speak(text); };

export default function Talk() {
  const { id } = useParams();
  const talk = talkById(id);
  return talk ? <Scene key={id} talk={talk} /> : <Navigate to="/learn" replace />;
}

function Scene({ talk }) {
  const navigate = useNavigate();
  const [run, setRun] = useState(0);
  const [n, setN] = useState(0); // номер реплики собеседника
  const [answered, setAnswered] = useState(false); // на текущую реплику уже ответили
  const [wrong, setWrong] = useState([]); // неподходящие ответы, которые уже пробовали
  const [peek, setPeek] = useState(false); // показать перевод
  const misses = useRef([]);
  const started = useRef(performance.now());
  const [result, setResult] = useState(null);
  const course = `/learn?level=${talk.level}`;
  const turn = talk.turns[n];
  const options = useMemo(() => shuffle([turn.good, ...turn.bad]), [turn, run]);
  useBusy(!result);

  useEffect(() => { if (result) return undefined; const id = setTimeout(() => say(turn.say.nl), 450); return () => { clearTimeout(id); stopSpeaking(); }; }, [turn, result]);
  // Последняя реплика всегда над кнопками: прокручиваем страницу до конца
  useEffect(() => { window.scrollTo(0, document.documentElement.scrollHeight); }, [n, answered, wrong, peek]);

  const pick = (o) => {
    if (answered || wrong.includes(o)) return;
    const ok = o === turn.good;
    if (!wrong.length) { recordAnswer(ok); if (!ok) misses.current.push({ item: { title: turn.say.ru }, correct: turn.good.nl }); }
    if (ok) { sfx.ok(); say(o.nl); setAnswered(true); } else { sfx.bad(); setWrong([...wrong, o]); }
  };
  const next = () => {
    if (n + 1 < talk.turns.length) { setN(n + 1); setAnswered(false); setWrong([]); setPeek(false); return; }
    const total = talk.turns.length;
    const correct = total - misses.current.length;
    const pct = Math.round((correct / total) * 100);
    const xp = correct * 10 + 10 + (pct === 100 ? 10 : 0);
    addXP(xp);
    finishExercise(`talk:${talk.id}`, pct);
    markDone(`talk:${talk.id}`);
    sfx.done();
    setResult({ correct, total, pct, xp, ms: performance.now() - started.current, bestCombo: 0, comboXp: 0 });
  };
  const again = () => { misses.current = []; started.current = performance.now(); setResult(null); setN(0); setAnswered(false); setWrong([]); setPeek(false); setRun(run + 1); };

  const title = `${talk.icon} ${talk.title}`;
  if (result) {
    return (
      <Result
        title={title} r={result} mistakes={misses.current} onRetry={again} exitTo={course}
        doneTo={currentStep(getState(), talk.level)?.step.to || course} doneLabel={t('Следующий шаг')}
      />
    );
  }
  const last = wrong.at(-1);
  return (
    <div className="session">
      <SessionTop title={title} onClose={() => navigate(course)} value={(n + (answered ? 1 : 0)) / talk.turns.length} right={<span className="counter">{n + 1} / {talk.turns.length}</span>} />
      <div className="session-body chat-body">
        <div className="chat" aria-live="polite">
          <p className="chat-who muted small">{talk.who}</p>
          {talk.turns.slice(0, n + 1).map((x, i) => (
            <div key={i} className="chat-turn">
              <motion.div className="chat-row" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <Neo mood={i === n && last && !answered ? 'think' : 'happy'} size={44} />
                <div className="chat-bubble">
                  <span lang={LANG}>{x.say.nl}</span>
                  {(peek || i < n || answered) && <span className="muted small">{x.say.ru}</span>}
                </div>
                {i === n && <SpeakButton text={x.say.nl} size="sm" />}
              </motion.div>
              {(i < n || answered) && (
                <motion.div className="chat-row me" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                  <div className="chat-bubble"><span lang={LANG}>{x.good.nl}</span><span className="small">{x.good.ru}</span></div>
                </motion.div>
              )}
            </div>
          ))}
        </div>
        <div className="chat-answer">
          {answered ? (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={next} autoFocus>{n + 1 < talk.turns.length ? t('Дальше') : t('Закончить разговор')} <ArrowRight size={18} /></button>
          ) : (
            <>
              <div className="row between">
                <span className="item-title">{t('Что вы ответите?')}</span>
                {!peek && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPeek(true)}><Languages size={16} /> {t('Перевод')}</button>}
              </div>
              {last && <p className="chat-why" role="status">{t('Не подходит: {phrase} — это «{meaning}»', { phrase: <b lang={LANG}>{last.nl}</b>, meaning: last.ru })}</p>}
              <div className="opts opts-col">
                {options.map((o) => <button key={o.nl} type="button" className={cx('opt', wrong.includes(o) && 'wrong')} disabled={wrong.includes(o)} onClick={() => pick(o)} lang={LANG}>{o.nl}</button>)}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
