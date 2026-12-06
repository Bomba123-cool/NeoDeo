// Роутер с плавными переходами, шапка и нижняя навигация
import { $, $$, wait, DUR, swap, byId, levelInfo, state, session, on, initSession, stopSpeaking } from './core.js';
import {
  disposeView, viewHome, viewTopic, viewLevel, viewPlacement, viewChallenge, viewLeaders, viewProfile,
  renderTopicMode, renderLevelMode, setActiveTab, loadLeaders,
} from './views.js';

const app = $('#app');
const TOPIC_MODES = ['words', 'cards', 'quiz', 'write', 'speak'];
const LEVEL_MODES = ['build', 'gap', 'listen', 'speak'];

function parse() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const p = path.split('/').filter(Boolean);
  const q = new URLSearchParams(query);
  if (p[0] === 'topic' && byId[p[1]]) return { name: 'topic', id: p[1], mode: TOPIC_MODES.includes(p[2]) ? p[2] : 'words' };
  if (p[0] === 'level' && levelInfo(p[1])) return { name: 'level', id: p[1], mode: LEVEL_MODES.includes(p[2]) ? p[2] : 'build' };
  if (p[0] === 'leaders') return { name: 'leaders', id: 'leaders', mode: ['week', 'all', 'challenge'].includes(q.get('tab')) ? q.get('tab') : 'week' };
  if (['test', 'challenge', 'profile'].includes(p[0])) return { name: p[0] };
  return { name: 'home' };
}

const TITLES = { test: 'Тест на уровень', challenge: 'Вызов дня', leaders: 'Рейтинг', profile: 'Профиль' };

function draw(route) {
  disposeView();
  stopSpeaking();
  ({
    home: () => viewHome(app),
    topic: () => viewTopic(app, byId[route.id], route.mode),
    level: () => viewLevel(app, route.id, route.mode),
    test: () => viewPlacement(app),
    challenge: () => viewChallenge(app),
    leaders: () => viewLeaders(app, route.mode),
    profile: () => viewProfile(app),
  })[route.name]();
  const t = route.name === 'topic' ? byId[route.id].title : route.name === 'level' ? `Уровень ${route.id}` : TITLES[route.name];
  document.title = t ? `${t} — NeoDeo` : 'NeoDeo — нидерландский по-русски';
}

function setNav(route) {
  const section = { home: 'learn', topic: 'learn', level: 'learn', test: 'learn', challenge: 'challenge', leaders: 'leaders', profile: 'profile' }[route.name];
  $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === section));
}

let current = null, token = 0;
async function router(first = false) {
  const route = parse();
  const my = ++token;
  setNav(route);

  // Внутри одного экрана с вкладками меняем только панель
  if (!first && current && current.name === route.name && current.id && current.id === route.id && current.mode !== route.mode) {
    current = route;
    setActiveTab(app, route.mode);
    const panel = $('.panel', app);
    panel.classList.remove('reveal');
    stopSpeaking();
    await swap(panel, () => {
      if (my !== token) return;
      if (route.name === 'topic') renderTopicMode(panel, byId[route.id], route.mode);
      else if (route.name === 'level') renderLevelMode(panel, route.id, route.mode);
      else loadLeaders(panel, route.mode);
    });
    return;
  }

  current = route;
  if (first) { draw(route); return; }
  app.classList.add('fade-out');
  await wait(DUR);
  if (my !== token) return;
  draw(route);
  window.scrollTo({ top: 0, behavior: 'instant' });
  app.classList.remove('fade-out');
  app.classList.add('fade-in-start');
  void app.offsetWidth;
  app.classList.remove('fade-in-start');
}

/* ---------- Шапка: опыт и аккаунт ---------- */
function renderAccount() {
  const u = session.user;
  $$('[data-xp]').forEach((el) => { el.textContent = state.xp; });
  const acc = $('#account');
  acc.innerHTML = u
    ? `<span class="ava sm" style="--h:${[...u.username].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 360, 0)}">${[...u.username][0].toUpperCase()}</span><span class="acc-name">${u.username.replace(/[<>&"]/g, '')}</span>`
    : '<span class="acc-name">Войти</span>';
  $('[data-nav-label="profile"]').textContent = u ? 'Профиль' : 'Войти';
}

let booted = false;
on('user', () => { renderAccount(); if (booted && current && ['home', 'profile', 'challenge', 'leaders'].includes(current.name)) { current = null; router(); } });
on('change', renderAccount);
on('xp', (e) => {
  renderAccount();
  if (e.detail > 0) {
    $$('.xp-chip').forEach((c) => { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); });
    const f = document.createElement('div');
    f.className = 'xp-float';
    f.textContent = `+${e.detail} XP`;
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 1100);
  }
});

window.addEventListener('hashchange', () => router());

renderAccount();
// Ждём ответ сервера (не дольше 1,5 с), чтобы сразу показать актуальный профиль
Promise.race([initSession(), wait(1500)]).then(() => { booted = true; router(true); });
