// Движок упражнения: прогресс, проверка, обратная связь, повтор ошибок, итог
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { X, Timer, Sparkles, RotateCcw, ArrowRight, Flame, MicOff, Hourglass } from 'lucide-react';
import { Item } from './items.jsx';
import { explainWrong } from './generators.js';
import { Neo } from '../components/Neo.jsx';
import { Bar, Confetti, Ring, Nl } from '../components/ui.jsx';
import { addXP, answerWord, reviewWord, setKnown, recordCombo, finishExercise, recordAnswer, currentStreak, useStore, todayXP, getLater, saveLater, dropLater } from '../lib/store.js';
import { useBusy } from '../lib/celebrate.js';
import { sfx } from '../lib/sounds.js';
import { stopSpeaking } from '../lib/speech.js';
import { LANG } from '../data/course.js';
import { fmtTime, cx, plural } from '../lib/utils.js';
import { t } from '../i18n/index.js';

export function Session({
  title, back, make, srs = false, storeKey, xpPer = 10, retryMistakes = true, timer = false,
  onFinish, resultExtra, doneTo, doneLabel = t('Готово'), emptyText = t('Здесь пока нет заданий.'),
  later = true, // можно ли отложить упражнение в «Незаконченное» (вызов дня — нельзя)
  canRetry = true, // кнопка «Ещё раз» на итогах (в дуэли результат отправляется один раз)
  exitTo, // ссылка «К курсу» под кнопками итогов (в шагах пути главная кнопка ведёт дальше)
  countReviews = false, // ответы считаются повторениями слов (для статистики и заданий дня)
}) {
  const navigate = useNavigate();
  const location = useLocation();
  // Адрес упражнения запоминаем при открытии: при уходе (во время анимации выхода) location уже новый
  const path = useRef(location.pathname).current;
  const laterKey = storeKey || path;
  // «Продолжить» из «Незаконченного» открывает упражнение с теми же заданиями
  const [queue, setQueue] = useState(() => {
    const saved = later && location.state?.resume ? getLater(laterKey) : null;
    return saved?.items?.length ? saved.items : make();
  });
  const [idx, setIdx] = useState(0);
  const [phase, setPhaseState] = useState('answer'); // answer | feedback | done
  // Фаза в ref меняется сразу: двойной клик по «Дальше» или по ответу, пока панель
  // уезжает (у неё ещё старый обработчик), не должен пропускать задание
  const phaseRef = useRef('answer');
  const setPhase = (p) => { phaseRef.current = p; setPhaseState(p); };
  const [fb, setFb] = useState(null);
  const [round, setRound] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const firstTry = useRef(new Map()); // id задания → верно ли с первой попытки
  const mistakes = useRef([]);
  const started = useRef(performance.now());
  const result = useRef(null);
  const baseCount = useRef(countable(queue)); // знакомство со словом — не задание
  const postponed = useRef([]); // задания на произношение, отложенные кнопкой «Не могу говорить»
  const [shelved, setShelved] = useState(false);
  const shelvedRef = useRef(false);
  // Комбо: правильные ответы подряд. Каждые 5 подряд — бонусный опыт
  const [combo, setCombo] = useState(0);
  const bestCombo = useRef(0);
  const comboXp = useRef(0);
  // Пока идёт упражнение, праздничные окна (достижения, уровень) ждут итогов
  useBusy(phase !== 'done' && !shelved);

  // Состояние для сохранения при уходе со страницы (крестик, «назад», меню)
  const live = useRef({});
  live.current = { queue, idx, phase, answered: firstTry.current.size };
  const meta = useRef({});
  meta.current = { later, laterKey, path, title };

  useEffect(() => () => {
    stopSpeaking();
    const { queue: q, idx: i, phase: ph, answered } = live.current;
    const { later: can, laterKey: key, path, title: t } = meta.current;
    if (!can || ph === 'done' || shelvedRef.current) return;
    const rest = q.slice(i + (ph === 'feedback' ? 1 : 0)).map(clean);
    const items = [...rest, ...postponed.current];
    // Сохраняем, только если упражнение начато (или что-то отложено) и задания ещё остались
    if (items.length && (answered > 0 || postponed.current.length)) saveLater(key, { path, title: t, items });
  }, []);
  useEffect(() => {
    if (!timer || phase === 'done') return undefined;
    const t = setInterval(() => setElapsed(performance.now() - started.current), 500);
    return () => clearInterval(t);
  }, [timer, phase]);

  const item = queue[idx];

  const answer = useCallback((ok, info = {}) => {
    if (phaseRef.current !== 'answer' || !item) return;
    const key = item.uid;
    const isFirst = !firstTry.current.has(key);
    if (isFirst) {
      firstTry.current.set(key, ok);
      recordAnswer(ok);
      if (!ok) mistakes.current.push({ item, correct: info.correct });
    }
    // last === false — слово в этом уроке спросим ещё раз: в памяти отмечаем только ошибку
    if (srs && item.wordId && (item.last !== false || !ok)) ((countReviews || item.review) && isFirst ? reviewWord : answerWord)(item.wordId, info.grade || (ok ? 'good' : 'again'));
    let comboHit = null;
    if (ok) {
      const c = combo + 1;
      setCombo(c);
      bestCombo.current = Math.max(bestCombo.current, c);
      if (c >= 3) recordCombo(c);
      if (c % 5 === 0) {
        const bonus = c === 5 ? 5 : 10;
        comboXp.current += bonus;
        addXP(bonus);
        comboHit = { n: c, xp: bonus };
      }
      if (c >= 3) sfx.combo(c); else sfx.ok();
    } else {
      setCombo(0);
      sfx.bad();
    }
    setFb({ ok, meant: ok ? null : explainWrong(item, info.picked), correct: info.correct, note: info.note, showCorrect: !!info.showCorrect, yours: info.yours, combo: comboHit });
    setPhase('feedback');
    // Ошибку повторим в конце упражнения
    if (!ok && retryMistakes && isFirst && item.kind !== 'match' && item.kind !== 'speak') {
      setQueue((q) => [...q, { ...item, uid: `${item.uid}:r`, retry: true }]);
    }
  }, [phase, item, srs, retryMistakes, combo, countReviews]);

  const finish = useCallback(() => {
    const total = baseCount.current;
    const correct = [...firstTry.current.entries()].filter(([k, v]) => v && !k.endsWith(':r')).length;
    const pct = total ? Math.round((correct / total) * 100) : 0;
    const xp = correct * xpPer + (total ? 10 : 0) + (pct === 100 ? 10 : 0);
    const ms = performance.now() - started.current;
    result.current = { correct, total, pct, xp, ms, bestCombo: bestCombo.current, comboXp: comboXp.current };
    if (xp > 0) addXP(xp);
    finishExercise(storeKey, pct);
    if (later) {
      if (postponed.current.length) saveLater(laterKey, { path, title, items: postponed.current });
      else dropLater(laterKey);
    }
    sfx.done();
    setPhase('done');
    onFinish?.(result.current);
  }, [xpPer, storeKey, onFinish, later, laterKey, path, title]);

  // «Не могу говорить сейчас»: убираем все оставшиеся задания на произношение и откладываем их
  const cantSpeak = useCallback(() => {
    if (phase !== 'answer') return;
    stopSpeaking();
    const rest = queue.slice(idx);
    const speak = rest.filter((it) => it.kind === 'speak');
    const other = rest.filter((it) => it.kind !== 'speak');
    postponed.current = [...postponed.current, ...speak.map(clean)];
    baseCount.current -= speak.filter((it) => !it.retry).length;
    if (other.length) {
      setQueue([...queue.slice(0, idx), ...other]);
      return;
    }
    if (baseCount.current > 0) { finish(); return; }
    // Отвечать было не на что — просто откладываем всё упражнение
    saveLater(laterKey, { path, title, items: postponed.current });
    shelvedRef.current = true;
    setShelved(true);
  }, [phase, queue, idx, finish, laterKey, path, title]);

  // Знакомство со словом: просто идём дальше. knows — «Уже знаю»: лёгкие вопросы про это слово убираем
  const passIntro = useCallback((knows) => {
    if (phaseRef.current !== 'answer' || item?.kind !== 'intro') return;
    stopSpeaking();
    if (knows) {
      setKnown(item.wordId, true);
      const easy = (it, i) => i > idx && it.wordId === item.wordId && it.last === false;
      baseCount.current -= queue.filter(easy).length;
      setQueue(queue.filter((it, i) => !easy(it, i)));
    }
    setIdx((i) => i + 1);
  }, [item, idx, queue]);

  const next = useCallback(() => {
    if (phaseRef.current !== 'feedback') return;
    stopSpeaking();
    setFb(null);
    if (idx + 1 >= queue.length) finish();
    else { setIdx((i) => i + 1); setPhase('answer'); }
  }, [phase, idx, queue.length, finish]);

  useEffect(() => {
    if (phase !== 'feedback') return undefined;
    const fn = (e) => {
      if (e.key === 'Enter' && !e.target.closest('textarea')) { e.preventDefault(); next(); }
    };
    // Небольшая пауза, чтобы Enter из поля ввода не пролистнул задание сразу
    const t = setTimeout(() => {
      window.addEventListener('keydown', fn);
      // На телефоне панель с ответом может закрыть верный вариант — подвигаем его в видимую часть
      document.querySelector('.item-anim .correct')?.scrollIntoView({ block: 'nearest' });
    }, 120);
    return () => { clearTimeout(t); window.removeEventListener('keydown', fn); };
  }, [phase, next]);

  const restart = () => {
    const q = make();
    firstTry.current = new Map();
    mistakes.current = [];
    started.current = performance.now();
    baseCount.current = countable(q);
    postponed.current = [];
    bestCombo.current = 0;
    comboXp.current = 0;
    setCombo(0);
    setQueue(q); setIdx(0); setPhase('answer'); setFb(null); setElapsed(0); setRound((r) => r + 1);
  };

  const close = () => (back ? navigate(back) : navigate(-1));

  if (!queue.length) {
    return (
      <div className="session">
        <SessionTop title={title} onClose={close} value={0} />
        <div className="session-body center"><p className="muted">{emptyText}</p><Link to={back || '/'} className="btn btn-secondary">{t('Назад')}</Link></div>
      </div>
    );
  }

  if (shelved) {
    return (
      <div className="session result">
        <motion.div className="result-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
          <div className="eyebrow">{title}</div>
          <span className="shelved-icon"><Hourglass size={40} /></span>
          <h2>{t('Отложили на потом')}</h2>
          <p className="muted">{t('Задания на произношение ждут вас в разделе «Незаконченное». Вернитесь к ним, когда сможете говорить вслух.')}</p>
          <div className="row gap-s wrap center">
            <Link to={back || '/'} className="btn btn-secondary">{t('Назад')}</Link>
            <Link to="/unfinished" className="btn btn-primary">{t('К незаконченному')} <ArrowRight size={16} /></Link>
          </div>
        </motion.div>
      </div>
    );
  }

  if (phase === 'done') {
    return (
      <Result
        title={title} r={result.current} mistakes={mistakes.current} onRetry={canRetry ? restart : null}
        words={queue.filter((it) => it.kind === 'intro')} exitTo={exitTo}
        doneTo={(typeof doneTo === 'function' ? doneTo() : doneTo) || back || '/'} doneLabel={doneLabel} extra={resultExtra?.(result.current)}
      />
    );
  }

  const progress = (idx + (phase === 'feedback' ? 1 : 0)) / queue.length;
  return (
    <div className="session">
      <SessionTop title={title} onClose={close} value={progress}
        right={(
          <>
            <AnimatePresence>
              {combo >= 3 && (
                <motion.span key="combo" className="combo-chip" title={t('Правильных ответов подряд')}
                  initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}>
                  <motion.span key={combo} className="combo-n" initial={{ scale: 1.7 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 14 }}>
                    <Flame size={14} />×{combo}
                  </motion.span>
                </motion.span>
              )}
            </AnimatePresence>
            {timer ? <span className="chip"><Timer size={14} />{fmtTime(elapsed)}</span> : <span className="counter">{Math.min(idx + 1, queue.length)} / {queue.length}</span>}
          </>
        )} />
      <div className="session-body">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${round}:${idx}:${item.uid}`}
            className="item"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0, transition: { duration: 0.26, ease: [0.2, 0.7, 0.2, 1] } }}
            exit={{ opacity: 0, x: -24, transition: { duration: 0.16 } }}
          >
            <div className={cx('item-anim', phase === 'feedback' && fb && (fb.ok ? 'is-ok' : 'is-bad'))}>
              {item.title && <div className="item-title">{item.retry && <span className="retry-tag">{t('Повтор ошибки')}</span>}{item.title}</div>}
              <Item item={item} onAnswer={answer} onNext={() => passIntro(false)} onKnow={() => passIntro(true)} locked={phase !== 'answer'} />
              {item.kind === 'speak' && later && phase === 'answer' && (
                <button type="button" className="btn btn-ghost cant-speak" onClick={cantSpeak}>
                  <MicOff size={16} /> {t('Не могу говорить сейчас')}
                </button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {phase === 'feedback' && fb && (
          <motion.div
            className={cx('feedback', fb.ok ? 'fb-ok' : 'fb-bad')}
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 38 }}
            role="status"
          >
            <div className="feedback-inner">
              <Neo mood={fb.ok ? 'cheer' : 'sad'} size={54} className="fb-neo" />
              <div className="fb-text">
                <b>{fb.ok ? (fb.showCorrect ? t('Почти правильно') : pickPraise()) : t('Не совсем')}</b>
                {fb.correct && fb.yours ? (() => {
                  const d = lcsMarks(fb.yours, fb.correct);
                  return (
                    <>
                      <span>{t('Правильно: {answer}', { answer: <Marked chars={d.b} ok={d.okB} /> })}</span>
                      <span className="fb-note">{t('Вы написали: {answer}', { answer: <Marked chars={d.a} ok={d.okA} /> })}</span>
                    </>
                  );
                })() : fb.correct && (!fb.ok || fb.showCorrect) && <span>{t('Правильно: {answer}', { answer: <Nl text={fb.correct} /> })}</span>}
                {fb.meant && <span className="fb-note">{t('А {word} — это «{meaning}»', { word: <Nl text={fb.meant[0]} />, meaning: fb.meant[1] })}</span>}
                {fb.note && <span className="fb-note">{fb.note}</span>}
                {fb.combo && <span className="fb-combo"><Flame size={14} /> {t('Комбо ×{n}! +{xp} XP', { n: fb.combo.n, xp: fb.combo.xp })}</span>}
              </div>
              <button type="button" className={cx('btn', fb.ok ? 'btn-ok' : 'btn-bad')} onClick={next} autoFocus>
                {t('Дальше')} <ArrowRight size={18} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Подсветка расхождений: какие буквы пропущены в ответе и какие в нём лишние
function lcsMarks(got, want) {
  const a = [...got], b = [...want];
  const eq = (x, y) => x.toLowerCase() === y.toLowerCase();
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = eq(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const okA = new Array(a.length).fill(false), okB = new Array(b.length).fill(false);
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (eq(a[i], b[j])) { okA[i] = okB[j] = true; i++; j++; }
    else if (dp[i][j + 1] >= dp[i + 1][j]) j++;
    else i++;
  }
  return { a, b, okA, okB };
}
function Marked({ chars, ok }) {
  return <span lang={LANG}>{chars.map((c, k) => (ok[k] ? c : <mark key={k} className="diff-bad">{c}</mark>))}</span>;
}

const countable = (list) => list.filter((it) => it.kind !== 'intro').length;
// Задание для сохранения: без пометки «повтор ошибки»
const clean = ({ retry, ...it }) => ({ ...it, uid: String(it.uid).replace(/(:r)+$/, '') });

const PRAISE = [t('Верно!'), t('Отлично!'), t('Так держать!'), t('Точно!'), ...(LANG === 'nl' ? ['Goed zo!', 'Prima!', 'Heel goed!'] : ['Well done!', 'Great job!', 'Perfect!'])];
const pickPraise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

export function SessionTop({ title, onClose, value, right }) {
  return (
    <div className="session-top">
      <button type="button" className="icon-btn icon-btn-sm" onClick={onClose} aria-label={t('Закрыть упражнение')}><X size={20} /></button>
      <div className="session-progress">
        <h1 className="session-title">{title}</h1>
        <Bar value={value} />
      </div>
      <div className="session-right">{right}</div>
    </div>
  );
}

export function Result({ title, r, mistakes, onRetry, doneTo, doneLabel, extra, words = [], exitTo }) {
  const streak = useStore(currentStreak);
  const goal = useStore((s) => s.profile.dailyGoal);
  const today = useStore(todayXP);
  const great = r.pct >= 80;
  const msg = r.pct === 100 ? t('Безупречно!') : r.pct >= 80 ? t('Отличный результат!') : r.pct >= 50 ? t('Хорошая работа!') : t('Практика делает мастера');
  return (
    <div className="session result">
      {great && <Confetti />}
      <motion.div className="result-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <div className="eyebrow">{title}</div>
        <div className="result-top"><Neo mood={great ? 'cheer' : r.pct >= 50 ? 'happy' : 'think'} size={92} />
        <Ring value={r.pct / 100} size={112} stroke={10} className={cx('result-ring', great ? 'good' : r.pct >= 50 ? 'mid' : 'low')}>
          <span className="result-pct">{r.pct}%</span>
        </Ring></div>
        <h1 className="as-h2">{msg}</h1>
        <p className="muted">{t('{correct} из {total} с первой попытки', { correct: r.correct, total: r.total })}</p>
        <div className="result-stats">
          <div><Sparkles size={18} /><b>+{r.xp}</b><span>XP</span></div>
          <div><Timer size={18} /><b>{fmtTime(r.ms)}</b><span>{t('время')}</span></div>
          <div><Flame size={18} /><b>{streak}</b><span>{t('{days} подряд', { days: plural(streak, 'день', 'дня', 'дней') })}</span></div>
        </div>
        {r.bestCombo >= 3 && (
          <p className="combo-line"><Flame size={15} /> {t('Лучшее комбо ×{n}', { n: r.bestCombo })}{r.comboXp ? t(' · +{xp} XP бонус', { xp: r.comboXp }) : ''}</p>
        )}
        <div className="goal-line">
          <span>{t('Цель дня')}</span>
          <Bar value={today / goal} tone={today >= goal ? 'ok' : undefined} />
          <span className="muted">{Math.min(today, goal)}/{goal} XP</span>
        </div>
        {extra}
        {words.length > 0 && (
          <div className="result-words">
            <b className="small">{t('Новые слова')}</b>
            <ul>{words.map((w) => <li key={w.uid}>{w.img && <span aria-hidden="true">{w.img}</span>}<Nl text={w.nl} /><span className="muted">{w.ru}</span></li>)}</ul>
          </div>
        )}
        {mistakes.length > 0 && (
          <details className="mistakes">
            <summary>{t('Ошибки ({n})', { n: mistakes.length })}</summary>
            <ul>
              {mistakes.map((m, i) => (
                <li key={i}>
                  <span className="muted">{describe(m.item)}</span>
                  {m.correct && <> → <Nl text={m.correct} /></>}
                </li>
              ))}
            </ul>
          </details>
        )}
        <div className="row gap-s wrap center">
          {onRetry && <button type="button" className="btn btn-secondary" onClick={onRetry}><RotateCcw size={16} /> {t('Ещё раз')}</button>}
          <Link to={doneTo} className="btn btn-primary">{doneLabel} <ArrowRight size={16} /></Link>
        </div>
        {exitTo && <Link to={exitTo} className="link small">{t('К курсу')}</Link>}
      </motion.div>
    </div>
  );
}

function describe(item) {
  if (item.kind === 'order') return item.ru;
  if (item.kind === 'speak') return item.nl;
  if (item.kind === 'spell') return item.ru;
  if (item.prompt?.audio) return t('Аудирование');
  return item.prompt?.text || item.title || '';
}
