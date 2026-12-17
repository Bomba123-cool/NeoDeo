// Тексты и диалоги: чтение с озвучкой, перевод по нажатию на слово, вопросы
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Play, Square, Eye, EyeOff, ArrowRight, BookOpenCheck } from 'lucide-react';
import { TEXTS, TEXT_BY_ID, LEVELS, LEVEL_IDS, textsOf, translateWord, CATALOG, lockedText } from '../data/index.js';
import { usePlus, PlusBanner, PlusGate, LockedTextCard, PLUS_NAME } from '../components/Plus.jsx';
import { Spinner } from '../components/ui.jsx';
import { useStore, markDone } from '../lib/store.js';
import { PageHeader, Segmented, SpeakButton, LevelBadge, Nl } from '../components/ui.jsx';
import { Session } from '../exercises/Session.jsx';
import { textItems } from '../exercises/generators.js';
import { speak, stopSpeaking, canSpeak } from '../lib/speech.js';
import { cx, pl } from '../lib/utils.js';
import { LANG } from '../data/course.js';
import { t } from '../i18n/index.js';

export function TextList() {
  const [params, setParams] = useSearchParams();
  const profileLevel = useStore((s) => s.profile.level);
  const done = useStore((s) => s.done);
  const level = LEVEL_IDS.includes(params.get('level')) ? params.get('level') : profileLevel || 'A1';
  const { open, waiting } = usePlus();
  return (
    <div>
      <PageHeader title={t('Тексты и диалоги')} subtitle={t('Живой язык в контексте: слушайте, читайте, нажимайте на незнакомые слова. Прочитано {read} из {total}.', { read: TEXTS.filter((x) => done[`text:${x.id}`]).length, total: CATALOG.texts.length })} />
      {!open && !waiting && <PlusBanner title={t('Тексты и диалоги — в {plus}', { plus: PLUS_NAME })} text={t('{texts} и диалогов всех уровней: с озвучкой, переводом каждого слова и вопросами.', { texts: pl(CATALOG.texts.length, 'текст', 'текста', 'текстов') })} />}
      {waiting && <Spinner label={t('Загружаем тексты…')} />}
      <Segmented className="level-seg" label={t('Уровень')} value={level} onChange={(v) => setParams({ level: v }, { replace: true })} options={LEVELS.map((l) => ({ value: l.id, label: l.id }))} />
      <motion.div key={level} className="text-grid" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
        {!open && !waiting && CATALOG.texts.filter((t) => t.level === level).map((t) => <LockedTextCard key={t.id} t={t} />)}
        {textsOf(level).map((tx) => (
          <Link key={tx.id} to={`/texts/${tx.id}`} className={cx('text-card', done[`text:${tx.id}`] && 'done')}>
            <span className="text-emoji">{tx.icon}</span>
            <b>{tx.title}</b>
            <span className="muted small" lang={LANG}>{tx.nl}</span>
            <span className="tag">{tx.kind === 'dialog' ? t('Диалог') : t('Текст')} · {pl(tx.lines.length, 'фраза', 'фразы', 'фраз')}{done[`text:${tx.id}`] ? ` · ${t('прочитан')}` : ''}</span>
          </Link>
        ))}
      </motion.div>
    </div>
  );
}

function Line({ line, idx, active, showRu, glossary, onWord }) {
  const [who, nl, ru] = line;
  const [open, setOpen] = useState(false);
  const words = nl.split(/(\s+)/);
  return (
    <div className={cx('line', active && 'active', who && 'has-who')}>
      {who && <span className="who">{who}</span>}
      <div className="line-body">
        <p className="line-nl" lang={LANG}>
          {words.map((w, i) => (/\s+/.test(w) ? w : (
            <button key={i} type="button" className="wtap" onClick={(e) => onWord(w, e.currentTarget, glossary)}>{w}</button>
          )))}
        </p>
        <AnimatePresence initial={false}>
          {(showRu || open) && (
            <motion.p className="line-ru" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }}>{ru}</motion.p>
          )}
        </AnimatePresence>
      </div>
      <div className="line-tools">
        <SpeakButton text={nl} size="sm" />
        {!showRu && <button type="button" className="icon-btn icon-btn-sm" onClick={() => setOpen((o) => !o)} aria-label={t('Перевод фразы')} title={t('Перевод')}>{open ? <EyeOff size={15} /> : <Eye size={15} />}</button>}
      </div>
    </div>
  );
}

export function TextReader() {
  const { id } = useParams();
  const text = TEXT_BY_ID[id];
  const done = useStore((s) => s.done[`text:${id}`]);
  const [showRu, setShowRu] = useState(false);
  const [playing, setPlaying] = useState(-1);
  const [pop, setPop] = useState(null);
  const stop = useRef(false);
  useEffect(() => () => { stop.current = true; stopSpeaking(); }, []);
  useEffect(() => {
    if (!pop) return undefined;
    const close = () => setPop(null);
    window.addEventListener('scroll', close, { passive: true });
    return () => window.removeEventListener('scroll', close);
  }, [pop]);
  if (!text) return lockedText(id) ? <PlusGate title={lockedText(id).title} /> : <Navigate to="/texts" replace />;

  const playAll = async () => {
    if (playing >= 0) { stop.current = true; stopSpeaking(); setPlaying(-1); return; }
    stop.current = false;
    for (let i = 0; i < text.lines.length; i++) {
      if (stop.current) break;
      setPlaying(i);
      await speak(text.lines[i][1]);
    }
    setPlaying(-1);
  };
  const onWord = (token, el, glossary) => {
    const hit = translateWord(token, glossary);
    const r = el.getBoundingClientRect();
    const clean = token.replace(/[.,!?;:«»"()]/g, '');
    speak(clean);
    setPop({ x: r.left + r.width / 2, y: r.bottom + 8, word: clean, tr: hit?.ru || null });
  };

  return (
    <article className="reader">
      <PageHeader
        back={`/texts?level=${text.level}`}
        eyebrow={<><LevelBadge level={text.level} /> {text.kind === 'dialog' ? t('Диалог') : t('Текст')}</>}
        title={<><span className="title-emoji">{text.icon}</span> {text.title}</>}
        subtitle={<span lang={LANG}>{text.nl}</span>}
      />
      <div className="reader-tools">
        {canSpeak && <button type="button" className="btn btn-secondary" onClick={playAll}>{playing >= 0 ? <><Square size={16} /> {t('Стоп')}</> : <><Play size={16} /> {t('Слушать всё')}</>}</button>}
        <button type="button" className="btn btn-ghost" onClick={() => setShowRu((v) => !v)}>{showRu ? <><EyeOff size={16} /> {t('Скрыть перевод')}</> : <><Eye size={16} /> {t('Показать перевод')}</>}</button>
      </div>
      <p className="muted small">{t('Нажмите на любое слово, чтобы услышать его и увидеть перевод.')}</p>
      <div className="card lines" onClick={(e) => { if (!e.target.closest('.wtap')) setPop(null); }}>
        {text.lines.map((l, i) => <Line key={i} idx={i} line={l} active={playing === i} showRu={showRu} glossary={text.glossary} onWord={onWord} />)}
      </div>

      <h3 className="section-title">{t('Словарик')}</h3>
      <div className="glossary">
        {text.glossary.map(([nl, ru]) => (
          <div key={nl} className="gloss-row"><SpeakButton text={nl} size="sm" /><Nl text={nl} /><span className="muted">{ru}</span></div>
        ))}
      </div>

      <div className="card practice-cta">
        <div>
          <h3>{done ? t('Текст прочитан') : t('Проверьте понимание')}</h3>
          <p className="muted small">{t('{questions} по содержанию', { questions: pl(text.questions.length, 'вопрос', 'вопроса', 'вопросов') })}</p>
        </div>
        <Link to={`/texts/${text.id}/quiz`} className="btn btn-primary btn-lg"><BookOpenCheck size={18} /> {t('Ответить на вопросы')}</Link>
      </div>

      <AnimatePresence>
        {pop && (
          <motion.div
            className="word-pop" role="tooltip"
            style={{ left: Math.min(Math.max(pop.x, 110), window.innerWidth - 110), top: pop.y }}
            initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
          >
            <b lang={LANG}>{pop.word}</b>
            <span>{pop.tr || t('Нет в словаре — откройте перевод фразы')}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

export function TextQuiz() {
  const { id } = useParams();
  const text = TEXT_BY_ID[id];
  if (!text) return lockedText(id) ? <PlusGate title={lockedText(id).title} /> : <Navigate to="/texts" replace />;
  return (
    <Session
      title={text.title}
      back={`/texts/${id}`}
      make={() => textItems(text)}
      storeKey={`text:${id}`}
      xpPer={15}
      retryMistakes={false}
      onFinish={(r) => { if (r.pct >= 60) markDone(`text:${id}`); }}
      resultExtra={(r) => (r.pct >= 60 ? <p className="ok-text">{t('Текст засчитан ✓')}</p> : <p className="muted small">{t('Перечитайте текст и попробуйте ещё раз.')}</p>)}
      doneLabel={t('К текстам')}
      doneTo={`/texts?level=${text.level}`}
    />
  );
}
