// Экраны приложения
import {
  $, $$, esc, nlHtml, shuffle, plural, seeded, fmtTime, speakBtn, swap, animateBars, toast, wait,
  ALL, TOPICS, LEVELS, GAPS, byId, topicsOf, levelInfo, state, session, saveLocal, knownIn, streakNow,
  setLevel, setBest, addXP, api, pickFresh, login, register, logout, resetLocal, emit,
} from './core.js';
import { PLACEMENT, PLACEMENT_PASS } from './levels.js';
import {
  runSession, modeWords, modeCards, modeQuiz, modeWrite, modeBuild, modeGap, modeListen, modeSpeak,
  quizItems, quizRender, quizAttach, sentenceItems,
} from './exercises.js';

/* ---------- Учёт обработчиков текущего экрана ---------- */
let cleanups = [];
const own = (fn) => fn && cleanups.push(fn);
export function disposeView() { modeOff?.(); modeOff = null; cleanups.forEach((f) => { try { f(); } catch { /* ignore */ } }); cleanups = []; }

const lvlBadge = (id, cls = '') => id ? `<span class="lvl lvl-${id} ${cls}">${id}</span>` : '';
const avatar = (name) => {
  let h = 0; for (const c of name) h = (h * 31 + c.codePointAt(0)) % 360;
  return `<span class="ava" style="--h:${h}">${esc([...name][0].toUpperCase())}</span>`;
};

const LEVEL_MODES = [
  ['build', 'Предложения', '🧱', 'Соберите фразу из слов — порядок слов в нидерландском важен'],
  ['gap', 'Пропуски', '✏️', 'Вставьте пропущенное слово: артикли, глаголы, предлоги'],
  ['listen', 'Аудирование', '🎧', 'Послушайте фразу носителя и выберите перевод'],
  ['speak', 'Речь', '🎙️', 'Повторяйте вслух — сайт оценит произношение'],
];
const TOPIC_MODES = [['words', 'Слова'], ['cards', 'Карточки'], ['quiz', 'Тест'], ['write', 'Письмо'], ['speak', 'Речь']];

/* ============================================================
   ГЛАВНАЯ
   ============================================================ */
export function viewHome(root) {
  const w = ALL[Math.floor(Date.now() / 864e5) % ALL.length];
  const known = ALL.filter((x) => state.known[x.id]).length;
  const streak = streakNow();
  const lvl = state.level;
  const homeLevel = state.homeLevel || lvl || 'A1';
  const ch = session.challenge;

  root.innerHTML = `
    <section class="hero">
      <div class="hero-text reveal">
        <span class="eyebrow">Nederlands voor Russen</span>
        ${lvl
          ? `<h1>Ваш уровень — <span class="hl">${lvl}</span></h1>
             <p>${esc(levelInfo(lvl).name)}: ${esc(levelInfo(lvl).desc)}</p>
             <div class="hero-cta">
               <a class="btn primary" href="#/level/${lvl}/build">Продолжить ${lvl}</a>
               <a class="btn ghost" href="#/test">Пересдать тест</a>
             </div>`
          : `<h1>Учите нидерландский <span class="hl">легко</span></h1>
             <p>Узнайте свой уровень за 5 минут и начните сразу с подходящих заданий — без скучных повторов того, что уже знаете.</p>
             <div class="hero-cta">
               <a class="btn primary" href="#/test">Узнать свой уровень</a>
               <a class="btn ghost" href="#/topic/greetings/words">Начать с нуля</a>
             </div>`}
      </div>
      <div class="wotd reveal" style="--i:1">
        <span class="label">Слово дня</span>
        <div class="word">${nlHtml(w.nl)}</div>
        ${w.tr ? `<div class="tr">[${esc(w.tr)}]</div>` : ''}
        <div class="ru">${esc(w.ru)}</div>
        <div class="row">
          <span class="tag">${lvlBadge(w.level)} ${byId[w.topic].icon} ${esc(byId[w.topic].title)}</span>
          ${speakBtn(w.nl)}
        </div>
      </div>
    </section>

    <section class="stats">
      <div class="stat reveal" style="--i:2"><b>⚡ ${state.xp}</b><span>опыта (XP)</span></div>
      <div class="stat reveal" style="--i:3"><b>🔥 ${streak}</b><span>${plural(streak, 'день', 'дня', 'дней')} подряд</span></div>
      <div class="stat reveal" style="--i:4"><b>${known}<small> / ${ALL.length}</small></b><span>слов выучено</span></div>
    </section>

    <a class="challenge-banner reveal" style="--i:5" href="#/challenge">
      <span class="cb-ic">⚔️</span>
      <span class="cb-txt">
        <b>Вызов дня</b>
        <span>${ch ? `Ваш результат: ${ch.score}/${ch.total} за ${fmtTime(ch.ms)} — смотрите своё место в рейтинге` : '10 вопросов, одинаковых для всех. Соревнуйтесь с другими учениками!'}</span>
      </span>
      <span class="btn ${ch ? 'ghost' : 'primary'} sm">${ch ? 'Рейтинг' : 'Принять'}</span>
    </a>

    <div class="section-head reveal" style="--i:6">
      <h2>Уровни</h2>
      <p>Можно начать с любого — рекомендуемый отмечен</p>
    </div>
    <nav class="level-tabs reveal" style="--i:7" aria-label="Уровни">
      ${LEVELS.map((l) => `
        <button type="button" class="level-tab ${l.id === homeLevel ? 'active' : ''}" data-level="${l.id}">
          <b>${l.id}</b><span>${esc(l.name)}</span>${l.id === lvl ? '<i class="mine">ваш</i>' : ''}
        </button>`).join('')}
    </nav>
    <div class="level-body reveal" style="--i:8"></div>`;

  const body = $('.level-body', root);
  const fill = (id) => {
    const info = levelInfo(id);
    const topics = topicsOf(id);
    body.innerHTML = `
      <p class="level-desc">${esc(info.desc)}</p>
      <h3 class="sub-title">Упражнения уровня ${id}</h3>
      <div class="ex-grid">
        ${LEVEL_MODES.map(([m, t, ic, d], i) => `
          <a class="ex-card reveal" style="--i:${i}" href="#/level/${id}/${m}">
            <span class="ex-ic">${ic}</span><b>${t}</b><span>${d}</span>
            ${state.best[`${id}:${m}`] ? `<em>рекорд ${state.best[`${id}:${m}`]}%</em>` : ''}
          </a>`).join('')}
      </div>
      <h3 class="sub-title">Темы и слова</h3>
      <div class="topics">
        ${topics.map((t, i) => {
          const k = knownIn(t), n = t.words.length, pct = Math.round((k / n) * 100);
          return `
          <a class="topic reveal" style="--i:${i + 4}" href="#/topic/${t.id}/words">
            ${k === n ? '<span class="done-badge">✓ готово</span>' : ''}
            <span class="ic">${t.icon}</span>
            <h3>${esc(t.title)}</h3>
            <span class="sub">${esc(t.nl)}</span>
            <div class="meta"><span>${n} ${plural(n, 'слово', 'слова', 'слов')}</span><span>${pct}%</span></div>
            <div class="progress thin"><i data-w="${pct}"></i></div>
          </a>`;
        }).join('')}
      </div>`;
    animateBars(body);
  };
  fill(homeLevel);

  const onClick = (e) => {
    const tab = e.target.closest('[data-level]');
    if (!tab || tab.classList.contains('active')) return;
    $$('.level-tab', root).forEach((b) => b.classList.toggle('active', b === tab));
    state.homeLevel = tab.dataset.level;
    saveLocal();
    body.classList.remove('reveal');
    swap(body, () => fill(tab.dataset.level));
  };
  root.addEventListener('click', onClick);
  own(() => root.removeEventListener('click', onClick));
}

/* ============================================================
   ТЕМА (слова уровня)
   ============================================================ */
export function viewTopic(root, topic, mode) {
  root.innerHTML = `
    <a class="back" href="#/">← Все уровни</a>
    <div class="topic-head reveal">
      <span class="ic">${topic.icon}</span>
      <div class="grow">
        <h1>${esc(topic.title)}</h1>
        <div class="sub">${lvlBadge(topic.level)} ${esc(topic.nl)} · <span data-known></span> из ${topic.words.length} выучено</div>
        <div class="progress"><i data-topic-bar></i></div>
      </div>
    </div>
    <nav class="tabs reveal" style="--i:1" aria-label="Режимы">
      ${TOPIC_MODES.map(([m, label]) => `<a href="#/topic/${topic.id}/${m}" data-mode="${m}">${label}</a>`).join('')}
    </nav>
    <section class="panel reveal" style="--i:2"></section>`;
  setActiveTab(root, mode);
  topicBar(root, topic);
  renderTopicMode($('.panel', root), topic, mode);
}

function topicBar(root, topic) {
  const k = knownIn(topic);
  const el = $('[data-known]', root); if (el) el.textContent = k;
  const bar = $('[data-topic-bar]', root);
  if (bar) requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = (k / topic.words.length) * 100 + '%'; }));
}

let modeOff = null;
export function renderTopicMode(panel, topic, mode) {
  modeOff?.(); modeOff = null;
  const onChange = () => topicBar(document, topic);
  const back = { backHref: `#/topic/${topic.id}/words`, backLabel: 'К словам' };
  modeOff = {
    words: () => modeWords(panel, topic, onChange),
    cards: () => modeCards(panel, topic, onChange),
    quiz: () => modeQuiz(panel, topic, onChange),
    write: () => modeWrite(panel, topic),
    speak: () => modeSpeak(panel, topic.words, { ...back, seenKey: topic.id }),
  }[mode]();
}

export function setActiveTab(root, mode) {
  $$('.tabs a', root).forEach((a) => {
    const on = a.dataset.mode === mode;
    a.classList.toggle('active', on);
    // На телефоне вкладки прокручиваются: показываем активную
    const bar = a.parentElement;
    if (on && bar.scrollWidth > bar.clientWidth) {
      requestAnimationFrame(() => bar.scrollTo({ left: a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' }));
    }
  });
}

/* ============================================================
   УПРАЖНЕНИЯ УРОВНЯ
   ============================================================ */
export function viewLevel(root, level, mode) {
  const info = levelInfo(level);
  root.innerHTML = `
    <a class="back" href="#/">← Все уровни</a>
    <div class="topic-head reveal">
      ${lvlBadge(level, 'xl')}
      <div class="grow">
        <h1>Уровень ${level}</h1>
        <div class="sub">${esc(info.name)} · ${esc(info.desc)}</div>
      </div>
    </div>
    <nav class="tabs reveal" style="--i:1" aria-label="Упражнения">
      ${LEVEL_MODES.map(([m, label, ic]) => `<a href="#/level/${level}/${m}" data-mode="${m}">${ic} ${label}</a>`).join('')}
    </nav>
    <section class="panel reveal" style="--i:2"></section>`;
  setActiveTab(root, mode);
  renderLevelMode($('.panel', root), level, mode);
}

export function renderLevelMode(panel, level, mode) {
  modeOff?.(); modeOff = null;
  const extra = { onDone: (r) => setBest(`${level}:${mode}`, r.pct) };
  modeOff = {
    build: () => modeBuild(panel, level, extra),
    gap: () => modeGap(panel, level, GAPS, extra),
    listen: () => modeListen(panel, level, extra),
    speak: () => modeSpeak(panel, sentenceItems(level), { ...extra, seenKey: level, backHref: '#/', backLabel: 'К уровням' }),
  }[mode]();
}

/* ============================================================
   ТЕСТ НА УРОВЕНЬ
   ============================================================ */
// Банк вопросов уровня: грамматика (тест + пропуски) и слова всех тем уровня
const qKey = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();
function placementBank(level) {
  const grammar = new Map();
  PLACEMENT[level].forEach(([q, opts]) => grammar.set(qKey(q), { id: 'p:' + qKey(q), q, a: opts[0], opts }));
  // Задания с тем же правильным ответом, что и в основном тесте, пропускаем — они слишком похожи
  const answers = new Set(PLACEMENT[level].map(([, opts]) => opts[0].toLowerCase()));
  GAPS[level].forEach(([q, a, wrong, hint]) => {
    if (!grammar.has(qKey(q)) && !answers.has(a.toLowerCase())) grammar.set(qKey(q), { id: 'g:' + qKey(q), q, a, opts: [a, ...wrong], hint });
  });
  const words = topicsOf(level).flatMap((t) => t.words.flatMap((w) => {
    const others = t.words.filter((x) => x.id !== w.id && x.ru !== w.ru);
    return [
      { id: `w:${w.id}:ru`, kind: 'ru', w, others },
      { id: `w:${w.id}:nl`, kind: 'nl', w, others },
    ];
  }));
  return { grammar: [...grammar.values()], words };
}

function placementBlock(level) {
  const bank = placementBank(level);
  const grammar = pickFresh(`pl:${level}:g`, bank.grammar, 3);
  // Одно слово — максимум один вопрос в блоке
  const used = new Set();
  const wordPool = shuffle(bank.words.slice()).filter((x) => (used.has(x.w.id) ? false : used.add(x.w.id)));
  const words = pickFresh(`pl:${level}:w`, wordPool, 3).map(({ kind, w, others }) => {
    const wrong = shuffle(others.slice()).slice(0, 3);
    return kind === 'ru'
      ? { q: `Переведите на русский: «${w.nl}»`, a: w.ru, opts: [w.ru, ...wrong.map((x) => x.ru)] }
      : { q: `Переведите на нидерландский: «${w.ru}»`, a: w.nl, opts: [w.nl, ...wrong.map((x) => x.nl)] };
  });
  return shuffle([...grammar.map((g) => ({ ...g })), ...words]).map((q) => ({ ...q, opts: shuffle(q.opts.slice()) }));
}

export function viewPlacement(root) {
  root.innerHTML = `
    <div class="center-head reveal">
      <span class="eyebrow dark">Тест на уровень</span>
      <h1>Какой у вас уровень?</h1>
      <p>До 24 вопросов: от простых к сложным. Тест остановится сам, когда задания станут слишком трудными. Не угадывайте — нажимайте «Не знаю», так результат будет точнее.</p>
    </div>
    <section class="panel reveal" style="--i:1">
      <div class="pl-intro">
        <div class="pl-steps">
          ${LEVELS.map((l) => `<div class="pl-step">${lvlBadge(l.id)}<span>${esc(l.name)}</span></div>`).join('<i class="pl-arrow">→</i>')}
        </div>
        <button type="button" class="btn primary lg" data-start>Начать тест</button>
        <p class="muted small">Около 5 минут · результат можно поменять в любой момент</p>
      </div>
    </section>`;
  const panel = $('.panel', root);

  let L = 0, qi = 0, correct = 0, results = {}, block = [], asked = 0;
  const makeBlock = () => placementBlock(LEVELS[L].id);

  function start() {
    L = 0; qi = 0; correct = 0; results = {}; asked = 0; block = makeBlock();
    swap(panel, () => {
      panel.innerHTML = `
        <div class="quiz">
          <div class="bar"><span class="counter"></span><span class="chip" data-lvl></span></div>
          <div class="progress thin"><i></i></div>
          <div class="q-wrap"></div>
        </div>`;
      drawQ(false);
    });
  }

  function drawQ(animated = true) {
    const wrap = $('.q-wrap', panel);
    const q = block[qi];
    const update = () => {
      $('.counter', panel).textContent = `Вопрос ${asked + 1}`;
      $('[data-lvl]', panel).textContent = `Уровень ${LEVELS[L].id}`;
      $('.progress i', panel).style.width = (asked / 24) * 100 + '%';
      wrap.innerHTML = `
        <div class="q-card">
          <div class="ask">${q.q.includes('___') ? 'Вставьте пропущенное слово' : 'Выберите правильный ответ'}</div>
          <div class="prompt"><div class="big mid">${esc(q.q).replace('___', '<span class="gap">&nbsp;?&nbsp;</span>')}</div></div>
          ${q.hint ? `<div class="ru-hint">${esc(q.hint)}</div>` : ''}
        </div>
        <div class="options">
          ${q.opts.map((o, k) => `<button type="button" class="opt" data-v="${esc(o)}"><span class="k">${k + 1}</span>${esc(o)}</button>`).join('')}
        </div>
        <div class="next-row"><button type="button" class="btn ghost show" data-idk>Не знаю</button></div>`;
      locked = false;
    };
    animated ? swap(wrap, update) : update();
  }

  // Блокировка снимается, когда на экране появляется следующий вопрос (в drawQ)
  let locked = false;
  async function pick(value) {
    if (locked || !block[qi]) return;
    locked = true;
    const q = block[qi];
    if (value == null) {
      $('[data-idk]', panel)?.classList.add('picked');
    } else {
      $$('.opt', panel).find((o) => o.dataset.v === value)?.classList.add('picked');
      if (value === q.a) correct++;
    }
    asked++; qi++;
    await wait(220);
    if (qi >= block.length) {
      results[LEVELS[L].id] = correct;
      const passed = correct >= PLACEMENT_PASS;
      if (passed && L < LEVELS.length - 1) { L++; qi = 0; correct = 0; block = makeBlock(); drawQ(); }
      else finish(LEVELS[L].id);
    } else drawQ();
  }

  function finish(levelId) {
    const info = levelInfo(levelId);
    setLevel(levelId);
    addXP(20);
    swap(panel, () => {
      panel.innerHTML = `
        <div class="result">
          <div class="level-result">${lvlBadge(levelId, 'xxl')}</div>
          <h2>Ваш уровень: ${levelId} — ${esc(info.name)}</h2>
          <p>${esc(info.desc)} Мы отметили этот уровень как рекомендуемый — задания и темы ${levelId} ждут вас.</p>
          <div class="pl-bars">
            ${LEVELS.map((l) => {
              const r = results[l.id];
              return `<div class="pl-bar ${r == null ? 'skip' : ''}">
                ${lvlBadge(l.id)}
                <div class="progress"><i data-w="${r == null ? 0 : Math.round((r / 6) * 100)}"></i></div>
                <span>${r == null ? '—' : `${r}/6`}</span>
              </div>`;
            }).join('')}
          </div>
          <div class="actions">
            <button type="button" class="btn ghost" data-start>Пройти ещё раз</button>
            <a class="btn primary" href="#/level/${levelId}/build">Начать ${levelId}</a>
          </div>
        </div>`;
      animateBars(panel);
    });
  }

  const onClick = (e) => {
    if (e.target.closest('[data-start]')) return start();
    if (e.target.closest('[data-idk]')) return pick(null);
    const o = e.target.closest('.opt');
    if (o) pick(o.dataset.v);
  };
  const onKey = (e) => {
    const opts = $$('.opt', panel);
    if (/^[1-4]$/.test(e.key) && opts[+e.key - 1]) pick(opts[+e.key - 1].dataset.v);
  };
  panel.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  own(() => { panel.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); });
}

/* ============================================================
   ВЫЗОВ ДНЯ
   ============================================================ */
export function viewChallenge(root) {
  const day = session.day;
  const played = session.challenge;
  root.innerHTML = `
    <div class="center-head reveal">
      <span class="eyebrow dark">⚔️ Вызов дня · ${esc(day.split('-').reverse().join('.'))}</span>
      <h1>Вызов дня</h1>
      <p>10 вопросов — одинаковых для всех учеников. В рейтинг идёт только первая попытка: важны и точность, и скорость.</p>
    </div>
    <section class="panel reveal" style="--i:1">
      <div class="pl-intro">
        ${played
          ? `<div class="played">Сегодня вы уже сыграли: <b>${played.score}/${played.total}</b> за <b>${fmtTime(played.ms)}</b></div>
             <div class="actions">
               <a class="btn primary" href="#/leaders?tab=challenge">Мой рейтинг</a>
               <button type="button" class="btn ghost" data-go>Тренировка</button>
             </div>
             <p class="muted small">Тренировка не меняет результат в рейтинге. Новый вызов — завтра.</p>`
          : `${!session.user ? `<div class="notice">Вы играете как гость. <a href="#/profile">Войдите</a>, чтобы результат попал в рейтинг.</div>` : ''}
             <button type="button" class="btn primary lg" data-go>Начать вызов</button>
             <p class="muted small">Время пойдёт сразу после нажатия</p>`}
      </div>
    </section>`;

  const panel = $('.panel', root);
  const rnd = seeded('neodeo-' + day);
  const items = quizItems(shuffle(ALL.slice(), rnd), 10, rnd);
  const counts = !played && !!session.user;

  const onClick = (e) => {
    if (!e.target.closest('[data-go]')) return;
    swap(panel, () => {
      own(runSession(panel, {
        makeItems: () => items.map((q) => ({ ...q })),
        render: quizRender,
        attach: quizAttach,
        timer: true, xp: 0, autoDelay: 650, counterLabel: 'Вопрос',
        result: ({ score, total, ms, pct }) => `
          <div class="result">
            <div class="ring" data-p="${pct}"><div>${score}/${total}</div></div>
            <h2>${pct === 100 ? 'Безупречно!' : pct >= 70 ? 'Сильный результат!' : 'Хорошая попытка!'}</h2>
            <p>Время: ${fmtTime(ms)}</p>
            <div class="rank-line" data-rank>${counts ? 'Отправляем результат…' : !session.user ? 'Войдите, чтобы участвовать в рейтинге' : 'Тренировка — в рейтинг не идёт'}</div>
            <div class="actions">
              <a class="btn ghost" href="#/">На главную</a>
              <a class="btn primary" href="${session.user ? '#/leaders?tab=challenge' : '#/profile'}">${session.user ? 'Рейтинг' : 'Войти'}</a>
            </div>
          </div>`,
        onDone: async ({ score, total, ms }, wrap) => {
          if (!session.user) { if (!played) addXP(score * 10); return; }
          if (!counts) return;
          try {
            const r = await api('challenge', { score, ms });
            session.challenge = { score, total, ms };
            session.user.xp = r.xp.xp;
            state.xp = r.xp.xp;
            saveLocal();
            emit('xp', r.xp.granted);
            $('[data-rank]', wrap).innerHTML = `Ваше место сегодня: <b>${r.rank}</b> · +${r.xp.granted} XP`;
          } catch (err) {
            $('[data-rank]', wrap).textContent = err.message;
          }
        },
      }));
    });
  };
  panel.addEventListener('click', onClick);
  own(() => panel.removeEventListener('click', onClick));
}

/* ============================================================
   РЕЙТИНГ
   ============================================================ */
export function viewLeaders(root, tab = 'week') {
  const TABS = [['week', 'Эта неделя'], ['all', 'Всё время'], ['challenge', 'Вызов дня']];
  root.innerHTML = `
    <div class="center-head reveal">
      <span class="eyebrow dark">🏆 Рейтинг</span>
      <h1>Соревнуйтесь с другими</h1>
      <p>Опыт (XP) начисляется за правильные ответы, выученные слова, речь и вызов дня.</p>
    </div>
    ${!session.user ? `<a class="notice reveal" style="--i:1" href="#/profile">Создайте аккаунт, чтобы попасть в рейтинг →</a>` : ''}
    <nav class="tabs reveal" style="--i:1">
      ${TABS.map(([id, label]) => `<a href="#/leaders?tab=${id}" data-mode="${id}">${label}</a>`).join('')}
    </nav>
    <section class="panel reveal" style="--i:2"></section>`;
  setActiveTab(root, tab);
  loadLeaders($('.panel', root), tab);
}

export async function loadLeaders(panel, tab) {
  panel.innerHTML = `<div class="board">${'<div class="row skeleton"></div>'.repeat(5)}</div>`;
  try {
    const d = await api('leaderboard', null, { period: tab });
    const scoreOf = (r) => tab === 'challenge' ? `${r.score}/10 <small>${fmtTime(r.ms)}</small>` : `${r.score} XP`;
    const medal = (n) => (['🥇', '🥈', '🥉'][n - 1] || n);
    panel.innerHTML = d.list.length ? `
      <div class="board">
        ${d.list.map((r, i) => `
          <div class="row reveal ${r.me ? 'me' : ''} ${r.rank <= 3 ? 'top' : ''}" style="--i:${Math.min(i, 12)}">
            <span class="rank">${medal(r.rank)}</span>
            ${avatar(r.username)}
            <span class="name">${esc(r.username)}${r.me ? ' <em>вы</em>' : ''}</span>
            ${lvlBadge(r.level)}
            <span class="score">${scoreOf(r)}</span>
          </div>`).join('')}
      </div>
      ${d.me && d.me.rank > 50 ? `<div class="board"><div class="row me"><span class="rank">${d.me.rank}</span>${avatar(d.me.username)}<span class="name">${esc(d.me.username)} <em>вы</em></span>${lvlBadge(d.me.level)}<span class="score">${scoreOf(d.me)}</span></div></div>` : ''}
      <p class="muted small center">Всего учеников: ${d.players}</p>`
      : `<div class="empty">${tab === 'challenge' ? 'Сегодня вызов ещё никто не прошёл. <a href="#/challenge">Будьте первым!</a>' : 'Пока пусто. Набирайте опыт и станьте первым!'}</div>`;
  } catch (err) {
    panel.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
  }
}

/* ============================================================
   ПРОФИЛЬ / ВХОД
   ============================================================ */
export function viewProfile(root) {
  const u = session.user;
  if (u) {
    const known = ALL.filter((x) => state.known[x.id]).length;
    root.innerHTML = `
      <div class="profile-card reveal">
        ${avatar(u.username)}
        <div class="grow">
          <h1>${esc(u.username)}</h1>
          <div class="sub">${u.level ? `${lvlBadge(u.level)} ${esc(levelInfo(u.level).name)}` : 'Уровень не определён'}</div>
        </div>
      </div>
      <section class="stats">
        <div class="stat reveal" style="--i:1"><b>⚡ ${state.xp}</b><span>опыта (XP)</span></div>
        <div class="stat reveal" style="--i:2"><b>🔥 ${streakNow()}</b><span>дней подряд</span></div>
        <div class="stat reveal" style="--i:3"><b>${known}</b><span>слов выучено</span></div>
      </section>
      <div class="menu-list reveal" style="--i:4">
        <a href="#/leaders">🏆 <span>Рейтинг</span><i>→</i></a>
        <a href="#/challenge">⚔️ <span>Вызов дня</span><i>→</i></a>
        <a href="#/test">🎯 <span>${u.level ? 'Пересдать тест на уровень' : 'Пройти тест на уровень'}</span><i>→</i></a>
        <button type="button" data-logout>🚪 <span>Выйти из аккаунта</span><i>→</i></button>
      </div>`;
    const btn = $('[data-logout]', root);
    btn.addEventListener('click', async () => { await logout(); toast('Вы вышли из аккаунта'); location.hash = '#/'; });
    return;
  }

  let mode = 'register';
  root.innerHTML = `
    <div class="auth reveal">
      <div class="auth-side">
        <span class="eyebrow">Аккаунт NeoDeo</span>
        <h1>Учитесь вместе с другими</h1>
        <ul class="perks">
          <li><b>🏆</b> Место в рейтинге за неделю и за всё время</li>
          <li><b>⚔️</b> Вызов дня — одинаковые вопросы для всех</li>
          <li><b>☁️</b> Прогресс сохраняется на сервере — продолжайте с любого устройства</li>
          <li><b>🎁</b> Опыт и слова, набранные как гость, перенесутся в аккаунт</li>
        </ul>
      </div>
      <div class="auth-card">
        <nav class="tabs">
          <a href="javascript:void 0" data-auth="register">Регистрация</a>
          <a href="javascript:void 0" data-auth="login">Вход</a>
        </nav>
        <form class="auth-form" novalidate>
          <label>Имя пользователя
            <input name="username" autocomplete="username" required minlength="3" maxlength="20" placeholder="например, anna_nl">
          </label>
          <label>Пароль
            <input name="password" type="password" required minlength="6" maxlength="100" placeholder="минимум 6 символов">
          </label>
          <div class="form-error" role="alert"></div>
          <button type="submit" class="btn primary lg"></button>
        </form>
        ${session.online ? '' : '<p class="muted small">Сервер недоступен: аккаунты работают, только когда сайт открыт через PHP (Herd или php -S).</p>'}
        <button type="button" class="link-btn" data-reset>Сбросить гостевой прогресс на этом устройстве</button>
      </div>
    </div>`;

  const form = $('.auth-form', root), err = $('.form-error', root), submit = $('button[type=submit]', form);
  const setMode = (m) => {
    mode = m;
    $$('[data-auth]', root).forEach((a) => a.classList.toggle('active', a.dataset.auth === m));
    submit.textContent = m === 'register' ? 'Создать аккаунт' : 'Войти';
    form.password.autocomplete = m === 'register' ? 'new-password' : 'current-password';
    err.textContent = '';
  };
  setMode(mode);
  const onAuthClick = (e) => {
    const a = e.target.closest('[data-auth]');
    if (a) { e.preventDefault(); if (a.dataset.auth !== mode) swap(form, () => setMode(a.dataset.auth)); }
    if (e.target.closest('[data-reset]') && confirm('Сбросить весь гостевой прогресс на этом устройстве?')) { resetLocal(); toast('Прогресс сброшен'); }
  };
  root.addEventListener('click', onAuthClick);
  own(() => root.removeEventListener('click', onAuthClick));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    const username = form.username.value.trim(), password = form.password.value;
    if (username.length < 3) { err.textContent = 'Имя — минимум 3 символа'; return; }
    if (password.length < 6) { err.textContent = 'Пароль — минимум 6 символов'; return; }
    submit.disabled = true;
    try {
      if (mode === 'register') await register(username, password); else await login(username, password);
      toast(mode === 'register' ? `Добро пожаловать, ${username}! 🎉` : `С возвращением, ${username}!`);
      location.hash = state.level ? '#/' : '#/test';
    } catch (ex) {
      err.textContent = ex.message;
      form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
    } finally {
      submit.disabled = false;
    }
  });
}

export { TOPICS };
