// Аккаунт пользователя и синхронизация прогресса с сервером
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { backend, humanError } from './backend.js';
import {
  getState, setState, subscribe, on, mergeProgress, progressSnapshot, updateSettings, updateProfile,
  setOnboarded, resetAll, DEFAULT_SETTINGS, switchUi,
} from './store.js';
import { toast } from './toast.js';
import { refreshPremium } from './premium.js';
import { debounce } from './utils.js';
import { openOutbox, closeOutbox, addXpToSend, xpToSend, takeXp } from './outbox.js';
import { LANG } from '../data/course.js';
import { UI, UI_LANGS } from '../i18n/index.js';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

const LEVELS = ['A1', 'A2', 'B1', 'B2'];

// Настройки с сервера проверяем: принимаем только известные ключи допустимых типов
function cleanSettings(remote) {
  const out = {};
  if (!remote || typeof remote !== 'object') return out;
  for (const [k, def] of Object.entries(DEFAULT_SETTINGS)) {
    if (k in remote && typeof remote[k] === typeof def) out[k] = remote[k];
  }
  return out;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const syncedFor = useRef(null);
  const leaving = useRef(false); // выходим: обнулённый прогресс не должен уйти в аккаунт

  const afterLogin = useCallback(async (u) => {
    if (!u || syncedFor.current === u.id) return;
    syncedFor.current = u.id;
    openOutbox(u.id);
    try {
      const p = await backend.loadProfile();
      if (!p) return;
      const local = getState();
      mergeProgress(p.progress);
      const remoteSettings = cleanSettings(p.settings);
      // Язык интерфейса: побеждает более новый выбор (на этом устройстве или в профиле)
      const mine = local.settings;
      if (UI_LANGS[remoteSettings.ui] && (remoteSettings.uiAt || 0) > (mine.uiAt || 0)) {
        if (remoteSettings.ui !== UI) {
          updateSettings(remoteSettings);
          switchUi(remoteSettings.ui);
          return;
        }
      } else {
        delete remoteSettings.ui;
        delete remoteSettings.uiAt;
      }
      if (Object.keys(remoteSettings).length) updateSettings(remoteSettings);
      // Уровень на сервере относится к тому языку, который был активен при последней синхронизации
      const sameLang = (p.progress?.lang || 'nl') === LANG;
      updateProfile({
        goals: p.goals, level: sameLang && LEVELS.includes(p.level) ? p.level : getState().profile.level || local.profile.level, dailyGoal: p.dailyGoal,
        studyDays: p.studyDays, reminderHour: p.reminderHour, emailReminders: p.emailReminders, timezone: p.timezone,
      });
      // Опыт гостя переносим в новый аккаунт (сервер ограничит сумму)
      let xp = p.xp, streak = p.streak;
      if (p.xp === 0 && local.xp > 0 && !xpToSend(u.id)) {
        try { const r = await backend.grantXp(Math.min(local.xp, 300)); xp = r.xp; streak = r.streak; } catch { /* не критично */ }
      }
      // Опыт, заработанный без сети, ещё в пути — показываем его сразу
      setState((s) => ({ ...s, xp: xp + xpToSend(u.id), streak: Math.max(streak, 0), lastDay: p.lastDay || s.lastDay }), { silent: true });
      setOnboarded(true);
      setProfile({ ...p, xp, streak });
      const s = getState();
      await backend.saveProfile({ progress: progressSnapshot(s), settings: s.settings });
    } catch (e) {
      syncedFor.current = null; // повторим, когда появится сеть
      toast(humanError(e), { kind: 'error' });
    }
  }, []);

  useEffect(() => {
    let alive = true;
    backend.init().then(async ({ recovery: rec, error }) => {
      if (error) toast(humanError({ message: error }), { kind: 'error', ms: 6000 });
      if (rec) setRecovery(true);
      const u = await backend.getUser();
      if (!alive) return;
      setUser(u);
      refreshPremium(u);
      if (u) await afterLogin(u);
      if (alive) setReady(true);
    }).catch((e) => {
      // Сервер недоступен — сайт работает как для гостя, а не крутит загрузку вечно
      if (!alive) return;
      toast(humanError(e), { kind: 'error' });
      setReady(true);
    });
    const off = backend.onAuth((u, event) => {
      setUser(u);
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') refreshPremium(u);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (u) afterLogin(u);
      else { syncedFor.current = null; setProfile(null); }
    });
    return () => { alive = false; off(); };
  }, [afterLogin]);

  // Весь опыт сначала попадает в очередь на отправку (outbox.js) — она переживает закрытие и пропажу сети
  useEffect(() => on('xp', addXpToSend), []);

  // Отправка опыта на сервер пачками
  // Ждём профиль: иначе его старая сумма перезапишет только что начисленную
  const userId = user?.id;
  const loaded = !!profile;
  useEffect(() => {
    if (!userId || !loaded) return undefined;
    let busy = false, again = null;
    const send = async () => {
      if (busy) return;
      const n = takeXp(userId);
      if (!n) return;
      busy = true;
      clearTimeout(again);
      try {
        const r = await backend.grantXp(n);
        // Сервер ограничивает скорость: что не начислено сейчас, досылаем чуть позже (кроме дневного предела)
        const left = n - (r.granted ?? n);
        if (left > 0 && r.today < 5000) addXpToSend(left);
        setState((s) => ({ ...s, xp: r.xp + xpToSend(userId), streak: r.streak }), { silent: true });
        setProfile((p) => (p ? { ...p, xp: r.xp, streak: r.streak } : p));
        if (xpToSend(userId)) again = setTimeout(send, left > 0 ? 30000 : 1500);
      } catch {
        addXpToSend(n);
        again = setTimeout(send, 60000);
      } finally { busy = false; }
    };
    const flush = debounce(send, 1500);
    const offXp = on('xp', () => flush());
    const onHide = () => { if (document.visibilityState === 'hidden') flush.flush(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('online', flush);
    flush();
    return () => {
      offXp(); clearTimeout(again); flush.flush();
      document.removeEventListener('visibilitychange', onHide); window.removeEventListener('online', flush);
    };
  }, [userId, loaded]);

  // Профиль не загрузился без сети — пробуем снова, как только она появится
  useEffect(() => {
    if (!user || profile) return undefined;
    const retry = () => afterLogin(user);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [user, profile, afterLogin]);

  // Сохранение прогресса, настроек и профиля обучения
  useEffect(() => {
    if (!user || !profile) return undefined;
    leaving.current = false;
    let lastProgress = JSON.stringify(progressSnapshot());
    let lastMeta = JSON.stringify([getState().settings, getState().profile]);
    const push = debounce(async () => {
      if (leaving.current) return;
      const s = getState();
      const prog = JSON.stringify(progressSnapshot(s));
      const meta = JSON.stringify([s.settings, s.profile]);
      const patch = {};
      if (prog !== lastProgress) patch.progress = progressSnapshot(s);
      if (meta !== lastMeta) {
        const { goals, level, dailyGoal, studyDays, reminderHour, emailReminders, timezone } = s.profile;
        Object.assign(patch, { settings: s.settings, goals, level, dailyGoal, studyDays, reminderHour, emailReminders, timezone });
      }
      if (!Object.keys(patch).length) return;
      try {
        await backend.saveProfile(patch);
        lastProgress = prog;
        lastMeta = meta;
      } catch { /* повторим при следующем изменении */ }
    }, 2500);
    const unsub = subscribe(push);
    return () => { unsub(); push.flush(); };
  }, [user, profile]);

  const value = useMemo(() => ({
    user, profile, ready, recovery, setRecovery, mode: backend.mode,
    async signUp(data) { return backend.signUp(data); },
    async signIn(data) { await backend.signIn(data); },
    async signOut() {
      // Последние секунды занятий могли ещё не отправиться
      try {
        const n = user ? takeXp(user.id) : 0;
        if (n) await backend.grantXp(n);
        if (profile) await backend.saveProfile({ progress: progressSnapshot() });
      } catch { /* нет сети — выходим всё равно */ }
      leaving.current = true;
      try { await backend.signOut(); } catch (e) { leaving.current = false; throw e; }
      syncedFor.current = null;
      closeOutbox();
      const { settings } = getState();
      resetAll();
      updateSettings(settings);
      setOnboarded(true);
    },
    async deleteAccount() {
      leaving.current = true;
      try { await backend.deleteAccount(); } catch (e) { leaving.current = false; throw e; }
      syncedFor.current = null;
      closeOutbox();
      resetAll();
    },
    async refreshProfile() { const p = await backend.loadProfile(); setProfile(p); return p; },
    setUsername(username) { setProfile((p) => (p ? { ...p, username } : p)); },
    setAvatar(avatar) { setProfile((p) => (p ? { ...p, avatar } : p)); },
  }), [user, profile, ready, recovery]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
