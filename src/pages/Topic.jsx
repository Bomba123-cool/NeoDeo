// Тема словаря: список слов и упражнения
import { useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { GraduationCap, Layers, ListChecks, PenLine, Headphones, Mic, Shuffle, Lightbulb, Check, RotateCcw, ArrowLeft, ArrowRight } from 'lucide-react';
import { TOPIC, lockedTopic } from '../data/index.js';
import { PlusGate } from '../components/Plus.jsx';
import { useStore, setKnown, answerWord, addXP, finishExercise } from '../lib/store.js';
import { PageHeader, Nl, SpeakButton, Bar, LevelBadge } from '../components/ui.jsx';
import { Session, SessionTop } from '../exercises/Session.jsx';
import * as G from '../exercises/generators.js';
import { strength } from '../lib/srs.js';
import { speak } from '../lib/speech.js';
import { sfx } from '../lib/sounds.js';
import { cx, shuffle, pl } from '../lib/utils.js';
import { useNavigate } from 'react-router';
import { LANG, COURSE } from '../data/course.js';

export const TOPIC_MODES = [
  { id: 'lesson', icon: GraduationCap, title: 'Урок', desc: 'Смешанная тренировка — лучший старт', main: true },
  { id: 'cards', icon: Layers, title: 'Карточки', desc: 'Переворачивайте и запоминайте' },
  { id: 'quiz', icon: ListChecks, title: 'Тест', desc: 'Выберите перевод' },
  { id: 'match', icon: Shuffle, title: 'Пары', desc: 'Соедините слово и перевод' },
  { id: 'listen', icon: Headphones, title: 'На слух', desc: 'Узнайте слово по звучанию' },
  { id: 'write', icon: PenLine, title: 'Письмо', desc: `Напишите ${COURSE.adv}` },
  { id: 'speak', icon: Mic, title: 'Произношение', desc: 'Повторите вслух' },
];

export default function Topic() {
  const { id } = useParams();
  const t = TOPIC[id];
  const s = useStore();
  if (!t) return lockedTopic(id) ? <PlusGate title={lockedTopic(id).title} /> : <Navigate to="/learn" replace />;
  const known = t.words.filter((w) => s.known[w.id]).length;
  return (
    <div>
      <PageHeader
        back={`/learn?level=${t.level}`}
        eyebrow={<><LevelBadge level={t.level} /> <span lang={LANG}>{t.nl}</span></>}
        title={<><span className="title-emoji">{t.icon}</span> {t.title}</>}
        subtitle={`${pl(t.words.length, 'слово', 'слова', 'слов')} · выучено ${known}`}
      />
      <Bar value={known / t.words.length} className="mb" />
      <div className="tip"><Lightbulb size={18} /><p>{t.tip}</p></div>

      <div className="mode-grid">
        {TOPIC_MODES.map(({ id: m, icon: Icon, title, desc, main }) => (
          <Link key={m} to={`/topic/${t.id}/${m}`} className={cx('mode-card', main && 'mode-main')}>
            <span className="mode-icon"><Icon size={22} /></span>
            <b>{title}</b>
            <span className="small muted">{desc}</span>
            {s.best[`${t.id}:${m}`] != null && <span className="best">Лучший: {s.best[`${t.id}:${m}`]}%</span>}
          </Link>
        ))}
      </div>

      <h3 className="section-title">Слова темы</h3>
      <div className="words">
        {t.words.map((w) => {
          const on = !!s.known[w.id];
          const st = strength(s.srs[w.id]);
          return (
            <div key={w.id} className={cx('word-row', on && 'known')}>
              <SpeakButton text={w.nl} size="sm" />
              <div className="word-main">
                <Nl text={w.nl} />
                {w.tr && s.settings.translit && <span className="translit">[{w.tr}]</span>}
              </div>
              <div className="word-ru">{w.img && <span className="word-pic" aria-hidden="true">{w.img}</span>}{w.ru}</div>
              {on && <span className={`strength s${st}`} title={['', 'Недавно выучено', 'Закрепляется', 'Прочно в памяти'][st]}><i /><i /><i /></span>}
              <button type="button" className={cx('check-btn', on && 'on')} onClick={() => setKnown(w.id, !on)} aria-pressed={on} aria-label={on ? 'Отметить как невыученное' : 'Я знаю это слово'}>
                <Check size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Упражнения темы (режим концентрации) ---------- */
const MAKERS = {
  lesson: G.lessonItems, quiz: G.quizItems, write: G.writeItems, listen: G.listenWordItems, speak: G.speakWordItems, match: G.matchItems,
};
export function TopicPractice() {
  const { id, mode } = useParams();
  const t = TOPIC[id];
  if (!t) return lockedTopic(id) ? <PlusGate title={lockedTopic(id).title} /> : <Navigate to="/learn" replace />;
  if (mode === 'cards') return <Cards topic={t} />;
  const make = MAKERS[mode];
  if (!make) return <Navigate to={`/topic/${id}`} replace />;
  const meta = TOPIC_MODES.find((m) => m.id === mode);
  return (
    <Session
      key={`${id}:${mode}`}
      title={`${t.title} · ${meta.title}`}
      back={`/topic/${id}`}
      make={() => make(t)}
      srs={mode !== 'speak' && mode !== 'match'}
      storeKey={`${id}:${mode}`}
      doneLabel="К теме"
    />
  );
}

/* ---------- Карточки ---------- */
function Cards({ topic }) {
  const navigate = useNavigate();
  const [deck, setDeck] = useState(() => shuffle(topic.words));
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [dir, setDir] = useState(1);
  const [stats, setStats] = useState({ know: 0, learn: 0 });
  const [reverse, setReverse] = useState(false);
  const w = deck[i];
  const done = i >= deck.length;

  const rate = (knows) => {
    sfx.tap();
    answerWord(w.id, knows ? 'good' : 'again');
    setStats((s) => ({ know: s.know + (knows ? 1 : 0), learn: s.learn + (knows ? 0 : 1) }));
    setDir(1); setFlip(false);
    const ni = i + 1;
    setI(ni);
    if (ni >= deck.length) { addXP(Math.max(5, stats.know * 2)); finishExercise(`${topic.id}:cards`, Math.round(((stats.know + (knows ? 1 : 0)) / deck.length) * 100)); }
  };
  const flipCard = () => { setFlip((f) => !f); if (!flip && !reverse) speak(w.nl); if (flip && reverse) speak(w.nl); };

  const front = useMemo(() => w && (reverse ? <span className="card-ru">{w.ru}</span> : <Nl text={w.nl} />), [w, reverse]);
  const back = useMemo(() => w && (reverse ? <Nl text={w.nl} /> : <span className="card-ru">{w.ru}</span>), [w, reverse]);

  if (done) {
    return (
      <div className="session">
        <SessionTop title={`${topic.title} · Карточки`} onClose={() => navigate(`/topic/${topic.id}`)} value={1} />
        <div className="session-body center">
          <div className="result-card">
            <div className="big-emoji">{topic.icon}</div>
            <h2>Колода пройдена!</h2>
            <p className="muted">Знаю: {stats.know} · Ещё учу: {stats.learn}</p>
            <p className="small muted">Слова, которые вы ещё учите, появятся в разделе «Повторение».</p>
            <div className="row center gap-s wrap">
              <button type="button" className="btn btn-secondary" onClick={() => { setDeck(shuffle(topic.words)); setI(0); setStats({ know: 0, learn: 0 }); }}><RotateCcw size={16} /> Заново</button>
              <Link to={`/topic/${topic.id}/lesson`} className="btn btn-primary">Закрепить в уроке <ArrowRight size={16} /></Link>
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="session">
      <SessionTop title={`${topic.title} · Карточки`} onClose={() => navigate(`/topic/${topic.id}`)} value={i / deck.length}
        right={<span className="counter">{i + 1} / {deck.length}</span>} />
      <div className="session-body">
        <div className="row center">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setReverse((r) => !r); setFlip(false); }}>
            {reverse ? `Русский → ${COURSE.acc}` : `${COURSE.name} → русский`}
          </button>
        </div>
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={w.id}
            className="flash-wrap"
            initial={{ opacity: 0, x: 40 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 * dir }}
            transition={{ duration: 0.22 }}
            drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.6}
            onDragEnd={(_, info) => { if (info.offset.x > 110) rate(true); else if (info.offset.x < -110) rate(false); }}
          >
            <button type="button" className={cx('flash', flip && 'flipped')} onClick={flipCard} aria-label="Перевернуть карточку">
              <span className="flash-face flash-front">
                {w.img && <span className="flash-pic" aria-hidden="true">{w.img}</span>}
                {front}
                {!reverse && w.tr && <span className="translit">[{w.tr}]</span>}
                <span className="flash-hint">Нажмите, чтобы перевернуть</span>
              </span>
              <span className="flash-face flash-back">
                {w.img && <span className="flash-pic" aria-hidden="true">{w.img}</span>}
                {back}
              </span>
            </button>
          </motion.div>
        </AnimatePresence>
        <div className="row center gap-s"><SpeakButton text={w.nl} /><SpeakButton text={w.nl} slow /></div>
        <div className="cards-actions">
          <button type="button" className="btn btn-bad-soft btn-lg" onClick={() => rate(false)}><ArrowLeft size={18} /> Ещё учу</button>
          <button type="button" className="btn btn-ok-soft btn-lg" onClick={() => rate(true)}>Знаю <ArrowRight size={18} /></button>
        </div>
        <p className="muted small center">Подсказка: смахните карточку вправо — «знаю», влево — «ещё учу».</p>
      </div>
    </div>
  );
}
