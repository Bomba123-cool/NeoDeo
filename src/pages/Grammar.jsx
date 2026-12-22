// Уроки грамматики
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { motion } from 'motion/react';
import { Check, ChevronRight, Lightbulb, ArrowRight, ArrowLeft } from 'lucide-react';
import { GRAMMAR, GRAMMAR_BY_ID, LEVELS, LEVEL_IDS, grammarOf, CATALOG, isFreeLevel, lockedGrammar, shownLevel } from '../data/index.js';
import { usePlus, PlusBanner, PlusGate, LockedRow, PLUS_NAME } from '../components/Plus.jsx';
import { useStore, markDone } from '../lib/store.js';
import { PageHeader, Segmented, Rich, SpeakButton, LevelBadge } from '../components/ui.jsx';
import { Session } from '../exercises/Session.jsx';
import { grammarItems } from '../exercises/generators.js';
import { cx, pl } from '../lib/utils.js';
import { LANG } from '../data/course.js';
import { t } from '../i18n/index.js';

export function GrammarList() {
  const [params, setParams] = useSearchParams();
  const profileLevel = useStore((s) => s.profile.level);
  const done = useStore((s) => s.done);
  const level = LEVEL_IDS.includes(params.get('level')) ? params.get('level') : shownLevel(profileLevel) || 'A1';
  const total = GRAMMAR.filter((g) => done[`grammar:${g.id}`]).length;
  const { open, waiting } = usePlus();
  const locked = open ? [] : CATALOG.grammar.filter((g) => g.level === level);
  return (
    <div>
      <PageHeader title={t('Грамматика')} subtitle={t('Короткие понятные объяснения на русском и упражнения после каждого урока. Пройдено {done} из {total}.', { done: total, total: GRAMMAR.length + (open ? 0 : CATALOG.grammar.length) })} />
      <Segmented className="level-seg" label={t('Уровень')} value={level} onChange={(v) => setParams({ level: v }, { replace: true })} options={LEVELS.map((l) => ({ value: l.id, label: open || isFreeLevel(l.id) ? l.id : `${l.id} 🔒` }))} />
      {locked.length > 0 && !waiting && <PlusBanner title={t('Грамматика {level} — в {plus}', { level, plus: PLUS_NAME })} text={t('{lessons} с объяснениями на русском и упражнениями.', { lessons: pl(locked.length, 'урок', 'урока', 'уроков') })} />}
      <motion.div key={level} className="list" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
        {grammarOf(level).map((g, i) => (
          <Link key={g.id} to={`/grammar/${g.id}`} className="list-row">
            <span className={cx('step-num', done[`grammar:${g.id}`] && 'done')}>{done[`grammar:${g.id}`] ? <Check size={16} /> : i + 1}</span>
            <span className="lesson-emoji">{g.icon}</span>
            <span className="grow"><b>{g.title}</b><span className="muted small block">{g.summary}</span></span>
            <ChevronRight size={18} className="muted" />
          </Link>
        ))}
        {locked.map((g) => <LockedRow key={g.id} icon={g.icon} title={g.title} sub={g.summary} />)}
      </motion.div>
    </div>
  );
}

export function GrammarLesson() {
  const { id } = useParams();
  const g = GRAMMAR_BY_ID[id];
  const done = useStore((s) => s.done[`grammar:${id}`]);
  const best = useStore((s) => s.best[`grammar:${id}`]);
  if (!g) return lockedGrammar(id) ? <PlusGate title={lockedGrammar(id).title} /> : <Navigate to="/grammar" replace />;
  const list = grammarOf(g.level);
  const pos = list.findIndex((x) => x.id === g.id);
  const next = list[pos + 1] || GRAMMAR[GRAMMAR.indexOf(g) + 1];
  const prev = list[pos - 1];
  return (
    <article className="lesson">
      <PageHeader
        back={`/grammar?level=${g.level}`}
        eyebrow={<><LevelBadge level={g.level} /> {t('Урок {n} из {total}', { n: pos + 1, total: list.length })}</>}
        title={<><span className="title-emoji">{g.icon}</span> {g.title}</>}
        subtitle={g.summary}
      />
      {g.sections.map((sec, i) => (
        <motion.section key={sec.h} className="lesson-sec card" initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.35, delay: i * 0.03 }}>
          <h2>{sec.h}</h2>
          {sec.p && <p><Rich text={sec.p} /></p>}
          {sec.table && (
            <div className="table-wrap">
              <table>
                <thead><tr>{sec.table.head.map((h, j) => <th key={j}>{h}</th>)}</tr></thead>
                <tbody>{sec.table.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k} lang={k > 0 ? LANG : undefined}>{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
          {sec.ex && (
            <ul className="examples">
              {sec.ex.map(([nl, ru]) => (
                <li key={nl}>
                  <SpeakButton text={nl.replace(/→.*$/, '').replace(/…/g, '')} size="sm" />
                  <span><span className="nl" lang={LANG}>{nl}</span><span className="muted block small">{ru}</span></span>
                </li>
              ))}
            </ul>
          )}
        </motion.section>
      ))}
      <div className="tip"><Lightbulb size={18} /><p><Rich text={g.tip} /></p></div>

      <div className="card practice-cta">
        <div>
          <h3>{done ? t('Урок пройден') : t('Закрепите правило')}</h3>
          <p className="muted small">{pl(g.exercises.length, 'упражнение', 'упражнения', 'упражнений')}{best != null ? ` · ${t('лучший результат {best}%', { best })}` : ''}</p>
        </div>
        <Link to={`/grammar/${g.id}/practice`} className="btn btn-primary btn-lg">{done ? t('Повторить') : t('Начать практику')} <ArrowRight size={18} /></Link>
      </div>
      <nav className="lesson-nav">
        {prev ? <Link to={`/grammar/${prev.id}`} className="btn btn-ghost"><ArrowLeft size={16} /> {prev.title}</Link> : <span />}
        {next && <Link to={`/grammar/${next.id}`} className="btn btn-ghost">{next.title} <ArrowRight size={16} /></Link>}
      </nav>
    </article>
  );
}

export function GrammarPractice() {
  const { id } = useParams();
  const g = GRAMMAR_BY_ID[id];
  if (!g) return lockedGrammar(id) ? <PlusGate title={lockedGrammar(id).title} /> : <Navigate to="/grammar" replace />;
  return (
    <Session
      title={g.title}
      back={`/grammar/${id}`}
      make={() => grammarItems(g)}
      storeKey={`grammar:${id}`}
      xpPer={12}
      onFinish={(r) => { if (r.pct >= 60) markDone(`grammar:${id}`); }}
      resultExtra={(r) => (r.pct >= 60
        ? <p className="ok-text">{t('Урок засчитан ✓')}</p>
        : <p className="muted small">{t('Чтобы засчитать урок, нужно 60% правильных ответов. Перечитайте правило и попробуйте снова.')}</p>)}
      doneLabel={t('К уроку')}
    />
  );
}
