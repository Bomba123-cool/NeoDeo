// Тест на уровень: блоки по 6 вопросов, перемешанные из грамматики и словаря
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { GraduationCap, ArrowRight, HelpCircle } from 'lucide-react';
import { LEVELS, PLACEMENT, PLACEMENT_PASS, GAPS, topicsOf, levelInfo, isFreeLevel, packInstalled, placementWords } from '../data/index.js';
import { pickFresh, updateProfile, markDone, addXP } from '../lib/store.js';
import { ChoiceItem } from '../exercises/items.jsx';
import { SessionTop } from '../exercises/Session.jsx';
import { Confetti, LevelBadge } from '../components/ui.jsx';
import { shuffle, wait, cx } from '../lib/utils.js';
import { useBusy } from '../lib/celebrate.js';
import { sfx } from '../lib/sounds.js';
import { COURSE } from '../data/course.js';
import { t, UI } from '../i18n/index.js';

const qKey = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

function bank(level) {
  const grammar = new Map();
  for (const [q, opts] of PLACEMENT[level]) grammar.set(qKey(q), { q, a: opts[0], opts });
  const used = new Set(PLACEMENT[level].map(([, o]) => o[0].toLowerCase()));
  for (const [q, a, wrong, ru] of GAPS[level]) {
    if (grammar.has(qKey(q)) || used.has(a.toLowerCase())) continue;
    grammar.set(qKey(q), { q, a, opts: [a, ...wrong], hint: ru });
  }
  // Для B1–B2 без подписки — открытая выборка слов этих уровней (см. data/split.js)
  if (!isFreeLevel(level) && !packInstalled()) {
    const list = placementWords(level);
    return { grammar: [...grammar.values()], words: list.map((w) => ({ w, others: list.filter((x) => x.id !== w.id) })) };
  }
  const words = topicsOf(level).flatMap((t) => t.words.map((w) => ({ w, others: t.words.filter((x) => x.id !== w.id) })));
  return { grammar: [...grammar.values()], words };
}

function block(level) {
  const b = bank(level);
  const grammar = pickFresh(`pl:${level}:g`, b.grammar, 3, (x) => x.q);
  const words = pickFresh(`pl:${level}:w`, b.words, 3, (x) => x.w.id).map(({ w, others }, i) => {
    const toRu = i % 2 === 0;
    const wrong = shuffle(others).slice(0, 3).map((o) => (toRu ? o.ru : o.nl));
    return toRu
      ? { q: t('Переведите на русский: «{word}»', { word: w.nl }), a: w.ru, opts: [w.ru, ...wrong], optLang: UI }
      : { q: t('Переведите на {acc}: «{word}»', { acc: COURSE.acc, word: w.ru }), a: w.nl, opts: [w.nl, ...wrong], optLang: 'nl' };
  });
  return shuffle([...grammar, ...words]).map((x, i) => ({
    uid: `${level}:${i}:${x.q}`, kind: 'choice',
    prompt: x.q.includes('___') ? { text: x.q, lang: 'nl', gap: true, sub: x.hint } : { text: x.q, lang: UI },
    options: shuffle(x.opts.slice()), answer: x.a, optLang: x.optLang || 'nl',
  }));
}

export default function Placement() {
  const navigate = useNavigate();
  const [stage, setStage] = useState('intro'); // intro | test | result
  const [L, setL] = useState(0);
  const [items, setItems] = useState([]);
  const [qi, setQi] = useState(0);
  const [locked, setLocked] = useState(false);
  const [final, setFinal] = useState(null);
  const correct = useRef(0);
  const asked = useRef(0);
  const results = useRef({});
  useBusy(stage === 'test'); // окна достижений ждут конца теста

  const start = () => {
    correct.current = 0; asked.current = 0; results.current = {};
    setL(0); setItems(block(LEVELS[0].id)); setQi(0); setLocked(false); setStage('test');
  };
  const finish = (level) => {
    updateProfile({ level });
    markDone('test');
    addXP(20);
    sfx.done();
    setFinal(level);
    setStage('result');
  };
  const pick = async (ok) => {
    if (locked) return;
    setLocked(true);
    asked.current += 1;
    if (ok) correct.current += 1;
    await wait(ok == null ? 250 : 650);
    const nq = qi + 1;
    if (nq >= items.length) {
      const lvl = LEVELS[L].id;
      results.current[lvl] = correct.current;
      const passed = correct.current >= PLACEMENT_PASS;
      correct.current = 0;
      if (passed && L + 1 < LEVELS.length) {
        setL(L + 1); setItems(block(LEVELS[L + 1].id)); setQi(0); setLocked(false);
      } else {
        // Не прошли уровень — значит, его и нужно изучать; прошли B2 — уровень B2
        finish(lvl);
      }
    } else { setQi(nq); setLocked(false); }
  };

  if (stage === 'intro') {
    return (
      <div className="session">
        <SessionTop title={t('Тест на уровень')} onClose={() => navigate(-1)} value={0} />
        <div className="session-body center">
          <motion.div className="result-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <div className="big-icon"><GraduationCap size={40} /></div>
            <h2>{t('Узнайте свой уровень')}</h2>
            <p className="muted">{t('Тест адаптивный: начинаем с A1, и если вы отвечаете правильно хотя бы на {n} вопроса из 6, переходим на уровень выше. Займёт 3–8 минут.', { n: PLACEMENT_PASS })}</p>
            <ul className="bullets">
              <li>{t('Вопросы по грамматике и словарю вперемешку')}</li>
              <li>{t('Если не знаете ответ — нажмите «Не знаю», не угадывайте')}</li>
              <li>{t('При повторном прохождении вопросы будут другими')}</li>
            </ul>
            <button type="button" className="btn btn-primary btn-lg" onClick={start}>{t('Начать тест')} <ArrowRight size={18} /></button>
          </motion.div>
        </div>
      </div>
    );
  }

  if (stage === 'result') {
    const info = levelInfo(final);
    return (
      <div className="session result">
        <Confetti />
        <motion.div className="result-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="eyebrow">{t('Ваш уровень')}</div>
          <LevelBadge level={final} className="lvl-xl" />
          <h1 className="as-h2">{info.name}</h1>
          <p className="muted">{info.desc}</p>
          <div className="pl-results">
            {LEVELS.map((l) => (
              <div key={l.id} className={cx('pl-res', results.current[l.id] == null && 'skip')}>
                <LevelBadge level={l.id} />
                <span>{results.current[l.id] == null ? '—' : `${results.current[l.id]}/6`}</span>
              </div>
            ))}
          </div>
          <p className="small muted">{t('Мы отметили уровень {level} в профиле — главная страница и курс подстроятся под него. Его всегда можно поменять в настройках.', { level: final })}</p>
          <div className="row center gap-s wrap">
            <button type="button" className="btn btn-secondary" onClick={start}>{t('Пройти заново')}</button>
            <Link to={`/learn?level=${final}`} className="btn btn-primary">{t('К курсу {level}', { level: final })} <ArrowRight size={16} /></Link>
          </div>
        </motion.div>
      </div>
    );
  }

  const item = items[qi];
  const totalAsked = asked.current;
  return (
    <div className="session">
      <SessionTop title={t('Тест на уровень · {level}', { level: LEVELS[L].id })} onClose={() => navigate(-1)} value={(L * 6 + qi) / (LEVELS.length * 6)}
        right={<LevelBadge level={LEVELS[L].id} />} />
      <div className="session-body">
        <AnimatePresence mode="wait">
          <motion.div key={item.uid} className="item" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
            <div className="item-title">{t('Вопрос {n} из {total} · всего отвечено {asked}', { n: qi + 1, total: items.length, asked: totalAsked })}</div>
            <ChoiceItem item={item} locked={locked} onAnswer={(ok) => pick(ok)}
              extra={(
                <button type="button" className="btn btn-ghost idk" onClick={() => pick(null)} disabled={locked}>
                  <HelpCircle size={16} /> {t('Не знаю')}
                </button>
              )}
            />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
