// Сервер NeoDeo. В рабочей версии — Supabase (аутентификация, Postgres + RLS).
// В режиме разработки без ключей Supabase включается локальная имитация сервера,
// чтобы можно было проверить регистрацию, рейтинг и вызов дня.
import { createClient } from '@supabase/supabase-js';
import { amsterdamDay, addDays, today } from './utils.js';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY_ = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const MODE = URL_ && KEY_ ? 'supabase' : import.meta.env.DEV ? 'mock' : 'off';
// Подключён ли свой почтовый сервис (Resend). Пока нет — письма не уходят, напоминания копятся в настройках.
export const emailReady = import.meta.env.VITE_EMAIL_READY === 'true' || MODE === 'mock';

const siteUrl = () => `${location.origin}${location.pathname}`;

/* ---------- Перевод ошибок ---------- */
export function humanError(e) {
  const msg = String(e?.message || e || '');
  const code = e?.code || '';
  if (e?.status === 429 || /rate limit|too many/i.test(msg)) return 'Слишком много попыток. Подождите пару минут и попробуйте снова.';
  if (/email address not authorized|not authorized/i.test(msg)) return 'Письма на этот адрес пока не отправляются: мы подключаем почтовый сервис. Попробуйте позже.';
  if (/invalid login credentials/i.test(msg)) return 'Неверная почта или пароль.';
  if (/email not confirmed/i.test(msg)) return 'Сначала подтвердите почту — мы отправили вам письмо со ссылкой.';
  if (/already registered|already exists/i.test(msg)) return 'Аккаунт с этой почтой уже существует.';
  if (/username_taken|duplicate key|profiles_username/i.test(msg) || code === '23505') return 'Это имя пользователя уже занято.';
  if (/database error saving new user/i.test(msg)) return 'Не удалось создать аккаунт. Возможно, имя пользователя уже занято.';
  if (/weak|pwned|leaked/i.test(msg)) return 'Этот пароль слишком простой или встречался в утечках. Придумайте другой.';
  if (/password should be|at least/i.test(msg)) return 'Пароль слишком короткий: нужно минимум 8 символов.';
  if (/same password|different from the old/i.test(msg)) return 'Новый пароль должен отличаться от старого.';
  if (/invalid email|unable to validate email/i.test(msg)) return 'Проверьте адрес почты.';
  if (/expired|invalid.*(token|link|code)|otp/i.test(msg)) return 'Ссылка устарела или уже использована. Запросите новую.';
  if (/failed to fetch|network|load failed/i.test(msg)) return 'Нет соединения с сервером. Проверьте интернет.';
  if (/not authenticated|jwt/i.test(msg)) return 'Сессия истекла. Войдите снова.';
  return 'Что-то пошло не так. Попробуйте ещё раз.';
}

/* ---------- Преобразование профиля ---------- */
// Только разрешённые для чтения колонки (служебные поля закрыты правами в базе)
const PROFILE_COLUMNS = 'id,username,created_at,level,goals,daily_goal,study_days,reminder_hour,email_reminders,timezone,settings,progress,xp,streak,last_day,plan';
const PROFILE_FIELDS = {
  username: 'username', level: 'level', goals: 'goals', dailyGoal: 'daily_goal', studyDays: 'study_days',
  reminderHour: 'reminder_hour', emailReminders: 'email_reminders', timezone: 'timezone', settings: 'settings', progress: 'progress',
};
export function fromRow(r) {
  if (!r) return null;
  return {
    id: r.id, username: r.username, level: r.level, goals: r.goals || [], dailyGoal: r.daily_goal,
    studyDays: r.study_days || [], reminderHour: r.reminder_hour, emailReminders: r.email_reminders,
    timezone: r.timezone, settings: r.settings || {}, progress: r.progress || {}, xp: r.xp || 0,
    streak: r.streak || 0, lastDay: r.last_day, plan: r.plan || 'free', createdAt: r.created_at,
  };
}
function toRow(patch) {
  const row = {};
  for (const [k, v] of Object.entries(patch)) if (PROFILE_FIELDS[k] && v !== undefined) row[PROFILE_FIELDS[k]] = v;
  return row;
}

/* ====================================================================== */
/*                               Supabase                                 */
/* ====================================================================== */
function supabaseBackend() {
  const sb = createClient(URL_, KEY_, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  const rpc = async (fn, args) => {
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw error;
    return data;
  };
  const uid = async () => (await sb.auth.getSession()).data.session?.user?.id || null;

  return {
    mode: 'supabase',
    // Дожидаемся обмена кода из письма на сессию и убираем служебные параметры из адреса
    async init() {
      const q = new URLSearchParams(location.search);
      const out = { recovery: q.get('reset') === '1', error: q.get('error_description') || q.get('error') || null };
      try { await sb.auth.getSession(); } catch { /* ошибка обработается при входе */ }
      if ([...q.keys()].length) history.replaceState(null, '', location.pathname + location.hash);
      return out;
    },
    onAuth(cb) {
      const { data } = sb.auth.onAuthStateChange((event, session) => cb(session?.user || null, event));
      return () => data.subscription.unsubscribe();
    },
    async getUser() { return (await sb.auth.getSession()).data.session?.user || null; },
    async usernameAvailable(name) { return !!(await rpc('username_available', { name })); },
    async signUp({ email, password, username, meta }) {
      const { data, error } = await sb.auth.signUp({
        email, password,
        options: { emailRedirectTo: siteUrl(), data: { username, ...meta } },
      });
      if (error) throw error;
      return { needsConfirm: !data.session };
    },
    async signIn({ email, password }) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    async signOut() { await sb.auth.signOut(); },
    async resendConfirmation(email) {
      const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: siteUrl() } });
      if (error) throw error;
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}?reset=1` });
      if (error) throw error;
    },
    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw error;
    },
    async updateEmail(email) {
      const { error } = await sb.auth.updateUser({ email }, { emailRedirectTo: siteUrl() });
      if (error) throw error;
    },
    async loadProfile() {
      const id = await uid();
      if (!id) return null;
      const { data, error } = await sb.from('profiles').select(PROFILE_COLUMNS).eq('id', id).maybeSingle();
      if (error) throw error;
      return fromRow(data);
    },
    async saveProfile(patch) {
      const id = await uid();
      if (!id) return;
      const { error } = await sb.from('profiles').update(toRow(patch)).eq('id', id);
      if (error) throw error;
    },
    async grantXp(amount) { return rpc('grant_xp', { amount }); },
    async leaderboard(period) { return rpc('leaderboard', { period }); },
    async submitChallenge(score, total, ms) { return rpc('submit_challenge', { p_score: score, p_total: total, p_ms: ms }); },
    async challengeBoard() { return rpc('challenge_board'); },
    async deleteAccount() { await rpc('delete_account'); await sb.auth.signOut(); },
    async unsubscribe(token) { return rpc('unsubscribe_reminders', { token }); },
  };
}

/* ====================================================================== */
/*          Имитация сервера для разработки (только npm run dev)           */
/* ====================================================================== */
function mockBackend() {
  const DB = 'neodeo:mock-db';
  const SESSION = 'neodeo:mock-session';
  const load = () => {
    try { return JSON.parse(localStorage.getItem(DB)) || null; } catch { return null; }
  };
  const seed = () => {
    const names = ['Lieke', 'Marina_NL', 'Dmitri', 'tulpje', 'Sasha.k', 'Joost', 'Katya', 'fietser99'];
    const users = names.map((username, i) => ({
      id: `seed-${i}`, email: `${i}@example.test`, password: '-', confirmed: true,
      profile: { id: `seed-${i}`, username, level: ['A1', 'A2', 'B1', 'B2'][i % 4], goals: [], daily_goal: 50, study_days: [1, 2, 3, 4, 5, 6, 7], reminder_hour: 19, email_reminders: false, timezone: 'Europe/Amsterdam', settings: {}, progress: {}, xp: 2400 - i * 270, streak: 12 - i, last_day: today(), plan: 'free', created_at: new Date().toISOString(), unsub_token: crypto.randomUUID() },
      week: 600 - i * 70,
    }));
    const challenge = { [amsterdamDay()]: names.slice(0, 5).map((n, i) => ({ id: `seed-${i}`, score: 10 - i, total: 10, ms: 52000 + i * 9000 })) };
    return { users, challenge, xp: {} };
  };
  let db = load() || seed();
  const save = () => localStorage.setItem(DB, JSON.stringify(db));
  save();
  const listeners = new Set();
  const current = () => db.users.find((u) => u.id === localStorage.getItem(SESSION)) || null;
  const userObj = (u) => (u ? { id: u.id, email: u.email, email_confirmed_at: new Date().toISOString() } : null);
  const fire = (event) => { const u = userObj(current()); listeners.forEach((cb) => cb(u, event)); };
  const delay = (v) => new Promise((r) => setTimeout(() => r(v), 250));
  const err = (message, extra = {}) => Object.assign(new Error(message), extra);
  const need = () => { const u = current(); if (!u) throw err('not authenticated'); return u; };

  return {
    mode: 'mock',
    async init() { return { recovery: false, error: null }; },
    onAuth(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    async getUser() { return delay(userObj(current())); },
    async usernameAvailable(name) {
      return delay(!db.users.some((u) => u.profile.username.toLowerCase() === name.toLowerCase()));
    },
    async signUp({ email, password, username, meta = {} }) {
      await delay();
      if (db.users.some((u) => u.email === email.toLowerCase())) throw err('User already registered');
      if (db.users.some((u) => u.profile.username.toLowerCase() === username.toLowerCase())) throw err('username_taken');
      const id = crypto.randomUUID();
      db.users.push({
        id, email: email.toLowerCase(), password, confirmed: true, week: 0,
        profile: {
          id, username, level: meta.level || null, goals: meta.goals || [], daily_goal: meta.daily_goal || 50,
          study_days: meta.study_days || [1, 2, 3, 4, 5, 6, 7], reminder_hour: meta.reminder_hour ?? 19,
          email_reminders: !!meta.email_reminders, timezone: meta.timezone || 'Europe/Amsterdam', settings: {}, progress: {},
          xp: 0, streak: 0, last_day: null, plan: 'free', created_at: new Date().toISOString(), unsub_token: crypto.randomUUID(),
        },
      });
      localStorage.setItem(SESSION, id);
      save(); fire('SIGNED_IN');
      return { needsConfirm: false };
    },
    async signIn({ email, password }) {
      await delay();
      const u = db.users.find((x) => x.email === email.toLowerCase() && x.password === password);
      if (!u) throw err('Invalid login credentials');
      localStorage.setItem(SESSION, u.id);
      fire('SIGNED_IN');
    },
    async signOut() { localStorage.removeItem(SESSION); fire('SIGNED_OUT'); },
    async resendConfirmation() { return delay(); },
    async resetPassword() { return delay(); },
    async updatePassword(password) { const u = need(); u.password = password; save(); return delay(); },
    async updateEmail(email) { const u = need(); u.email = email.toLowerCase(); save(); return delay(); },
    async loadProfile() { const u = current(); return delay(u ? fromRow(u.profile) : null); },
    async saveProfile(patch) { const u = need(); Object.assign(u.profile, toRow(patch)); save(); return delay(); },
    async grantXp(amount) {
      const u = need();
      const t = today();
      const key = `${u.id}:${t}`;
      const already = db.xp[key] || 0;
      const add = Math.max(0, Math.min(amount, 300, 5000 - already));
      db.xp[key] = already + add;
      const p = u.profile;
      p.streak = p.last_day === t ? p.streak : p.last_day === addDays(t, -1) ? p.streak + 1 : 1;
      p.last_day = t;
      p.xp += add;
      u.week = (u.week || 0) + add;
      save();
      return delay({ xp: p.xp, streak: p.streak, today: db.xp[key], granted: add });
    },
    async leaderboard(period) {
      const me = current();
      const rows = db.users
        .map((u) => ({ id: u.id, username: u.profile.username, level: u.profile.level, streak: u.profile.streak, xp: period === 'week' ? u.week || 0 : u.profile.xp }))
        .filter((r) => r.xp > 0)
        .sort((a, b) => b.xp - a.xp)
        .map((r, i) => ({ ...r, rank: i + 1, me: r.id === me?.id }));
      return delay({ rows: rows.slice(0, 50).map(({ id, ...r }) => r), me: rows.find((r) => r.me) || null });
    },
    async submitChallenge(score, total, ms) {
      const u = need();
      const d = amsterdamDay();
      const list = (db.challenge[d] ||= []);
      const first = !list.some((r) => r.id === u.id);
      if (first) list.push({ id: u.id, score, total, ms });
      save();
      const sorted = list.slice().sort((a, b) => b.score - a.score || a.ms - b.ms);
      return delay({ first, rank: sorted.findIndex((r) => r.id === u.id) + 1, players: sorted.length });
    },
    async challengeBoard() {
      const me = current();
      const list = (db.challenge[amsterdamDay()] || []).slice().sort((a, b) => b.score - a.score || a.ms - b.ms);
      const name = (id) => db.users.find((u) => u.id === id)?.profile.username || '—';
      const rows = list.map((r, i) => ({ rank: i + 1, username: name(r.id), score: r.score, total: r.total, ms: r.ms, me: r.id === me?.id }));
      return delay({ rows: rows.slice(0, 50), me: rows.find((r) => r.me) || null });
    },
    async deleteAccount() {
      const u = need();
      db.users = db.users.filter((x) => x.id !== u.id);
      save();
      localStorage.removeItem(SESSION);
      fire('SIGNED_OUT');
    },
    async unsubscribe(token) {
      const u = db.users.find((x) => x.profile.unsub_token === token);
      if (u) { u.profile.email_reminders = false; save(); }
      return delay(!!u);
    },
  };
}

function offBackend() {
  const off = () => { throw new Error('Сервер не подключён'); };
  return {
    mode: 'off',
    init: async () => ({ recovery: false, error: null }),
    onAuth: () => () => {},
    getUser: async () => null,
    usernameAvailable: off, signUp: off, signIn: off, signOut: async () => {}, resendConfirmation: off,
    resetPassword: off, updatePassword: off, updateEmail: off, loadProfile: async () => null, saveProfile: async () => {},
    grantXp: off, leaderboard: off, submitChallenge: off, challengeBoard: off, deleteAccount: off, unsubscribe: off,
  };
}

export const backend = MODE === 'supabase' ? supabaseBackend() : MODE === 'mock' ? mockBackend() : offBackend();
export const accountsEnabled = MODE !== 'off';
