// Курс: всё содержимое уровня
import { Link, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Shuffle, Puzzle, Headphones, Mic, PenLine, Languages, Check, ChevronRight } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { LEVELS, LEVEL_IDS, topicsOf, grammarOf, textsOf, levelInfo, SENTENCES, GAPS, CATALOG, isFreeLevel } from '../data/index.js';
import { PageHeader, Segmented, LevelBadge } from '../components/ui.jsx';
import { TopicCard } from './Home.jsx';
import { cx, pl } from '../lib/utils.js';
import { LANG } from '../data/course.js';
import { usePlus, PlusBanner, LockedTopicCard, LockedRow, LockedTextCard, PLUS_NAME } from '../components/Plus.jsx';
import { Spinner } from '../components/ui.jsx';

export const LEVEL_MODES = [
  { id: 'build', icon: Shuffle, title: 'Составь предложение', desc: 'Соберите фразу из слов' },
  { id: 'gap', icon: Puzzle, title: 'Пропуски', desc: 'Выберите нужное слово' },
  { id: 'listen', icon: Headphones, title: 'Аудирование', desc: 'Поймите фразу на слух' },
  { id: 'dictation', icon: PenLine, title: 'Диктант', desc: 'Запишите услышанное' },
  { id: 'translate', icon: Languages, title: 'Перевод', desc: 'Переведите с русского' },
  { id: 'speak', icon: Mic, title: 'Речь', desc: 'Произнесите вслух' },
];

export default function Learn() {
  const [params, setParams] = useSearchParams();
  const profileLevel = useStore((s) => s.profile.level);
  const level = LEVEL_IDS.includes(params.get('level')) ? params.get('level') : profileLevel || 'A1';
  const s = useStore();
  const { open, waiting } = usePlus();
  const locked = !open && !isFreeLevel(level);
  const lockedTexts = !open ? CATALOG.texts.filter((t) => t.level === level) : [];
  return (
    <div>
      <PageHeader title="Курс" subtitle="Четыре уровня по европейской шкале: от первых слов до свободного общения." />
      <Segmented
        className="level-seg"
        label="Уровень"
        value={level}
        onChange={(v) => setParams({ level: v }, { replace: true })}
        options={LEVELS.map((l) => ({ value: l.id, label: open || isFreeLevel(l.id) ? l.id : `${l.id} 🔒` }))}
      />
      <AnimatePresence mode="wait">
        <motion.div key={level} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
          <div className="level-intro">
            <LevelBadge level={level} />
            <div>
              <h2>{levelInfo(level).name}</h2>
              <p className="muted">{levelInfo(level).desc}</p>
            </div>
          </div>

          {locked ? (waiting ? <Spinner label="Загружаем уроки NeoDeo Plus…" /> : <LockedLevel level={level} />) : (<>
          <h3 className="section-title">Словарь</h3>
          <div className="topic-grid">{topicsOf(level).map((t) => <TopicCard key={t.id} t={t} s={s} />)}</div>

          <h3 className="section-title">Грамматика</h3>
          <div className="list">
            {grammarOf(level).map((g, i) => (
              <Link key={g.id} to={`/grammar/${g.id}`} className="list-row">
                <span className={cx('step-num', s.done[`grammar:${g.id}`] && 'done')}>{s.done[`grammar:${g.id}`] ? <Check size={16} /> : i + 1}</span>
                <span className="grow"><b>{g.title}</b><span className="muted small block">{g.summary}</span></span>
                <ChevronRight size={18} className="muted" />
              </Link>
            ))}
          </div>

          <h3 className="section-title">Тексты и диалоги</h3>
          {lockedTexts.length > 0 && <PlusBanner title={`Тексты и диалоги — в ${PLUS_NAME}`} text="Читайте с переводом каждого слова и проверяйте понимание." />}
          <div className="text-grid">
            {lockedTexts.map((t) => <LockedTextCard key={t.id} t={t} />)}
            {textsOf(level).map((t) => (
              <Link key={t.id} to={`/texts/${t.id}`} className={cx('text-card', s.done[`text:${t.id}`] && 'done')}>
                <span className="text-emoji">{t.icon}</span>
                <b>{t.title}</b>
                <span className="muted small" lang={LANG}>{t.nl}</span>
                <span className="tag">{t.kind === 'dialog' ? 'Диалог' : 'Текст'}{s.done[`text:${t.id}`] ? ' · прочитан' : ''}</span>
              </Link>
            ))}
          </div>

          <h3 className="section-title">Практика уровня</h3>
          <p className="muted small">{SENTENCES[level].length} предложений и {GAPS[level].length} заданий с пропусками — задания не повторяются, пока вы не пройдёте все.</p>
          <div className="mode-grid">
            {LEVEL_MODES.map(({ id, icon: Icon, title, desc }) => (
              <Link key={id} to={`/practice/${level}/${id}`} className="mode-card">
                <span className="mode-icon"><Icon size={22} /></span>
                <b>{title}</b>
                <span className="muted small">{desc}</span>
                {s.best[`${level}:${id}`] != null && <span className="best">Лучший: {s.best[`${level}:${id}`]}%</span>}
              </Link>
            ))}
          </div>
          </>)}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// Уровень B1–B2 без подписки: что откроется
function LockedLevel({ level }) {
  const topics = CATALOG.topics.filter((t) => t.level === level);
  const grammar = CATALOG.grammar.filter((g) => g.level === level);
  const texts = CATALOG.texts.filter((t) => t.level === level);
  const words = topics.reduce((n, t) => n + t.count, 0);
  return (
    <>
      <PlusBanner
        title={`Уровень ${level} — в ${PLUS_NAME}`}
        text={`${pl(topics.length, 'тема', 'темы', 'тем')} и ${pl(words, 'слово', 'слова', 'слов')}, ${pl(grammar.length, 'урок', 'урока', 'уроков')} грамматики, ${pl(texts.length, 'текст', 'текста', 'текстов')} и ${pl(CATALOG.sentences[level] || 0, 'предложение', 'предложения', 'предложений')} для практики.`}
      />
      <h3 className="section-title">Словарь</h3>
      <div className="topic-grid">{topics.map((t) => <LockedTopicCard key={t.id} t={t} />)}</div>
      <h3 className="section-title">Грамматика</h3>
      <div className="list">{grammar.map((g) => <LockedRow key={g.id} title={g.title} sub={g.summary} />)}</div>
      <h3 className="section-title">Тексты и диалоги</h3>
      <div className="text-grid">{texts.map((t) => <LockedTextCard key={t.id} t={t} />)}</div>
    </>
  );
}
