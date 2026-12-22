// Виды заданий. Каждое получает item, onAnswer(ok, info) и locked (ответ уже дан).
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Mic, Square, Play, Volume2, RotateCcw, Check, ArrowRight, Delete } from 'lucide-react';
import { Nl, SpeakButton } from '../components/ui.jsx';
import { speak, stopSpeaking, canSpeak, canRecognize, canRecord, recognize, bestMatch, compareTyped, SR_ERRORS, startRecording } from '../lib/speech.js';
import { checkTyped, normalize, shuffle, cx, lev } from '../lib/utils.js';
import { getState, bumpStat } from '../lib/store.js';
import { LANG, COURSE } from '../data/course.js';
import { t, UI } from '../i18n/index.js';
import { IS_APP } from '../lib/app.js';

const autoplay = () => getState().settings.autoplay;

function useDigitKeys(n, onPick, enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    const fn = (e) => {
      if (e.target.closest('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
      const d = Number(e.key);
      if (d >= 1 && d <= n) { e.preventDefault(); onPick(d - 1); }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [n, onPick, enabled]);
}

/* ---------- Подсказка-задание над вопросом ---------- */
export function Prompt({ prompt, filled, revealed }) {
  const { text = '', lang, speak: say, sub, gap, audio, translit } = prompt || {};
  useEffect(() => {
    if (say && (audio || lang === 'nl') && autoplay()) {
      const t = setTimeout(() => speak(say), 250);
      return () => { clearTimeout(t); stopSpeaking(); };
    }
    return undefined;
  }, [audio, say, lang]);
  if (!prompt) return null;

  if (audio) {
    return (
      <div className="prompt prompt-audio">
        <button type="button" className="play-big" onClick={() => speak(say)} aria-label={t('Прослушать')}>
          <Volume2 size={34} />
        </button>
        <SpeakButton text={say} slow size="md" />
        <AnimatePresence>
          {revealed && (
            <motion.p className="prompt-reveal" lang={LANG} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>{say}</motion.p>
          )}
        </AnimatePresence>
        {!canSpeak && <p className="muted small">{t('Браузер не поддерживает озвучку — включите голоса в системе или откройте сайт в Chrome/Safari.')}</p>}
      </div>
    );
  }
  let body;
  if (gap) {
    const [a, b] = text.split('___');
    body = (
      <span lang={LANG}>
        {a}<span className={cx('gap', filled && 'gap-filled')}>{filled || '     '}</span>{b}
      </span>
    );
  } else body = lang === 'nl' ? <Nl text={text} /> : <span>{text}</span>;
  return (
    <div className="prompt">
      <div className={cx('prompt-text', lang === 'nl' && 'is-nl', String(text).length > 40 && 'long')}>
        {body}
        {say && <SpeakButton text={say} size="md" className="prompt-speak" />}
      </div>
      {translit && <div className="translit">[{translit}]</div>}
      {sub && <div className="prompt-sub">{sub}</div>}
    </div>
  );
}

/* ---------- Выбор варианта (в т.ч. пропуски и аудирование) ---------- */
export function ChoiceItem({ item, onAnswer, locked, extra }) {
  const [picked, setPicked] = useState(null);
  const choose = (v) => {
    if (locked || picked != null) return;
    setPicked(v);
    onAnswer(v === item.answer, { correct: item.answer, picked: v });
  };
  useDigitKeys(item.options.length, (i) => choose(item.options[i]), !locked && picked == null);
  const done = picked != null || locked;
  return (
    <>
      <Prompt prompt={item.prompt} filled={done && item.prompt?.gap ? item.answer : null} revealed={done} />
      <div className={cx('opts', item.options.length > 4 && 'opts-many', item.options.some((o) => o.length > 28) && 'opts-col')}>
        {item.options.map((o, i) => {
          const state = !done ? '' : o === item.answer ? 'correct' : o === picked ? 'wrong' : 'dim';
          return (
            <motion.button
              key={o}
              type="button"
              className={cx('opt', state)}
              onClick={() => choose(o)}
              disabled={done}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.04 * i } }}
              whileTap={!done ? { scale: 0.97 } : undefined}
            >
              <span className="opt-num">{i + 1}</span>
              {item.optLang === 'nl' ? <Nl text={o} /> : <span>{o}</span>}
              {state === 'correct' && <Check size={18} className="opt-mark" />}
            </motion.button>
          );
        })}
      </div>
      {extra}
    </>
  );
}

/* ---------- Ввод ответа с клавиатуры ---------- */
const SPECIAL = ['é', 'ë', 'ï', 'ü', 'è', '’'];
export function TypeItem({ item, onAnswer, locked }) {
  const [val, setVal] = useState('');
  const [res, setRes] = useState(null);
  const input = useRef(null);
  useEffect(() => { const t = setTimeout(() => input.current?.focus(), 300); return () => clearTimeout(t); }, []);
  const check = () => {
    if (locked || res || !val.trim()) return;
    let r = checkTyped(val, item.answers);
    // Для целых предложений прощаем мелкие расхождения в одном-двух словах
    if ((r === 'wrong' || r === 'de-het') && item.loose && Math.max(...item.answers.map((a) => compareTyped(a, val).pct)) >= 85) r = 'typo';
    const wrongArt = r === 'de-het';
    if (wrongArt) r = 'wrong';
    setRes(r);
    const note = wrongArt ? t('Слово верное, но артикль другой.') : r === 'typo' ? t('Почти правильно — проверьте написание.') : r === 'article' ? t('Верно, но не забывайте артикль!') : null;
    // Показываем тот вариант ответа, который ближе всего к написанному
    const got = normalize(val);
    const correct = r === 'wrong' || r === 'exact' ? item.answers[0]
      : item.answers.reduce((best, a) => (lev(normalize(a), got) < lev(normalize(best), got) ? a : best), item.answers[0]);
    onAnswer(r !== 'wrong', {
      picked: val.trim(), correct, grade: r === 'exact' ? 'good' : r === 'wrong' ? 'again' : 'hard', note,
      showCorrect: r === 'typo' || r === 'article', yours: r === 'typo' ? val.trim() : null,
    });
  };
  const insert = (ch) => {
    const el = input.current;
    if (!el) return;
    const s = el.selectionStart ?? val.length, e = el.selectionEnd ?? val.length;
    setVal(val.slice(0, s) + ch + val.slice(e));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + 1, s + 1); });
  };
  return (
    <>
      <Prompt prompt={item.prompt} revealed={!!res} />
      <form className="type-box" onSubmit={(e) => { e.preventDefault(); check(); }}>
        <input
          ref={input}
          className={cx('type-input', res && (res === 'wrong' ? 'bad' : res === 'exact' ? 'ok' : 'almost'))}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          disabled={!!res || locked}
          placeholder={item.placeholder || (item.answerLang === 'ru' ? t('Ответ по-русски') : t('Напишите {adv}', { adv: COURSE.adv }))}
          lang={item.answerLang === 'ru' ? UI : LANG}
          autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          maxLength={200}
          aria-label={t('Ваш ответ')}
        />
        {item.answerLang !== 'ru' && LANG === 'nl' && (
          <div className="special-keys" aria-label={t('Особые символы')}>
            {SPECIAL.map((ch) => <button key={ch} type="button" className="key" onClick={() => insert(ch)} disabled={!!res} tabIndex={-1}>{ch}</button>)}
          </div>
        )}
        {item.hint && !res && <p className="hint">{t('Подсказка: {hint}', { hint: item.hint })}</p>}
        {!res && <button type="submit" className="btn btn-primary btn-block" disabled={!val.trim()}>{t('Проверить')}</button>}
      </form>
    </>
  );
}

/* ---------- Сборка предложения из слов ---------- */
export function OrderItem({ item, onAnswer, locked }) {
  const tokens = useMemo(() => item.tokens.map((t, i) => ({ t, i })), [item]);
  const [pool, setPool] = useState(() => {
    let s = shuffle(tokens);
    // Не показываем слова сразу в правильном порядке
    for (let k = 0; k < 5 && s.map((x) => x.t).join(' ') === item.tokens.join(' ') && tokens.length > 1; k++) s = shuffle(tokens);
    return s;
  });
  const [ans, setAns] = useState([]);
  const [res, setRes] = useState(null);
  const move = (tok, toAns) => {
    if (res || locked) return;
    if (toAns) { setPool((p) => p.filter((x) => x.i !== tok.i)); setAns((a) => [...a, tok]); }
    else { setAns((a) => a.filter((x) => x.i !== tok.i)); setPool((p) => [...p, tok]); }
  };
  const check = () => {
    const got = normalize(ans.map((x) => x.t).join(' '));
    const ok = item.answers.some((a) => normalize(a) === got);
    setRes(ok ? 'ok' : 'bad');
    if (ok) speak(item.answers[0]);
    onAnswer(ok, { correct: item.answers[0], picked: ans.map((x) => x.t).join(' ') });
  };
  return (
    <>
      <div className="prompt">
        <div className="prompt-text">{item.ru}</div>
        {item.sub && <div className="prompt-sub">{item.sub}</div>}
      </div>
      <div className={cx('build-line', res && `build-${res}`)} aria-label={t('Ваше предложение')}>
        <AnimatePresence initial={false}>
          {ans.map((x) => (
            <motion.button layout key={x.i} type="button" className="chip-word in" onClick={() => move(x, false)}
              initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ duration: 0.15 }}>
              {x.t}
            </motion.button>
          ))}
        </AnimatePresence>
        {!ans.length && <span className="build-placeholder">{t('Нажимайте на слова по порядку')}</span>}
      </div>
      <div className="build-pool">
        {pool.map((x) => (
          <motion.button layout key={x.i} type="button" className="chip-word" onClick={() => move(x, true)} lang={LANG} transition={{ duration: 0.15 }}>{x.t}</motion.button>
        ))}
      </div>
      {!res && (
        <div className="row gap-s">
          <button type="button" className="btn btn-ghost" onClick={() => { setPool(shuffle(tokens)); setAns([]); }} disabled={!ans.length}>
            <RotateCcw size={16} /> {t('Сбросить')}
          </button>
          <button type="button" className="btn btn-primary grow" onClick={check} disabled={pool.length > 0}>{t('Проверить')}</button>
        </div>
      )}
    </>
  );
}

/* ---------- Найди пары ---------- */
export function MatchItem({ item, onAnswer, locked }) {
  const left = useMemo(() => shuffle(item.pairs), [item]);
  const right = useMemo(() => shuffle(item.pairs), [item]);
  const [sel, setSel] = useState(null); // { side, id }
  const [done, setDone] = useState(() => new Set());
  const [bad, setBad] = useState(null);
  const mistakes = useRef(0);
  const pick = (side, p) => {
    if (locked || done.has(p.id)) return;
    if (side === 'l') speak(p.nl);
    if (!sel || sel.side === side) { setSel({ side, id: p.id }); return; }
    if (sel.id === p.id) {
      const next = new Set(done).add(p.id);
      setDone(next);
      setSel(null);
      if (next.size === item.pairs.length) {
        onAnswer(mistakes.current <= 1, { correct: null, note: mistakes.current ? t('Ошибок при сопоставлении: {n}', { n: mistakes.current }) : t('Все пары без ошибок!') });
      }
    } else {
      mistakes.current += 1;
      setBad([sel.id, p.id, sel.side]);
      setSel(null);
      setTimeout(() => setBad(null), 450);
    }
  };
  const cls = (side, p) => cx(
    'match-card',
    done.has(p.id) && 'matched',
    sel?.side === side && sel.id === p.id && 'selected',
    bad && ((bad[2] === side && bad[0] === p.id) || (bad[2] !== side && bad[1] === p.id)) && 'shake',
  );
  return (
    <>
      <div className="prompt"><div className="prompt-text small-title">{t('Соедините слово и перевод')}</div></div>
      <div className="match">
        <div className="match-col">
          {left.map((p) => <button key={p.id} type="button" className={cls('l', p)} onClick={() => pick('l', p)} disabled={done.has(p.id)}><Nl text={p.nl} /></button>)}
        </div>
        <div className="match-col">
          {right.map((p) => <button key={p.id} type="button" className={cls('r', p)} onClick={() => pick('r', p)} disabled={done.has(p.id)}>{p.ru}</button>)}
        </div>
      </div>
    </>
  );
}

/* ---------- Произношение ---------- */
export function SpeakItem({ item, onAnswer, locked }) {
  const [st, setSt] = useState('idle'); // idle | listening | result | error | recording | playback
  const [interim, setInterim] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [audioUrl, setAudioUrl] = useState(null);
  const ctl = useRef(null);
  const tries = useRef(0);
  useEffect(() => () => { ctl.current?.stop?.(); if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);
  useEffect(() => { if (autoplay()) { const t = setTimeout(() => speak(item.nl), 300); return () => clearTimeout(t); } return undefined; }, [item]);

  const listen = async () => {
    stopSpeaking();
    setError(''); setInterim(''); setResult(null); setSt('listening');
    try {
      ctl.current = recognize({ onInterim: setInterim });
      const alts = await ctl.current.promise;
      if (!alts.length) { setError(SR_ERRORS['no-speech']); setSt('error'); return; }
      const r = bestMatch(item.nl, alts);
      tries.current += 1;
      setResult(r);
      setSt('result');
      if (r.pct >= 70) {
        if (r.pct >= 80) bumpStat('speakOk');
        onAnswer(true, { correct: null, note: t('Совпадение {pct}%', { pct: r.pct }) });
      }
    } catch (e) {
      setError(SR_ERRORS[e.code] || t('Не удалось распознать речь.'));
      setSt('error');
    }
  };
  const record = async () => {
    stopSpeaking();
    setError('');
    try {
      setSt('recording');
      ctl.current = await startRecording(8000);
      const url = await ctl.current.done;
      setAudioUrl(url);
      setSt('playback');
    } catch {
      setError(SR_ERRORS['not-allowed']);
      setSt('error');
    }
  };

  return (
    <>
      <div className="prompt">
        <div className="prompt-text is-nl long">
          {result ? (
            <span lang={LANG}>{result.words.map((w, i) => <span key={i} className={result.hit.has(i) ? 'w-hit' : 'w-miss'}>{w} </span>)}</span>
          ) : <Nl text={item.nl} />}
        </div>
        {item.tr && getState().settings.translit && <div className="translit">[{item.tr}]</div>}
        <div className="prompt-sub">{item.ru}</div>
        <div className="row center gap-s mt-s">
          <SpeakButton text={item.nl} size="md" />
          <SpeakButton text={item.nl} slow size="md" />
        </div>
      </div>

      <div className="speak-zone">
        {canRecognize ? (
          <>
            <button
              type="button"
              className={cx('mic', st === 'listening' && 'live')}
              onClick={() => (st === 'listening' ? ctl.current?.stop() : listen())}
              disabled={locked}
              aria-label={st === 'listening' ? t('Остановить') : t('Говорить')}
            >
              {st === 'listening' ? <Square size={26} /> : <Mic size={30} />}
            </button>
            <p className="speak-status" aria-live="polite">
              {st === 'listening' ? (interim ? `«${interim}»` : t('Слушаю… произнесите фразу'))
                : st === 'result' ? t('Вы сказали: {heard} — {pct}', { heard: <b lang={LANG}>«{result.heard}»</b>, pct: <b>{result.pct}%</b> })
                : st === 'error' ? error
                : t('Нажмите на микрофон и произнесите фразу')}
            </p>
            {st === 'result' && result.pct < 70 && !locked && (
              <div className="row center gap-s">
                <button type="button" className="btn btn-secondary" onClick={listen}><RotateCcw size={16} /> {t('Ещё раз')}</button>
                {tries.current >= 2 && <button type="button" className="btn btn-ghost" onClick={() => onAnswer(false, { correct: item.nl })}>{t('Пропустить')}</button>}
              </div>
            )}
          </>
        ) : canRecord ? (
          <>
            <p className="muted small center">{IS_APP ? t('Телефон не умеет распознавать речь, но вы можете записать себя и сравнить с образцом.') : t('Ваш браузер не умеет распознавать речь, но вы можете записать себя и сравнить с образцом.')}</p>
            <div className="row center gap-s">
              {st !== 'recording' ? (
                <button type="button" className="mic" onClick={record} aria-label={t('Записать')}><Mic size={30} /></button>
              ) : (
                <button type="button" className="mic live" onClick={() => ctl.current?.stop()} aria-label={t('Стоп')}><Square size={26} /></button>
              )}
            </div>
            {audioUrl && (
              <div className="row center gap-s">
                <button type="button" className="btn btn-secondary" onClick={() => new Audio(audioUrl).play()}><Play size={16} /> {t('Моя запись')}</button>
                <button type="button" className="btn btn-secondary" onClick={() => speak(item.nl)}><Volume2 size={16} /> {t('Образец')}</button>
              </div>
            )}
            {audioUrl && !locked && (
              <div className="row center gap-s">
                <button type="button" className="btn btn-primary" onClick={() => onAnswer(true, { correct: null })}>{t('Получилось похоже')}</button>
                <button type="button" className="btn btn-ghost" onClick={() => onAnswer(false, { correct: item.nl })}>{t('Ещё не очень')}</button>
              </div>
            )}
            {st === 'error' && <p className="speak-status">{error}</p>}
          </>
        ) : (
          <div className="row center gap-s">
            <button type="button" className="btn btn-primary" onClick={() => onAnswer(true, { correct: null })} disabled={locked}>{t('Я произнёс(ла) вслух')}</button>
          </div>
        )}
      </div>
    </>
  );
}

/* ---------- Знакомство с новым словом (без оценки) ---------- */
export function IntroItem({ item, onNext, onKnow }) {
  useEffect(() => {
    if (!autoplay()) return undefined;
    const id = setTimeout(() => speak(item.nl), 300);
    return () => { clearTimeout(id); stopSpeaking(); };
  }, [item]);
  useEffect(() => {
    const fn = (e) => { if (e.key === 'Enter' && !e.target.closest('button, a')) { e.preventDefault(); onNext(); } };
    const id = setTimeout(() => window.addEventListener('keydown', fn), 200);
    return () => { clearTimeout(id); window.removeEventListener('keydown', fn); };
  }, [onNext]);
  return (
    <>
      <div className="prompt intro">
        {item.img && <motion.span className="intro-pic" aria-hidden="true" initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 16 }}>{item.img}</motion.span>}
        <div className="prompt-text is-nl"><Nl text={item.nl} /></div>
        {item.tr && <div className="translit">[{item.tr}]</div>}
        <div className="intro-ru">{item.ru}</div>
        <div className="row center gap-s"><SpeakButton text={item.nl} size="md" /><SpeakButton text={item.nl} slow size="md" /></div>
        {item.example && (
          <div className="intro-ex">
            <span lang={LANG}>{item.example.nl}</span>
            <span className="muted small">{item.example.ru}</span>
          </div>
        )}
      </div>
      <div className="intro-actions">
        <button type="button" className="btn btn-ghost btn-lg" onClick={onKnow}>{t('Уже знаю')}</button>
        <button type="button" className="btn btn-primary btn-lg grow" onClick={onNext}>{t('Дальше')} <ArrowRight size={18} /></button>
      </div>
    </>
  );
}

/* ---------- Слово → картинка ---------- */
export function PictureItem({ item, onAnswer, locked }) {
  const [picked, setPicked] = useState(null);
  const done = picked != null || locked;
  const choose = (o) => {
    if (done) return;
    setPicked(o.ru);
    onAnswer(o.ru === item.answer, { correct: item.answer, picked: o.ru });
  };
  useDigitKeys(item.options.length, (i) => choose(item.options[i]), !done);
  return (
    <>
      <Prompt prompt={item.prompt} />
      <div className="pics">
        {item.options.map((o, i) => (
          <motion.button
            key={o.ru} type="button" disabled={done} onClick={() => choose(o)} aria-label={o.ru}
            className={cx('pic', done && (o.ru === item.answer ? 'correct' : o.ru === picked ? 'wrong' : 'dim'))}
            initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1, transition: { delay: 0.04 * i } }} whileTap={!done ? { scale: 0.96 } : undefined}
          >
            <span className="pic-img" aria-hidden="true">{o.img}</span>
            <span className={cx('pic-ru', done && 'on')} aria-hidden={!done}>{o.ru}</span>
          </motion.button>
        ))}
      </div>
    </>
  );
}

/* ---------- Слово из букв ---------- */
export function SpellItem({ item, onAnswer, locked }) {
  const tiles = useMemo(() => {
    const all = item.letters.map((ch, i) => ({ ch, i }));
    let s = shuffle(all);
    for (let k = 0; k < 5 && s.map((x) => x.ch).join('') === item.letters.join(''); k++) s = shuffle(all);
    return s;
  }, [item]);
  const [art, setArt] = useState(null);
  const [used, setUsed] = useState([]); // номера плиток по порядку
  const [res, setRes] = useState(null);
  const off = !!res || locked;
  const put = (i) => { if (!off) setUsed((u) => (u.includes(i) ? u : [...u, i])); };
  const back = () => { if (!off) setUsed((u) => u.slice(0, -1)); };
  const full = used.length === item.letters.length && (!item.art || art);
  const word = used.map((i) => item.letters[i]).join('');
  const check = () => {
    if (off || !full) return;
    const okWord = normalize(word) === normalize(item.letters.join(''));
    const okArt = !item.art || art === item.art;
    const ok = okWord && okArt;
    setRes(ok ? 'ok' : 'bad');
    if (ok) speak(item.nl);
    onAnswer(ok, { correct: item.nl, picked: word, note: okWord && !okArt ? t('Слово верное, но артикль другой.') : null });
  };
  // С клавиатуры компьютера: буквы, Backspace и Enter
  const keys = useRef(null);
  keys.current = (e) => {
    if (off || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Backspace') { e.preventDefault(); back(); return; }
    if (e.key === 'Enter') { if (full && !e.target.closest('button, a')) { e.preventDefault(); check(); } return; }
    const hit = tiles.find((x) => !used.includes(x.i) && normalize(x.ch) === normalize(e.key));
    if (e.key.length === 1 && hit) put(hit.i);
  };
  useEffect(() => {
    const fn = (e) => keys.current(e);
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);
  return (
    <>
      <div className="prompt">
        {item.img && <span className="spell-pic" aria-hidden="true">{item.img}</span>}
        <div className="prompt-text">{item.ru}</div>
      </div>
      <div className={cx('spell-line', res && `build-${res}`)} aria-label={t('Ваш ответ')} aria-live="polite">
        {item.art && <span className={cx('spell-art', art && `art-${art}`)}>{art || '…'}</span>}
        {item.letters.map((_, i) => <span key={i} className={cx('spell-slot', used[i] != null && 'on')}>{used[i] != null ? item.letters[used[i]] : ''}</span>)}
      </div>
      {item.art && (
        <div className="row center gap-s" role="group" aria-label={t('Артикль')}>
          {['de', 'het'].map((a) => <button key={a} type="button" className={cx('chip-word spell-art-btn', art === a && 'in')} aria-pressed={art === a} disabled={off} onClick={() => setArt(a)} lang={LANG}>{a}</button>)}
        </div>
      )}
      <div className="spell-tiles">
        {tiles.map((x) => <button key={x.i} type="button" className="spell-tile" disabled={off || used.includes(x.i)} onClick={() => put(x.i)} lang={LANG}>{x.ch}</button>)}
      </div>
      {!res && (
        <div className="row gap-s">
          <button type="button" className="btn btn-ghost" onClick={back} disabled={!used.length} aria-label={t('Стереть букву')}><Delete size={20} /></button>
          <button type="button" className="btn btn-primary grow" onClick={check} disabled={!full}>{t('Проверить')}</button>
        </div>
      )}
    </>
  );
}

export function Item(props) {
  switch (props.item.kind) {
    case 'intro': return <IntroItem {...props} />;
    case 'picture': return <PictureItem {...props} />;
    case 'spell': return <SpellItem {...props} />;
    case 'choice': return <ChoiceItem {...props} />;
    case 'type': return <TypeItem {...props} />;
    case 'order': return <OrderItem {...props} />;
    case 'match': return <MatchItem {...props} />;
    case 'speak': return <SpeakItem {...props} />;
    default: return null;
  }
}
