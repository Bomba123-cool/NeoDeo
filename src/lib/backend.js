// Сервер NeoDeo. В рабочей версии — Supabase (аутентификация, Postgres + RLS).
// В режиме разработки без ключей Supabase включается локальная имитация сервера,
// чтобы можно было проверить регистрацию, рейтинг и вызов дня.
import { createClient } from '@supabase/supabase-js';
import { amsterdamDay, addDays, today } from './utils.js';
import { t } from '../i18n/index.js';
import { IS_APP, SITE } from './app.js';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY_ = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const MODE = URL_ && KEY_ ? 'supabase' : import.meta.env.DEV ? 'mock' : 'off';
// Подключён ли свой почтовый сервис (Resend). Пока нет — письма не уходят, напоминания копятся в настройках.
export const emailReady = import.meta.env.VITE_EMAIL_READY === 'true' || MODE === 'mock';
// Подключена ли оплата (Polar). Пока нет — на странице NeoDeo Plus работают только промокоды.
export const paymentsReady = import.meta.env.VITE_PAYMENTS_READY === 'true' || MODE === 'mock';

// Ссылки в письмах ведут на сайт — и когда письмо запросили из приложения
const siteUrl = () => (IS_APP ? SITE : `${location.origin}${location.pathname}`);

/* ---------- Аватарки ---------- */
// Значение в профиле: «p:<id>» — готовая картинка, «u:<id пользователя>/<время>.jpg» — своё фото
const AVATAR_PATH = /^[0-9a-f-]{36}\/[0-9]{10,16}\.jpg$/;
const MOCK_FILES = 'neodeo:mock-avatars';
export function avatarUrl(avatar) {
  if (typeof avatar !== 'string' || !avatar.startsWith('u:')) return null;
  const path = avatar.slice(2);
  if (!AVATAR_PATH.test(path)) return null;
  if (MODE === 'mock') {
    try { return JSON.parse(localStorage.getItem(MOCK_FILES) || '{}')[path] || null; } catch { return null; }
  }
  return `${URL_.replace(/\/+$/, '')}/storage/v1/object/public/avatars/${path}`;
}

/* ---------- Перевод ошибок ---------- */
export function humanError(e) {
  const msg = String(e?.message || e || '');
  const code = e?.code || '';
  if (!IS_APP) {
    if (/promo_invalid/.test(msg)) return t('Такого промокода нет или он уже отключён. Проверьте, нет ли опечатки.');
    if (/promo_already_used/.test(msg)) return t('Вы уже вводили этот промокод.');
    if (/promo_exhausted/.test(msg)) return t('Этот промокод уже использовали все, для кого он был создан.');
    if (/too_many_attempts/.test(msg)) return t('Слишком много попыток ввода промокода. Попробуйте через час.');
    if (/premium_required/.test(msg)) return t('Этот урок доступен с подпиской NeoDeo Plus.');
    if (/already_subscribed/.test(msg)) return t('Подписка уже оформлена. Управлять ею можно на странице NeoDeo Plus.');
    if (/no_customer/.test(msg)) return t('Не нашли оплаченную подписку для этого аккаунта.');
    if (/payment_unavailable|not_configured/.test(msg)) return t('Оплата сейчас недоступна. Попробуйте позже.');
  }
  if (/blocked_by_you/.test(msg)) return t('Вы заблокировали этого человека. Сначала разблокируйте его в профиле.');
  if (/report_limit/.test(msg)) return t('Сегодня вы отправили слишком много жалоб. Попробуйте завтра.');
  if (/block_limit/.test(msg)) return t('Слишком много заблокированных. Сначала разблокируйте кого-нибудь.');
  if (/user_not_found/.test(msg)) return t('Пользователь с таким именем не найден. Проверьте написание.');
  if (/cannot_friend_self/.test(msg)) return t('Это ваш собственный ник 🙂');
  if (/friend_limit/.test(msg)) return t('Достигнут предел: 200 друзей.');
  if (/request_limit/.test(msg)) return t('Слишком много заявок ждут ответа. Подождите, пока на них ответят.');
  if (/not_friends/.test(msg)) return t('Вызвать можно только друга.');
  if (/duel_limit/.test(msg)) return t('Слишком много открытых дуэлей. Дождитесь ответа на прошлые.');
  if (/duel_expired/.test(msg)) return t('Время на дуэль вышло (48 часов).');
  if (/duel_closed/.test(msg)) return t('Эта дуэль уже завершена.');
  if (/race_exists/.test(msg)) return t('С этим другом гонка на этой неделе уже есть.');
  if (/race_limit/.test(msg)) return t('На этой неделе уже много гонок. Попробуйте в понедельник.');
  if (/invalid_result/.test(msg)) return t('Не удалось сохранить результат.');
  if (/forbidden/i.test(msg)) return t('Нет прав на это действие. Войдите в админ-панель с кодом из приложения.');
  if (/cannot_target_self/.test(msg)) return t('Это действие нельзя применить к своему аккаунту.');
  if (/cannot_target_admin/.test(msg)) return t('Это действие нельзя применить к администратору.');
  if (/not_found/.test(msg)) return t('Пользователь не найден — возможно, он уже удалён.');
  if (/insufficient_aal|AAL2/i.test(msg) || e?.code === 'insufficient_aal') return t('Введите код из приложения для кодов: без него пароль и почту сменить нельзя.');
  if (/totp|mfa|factor/i.test(msg) && /invalid|incorrect|wrong/i.test(msg)) return t('Неверный код. Введите 6 цифр из приложения — код меняется каждые 30 секунд.');
  if (/payload too large|exceeded the maximum|too_big/i.test(msg)) return t('Картинка слишком большая. Выберите другое фото.');
  if (/mime type|not_image|invalid_image/i.test(msg)) return t('Этот файл не похож на фото. Подойдут JPEG, PNG, WebP или HEIC.');
  if (e?.status === 429 || /rate limit|too many/i.test(msg)) return t('Слишком много попыток. Подождите пару минут и попробуйте снова.');
  if (/email address not authorized|not authorized/i.test(msg)) return t('Письма на этот адрес пока не отправляются: мы подключаем почтовый сервис. Попробуйте позже.');
  if (/invalid login credentials/i.test(msg)) return t('Неверная почта или пароль.');
  if (/banned/i.test(msg)) return t('Этот аккаунт заблокирован администратором.');
  if (/email not confirmed/i.test(msg)) return t('Сначала подтвердите почту — мы отправили вам письмо со ссылкой.');
  if (/already registered|already exists/i.test(msg)) return t('Аккаунт с этой почтой уже существует.');
  if (/username_taken|duplicate key|profiles_username/i.test(msg) || code === '23505') return t('Это имя пользователя уже занято.');
  if (/database error saving new user/i.test(msg)) return t('Не удалось создать аккаунт. Возможно, имя пользователя уже занято.');
  if (/weak|pwned|leaked/i.test(msg)) return t('Этот пароль слишком простой или встречался в утечках. Придумайте другой.');
  if (/password should be|at least/i.test(msg)) return t('Пароль слишком короткий: нужно минимум 8 символов.');
  if (/same password|different from the old/i.test(msg)) return t('Новый пароль должен отличаться от старого.');
  if (/invalid email|unable to validate email/i.test(msg)) return t('Проверьте адрес почты.');
  if (/expired|invalid.*(token|link|code)|otp/i.test(msg)) return t('Ссылка устарела или уже использована. Запросите новую.');
  if (/failed to fetch|network|load failed/i.test(msg)) return t('Нет соединения с сервером. Проверьте интернет.');
  if (/not authenticated|jwt/i.test(msg)) return t('Сессия истекла. Войдите снова.');
  return t('Что-то пошло не так. Попробуйте ещё раз.');
}

/* ---------- Преобразование профиля ---------- */
// Только разрешённые для чтения колонки (служебные поля закрыты правами в базе)
const PROFILE_COLUMNS = 'id,username,created_at,level,goals,daily_goal,study_days,reminder_hour,email_reminders,timezone,settings,progress,xp,streak,last_day,plan,avatar,show_online';
const PROFILE_FIELDS = {
  username: 'username', level: 'level', goals: 'goals', dailyGoal: 'daily_goal', studyDays: 'study_days',
  reminderHour: 'reminder_hour', emailReminders: 'email_reminders', timezone: 'timezone', settings: 'settings', progress: 'progress',
  avatar: 'avatar', showOnline: 'show_online',
};
export function fromRow(r) {
  if (!r) return null;
  return {
    id: r.id, username: r.username, level: r.level, goals: r.goals || [], dailyGoal: r.daily_goal,
    studyDays: r.study_days || [], reminderHour: r.reminder_hour, emailReminders: r.email_reminders,
    timezone: r.timezone, settings: r.settings || {}, progress: r.progress || {}, xp: r.xp || 0,
    streak: r.streak || 0, lastDay: r.last_day, plan: r.plan || 'free', createdAt: r.created_at, avatar: r.avatar || null,
    showOnline: r.show_online !== false,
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
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: !IS_APP },
  });
  const rpc = async (fn, args) => {
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw error;
    return data;
  };
  const uid = async () => (await sb.auth.getSession()).data.session?.user?.id || null;
  const bucket = () => sb.storage.from('avatars');
  // Все файлы в папке пользователя (свои — всегда, чужие — только админ с 2FA)
  const listFiles = async (id) => {
    const { data, error } = await bucket().list(id, { limit: 50 });
    if (error) throw error;
    return (data || []).filter((f) => f.name && !f.name.startsWith('.')).map((f) => `${id}/${f.name}`);
  };
  const removeFiles = async (id, keep = null) => {
    const paths = (await listFiles(id)).filter((p) => p !== keep);
    if (paths.length) {
      const { error } = await bucket().remove(paths);
      if (error) throw error;
    }
  };
  const saveRow = async (row) => {
    const id = await uid();
    if (!id) throw new Error('not authenticated');
    const { error } = await sb.from('profiles').update(row).eq('id', id);
    if (error) throw error;
    return id;
  };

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
    async deleteAccount() {
      const id = await uid();
      if (id) { try { await removeFiles(id); } catch { /* фото удалим позже */ } }
      await rpc('delete_account');
      await sb.auth.signOut();
    },
    async unsubscribe(token) { return rpc('unsubscribe_reminders', { token }); },

    /* ----- Аватарки ----- */
    // blob — уже обрезанное и сжатое фото (JPEG). Возвращает новое значение аватарки.
    async uploadAvatar(blob, current) {
      const id = await uid();
      if (!id) throw new Error('not authenticated');
      const keep = current?.startsWith('u:') ? current.slice(2) : null;
      await removeFiles(id, keep).catch(() => {});
      const path = `${id}/${Date.now()}.jpg`;
      const { error } = await bucket().upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
      if (error) throw error;
      const value = `u:${path}`;
      await saveRow({ avatar: value });
      await removeFiles(id, path).catch(() => {});
      return value;
    },
    // Готовая картинка или null (убрать аватарку); свои фото при этом удаляются
    async setAvatar(value) {
      const id = await saveRow({ avatar: value });
      await removeFiles(id).catch(() => {});
      return value;
    },
    async publicProfile(name) { return rpc('public_profile', { name }); },

    /* ----- Жалобы и блокировка ----- */
    async blockUser(name) { return rpc('block_user', { name }); },
    async unblockUser(name) { return rpc('unblock_user', { name }); },
    async blockedList() { return rpc('blocked_list'); },
    async reportUser(name, reason, details) { return rpc('report_user', { name, p_reason: reason, p_details: details || null }); },
    async adminReports() { return rpc('admin_reports_list'); },
    async adminReportClose(id) { return rpc('admin_report_close', { p_id: id }); },

    /* ----- Друзья и вызовы ----- */
    async touchPresence() { return rpc('touch_presence'); },
    async friendsList() { return rpc('friends_list'); },
    async friendSuggestions() { return rpc('friend_suggestions'); },
    async friendRequest(name) { return rpc('friend_request', { name }); },
    async friendRespond(id, accept) { return rpc('friend_respond', { other: id, accept }); },
    async friendRemove(id) { return rpc('friend_remove', { other: id }); },
    async duelsList() { return rpc('duels_list'); },
    async duelCreate({ friend, lang, level, seed, score, ms }) {
      return rpc('duel_create', { opponent: friend, p_lang: lang, p_level: level, p_seed: seed, p_score: score, p_ms: ms });
    },
    async duelPlay(id, score, ms) { return rpc('duel_play', { p_id: id, p_score: score, p_ms: ms }); },
    async duelClose(id) { return rpc('duel_close', { p_id: id }); },
    async racesList() { return rpc('races_list'); },
    async raceCreate(friend) { return rpc('race_create', { rival: friend }); },
    async raceRespond(id, accept) { return rpc('race_respond', { p_id: id, accept }); },

    /* ----- Админ-панель ----- */
    /* ----- Подписка NeoDeo Plus ----- */
    async premiumStatus() { return rpc('premium_status'); },
    async premiumPack(lang) { return rpc('premium_pack', { p_lang: lang }); },
    // В приложении нет ни промокодов, ни оплаты
    ...(IS_APP ? {} : {
    async redeemPromo(code) {
      const r = await rpc('redeem_promo', { p_code: code });
      if (r?.error) throw new Error(r.error);
      return r;
    },
    // Оплата и управление подпиской — через функцию сервера (supabase/functions/polar)
    async payment(action, plan) {
      const { data, error } = await sb.functions.invoke('polar', { body: { action, plan } });
      if (error) {
        let code = '';
        try { code = (await error.context?.json())?.error || ''; } catch { /* тело не JSON */ }
        throw new Error(code || error.message);
      }
      if (!data?.url || !/^https:\/\//.test(data.url)) throw new Error('payment_unavailable');
      return data.url;
    },
    async adminPromoList() { return rpc('admin_promo_list'); },
    async adminPromoCreate(note, days, uses) { return rpc('admin_promo_create', { p_note: note, p_days: days, p_max_uses: uses }); },
    async adminPromoDisable(id) { return rpc('admin_promo_disable', { p_id: id }); },
    }),

    async adminStatus() { return rpc('admin_status'); },
    async mfaState() {
      const { data, error } = await sb.auth.mfa.listFactors();
      if (error) throw error;
      const factor = (data.all || []).find((f) => f.factor_type === 'totp' && f.status === 'verified') || null;
      const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      return { factor, level: aal?.currentLevel || 'aal1' };
    },
    async mfaEnroll() {
      const { data } = await sb.auth.mfa.listFactors();
      for (const f of (data?.all || []).filter((x) => x.status === 'unverified')) {
        await sb.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data: e, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: `NeoDeo ${new Date().toISOString().slice(0, 10)}` });
      if (error) throw error;
      const qr = e.totp.qr_code.startsWith('data:') ? e.totp.qr_code : `data:image/svg+xml;utf8,${encodeURIComponent(e.totp.qr_code)}`;
      return { factorId: e.id, qr, secret: e.totp.secret };
    },
    async mfaVerify(factorId, code) {
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) throw error;
    },
    async adminStats() { return rpc('admin_stats'); },
    async adminUsers(q, limit, offset) { return rpc('admin_users', { q, p_limit: limit, p_offset: offset }); },
    async adminLog() { return rpc('admin_log_list'); },
    async adminBan(id, hours) { return rpc('admin_ban_user', { target: id, p_hours: hours }); },
    async adminClearAvatar(id) { await removeFiles(id); await rpc('admin_clear_avatar', { target: id }); },
    async adminDelete(id) { await removeFiles(id).catch(() => {}); await rpc('admin_delete_user', { target: id }); },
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
      profile: { id: `seed-${i}`, username, avatar: i % 3 === 2 ? null : `p:${['fox', 'tulip', 'owl', 'bike', 'cheese', 'panda', 'windmill', 'whale'][i]}`, level: ['A1', 'A2', 'B1', 'B2'][i % 4], goals: [], daily_goal: 50, study_days: [1, 2, 3, 4, 5, 6, 7], reminder_hour: 19, email_reminders: false, timezone: 'Europe/Amsterdam', settings: {}, progress: {}, xp: 2400 - i * 270, streak: 12 - i, last_day: today(), plan: 'free', created_at: new Date().toISOString(), unsub_token: crypto.randomUUID() },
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
  const now = () => new Date().toISOString();
  const mockPremium = (u) => {
    const subEnd = u.sub ? Date.parse(u.sub.current_period_end) : 0;
    const promoEnd = u.promo === 'forever' ? Infinity : u.promo || 0;
    const end = Math.max(subEnd, promoEnd);
    const active = end > Date.now();
    return {
      active, forever: end === Infinity, until: active && end !== Infinity ? new Date(end).toISOString() : null,
      source: !active ? null : promoEnd >= subEnd ? 'promo' : 'subscription',
      subscription: u.sub || null, packs: { nl: 'dev', en: 'dev' },
    };
  };
  const iso = (ms) => new Date(ms).toISOString();
  const prof = (id) => db.users.find((x) => x.id === id)?.profile || { username: '—' };
  const weekOf = () => { const d = new Date(); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); return d.toISOString().slice(0, 10); };
  const areFriends = (a, b) => db.social.friends.some((f) => f.status === 'accepted' && ((f.a === a && f.b === b) || (f.a === b && f.b === a)));
  const winner = (d) => (d.status !== 'done' ? null : d.cs > d.os || (d.cs === d.os && d.cm < d.om) ? d.ch : d.os > d.cs || (d.cs === d.os && d.om < d.cm) ? d.op : null);
  // Тестовые связи для нового пользователя: два друга (один в сети), входящая заявка и вызов на дуэль
  function social(u) {
    db.social ||= { friends: [], duels: [], races: [], seeded: [] };
    const S = db.social;
    if (S.seeded.includes(u.id) || !db.users.some((x) => x.id === 'seed-3')) return;
    S.seeded.push(u.id);
    const t = now();
    S.friends.push({ a: 'seed-1', b: u.id, status: 'accepted', created: t, updated: t }, { a: u.id, b: 'seed-2', status: 'accepted', created: t, updated: t },
      { a: 'seed-3', b: u.id, status: 'pending', created: t, updated: t });
    prof('seed-1').last_seen = t;
    prof('seed-2').last_seen = iso(Date.now() - 2 * 3600e3);
    S.duels.push({ id: crypto.randomUUID(), ch: 'seed-1', op: u.id, lang: 'nl', level: 'A1', seed: 4242, cs: 7, cm: 61000, os: null, om: null, status: 'pending', created: Date.now(), expires: Date.now() + 40 * 3600e3, finished: null });
    save();
  }
  // Тестовые друзья отвечают сами: принимают заявки и играют дуэли
  function botsAct(u) {
    const S = db.social; let changed = false;
    for (const f of S.friends) if (f.bot && f.bot < Date.now() && f.status === 'pending') { f.status = 'accepted'; f.updated = now(); f.bot = 0; changed = true; }
    for (const d of S.duels) {
      if (d.bot && d.bot < Date.now() && d.status === 'pending' && d.ch === u.id) {
        Object.assign(d, { os: Math.floor(Math.random() * 5) + 5, om: 30000 + Math.floor(Math.random() * 60000), status: 'done', finished: Date.now(), bot: 0 });
        changed = true;
      }
    }
    if (prof('seed-1').last_seen) prof('seed-1').last_seen = now();
    if (changed) save();
  }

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
      if (u.banned_until && u.banned_until > new Date().toISOString()) throw err('User is banned');
      localStorage.setItem(SESSION, u.id);
      fire('SIGNED_IN');
    },
    async signOut() { localStorage.removeItem(SESSION); localStorage.removeItem(`${SESSION}:aal`); fire('SIGNED_OUT'); },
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
        .map((u) => ({ id: u.id, username: u.profile.username, avatar: u.profile.avatar || null, level: u.profile.level, streak: u.profile.streak, total: u.profile.xp, xp: period === 'week' ? u.week || 0 : u.profile.xp }))
        .filter((r) => r.xp > 0)
        .sort((a, b) => b.xp - a.xp)
        .map((r, i) => ({ ...r, rank: i + 1, me: r.id === me?.id }));
      return delay({ rows: rows.slice(0, 50).filter((r) => !me?.blocks?.includes(r.id)).map(({ id, ...r }) => r), me: rows.find((r) => r.me) || null });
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
      const prof = (id) => db.users.find((u) => u.id === id)?.profile;
      const rows = list.map((r, i) => ({ rank: i + 1, username: prof(r.id)?.username || '—', avatar: prof(r.id)?.avatar || null, score: r.score, total: r.total, ms: r.ms, me: r.id === me?.id }));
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

    /* ----- Аватарки (файлы хранятся в localStorage как data URL) ----- */
    async uploadAvatar(blob) {
      const u = need();
      const path = `${u.id}/${Date.now()}.jpg`;
      const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
      const files = Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(MOCK_FILES) || '{}')).filter(([k]) => !k.startsWith(`${u.id}/`)));
      files[path] = dataUrl;
      localStorage.setItem(MOCK_FILES, JSON.stringify(files));
      u.profile.avatar = `u:${path}`;
      save();
      return delay(u.profile.avatar);
    },
    async setAvatar(value) { const u = need(); u.profile.avatar = value; save(); return delay(value); },
    async publicProfile(name) {
      const u = db.users.find((x) => x.profile.username.toLowerCase() === String(name).toLowerCase());
      if (!u) return delay(null);
      const p = u.profile;
      return delay({
        username: p.username, avatar: p.avatar || null, level: p.level, xp: p.xp, streak: p.streak, joined: p.created_at.slice(0, 10),
        rank: p.xp > 0 ? db.users.filter((x) => x.profile.xp > p.xp).length + 1 : null,
        words: Object.keys(p.progress?.known || {}).length, achievements: Object.keys(p.progress?.achievements || {}),
        ...(() => {
          const me = current();
          if (!me) return { relation: null, blocked: false, online: null, last_seen: null };
          if (me.id === u.id) return { relation: 'self', online: null, last_seen: null };
          const rel = (db.social?.friends || []).find((f) => (f.a === me.id && f.b === u.id) || (f.a === u.id && f.b === me.id));
          const friends = rel?.status === 'accepted';
          const seen = friends && p.show_online !== false ? p.last_seen || null : null;
          return {
            blocked: !!me.blocks?.includes(u.id),
            relation: friends ? 'friends' : rel?.a === me.id ? 'sent' : rel?.status === 'pending' ? 'incoming' : null,
            online: friends ? !!seen && Date.now() - Date.parse(seen) < 180e3 : null, last_seen: seen,
          };
        })(),
      });
    },

    /* ----- Жалобы и блокировка ----- */
    async blockUser(name) {
      const u = need(); social(u); const t = byName(name);
      u.blocks = [...new Set([...(u.blocks || []), t.id])];
      const both = (a, b) => [a, b].includes(u.id) && [a, b].includes(t.id);
      const S = db.social;
      S.friends = S.friends.filter((f) => !both(f.a, f.b));
      S.duels.forEach((d) => { if (d.status === 'pending' && both(d.ch, d.op)) d.status = 'cancelled'; });
      S.races = S.races.filter((r) => !both(r.creator, r.rival));
      save(); return delay();
    },
    async unblockUser(name) { const u = need(); const t = byName(name); u.blocks = (u.blocks || []).filter((x) => x !== t.id); save(); return delay(); },
    async blockedList() { const u = need(); return delay((u.blocks || []).map((id) => ({ username: db.users.find((x) => x.id === id)?.profile.username })).filter((x) => x.username)); },
    async reportUser(name, reason, details) {
      const u = need(); const t = byName(name);
      db.reports = [...(db.reports || []), { id: Date.now(), at: new Date().toISOString(), reason, details, target: t.id, target_name: t.profile.username, target_avatar: t.profile.avatar || null, now_name: t.profile.username, reporter: u.profile.username }];
      save(); return delay();
    },
    async adminReports() { adminGuard(); return delay(db.reports || []); },
    async adminReportClose(id) {
      const me = adminGuard(); const r = (db.reports || []).find((x) => x.id === id);
      if (!r) throw err('not_found');
      db.reports = db.reports.filter((x) => x.id !== id);
      logAction(me, 'report_close', { profile: { username: r.target_name } }); return delay();
    },

    /* ----- Друзья и вызовы (у тестовых пользователей есть друзья, заявка и дуэль; боты отвечают сами) ----- */
    async touchPresence() {
      const u = need(); social(u); u.profile.last_seen = new Date().toISOString(); save();
      const S = db.social;
      return delay({
        requests: S.friends.filter((f) => f.b === u.id && f.status === 'pending').length,
        duels: S.duels.filter((d) => d.op === u.id && d.status === 'pending' && d.expires > Date.now()).length,
        races: S.races.filter((r) => r.rival === u.id && r.status === 'pending' && r.week === weekOf()).length,
      });
    },
    async friendsList() {
      const u = need(); social(u); botsAct(u);
      const S = db.social;
      const mine = S.friends.filter((f) => f.a === u.id || f.b === u.id).map((f) => ({ ...f, other: f.a === u.id ? f.b : f.a, mine: f.a === u.id }));
      const card = (f) => { const p = prof(f.other); return { id: f.other, username: p.username, avatar: p.avatar || null, level: p.level, xp: p.xp, at: f.created }; };
      const friends = mine.filter((f) => f.status === 'accepted').map((f) => {
        const p = prof(f.other);
        const seen = p.show_online === false ? null : p.last_seen || null;
        const pair = S.duels.filter((d) => d.status === 'done' && [d.ch, d.op].includes(u.id) && [d.ch, d.op].includes(f.other));
        return {
          ...card(f), streak: p.streak, since: f.updated, last_seen: seen, online: !!seen && Date.now() - Date.parse(seen) < 180e3,
          week_xp: db.users.find((x) => x.id === f.other)?.week || 0,
          wins: pair.filter((d) => winner(d) === u.id).length, losses: pair.filter((d) => winner(d) === f.other).length,
        };
      }).sort((a, b) => b.online - a.online || String(b.last_seen).localeCompare(String(a.last_seen)));
      return delay({
        friends,
        incoming: mine.filter((f) => f.status === 'pending' && !f.mine).map(card),
        outgoing: mine.filter((f) => f.mine && f.status !== 'accepted').map(card),
      });
    },
    async friendSuggestions() {
      const u = need(); social(u);
      const taken = new Set([...(u.blocks || []), ...db.social.friends.filter((f) => f.a === u.id || f.b === u.id).flatMap((f) => [f.a, f.b])]);
      return delay(db.users.filter((x) => x.id !== u.id && !taken.has(x.id) && x.profile.xp > 0).slice(0, 8)
        .map((x) => ({ id: x.id, username: x.profile.username, avatar: x.profile.avatar || null, level: x.profile.level, xp: x.profile.xp })));
    },
    async friendRequest(name) {
      const u = need(); social(u);
      const t = db.users.find((x) => x.profile.username.toLowerCase() === String(name).trim().toLowerCase());
      if (!t) throw err('user_not_found');
      if (t.id === u.id) throw err('cannot_friend_self');
      if (u.blocks?.includes(t.id)) throw err('blocked_by_you');
      const S = db.social;
      const rel = S.friends.find((f) => (f.a === u.id && f.b === t.id) || (f.a === t.id && f.b === u.id));
      if (rel?.status === 'accepted') return delay({ status: 'friends' });
      if (rel && rel.a === t.id) { rel.status = 'accepted'; rel.updated = now(); save(); return delay({ status: 'friends' }); }
      if (!rel) S.friends.push({ a: u.id, b: t.id, status: 'pending', created: now(), updated: now(), bot: t.id.startsWith('seed-') ? Date.now() + 8000 : 0 });
      save();
      return delay({ status: 'sent' });
    },
    async friendRespond(id, accept) {
      const u = need();
      const rel = db.social.friends.find((f) => f.a === id && f.b === u.id && f.status === 'pending');
      if (!rel) throw err('not_found');
      rel.status = accept ? 'accepted' : 'declined'; rel.updated = now(); save();
      return delay({ status: accept ? 'friends' : 'declined' });
    },
    async friendRemove(id) {
      const u = need(); const S = db.social;
      S.friends = S.friends.filter((f) => !((f.a === u.id && f.b === id) || (f.a === id && f.b === u.id && f.status === 'accepted')));
      S.duels.forEach((d) => { if (d.status === 'pending' && [d.ch, d.op].includes(u.id) && [d.ch, d.op].includes(id)) d.status = 'cancelled'; });
      S.races = S.races.filter((r) => !(r.status === 'pending' && [r.creator, r.rival].includes(u.id) && [r.creator, r.rival].includes(id)));
      save(); return delay();
    },
    async duelsList() {
      const u = need(); social(u); botsAct(u);
      const rows = db.social.duels.filter((d) => d.ch === u.id || d.op === u.id).map((d) => {
        const other = d.ch === u.id ? d.op : d.ch; const p = prof(other);
        const state = d.status === 'pending' && d.expires <= Date.now() ? 'expired' : d.status;
        return { d, other, p, state, isCh: d.ch === u.id };
      });
      const base = (r) => ({ id: r.d.id, username: r.p.username, avatar: r.p.avatar || null, friend: r.other, lang: r.d.lang, level: r.d.level });
      return delay({
        incoming: rows.filter((r) => r.state === 'pending' && !r.isCh).map((r) => ({ ...base(r), seed: r.d.seed, created_at: iso(r.d.created), expires_at: iso(r.d.expires) })),
        outgoing: rows.filter((r) => r.state === 'pending' && r.isCh).map((r) => ({ ...base(r), my_score: r.d.cs, my_ms: r.d.cm, created_at: iso(r.d.created), expires_at: iso(r.d.expires) })),
        history: rows.filter((r) => r.state !== 'pending').sort((a, b) => (b.d.finished || b.d.expires) - (a.d.finished || a.d.expires)).slice(0, 30).map((r) => ({
          ...base(r), state: r.state, challenger: r.isCh,
          my_score: r.isCh ? r.d.cs : r.d.os, my_ms: r.isCh ? r.d.cm : r.d.om,
          their_score: r.state === 'done' ? (r.isCh ? r.d.os : r.d.cs) : null, their_ms: r.state === 'done' ? (r.isCh ? r.d.om : r.d.cm) : null,
          result: r.state !== 'done' ? null : winner(r.d) === u.id ? 'win' : winner(r.d) ? 'loss' : 'draw',
          at: iso(r.d.finished || r.d.expires),
        })),
      });
    },
    async duelCreate({ friend, lang, level, seed, score, ms }) {
      const u = need();
      if (!areFriends(u.id, friend)) throw err('not_friends');
      const open = db.social.duels.filter((d) => d.ch === u.id && d.op === friend && d.status === 'pending' && d.expires > Date.now());
      if (open.length >= 3) throw err('duel_limit');
      const d = { id: crypto.randomUUID(), ch: u.id, op: friend, lang, level, seed, cs: score, cm: ms, os: null, om: null, status: 'pending', created: Date.now(), expires: Date.now() + 48 * 3600e3, finished: null, bot: friend.startsWith('seed-') ? Date.now() + 15000 : 0 };
      db.social.duels.push(d); save();
      return delay(d.id);
    },
    async duelPlay(id, score, ms) {
      const u = need();
      const d = db.social.duels.find((x) => x.id === id && x.op === u.id);
      if (!d) throw err('not_found');
      if (d.status !== 'pending') throw err('duel_closed');
      if (d.expires <= Date.now()) throw err('duel_expired');
      Object.assign(d, { os: score, om: ms, status: 'done', finished: Date.now() }); save();
      const w = winner(d);
      return delay({ their_score: d.cs, their_ms: d.cm, my_score: score, my_ms: ms, result: w === u.id ? 'win' : w ? 'loss' : 'draw' });
    },
    async duelClose(id) {
      const u = need();
      const d = db.social.duels.find((x) => x.id === id && x.status === 'pending' && [x.ch, x.op].includes(u.id));
      if (!d) throw err('not_found');
      d.status = d.op === u.id ? 'declined' : 'cancelled'; d.finished = Date.now(); save();
      return delay();
    },
    async racesList() {
      const u = need(); social(u); botsAct(u);
      const wk = weekOf();
      const xpOf = (id) => (id === u.id ? Object.entries(db.xp).filter(([k]) => k.startsWith(`${u.id}:`) && k.slice(-10) >= wk).reduce((n, [, v]) => n + v, 0) : db.users.find((x) => x.id === id)?.week || 0);
      const rows = db.social.races.filter((r) => [r.creator, r.rival].includes(u.id) && r.status !== 'declined').map((r) => {
        const other = r.creator === u.id ? r.rival : r.creator; const p = prof(other);
        return { id: r.id, username: p.username, avatar: p.avatar || null, friend: other, status: r.status, creator: r.creator === u.id, week: r.week, my_xp: xpOf(u.id), their_xp: xpOf(other) };
      });
      return delay({ week: wk, current: rows.filter((r) => r.week === wk), past: rows.filter((r) => r.week < wk).map((r) => ({ ...r, result: r.my_xp > r.their_xp ? 'win' : r.my_xp < r.their_xp ? 'loss' : 'draw' })) });
    },
    async raceCreate(friend) {
      const u = need();
      if (!areFriends(u.id, friend)) throw err('not_friends');
      const wk = weekOf();
      if (db.social.races.some((r) => r.week === wk && [r.creator, r.rival].includes(u.id) && [r.creator, r.rival].includes(friend))) throw err('race_exists');
      const r = { id: crypto.randomUUID(), creator: u.id, rival: friend, week: wk, status: friend.startsWith('seed-') ? 'active' : 'pending', created: Date.now() };
      db.social.races.push(r); save();
      return delay(r.id);
    },
    async raceRespond(id, accept) {
      const u = need();
      const r = db.social.races.find((x) => x.id === id && x.rival === u.id && x.status === 'pending');
      if (!r) throw err('not_found');
      r.status = accept ? 'active' : 'declined'; save();
      return delay();
    },

    /* ----- Подписка NeoDeo Plus (для проверки: оплата проходит сразу, промокоды создаёт админ) ----- */
    async premiumStatus() { return delay(mockPremium(need())); },
    async premiumPack(lang) {
      const u = need();
      if (!mockPremium(u).active) throw err('premium_required');
      // Платная часть доступна только локальному серверу разработки; в сборку она не попадает
      if (!import.meta.env.DEV) return null;
      const mod = lang === 'en' ? await import('virtual:neodeo-pack/en') : await import('virtual:neodeo-pack/nl');
      return delay({ version: 'dev', data: mod.pack });
    },
    async redeemPromo(code) {
      const u = need();
      const t = Date.now();
      u.promoTries = (u.promoTries || []).filter((x) => x > t - 3600e3);
      if (u.promoTries.length >= 10) throw err('too_many_attempts');
      u.promoTries.push(t); save();
      const norm = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const c = (db.promos || []).find((x) => x.code === norm && x.active);
      if (!c) throw err('promo_invalid');
      if (c.users.includes(u.profile.username)) throw err('promo_already_used');
      if (c.uses >= c.max_uses) throw err('promo_exhausted');
      c.uses += 1; c.users.push(u.profile.username);
      u.promo = c.days ? Math.max(u.promo || 0, t + c.days * 864e5) : 'forever';
      save();
      return delay(mockPremium(u));
    },
    async payment(action, plan) {
      const u = need();
      if (action === 'checkout') {
        if (!['month', 'year'].includes(plan)) throw err('bad_plan');
        u.sub = { status: 'active', interval: plan, cancel_at_period_end: false, current_period_end: new Date(Date.now() + (plan === 'year' ? 365 : 30) * 864e5).toISOString() };
        save();
        return delay(`${location.origin}${location.pathname}#/premium?paid=1`);
      }
      if (!u.sub) throw err('no_customer');
      u.sub.cancel_at_period_end = !u.sub.cancel_at_period_end; save();
      return delay(`${location.origin}${location.pathname}#/premium`);
    },
    async adminPromoList() { adminGuard(); return delay([...(db.promos || [])]); },
    async adminPromoCreate(note, days, uses) {
      const me = adminGuard();
      const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const code = 'NEO' + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => abc[b % 32]).join('');
      const p = { id: Date.now(), code, note: String(note || '').slice(0, 60), days: days || null, max_uses: uses, uses: 0, active: true, created_at: now(), users: [] };
      db.promos = [p, ...(db.promos || [])];
      logAction(me, 'promo_create', { profile: { username: p.note } }, `${days ? `${days} дн.` : 'навсегда'}, до ${uses} чел.`); // i18n-ignore (админ-панель не переводится)
      return delay({ id: p.id, code });
    },
    async adminPromoDisable(id) {
      const me = adminGuard();
      const p = (db.promos || []).find((x) => x.id === id);
      if (p?.active) { p.active = false; logAction(me, 'promo_disable', { profile: { username: p.note } }, 'промокод отключён'); } // i18n-ignore
      return delay();
    },

    /* ----- Админ-панель (для проверки: админ — аккаунт с почтой admin@…, код 2FA 123456) ----- */
    async adminStatus() {
      const u = need();
      return delay({ admin: u.email.startsWith('admin@'), aal: localStorage.getItem(`${SESSION}:aal`) === u.id ? 'aal2' : 'aal1' });
    },
    async mfaState() {
      const u = need();
      return delay({ factor: u.mfa ? { id: 'mock-factor' } : null, level: localStorage.getItem(`${SESSION}:aal`) === u.id ? 'aal2' : 'aal1' });
    },
    async mfaEnroll() {
      const qr = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><path d="M1 1h3v3H1zM6 1h3v3H6zM1 6h3v3H1zM6 6h1v1H6zM8 8h1v1H8z"/></svg>');
      return delay({ factorId: 'mock-factor', qr, secret: 'MOCKSECRET234567' });
    },
    async mfaVerify(_factorId, code) {
      const u = need();
      if (code !== '123456') throw err('Invalid TOTP code entered');
      u.mfa = true; save();
      localStorage.setItem(`${SESSION}:aal`, u.id);
      return delay();
    },
    async adminStats() {
      adminGuard();
      const t = today();
      return delay({
        users: db.users.length, new_week: db.users.length, active_today: db.users.filter((u) => u.profile.last_day === t).length,
        active_week: db.users.filter((u) => u.profile.last_day >= addDays(t, -6)).length, total_xp: db.users.reduce((n, u) => n + u.profile.xp, 0),
        photos: db.users.filter((u) => u.profile.avatar?.startsWith('u:')).length, reminders: db.users.filter((u) => u.profile.email_reminders).length,
        banned: db.users.filter((u) => u.banned_until && u.banned_until > new Date().toISOString()).length,
      });
    },
    async adminUsers(q = '', limit = 50, offset = 0) {
      adminGuard();
      const n = q.trim().toLowerCase();
      const found = db.users.filter((u) => !n || u.profile.username.toLowerCase().includes(n) || u.email.includes(n));
      const rows = found.slice(offset, offset + limit).map((u) => ({
        id: u.id, username: u.profile.username, email: u.email, created_at: u.profile.created_at, last_sign_in_at: u.profile.created_at,
        confirmed: true, banned_until: u.banned_until && u.banned_until > new Date().toISOString() ? u.banned_until : null,
        level: u.profile.level, xp: u.profile.xp, streak: u.profile.streak, last_day: u.profile.last_day, avatar: u.profile.avatar || null,
        plan: 'free', is_admin: u.email.startsWith('admin@'),
      }));
      return delay({ total: found.length, rows });
    },
    async adminLog() { adminGuard(); return delay(db.log || []); },
    async adminBan(id, hours) {
      const me = adminGuard(); const u = adminTarget(id, me);
      u.banned_until = hours ? new Date(Date.now() + hours * 3600e3).toISOString() : null;
      logAction(me, hours ? 'ban' : 'unban', u, hours ? `${hours} ч` : null); // i18n-ignore
      return delay(u.banned_until);
    },
    async adminClearAvatar(id) {
      const me = adminGuard(); const u = adminTarget(id, me);
      u.profile.avatar = null; logAction(me, 'clear_avatar', u); return delay();
    },
    async adminDelete(id) {
      const me = adminGuard(); const u = adminTarget(id, me);
      db.users = db.users.filter((x) => x.id !== u.id); logAction(me, 'delete', u); return delay();
    },
  };

  function byName(name) {
    const u = db.users.find((x) => x.profile.username.toLowerCase() === String(name).trim().toLowerCase());
    if (!u) throw err('user_not_found');
    if (u.id === current()?.id) throw err('cannot_target_self');
    return u;
  }
  function adminGuard() {
    const u = need();
    if (!u.email.startsWith('admin@') || localStorage.getItem(`${SESSION}:aal`) !== u.id) throw err('forbidden');
    return u;
  }
  function adminTarget(id, me) {
    if (id === me.id) throw err('cannot_target_self');
    const u = db.users.find((x) => x.id === id);
    if (!u) throw err('not_found');
    if (u.email.startsWith('admin@')) throw err('cannot_target_admin');
    return u;
  }
  function logAction(me, action, u, detail = null) {
    db.log = [{ at: new Date().toISOString(), action, target_name: u.profile.username, detail, admin: me.profile.username }, ...(db.log || [])].slice(0, 100);
    save();
  }
}

function offBackend() {
  const off = () => { throw new Error('Сервер не подключён'); }; // i18n-ignore (внутренняя ошибка)
  return {
    mode: 'off',
    init: async () => ({ recovery: false, error: null }),
    onAuth: () => () => {},
    getUser: async () => null,
    usernameAvailable: off, signUp: off, signIn: off, signOut: async () => {}, resendConfirmation: off,
    resetPassword: off, updatePassword: off, updateEmail: off, loadProfile: async () => null, saveProfile: async () => {},
    grantXp: off, leaderboard: off, submitChallenge: off, challengeBoard: off, deleteAccount: off, unsubscribe: off,
    blockUser: off, unblockUser: off, blockedList: async () => [], reportUser: off, adminReports: off, adminReportClose: off,
    uploadAvatar: off, setAvatar: off, publicProfile: off, adminStatus: async () => ({ admin: false, aal: 'aal1' }), mfaState: off,
    mfaEnroll: off, mfaVerify: off, adminStats: off, adminUsers: off, adminLog: off, adminBan: off, adminClearAvatar: off, adminDelete: off,
    touchPresence: async () => null, friendsList: off, friendSuggestions: off, friendRequest: off, friendRespond: off, friendRemove: off,
    duelsList: off, duelCreate: off, duelPlay: off, duelClose: off, racesList: off, raceCreate: off, raceRespond: off,
    premiumStatus: async () => ({ active: false }), premiumPack: off, redeemPromo: off, payment: off,
    adminPromoList: off, adminPromoCreate: off, adminPromoDisable: off,
  };
}

export const backend = MODE === 'supabase' ? supabaseBackend() : MODE === 'mock' ? mockBackend() : offBackend();
export const accountsEnabled = MODE !== 'off';
