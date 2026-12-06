// Упражнения: слова, карточки, тест, письмо, сборка предложений, пропуски, аудирование, речь.
import {
  $, $$, esc, nlHtml, shuffle, plural, wait, DUR, ICON, speakBtn, byId, SENTENCES,
  state, setKnown, setBest, addXP, speak, stopSpeaking, swap, animateBars, toast,
  canRecognize, canRecord, recognize, compareSpeech, startRecording, SR_ERRORS, pickFresh,
} from './core.js';

/* ============================================================
   Общий движок: счётчик, прогресс, плавная смена вопросов, итог
   ============================================================ */
export function runSession(panel, cfg) {
  let items = cfg.makeItems();
  let i = 0, score = 0, mistakes = [], answered = false, itemCleanup = null, autoT = null, t0 = Date.now(), timerI = null;

  panel.innerHTML = `
    <div class="quiz">
      <div class="bar">
        <span class="counter"></span>
        ${cfg.timer ? '<span class="chip" data-timer>0:00</span>' : ''}
        ${cfg.hideScore ? '' : '<span class="chip chip-ok" data-score>✓ 0</span>'}
      </div>
      <div class="progress thin"><i></i></div>
      <div class="q-wrap"></div>
    </div>`;
  const wrap = $('.q-wrap', panel);

  const updateBar = () => {
    const done = i >= items.length;
    $('.counter', panel).textContent = done ? 'Результат' : `${cfg.counterLabel || 'Задание'} ${i + 1} из ${items.length}`;
    const s = $('[data-score]', panel); if (s) s.textContent = `✓ ${score}`;
    $('.progress i', panel).style.width = (i / items.length) * 100 + '%';
  };
  const startTimer = () => {
    if (!cfg.timer) return;
    t0 = Date.now();
    clearInterval(timerI);
    timerI = setInterval(() => { const el = $('[data-timer]', panel); if (el) el.textContent = fmt(Date.now() - t0); }, 250);
  };
  const fmt = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  const ctx = {
    get index() { return i; },
    get total() { return items.length; },
    // ok — верно/неверно; auto — перейти дальше автоматически
    answer(ok, { auto = ok, xp = cfg.xp ?? 5 } = {}) {
      if (answered) return;
      answered = true;
      if (ok) { score++; addXP(xp); } else mistakes.push(items[i]);
      updateBar();
      const nb = $('[data-act="next"]', wrap);
      if (nb) nb.classList.add('show');
      if (auto && cfg.autoNext !== false) autoT = setTimeout(next, cfg.autoDelay ?? 1100);
    },
    next,
  };

  function next() {
    clearTimeout(autoT);
    if (!answered) return;
    answered = false;
    i++;
    draw();
  }

  function draw(animated = true) {
    const update = () => {
      itemCleanup?.(); itemCleanup = null;
      updateBar();
      if (i >= items.length) {
        clearInterval(timerI);
        const res = { score, total: items.length, mistakes, ms: Date.now() - t0, pct: Math.round((score / items.length) * 100) };
        wrap.innerHTML = cfg.result ? cfg.result(res) : resultHtml(res, cfg);
        animateBars(wrap);
        cfg.onDone?.(res, wrap);
      } else {
        wrap.innerHTML = cfg.render(items[i], ctx) + (cfg.noNextBtn ? '' : '<div class="next-row"><button type="button" class="btn dark" data-act="next">Дальше →</button></div>');
        itemCleanup = cfg.attach?.(wrap, items[i], ctx) || null;
      }
    };
    animated ? swap(wrap, update) : update();
  }

  const onClick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'next') next();
    if (act === 'retry') { items = cfg.makeItems(); i = 0; score = 0; mistakes = []; answered = false; startTimer(); draw(); }
  };
  const onKey = (e) => {
    if (e.key === 'Enter' && answered && !e.target.matches('input:not([readonly]), textarea')) { e.preventDefault(); next(); }
  };
  panel.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  startTimer();
  draw(false);
  return () => {
    clearTimeout(autoT); clearInterval(timerI); itemCleanup?.();
    panel.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey);
  };
}

export function resultHtml({ score, total, mistakes, pct }, cfg = {}) {
  const title = pct === 100 ? 'Perfect! Идеально!' : pct >= 80 ? 'Heel goed! Отлично!' : pct >= 50 ? 'Неплохо!' : 'Нужно ещё потренироваться';
  const mk = cfg.mistakeHtml || ((w) => `<div><b>${nlHtml(w.nl)}</b><span>${esc(w.ru)}</span></div>`);
  return `
    <div class="result">
      <div class="ring" data-p="${pct}"><div>${cfg.ringText ? cfg.ringText({ score, total, pct }) : pct + '%'}</div></div>
      <h2>${title}</h2>
      <p>Правильно: ${score} из ${total}${cfg.extraText ? ' · ' + cfg.extraText : ''}</p>
      ${mistakes.length ? `<div class="mistakes"><h4>Повторите</h4>${mistakes.map(mk).join('')}</div>` : ''}
      <div class="actions">
        <button type="button" class="btn ghost" data-act="retry">Ещё раз</button>
        <a class="btn primary" href="${cfg.backHref || '#/'}">${cfg.backLabel || 'К урокам'}</a>
      </div>
    </div>`;
}

/* ============================================================
   Слова
   ============================================================ */
export function modeWords(panel, topic, onChange) {
  panel.innerHTML = `
    <div class="tip"><span class="tip-ic">💡</span><p><b>Совет.</b> ${esc(topic.tip)}</p></div>
    <div class="words">
      ${topic.words.map((w, i) => `
        <div class="word-row reveal ${state.known[w.id] ? 'known' : ''}" style="--i:${Math.min(i, 14)}" data-id="${w.id}">
          ${speakBtn(w.nl)}
          <div class="txt">
            <div class="nl">${nlHtml(w.nl)}</div>
            ${w.tr ? `<div class="tr">[${esc(w.tr)}]</div>` : ''}
            <div class="ru">${esc(w.ru)}</div>
          </div>
          <button type="button" class="check ${state.known[w.id] ? 'on' : ''}" aria-label="Отметить как выученное" aria-pressed="${!!state.known[w.id]}">${ICON.check}</button>
        </div>`).join('')}
    </div>`;
  const onClick = (e) => {
    const b = e.target.closest('.check');
    if (!b) return;
    const row = b.closest('.word-row');
    const on = !state.known[row.dataset.id];
    setKnown(row.dataset.id, on);
    if (on) addXP(2);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    row.classList.toggle('known', on);
    onChange?.();
    toast(on ? 'Отмечено как выученное ✓' : 'Вернули в изучение');
  };
  panel.addEventListener('click', onClick);
  return () => panel.removeEventListener('click', onClick);
}

/* ============================================================
   Карточки
   ============================================================ */
export function modeCards(panel, topic, onChange) {
  let deck, i, knew, front = 'nl', busy = false;
  const reset = () => { deck = shuffle(topic.words.slice()); i = 0; knew = 0; };
  reset();

  panel.innerHTML = `
    <div class="bar">
      <span class="counter"></span>
      <button type="button" class="chip" data-act="dir"></button>
      <button type="button" class="chip" data-act="shuffle">Перемешать</button>
    </div>
    <div class="progress thin"><i></i></div>
    <div class="stage-wrap"></div>`;

  const cardHtml = (w) => {
    const nlFace = `<span class="lang">Nederlands</span>${speakBtn(w.nl)}<div class="big">${nlHtml(w.nl)}</div>${w.tr ? `<div class="tr">[${esc(w.tr)}]</div>` : ''}`;
    const ruFace = `<span class="lang">Русский</span><div class="big">${esc(w.ru)}</div>`;
    return `
      <div class="card-stage">
        <div class="flip" tabindex="0" role="button" aria-label="Перевернуть карточку">
          <div class="face front">${front === 'nl' ? nlFace : ruFace}<span class="swipe-hint left">Ещё учу</span><span class="swipe-hint right">Знаю</span></div>
          <div class="face back">${front === 'nl' ? ruFace : nlFace}</div>
        </div>
      </div>
      <p class="hint">Нажмите на карточку, чтобы перевернуть · свайп ← →</p>
      <div class="actions">
        <button type="button" class="btn ghost" data-act="again">Ещё учу</button>
        <button type="button" class="btn primary" data-act="know">Знаю</button>
      </div>`;
  };

  function draw(animated = true) {
    const wrap = $('.stage-wrap', panel);
    const update = () => {
      $('.counter', panel).textContent = i < deck.length ? `${i + 1} / ${deck.length}` : 'Готово';
      $('[data-act="dir"]', panel).textContent = front === 'nl' ? 'NL → RU' : 'RU → NL';
      $('.progress i', panel).style.width = (i / deck.length) * 100 + '%';
      if (i >= deck.length) {
        const pct = Math.round((knew / deck.length) * 100);
        wrap.innerHTML = `
          <div class="result">
            <div class="ring" data-p="${pct}"><div>${knew}/${deck.length}</div></div>
            <h2>${pct >= 80 ? 'Отлично!' : pct >= 50 ? 'Хороший результат' : 'Продолжайте!'}</h2>
            <p>Вы знаете ${knew} ${plural(knew, 'слово', 'слова', 'слов')} из ${deck.length}. Закрепите результат тестом.</p>
            <div class="actions">
              <button type="button" class="btn ghost" data-act="restart">Ещё раз</button>
              <a class="btn primary" href="#/topic/${topic.id}/quiz">Пройти тест</a>
            </div>
          </div>`;
        animateBars(wrap);
      } else {
        wrap.innerHTML = cardHtml(deck[i]);
        bindSwipe();
      }
    };
    animated ? swap(wrap, update) : update();
  }

  async function answer(know) {
    if (busy || i >= deck.length) return;
    busy = true;
    if (know) { knew++; if (!state.known[deck[i].id]) addXP(2); setKnown(deck[i].id, true); onChange?.(); }
    i++;
    draw();
    await wait(DUR + 40);
    busy = false;
  }
  const flip = () => $('.flip', panel)?.classList.toggle('flipped');

  function bindSwipe() {
    const stage = $('.card-stage', panel), card = $('.flip', panel);
    let x0 = null, dx = 0, moved = false;
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-speak]')) return;
      x0 = e.clientX; dx = 0; moved = false; card.classList.add('dragging');
    });
    stage.addEventListener('pointermove', (e) => {
      if (x0 === null) return;
      dx = e.clientX - x0;
      if (Math.abs(dx) > 6) moved = true;
      card.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)${card.classList.contains('flipped') ? ' rotateY(180deg)' : ''}`;
      const l = $('.swipe-hint.left', card), r = $('.swipe-hint.right', card);
      l.style.opacity = Math.min(1, Math.max(0, -dx / 90)); r.style.opacity = Math.min(1, Math.max(0, dx / 90));
    });
    const end = () => {
      if (x0 === null) return;
      card.classList.remove('dragging'); card.style.transform = '';
      $$('.swipe-hint', card).forEach((h) => { h.style.opacity = 0; });
      if (Math.abs(dx) > 90) answer(dx > 0); else if (!moved) flip();
      x0 = null;
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('pointerleave', () => x0 !== null && end());
  }

  const onClick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'know') answer(true);
    if (act === 'again') answer(false);
    if (act === 'dir') { front = front === 'nl' ? 'ru' : 'nl'; draw(); }
    if (act === 'shuffle' || act === 'restart') { reset(); draw(); }
  };
  const onKey = (e) => {
    if (e.target.matches('input, textarea')) return;
    if ((e.key === ' ' || e.key === 'Enter') && (e.target.closest('.flip') || e.target === document.body)) { e.preventDefault(); flip(); }
    if (e.key === 'ArrowRight') answer(true);
    if (e.key === 'ArrowLeft') answer(false);
  };
  panel.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  draw(false);
  return () => { panel.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
}

/* ============================================================
   Тест с вариантами (слова)
   ============================================================ */
export function quizItems(pool, count, rnd = Math.random) {
  return shuffle(pool.slice(), rnd).slice(0, Math.min(count, pool.length)).map((w) => {
    const dir = rnd() < 0.5 ? 'nl2ru' : 'ru2nl';
    const others = shuffle(byId[w.topic].words.filter((x) => x.id !== w.id), rnd).slice(0, 3);
    return { ...w, dir, opts: shuffle([w, ...others], rnd) };
  });
}

export const quizRender = (q) => {
  const nl2ru = q.dir === 'nl2ru';
  return `
    <div class="q-card">
      <div class="ask">${nl2ru ? 'Как это переводится?' : 'Как сказать по-нидерландски?'}</div>
      <div class="prompt"><div class="big">${nl2ru ? nlHtml(q.nl) : esc(q.ru)}</div>${nl2ru ? speakBtn(q.nl) : ''}</div>
    </div>
    <div class="options">
      ${q.opts.map((o, k) => `<button type="button" class="opt" data-id="${o.id}"><span class="k">${k + 1}</span>${nl2ru ? esc(o.ru) : nlHtml(o.nl)}</button>`).join('')}
    </div>`;
};

// Общая логика выбора варианта (для теста, пропусков и аудирования)
function bindOptions(wrap, isCorrect, onPick) {
  let locked = false;
  const choose = (btn) => {
    if (locked || !btn) return;
    locked = true;
    const ok = isCorrect(btn);
    $$('.opt', wrap).forEach((o) => {
      o.disabled = true;
      if (isCorrect(o)) o.classList.add('correct');
      else if (o === btn) o.classList.add('wrong');
      else o.classList.add('dim');
    });
    onPick(ok, btn);
  };
  const onClick = (e) => choose(e.target.closest('.opt'));
  const onKey = (e) => { if (/^[1-4]$/.test(e.key) && !e.target.matches('input')) choose($$('.opt', wrap)[+e.key - 1]); };
  wrap.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  return () => { wrap.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
}

export const quizAttach = (wrap, q, ctx) => bindOptions(wrap, (o) => o.dataset.id === q.id, (ok) => {
  if (ok) setKnown(q.id, true);
  if (q.dir === 'ru2nl' || !ok) speak(q.nl);
  ctx.answer(ok);
});

export function modeQuiz(panel, topic, onChange) {
  return runSession(panel, {
    makeItems: () => quizItems(pickFresh(`quiz:${topic.id}`, topic.words, 6), 6),
    render: quizRender,
    attach: (w, q, c) => quizAttach(w, q, { answer: (ok, o) => { c.answer(ok, o); onChange?.(); } }),
    counterLabel: 'Вопрос',
    backHref: `#/topic/${topic.id}/words`, backLabel: 'К словам',
    onDone: (r) => setBest(topic.id, r.pct),
  });
}

/* ============================================================
   Письмо
   ============================================================ */
const norm = (s) => s.toLowerCase().replace(/[.,!?¿¡…"'’«»]/g, '').replace(/\s+/g, ' ').trim();
const noArt = (s) => s.replace(/^(de|het)\s+/, '');

export function modeWrite(panel, topic) {
  return runSession(panel, {
    makeItems: () => shuffle(topic.words.slice()),
    noNextBtn: true,
    autoNext: false,
    backHref: `#/topic/${topic.id}/words`, backLabel: 'К словам',
    render: (w) => {
      const hasArt = /^(de|het)\s/.test(w.nl);
      return `
        <div class="q-card">
          <div class="ask">Напишите по-нидерландски${hasArt ? ' (с артиклем de/het)' : ''}</div>
          <div class="prompt"><div class="big">${esc(w.ru)}</div></div>
        </div>
        <form class="w-form" autocomplete="off">
          <input class="write-input" type="text" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Ваш ответ…" aria-label="Ваш ответ">
          <div class="write-actions">
            <button type="button" class="btn ghost" data-hint>Подсказка</button>
            <button type="submit" class="btn primary" data-check>Проверить</button>
          </div>
        </form>
        <div class="feedback"></div>`;
    },
    attach: (wrap, w, ctx) => {
      const inp = $('.write-input', wrap), fb = $('.feedback', wrap), btn = $('[data-check]', wrap);
      let shown = false, hint = 0;
      if (matchMedia('(hover: hover)').matches) inp.focus({ preventScroll: true });
      const onSubmit = (e) => {
        e.preventDefault();
        if (shown) { ctx.next(); return; }
        const val = norm(inp.value);
        inp.classList.remove('ok', 'bad'); void inp.offsetWidth;
        if (!val) { inp.classList.add('bad'); return; }
        const ans = norm(w.nl);
        let ok = false;
        if (val === ans) { ok = true; fb.className = 'feedback ok'; fb.innerHTML = 'Правильно! Goed zo! 🎉'; setKnown(w.id, true); }
        else if (noArt(val) === noArt(ans)) { ok = true; fb.className = 'feedback ok'; fb.innerHTML = `Почти! Не забудьте артикль: <span class="ans">${nlHtml(w.nl)}</span>`; }
        else { fb.className = 'feedback bad'; fb.innerHTML = `Правильно: <span class="ans">${nlHtml(w.nl)}</span>`; }
        inp.classList.add(ok ? 'ok' : 'bad');
        speak(w.nl);
        inp.readOnly = true; shown = true;
        btn.textContent = 'Дальше →';
        $('[data-hint]', wrap).disabled = true;
        ctx.answer(ok, { auto: false, xp: hint ? 3 : 8 });
      };
      const onHint = () => {
        hint = Math.min(hint + 1, w.nl.length);
        const art = /^(de|het)\s/.exec(w.nl);
        inp.value = w.nl.slice(0, (art ? art[0].length : 0) + hint);
        inp.focus();
      };
      $('.w-form', wrap).addEventListener('submit', onSubmit);
      $('[data-hint]', wrap).addEventListener('click', onHint);
    },
  });
}

/* ============================================================
   Составь предложение
   ============================================================ */
const sentKey = (s) => s.toLowerCase().replace(/[.,!?¿¡…"'’«»]/g, '').replace(/\s+/g, ' ').trim();

export function modeBuild(panel, level, extra = {}) {
  return runSession(panel, {
    ...extra,
    makeItems: () => pickFresh(`build:${level}`, SENTENCES[level], 6, (x) => x[0]).map(([nl, ru, ...alts]) => {
      const end = (nl.match(/[.?!]$/) || [''])[0];
      const words = nl.replace(/[.?!]$/, '').replace(/,/g, '').split(' ');
      words[0] = words[0].toLowerCase();
      return { nl, ru, alts, end, chips: shuffle(words.map((t, k) => ({ t, k }))) };
    }),
    noNextBtn: true, autoNext: false, xp: 10,
    backHref: `#/level/${level}/gap`, backLabel: 'К пропускам',
    mistakeHtml: (s) => `<div><b>${esc(s.nl)}</b><span>${esc(s.ru)}</span></div>`,
    render: (s) => `
      <div class="q-card">
        <div class="ask">Соберите предложение по-нидерландски</div>
        <div class="prompt"><div class="big mid">${esc(s.ru)}</div></div>
      </div>
      <div class="build-answer" aria-label="Ваш ответ"><span class="placeholder">Нажимайте на слова ниже</span></div>
      <div class="build-bank">${s.chips.map((c) => `<button type="button" class="word-chip" data-k="${c.k}">${esc(c.t)}</button>`).join('')}</div>
      <div class="feedback"></div>
      <div class="write-actions">
        <button type="button" class="btn ghost" data-clear>Очистить</button>
        <button type="button" class="btn primary" data-check disabled>Проверить</button>
      </div>`,
    attach: (wrap, s, ctx) => {
      const ans = $('.build-answer', wrap), bank = $('.build-bank', wrap), btn = $('[data-check]', wrap), fb = $('.feedback', wrap);
      let done = false;
      const refresh = () => {
        const n = $$('.word-chip', ans).length;
        ans.classList.toggle('has', n > 0);
        btn.disabled = !done && n < s.chips.length;
      };
      const move = (chip) => {
        if (done) return;
        chip.classList.add('pop-in');
        (chip.parentElement === bank ? ans : bank).appendChild(chip);
        setTimeout(() => chip.classList.remove('pop-in'), 300);
        refresh();
      };
      const onClick = (e) => {
        const chip = e.target.closest('.word-chip');
        if (chip) return move(chip);
        if (e.target.closest('[data-clear]') && !done) { $$('.word-chip', ans).forEach((c) => bank.appendChild(c)); refresh(); }
        if (e.target.closest('[data-check]')) {
          if (done) return ctx.next();
          const built = $$('.word-chip', ans).map((c) => c.textContent).join(' ');
          const ok = [s.nl, ...s.alts].some((v) => sentKey(v) === sentKey(built));
          done = true;
          ans.classList.add(ok ? 'ok' : 'bad');
          fb.className = 'feedback ' + (ok ? 'ok' : 'bad');
          fb.innerHTML = ok ? 'Правильно! Goed zo! 🎉' : `Правильно: <span class="ans">${esc(s.nl)}</span>`;
          speak(s.nl);
          btn.textContent = 'Дальше →';
          $('[data-clear]', wrap).disabled = true;
          ctx.answer(ok, { auto: false });
        }
      };
      wrap.addEventListener('click', onClick);
      return () => wrap.removeEventListener('click', onClick);
    },
  });
}

/* ============================================================
   Вставь пропущенное слово
   ============================================================ */
export function modeGap(panel, level, GAPS, extra = {}) {
  return runSession(panel, {
    ...extra,
    makeItems: () => pickFresh(`gap:${level}`, GAPS[level], 6, (x) => x[0]).map(([text, a, wrong, ru]) => ({ text, a, ru, opts: shuffle([a, ...wrong]) })),
    xp: 6,
    backHref: `#/level/${level}/listen`, backLabel: 'К аудированию',
    mistakeHtml: (g) => `<div><b>${esc(g.text.replace('___', g.a))}</b><span>${esc(g.ru)}</span></div>`,
    render: (g) => `
      <div class="q-card">
        <div class="ask">Вставьте пропущенное слово</div>
        <div class="prompt"><div class="big mid gap-text">${esc(g.text).replace('___', '<span class="gap">&nbsp;?&nbsp;</span>')}</div></div>
        <div class="ru-hint">${esc(g.ru)}</div>
      </div>
      <div class="options">${g.opts.map((o, k) => `<button type="button" class="opt" data-v="${esc(o)}"><span class="k">${k + 1}</span>${esc(o)}</button>`).join('')}</div>`,
    attach: (wrap, g, ctx) => bindOptions(wrap, (o) => o.dataset.v === g.a, (ok) => {
      const gap = $('.gap', wrap);
      gap.textContent = g.a;
      gap.classList.add(ok ? 'ok' : 'bad');
      speak(g.text.replace('___', g.a));
      ctx.answer(ok, { auto: ok });
    }),
  });
}

/* ============================================================
   Аудирование
   ============================================================ */
export function modeListen(panel, level, extra = {}) {
  return runSession(panel, {
    ...extra,
    makeItems: () => {
      const all = SENTENCES[level];
      return pickFresh(`listen:${level}`, all, 6, (x) => x[0]).map(([nl, ru]) => ({
        nl, ru, opts: shuffle([ru, ...shuffle(all.filter((s) => s[1] !== ru)).slice(0, 3).map((s) => s[1])]),
      }));
    },
    xp: 6, autoDelay: 1600,
    backHref: `#/level/${level}/speak`, backLabel: 'К речи',
    mistakeHtml: (s) => `<div><b>${esc(s.nl)}</b><span>${esc(s.ru)}</span></div>`,
    render: (s) => `
      <div class="q-card listen-card">
        <div class="ask">Послушайте и выберите перевод</div>
        <div class="listen-btns">
          <button type="button" class="play-big" data-speak="${esc(s.nl)}" aria-label="Слушать">${ICON.speak}</button>
          <button type="button" class="icon-btn" data-speak="${esc(s.nl)}" data-rate="0.6" aria-label="Медленно" title="Медленно">${ICON.turtle}</button>
        </div>
        <div class="reveal-text" hidden>${esc(s.nl)}</div>
      </div>
      <div class="options">${s.opts.map((o, k) => `<button type="button" class="opt" data-v="${esc(o)}"><span class="k">${k + 1}</span>${esc(o)}</button>`).join('')}</div>`,
    attach: (wrap, s, ctx) => {
      const t = setTimeout(() => speak(s.nl, { btn: $('.play-big', wrap) }), DUR + 100);
      const off = bindOptions(wrap, (o) => o.dataset.v === s.ru, (ok) => {
        const r = $('.reveal-text', wrap); r.hidden = false; r.classList.add('reveal');
        ctx.answer(ok, { auto: ok });
      });
      return () => { clearTimeout(t); off(); };
    },
  });
}

/* ============================================================
   Речь: послушать → повторить вслух → оценка; запись своего голоса
   ============================================================ */
export function modeSpeak(panel, items, extra = {}) {
  const secure = window.isSecureContext;
  return runSession(panel, {
    backHref: '#/', backLabel: 'К урокам',
    ...extra,
    makeItems: () => pickFresh(`speak:${extra.seenKey || items[0]?.nl}`, items, 6, (x) => x.nl),
    noNextBtn: true, autoNext: false, xp: 10,
    mistakeHtml: (s) => `<div><b>${nlHtml(s.nl)}</b><span>${esc(s.ru)}</span></div>`,
    render: (s) => `
      <div class="q-card speak-card">
        <div class="ask">Послушайте и повторите вслух</div>
        <div class="big mid speak-target">${s.nl.split(/\s+/).map((w) => `<span class="sw">${esc(w)}</span>`).join(' ')}</div>
        ${s.tr ? `<div class="tr">[${esc(s.tr)}]</div>` : ''}
        <div class="ru-hint">${esc(s.ru)}</div>
        <div class="speak-tools">
          <button type="button" class="tool" data-speak="${esc(s.nl)}">${ICON.speak}<span>Слушать</span></button>
          <button type="button" class="tool" data-speak="${esc(s.nl)}" data-rate="0.6">${ICON.turtle}<span>Медленно</span></button>
        </div>
      </div>
      <div class="mic-zone">
        <button type="button" class="mic-btn" data-mic ${!canRecognize || !secure ? 'disabled' : ''} aria-label="Сказать">${ICON.mic}</button>
        <div class="mic-label">${!secure ? 'Микрофон работает только по https или на localhost' : canRecognize ? 'Нажмите и скажите фразу' : 'Ваш браузер не распознаёт речь — используйте запись ниже'}</div>
        <div class="heard" aria-live="polite"></div>
        <div class="score-line"></div>
      </div>
      ${canRecord && secure ? `
      <div class="shadow-box">
        <div class="shadow-title">Сравните своё произношение с оригиналом</div>
        <div class="shadow-btns">
          <button type="button" class="btn ghost sm" data-rec>${ICON.rec}<span>Записать себя</span></button>
          <button type="button" class="btn ghost sm" data-play disabled>${ICON.play}<span>Моя запись</span></button>
          <button type="button" class="btn ghost sm" data-compare disabled>Оригинал → я</button>
        </div>
      </div>` : ''}
      <div class="write-actions speak-actions">
        <button type="button" class="btn ghost" data-skip>${canRecognize && secure ? 'Пропустить' : 'Ещё потренируюсь'}</button>
        <button type="button" class="btn primary" data-done ${canRecognize && secure ? 'hidden' : ''}>${canRecognize && secure ? 'Дальше →' : 'Получилось ✓'}</button>
      </div>`,
    attach: (wrap, s, ctx) => {
      let rec = null, recorder = null, audioUrl = null, best = 0, tries = 0, finished = false;
      const micBtn = $('[data-mic]', wrap), label = $('.mic-label', wrap), heard = $('.heard', wrap), line = $('.score-line', wrap);
      const doneBtn = $('[data-done]', wrap), skipBtn = $('[data-skip]', wrap);
      const autoT = setTimeout(() => speak(s.nl), DUR + 150);

      const finish = (ok) => {
        if (finished) return;
        finished = true;
        rec?.stop(); recorder?.stop(); stopSpeaking();
        ctx.answer(ok, { auto: false, xp: best >= 90 ? 15 : 10 });
        ctx.next();
      };

      micBtn?.addEventListener('click', async () => {
        if (rec) { rec.stop(); return; }
        stopSpeaking();
        micBtn.classList.add('listening');
        label.textContent = 'Говорите… (нажмите ещё раз, чтобы закончить)';
        heard.textContent = '';
        line.innerHTML = '';
        rec = recognize({ onInterim: (t) => { heard.textContent = t; } });
        try {
          const alts = await rec.promise;
          if (!alts.length) throw Object.assign(new Error('no-speech'), { code: 'no-speech' });
          tries++;
          // Берём лучший из вариантов распознавания
          const res = alts.map((a) => ({ a, ...compareSpeech(s.nl, a) })).sort((x, y) => y.pct - x.pct)[0];
          best = Math.max(best, res.pct);
          heard.textContent = `«${res.a}»`;
          $$('.sw', wrap).forEach((el, k) => { el.classList.remove('hit', 'miss'); void el.offsetWidth; el.classList.add(res.hit.has(k) ? 'hit' : 'miss'); });
          const verdict = res.pct >= 90 ? ['Uitstekend! Отличное произношение', 'ok'] : res.pct >= 70 ? ['Goed! Почти идеально', 'ok'] : res.pct >= 40 ? ['Неплохо — попробуйте ещё раз', 'mid'] : ['Не совсем — послушайте и повторите', 'bad'];
          line.innerHTML = `<span class="pct ${verdict[1]}">${res.pct}%</span><span>${verdict[0]}</span>`;
          label.textContent = 'Можно попробовать ещё раз';
          if (best >= 70) { doneBtn.hidden = false; doneBtn.classList.add('reveal'); }
          if (tries >= 3 && best < 70) skipBtn.textContent = 'Дальше';
        } catch (err) {
          label.textContent = SR_ERRORS[err.code] || 'Не удалось распознать речь. Попробуйте ещё раз.';
        } finally {
          micBtn.classList.remove('listening');
          rec = null;
        }
      });

      const recBtn = $('[data-rec]', wrap), playBtn = $('[data-play]', wrap), cmpBtn = $('[data-compare]', wrap);
      const playMine = () => new Promise((res) => { const a = new Audio(audioUrl); a.onended = res; a.onerror = res; a.play().catch(res); });
      recBtn?.addEventListener('click', async () => {
        if (recorder) { recorder.stop(); return; }
        try {
          stopSpeaking();
          recorder = await startRecording();
          recBtn.classList.add('recording');
          recBtn.querySelector('span').textContent = 'Стоп';
          audioUrl && URL.revokeObjectURL(audioUrl);
          audioUrl = await recorder.done;
          playBtn.disabled = false; cmpBtn.disabled = false;
        } catch {
          toast('Нет доступа к микрофону');
        } finally {
          recorder = null;
          recBtn.classList.remove('recording');
          recBtn.querySelector('span').textContent = 'Записать снова';
        }
      });
      playBtn?.addEventListener('click', () => audioUrl && playMine());
      cmpBtn?.addEventListener('click', async () => { if (!audioUrl) return; await speak(s.nl); await wait(300); await playMine(); });

      doneBtn.addEventListener('click', () => finish(canRecognize && secure ? best >= 70 : true));
      skipBtn.addEventListener('click', () => finish(false));

      return () => { clearTimeout(autoT); rec?.stop(); recorder?.stop(); audioUrl && URL.revokeObjectURL(audioUrl); };
    },
  });
}

export const sentenceItems = (level) => SENTENCES[level].map(([nl, ru]) => ({ nl, ru }));
