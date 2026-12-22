// Путь по уровню в виде диалога: шаги — реплики, которые чередуются слева и справа
import { useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, BookOpen, ClipboardCheck, Puzzle, BookText, Dumbbell, ArrowRight, List, MessagesSquare } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { pathOf, stepDone, unitDone, currentStep, CHECK_PASS } from '../lib/path.js';
import { Ring } from './ui.jsx';
import { Neo } from './Neo.jsx';
import { splitArticle, cx, pl } from '../lib/utils.js';
import { LANG } from '../data/course.js';
import { t } from '../i18n/index.js';

const MODE_TITLES = { gap: t('Пропуски'), build: t('Составь предложение'), listen: t('Аудирование'), translate: t('Перевод'), dictation: t('Диктант') };
const ICONS = { words: BookOpen, check: ClipboardCheck, grammar: Puzzle, text: BookText, practice: Dumbbell, talk: MessagesSquare };

// Название шага и строка под ним. nl — строка на изучаемом языке
export function stepInfo(step) {
  switch (step.kind) {
    case 'words': return { title: t('Новые слова'), sub: step.words.map((w) => splitArticle(w.nl).rest.replace(/[.!?]$/, '')).join(', '), nl: true };
    case 'check': return { title: t('Проверка темы'), sub: t('{words}, нужно {pct}%', { words: pl(step.words.length, 'слово', 'слова', 'слов'), pct: CHECK_PASS }) };
    case 'grammar': return { title: step.lesson.title, sub: t('Грамматика') };
    case 'talk': return { title: `${step.talk.icon} ${step.talk.title}`, sub: t('Разговор') };
    case 'text': return { title: step.text.title, sub: t('Чтение') };
    default: return { title: MODE_TITLES[step.mode], sub: t('Практика') };
  }
}

function StepBubble({ step, side, done, current }) {
  const { title, sub, nl } = stepInfo(step);
  const Icon = done ? Check : ICONS[step.kind];
  return (
    <li className={cx('say-row', side, current && 'now')}>
      {current && <Neo mood="happy" size={58} />}
      <Link to={step.to} className={cx('say', done && 'done', current && 'current')} aria-current={current ? 'step' : undefined}>
        <span className="say-icon" aria-hidden="true"><Icon size={19} strokeWidth={2.4} /></span>
        <span className="say-text">
          <b>{title}</b>
          <span className="muted small" lang={nl ? LANG : undefined}>{sub}</span>
          {done && <span className="sr-only">{t('Пройдено')}</span>}
        </span>
        {current && <span className="btn btn-primary say-go">{t('Начать')} <ArrowRight size={17} /></span>}
      </Link>
    </li>
  );
}

function Unit({ unit, s, now, startOpen }) {
  const [open, setOpen] = useState(startOpen);
  const { topic, steps } = unit;
  const n = unitDone(s, unit);
  const check = steps.find((x) => x.kind === 'check');
  return (
    <section className={cx('unit', open && 'open', n === steps.length && 'complete')}>
      <h3 className="unit-h">
        <button type="button" className="unit-head" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="topic-emoji" aria-hidden="true">{topic.icon}</span>
          <span className="topic-text">
            <b>{topic.title}</b>
            <span className="muted small"><span lang={LANG}>{topic.nl}</span> · {t('{n} из {total}', { n, total: steps.length })}</span>
          </span>
          <Ring value={n / steps.length} size={38} stroke={4}>{n === steps.length ? '✓' : null}</Ring>
          <ChevronDown size={18} className="unit-arrow" aria-hidden="true" />
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="unit-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.24 }}>
            <ol className="talk">
              {steps.map((x, i) => <StepBubble key={x.key} step={x} side={i % 2 ? 'right' : 'left'} done={stepDone(s, x)} current={now === x.key} />)}
            </ol>
            <div className="unit-foot">
              <Link to={`/topic/${topic.id}`} className="btn btn-ghost btn-sm"><List size={16} /> {t('Все слова темы')}</Link>
              {!stepDone(s, check) && now !== check.key && <Link to={check.to} className="btn btn-ghost btn-sm"><ClipboardCheck size={16} /> {t('Знаю тему — сдать сразу')}</Link>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function LevelPath({ level }) {
  const s = useStore();
  const units = pathOf(level);
  const cur = currentStep(s, level);
  const [showDone, setShowDone] = useState(false);
  const at = cur ? units.findIndex((u) => u.topic.id === cur.unit.topic.id) : units.length;
  const passed = units.slice(0, at);
  const row = (u) => <Unit key={u.topic.id} unit={u} s={s} now={cur?.step.key} startOpen={u.topic.id === cur?.unit.topic.id} />;
  return (
    <div className="path">
      {passed.length > 0 && (
        <button type="button" className="path-done" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
          <Check size={17} /> {t('Пройдено: {topics}', { topics: pl(passed.length, 'тема', 'темы', 'тем') })} <ChevronDown size={16} className="unit-arrow" />
        </button>
      )}
      {showDone && passed.map(row)}
      {!cur && (
        <div className="path-end card"><Neo mood="cheer" size={84} /><div><h3>{t('Уровень пройден!')}</h3><p className="muted">{t('Выберите следующий уровень или повторите слова, чтобы не забыть.')}</p></div></div>
      )}
      {units.slice(at).map(row)}
    </div>
  );
}
