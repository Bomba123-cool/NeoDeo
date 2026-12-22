// Курс: всё содержимое уровня
import { Link, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Shuffle, Puzzle, Headphones, Mic, PenLine, Languages, Check, ChevronRight } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { LEVELS, LEVEL_IDS, topicsOf, grammarOf, textsOf, levelInfo, SENTENCES, GAPS, CATALOG, isFreeLevel, shownLevel } from '../data/index.js';
import { PageHeader, Segmented, LevelBadge } from '../components/ui.jsx';
import { TopicCard } from './Home.jsx';
import { talksOf } from '../data/talks.js';
import { LevelPath } from '../components/Path.jsx';
import { cx, pl } from '../lib/utils.js';
import { LANG } from '../data/course.js';
import { usePlus, PlusBanner, LockedTopicCard, LockedRow, LockedTextCard, PLUS_NAME } from '../components/Plus.jsx';
import { Spinner } from '../components/ui.jsx';
import { t } from '../i18n/index.js';
import { IS_APP } from '../lib/app.js';

export const LEVEL_MODES = [
  { id: 'build', icon: Shuffle, title: t('Составь предложение'), desc: t('Соберите фразу из слов') },
  { id: 'gap', icon: Puzzle, title: t('Пропуски'), desc: t('Выберите нужное слово') },
  { id: 'listen', icon: Headphones, title: t('Аудирование'), desc: t('Поймите фразу на слух') },
  { id: 'dictation', icon: PenLine, title: t('Диктант'), desc: t('Запишите услышанное') },
  { id: 'translate', icon: Languages, title: t('Перевод'), desc: t('Переведите с русского') },
  { id: 'speak', icon: Mic, title: t('Речь'), desc: t('Произнесите вслух') },
];

export default function Learn() {
  const [params, setParams] = useSearchParams();
  const profileLevel = useStore((s) => s.profile.level);
  const level = LEVEL_IDS.includes(params.get('level')) ? params.get('level') : shownLevel(profileLevel) || 'A1';
  const s = useStore();
  const { open, waiting } = usePlus();
  const all = params.get('view') === 'all';
  const go = (patch) => setParams({ level, ...(all ? { view: 'all' } : {}), ...patch }, { replace: true });
  const locked = !open && !isFreeLevel(level);
  const lockedTexts = !open ? CATALOG.texts.filter((t) => t.level === level) : [];
  return (
    <div>
      <PageHeader title={t('Курс')} subtitle={!all && !locked ? null : IS_APP ? t('Начальный и базовый уровни по европейской шкале: от первых слов до простых разговоров.') : t('Четыре уровня по европейской шкале: от первых слов до свободного общения.')} />
      <Segmented
        className="level-seg"
        label={t('Уровень')}
        value={level}
        onChange={(v) => go({ level: v })}
        options={LEVELS.map((l) => ({ value: l.id, label: open || isFreeLevel(l.id) ? l.id : `${l.id} 🔒` }))}
      />
      <AnimatePresence mode="wait">
        <motion.div key={`${level}:${all}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
          <div className={cx('level-intro', !all && !locked && 'slim')}>
            <LevelBadge level={level} />
            <div>
              <h2>{levelInfo(level).name}</h2>
              <p className="muted">{levelInfo(level).desc}</p>
            </div>
          </div>

          {!locked && (
            <Segmented
              className="view-seg" label={t('Как показать курс')} value={all ? 'all' : 'path'}
              onChange={(v) => setParams(v === 'all' ? { level, view: 'all' } : { level }, { replace: true })}
              options={[{ value: 'path', label: t('Путь') }, { value: 'all', label: t('По разделам') }]}
            />
          )}

          {locked && !IS_APP ? (waiting ? <Spinner label={t('Загружаем уроки NeoDeo Plus…')} /> : <LockedLevel level={level} />) : !all ? <LevelPath level={level} /> : (<>
          <h3 className="section-title">{t('Словарь')}</h3>
          <div className="topic-grid">{topicsOf(level).map((t) => <TopicCard key={t.id} t={t} s={s} />)}</div>

          <h3 className="section-title">{t('Грамматика')}</h3>
          <div className="list">
            {grammarOf(level).map((g, i) => (
              <Link key={g.id} to={`/grammar/${g.id}`} className="list-row">
                <span className={cx('step-num', s.done[`grammar:${g.id}`] && 'done')}>{s.done[`grammar:${g.id}`] ? <Check size={16} /> : i + 1}</span>
                <span className="grow"><b>{g.title}</b><span className="muted small block">{g.summary}</span></span>
                <ChevronRight size={18} className="muted" />
              </Link>
            ))}
          </div>

          {!IS_APP && <>
          <h3 className="section-title">{t('Тексты и диалоги')}</h3>
          {lockedTexts.length > 0 && <PlusBanner title={t('Тексты и диалоги — в {plus}', { plus: PLUS_NAME })} text={t('Читайте с переводом каждого слова и проверяйте понимание.')} />}
          <div className="text-grid">
            {lockedTexts.map((t) => <LockedTextCard key={t.id} t={t} />)}
            {textsOf(level).map((tx) => (
              <Link key={tx.id} to={`/texts/${tx.id}`} className={cx('text-card', s.done[`text:${tx.id}`] && 'done')}>
                <span className="text-emoji">{tx.icon}</span>
                <b>{tx.title}</b>
                <span className="muted small" lang={LANG}>{tx.nl}</span>
                <span className="tag">{tx.kind === 'dialog' ? t('Диалог') : t('Текст')}{s.done[`text:${tx.id}`] ? ` · ${t('прочитан')}` : ''}</span>
              </Link>
            ))}
          </div>
          </>}

          {talksOf(level).length > 0 && <>
          <h3 className="section-title">{t('Разговоры')}</h3>
          <div className="topic-grid">
            {talksOf(level).map((x) => (
              <Link key={x.id} to={`/talk/${x.id}`} className="topic-card">
                <span className="topic-emoji">{x.icon}</span>
                <span className="topic-text"><b>{x.title}</b><span className="muted small" lang={LANG}>{x.nl}</span></span>
                {s.done[`talk:${x.id}`] && <Check size={20} className="c-ok" />}
              </Link>
            ))}
          </div>
          </>}

          <h3 className="section-title">{t('Практика уровня')}</h3>
          <p className="muted small">{t('{sentences} и {gaps} с пропусками — задания не повторяются, пока вы не пройдёте все.', { sentences: pl(SENTENCES[level].length, 'предложение', 'предложения', 'предложений'), gaps: pl(GAPS[level].length, 'задание', 'задания', 'заданий') })}</p>
          <div className="mode-grid">
            {LEVEL_MODES.map(({ id, icon: Icon, title, desc }) => (
              <Link key={id} to={`/practice/${level}/${id}`} className="mode-card">
                <span className="mode-icon"><Icon size={22} /></span>
                <b>{title}</b>
                <span className="muted small">{desc}</span>
                {s.best[`${level}:${id}`] != null && <span className="best">{t('Лучший: {best}%', { best: s.best[`${level}:${id}`] })}</span>}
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
        title={t('Уровень {level} — в {plus}', { level, plus: PLUS_NAME })}
        text={t('{topics} и {words}, {lessons} грамматики, {texts} и {sentences} для практики.', { topics: pl(topics.length, 'тема', 'темы', 'тем'), words: pl(words, 'слово', 'слова', 'слов'), lessons: pl(grammar.length, 'урок', 'урока', 'уроков'), texts: pl(texts.length, 'текст', 'текста', 'текстов'), sentences: pl(CATALOG.sentences[level] || 0, 'предложение', 'предложения', 'предложений') })}
      />
      <h3 className="section-title">{t('Словарь')}</h3>
      <div className="topic-grid">{topics.map((t) => <LockedTopicCard key={t.id} t={t} />)}</div>
      <h3 className="section-title">{t('Грамматика')}</h3>
      <div className="list">{grammar.map((g) => <LockedRow key={g.id} title={g.title} sub={g.summary} />)}</div>
      <h3 className="section-title">{t('Тексты и диалоги')}</h3>
      <div className="text-grid">{texts.map((t) => <LockedTextCard key={t.id} t={t} />)}</div>
    </>
  );
}
