// Подписка NeoDeo Plus: статус, загрузка платных уроков и их кэш на устройстве.
// Платные уроки скачиваются с сервера (premium_pack) только при действующей подписке
// или промокоде. Чтобы не качать их при каждом открытии сайта, они хранятся
// в localStorage вместе с id пользователя и версией; при выходе из аккаунта
// или окончании подписки кэш удаляется.
import { useSyncExternalStore } from 'react';
import { backend } from './backend.js';
import { installPack, packInstalled } from '../data/index.js';
import { PACK_KEY } from '../data/course.js';
import { IS_APP } from './app.js';

// Пакет зависит от изучаемого языка и языка объяснений: nl, en, nl-uk, en-uk, nl-en
const CACHE = `neodeo:plus:${PACK_KEY}`;

let state = {
  status: 'idle',   // idle — ещё не проверяли · free · loading — качаем уроки · ready · error
  info: null,       // ответ premium_status
  userId: null,
  tick: 0,          // меняется, когда добавились новые уроки — страницы перерисовываются
};
const listeners = new Set();
const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

export const usePremium = () => useSyncExternalStore(subscribe, () => state);
export const getPremium = () => state;
export const isPremium = () => state.status === 'ready' || state.status === 'loading' ? !!state.info?.active : false;

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE)) || null; } catch { return null; }
}
function writeCache(userId, version, pack) {
  try { localStorage.setItem(CACHE, JSON.stringify({ userId, version, pack })); } catch { /* мало места — будем качать заново */ }
}
function dropCache() {
  try { localStorage.removeItem(CACHE); } catch { /* приватный режим */ }
}

// При запуске сразу подключаем уроки из кэша, чтобы страницы открывались без ожидания.
// Право на них проверяется сразу после входа (refreshPremium).
const cached = readCache();
if (cached?.pack && cached.userId && installPack(cached.pack)) {
  state = { ...state, status: 'loading', userId: cached.userId, info: { active: true }, tick: 1 };
}

// Проверить подписку и при необходимости скачать уроки. Вызывается после входа и после оплаты.
let running = null;
let checked = { id: null, at: 0 };
export function refreshPremium(user, { force = false } = {}) {
  if (!user) return forgetPremium();
  if (running) return running;
  // Событие входа приходит и при обновлении токена — лишний раз сервер не спрашиваем
  if (!force && checked.id === user.id && Date.now() - checked.at < 10 * 60e3 && state.status !== 'error') return Promise.resolve();
  checked = { id: user.id, at: Date.now() };
  running = (async () => {
    try {
      const info = await backend.premiumStatus();
      // В приложении платных уроков нет. Состояние оплаты нужно только для предупреждения при удалении аккаунта.
      if (IS_APP) { set({ status: 'free', info: { active: false, subscription: info?.subscription }, userId: user.id }); return; }
      if (!info?.active) {
        // Подписка закончилась, а уроки остались в памяти — убираем их
        if (packInstalled()) { dropCache(); location.reload(); return; }
        dropCache();
        set({ status: 'free', info, userId: user.id });
        return;
      }
      const c = readCache();
      const version = info.packs?.[PACK_KEY];
      if (packInstalled() && c?.userId === user.id && c.version === version) {
        set({ status: 'ready', info, userId: user.id });
        return;
      }
      set({ status: 'loading', info, userId: user.id });
      const res = await backend.premiumPack(PACK_KEY);
      if (!res?.data) { set({ status: 'ready', info }); return; }
      if (packInstalled()) {
        // Вышла новая версия уроков: сохраняем и перезагружаем страницу, чтобы не смешивать версии
        writeCache(user.id, res.version, res.data);
        location.reload();
        return;
      }
      installPack(res.data);
      writeCache(user.id, res.version, res.data);
      set({ status: 'ready', info, tick: state.tick + 1 });
    } catch (e) {
      // Нет сети — оставляем то, что уже есть на устройстве
      set({ status: packInstalled() ? 'ready' : 'error', error: e });
    } finally {
      running = null;
    }
  })();
  return running;
}

// Выход из аккаунта: платные уроки другого человека не должны оставаться на устройстве
export function forgetPremium() {
  checked = { id: null, at: 0 };
  const had = packInstalled();
  dropCache();
  // Перезагрузка — после того как выход из аккаунта успеет сохранить состояние
  if (had) { setTimeout(() => location.reload(), 50); return Promise.resolve(); }
  set({ status: 'free', info: null, userId: null });
  return Promise.resolve();
}

// После промокода или оплаты сервер уже вернул новый статус
export function applyPremiumInfo(info, user) {
  set({ info });
  return refreshPremium(user, { force: true });
}
