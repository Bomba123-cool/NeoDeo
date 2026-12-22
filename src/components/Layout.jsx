// Каркас приложения: боковое меню, верхняя и нижняя панели, плавные переходы
import { useEffect, useState } from 'react';
import { Avatar } from './Avatar.jsx';
import { NavLink, Link, useLocation, useMatches, useOutlet, useNavigate } from 'react-router';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  House, BookOpen, Repeat2, Puzzle, BookText, Music, Target, Trophy, Settings, Flame, Sparkles, CircleUser, ChevronDown, Check, Hourglass, Swords, Crown,
} from 'lucide-react';
import { useStore, currentStreak, dueIds, on, laterCount, getState } from '../lib/store.js';
import { celebrate } from '../lib/celebrate.js';
import { playerLevel } from '../lib/levels.js';
import { rewardsWaiting, useEnsureQuests } from '../lib/quests.js';
import { Celebration } from './Celebration.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useToasts, dismiss } from '../lib/toast.js';
import { configureSpeech } from '../lib/speech.js';
import { COURSES, COURSE, LANG } from '../data/course.js';
import { switchLanguage } from '../lib/store.js';
import { cx } from '../lib/utils.js';
import { startPresence, stopPresence, useSocialCounts, socialTotal } from '../lib/social.js';
import { NewBadge, markSeen } from './NewBadge.jsx';
import { usePremium } from '../lib/premium.js';
import { UiLangMenu, UiLangOptions } from './UiLang.jsx';
import { t, UI_LANG } from '../i18n/index.js';
import { IS_APP } from '../lib/app.js';
import { setBarsTheme } from '../lib/native.js';

// Открыл раздел — метка «Новое» пропадает
const SEEN_BY_PATH = { '/friends': 'friends', '/unfinished': 'unfinished', '/profile': 'levels', ...(IS_APP ? {} : { '/premium': 'plus' }) };

const NAV = [
  { to: '/', label: t('Главная'), icon: House, end: true, badge: 'rewards' },
  { to: '/learn', label: t('Курс'), icon: BookOpen },
  { to: '/review', label: t('Повторение'), icon: Repeat2, badge: 'due' },
  { to: '/unfinished', label: t('Незаконченное'), icon: Hourglass, badge: 'later', isNew: 'unfinished' },
  { to: '/grammar', label: t('Грамматика'), icon: Puzzle },
  ...(IS_APP ? [] : [{ to: '/texts', label: t('Тексты'), icon: BookText }]),
  ...(COURSE.music && !IS_APP ? [{ to: '/music', label: t('Музыка'), icon: Music }] : []),
  { to: '/friends', label: t('Вызов друзьям'), short: t('Друзья'), icon: Swords, badge: 'social', isNew: 'friends' },
  { to: '/challenge', label: t('Вызов дня'), icon: Target },
  { to: '/leaders', label: t('Рейтинг'), icon: Trophy },
  ...(IS_APP ? [] : [{ to: '/premium', label: 'NeoDeo Plus', icon: Crown, badge: 'plus', isNew: 'plus' }]),
];
const TABS = [NAV[0], NAV[1], NAV[2], NAV.find((n) => n.to === '/friends'), { to: '/profile', label: t('Профиль'), icon: CircleUser }];

// Переключатель изучаемого языка
// Курс; в верхней панели телефона (withUi) — и язык сайта в том же меню, чтобы панель поместилась
function LangSwitch({ compact, withUi }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!e.target.closest('.lang-switch')) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className={cx('lang-switch', compact && 'compact')}>
      <button type="button" className="lang-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} title={withUi ? `${t('Изучаемый язык')} · ${t('Язык сайта')}` : t('Изучаемый язык')}>
        <span className="lang-flag" aria-hidden="true">{COURSE.flag}</span>
        {!compact && <span>{COURSE.name}</span>}
        {withUi ? <span className="lang-code">{UI_LANG.short}</span> : <ChevronDown size={15} />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="lang-menu" role="menu" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
            {withUi && Object.keys(COURSES).length > 1 && <span className="lang-menu-title muted small">{t('Изучаемый язык')}</span>}
            {(!withUi || Object.keys(COURSES).length > 1) && Object.values(COURSES).map((c) => (
              <button key={c.id} type="button" role="menuitemradio" aria-checked={c.id === LANG} className={cx('lang-opt', c.id === LANG && 'on')} onClick={() => { setOpen(false); switchLanguage(c.id); }}>
                <span className="lang-flag" aria-hidden="true">{c.flag}</span>{c.name}
                {c.id === LANG && <Check size={15} />}
              </button>
            ))}
            {withUi && <UiLangOptions onPick={() => setOpen(false)} />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const PAGE = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.2, 0.7, 0.2, 1] } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.16, ease: 'easeIn' } },
};

/* ---------- Применение настроек оформления ---------- */
function useApplySettings() {
  const s = useStore((st) => st.settings);
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const fn = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    const theme = s.theme === 'system' ? (systemDark ? 'dark' : 'light') : s.theme;
    root.dataset.theme = theme;
    root.dataset.accent = s.accent;
    root.dataset.font = s.font;
    root.dataset.radius = s.radius;
    root.dataset.density = s.density;
    root.dataset.motion = s.motion;
    root.style.setProperty('--scale', String(Math.min(1.3, Math.max(0.85, +s.textScale || 1))));
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', theme === 'dark' ? '#0f1013' : '#f6f5f2'));
    setBarsTheme(theme);
    configureSpeech({ rate: s.rate, voice: s.voice });
  }, [s, systemDark]);
  return s;
}

/* ---------- Уведомления ---------- */
function Toasts() {
  const items = useToasts();
  return (
    <div className="toasts" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.button
            type="button" key={t.id} className={cx('toast', `toast-${t.kind}`)} onClick={() => dismiss(t.id)}
            initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.22 }} layout
          >
            {t.icon && <span className="toast-icon">{t.icon}</span>}
            <span>{t.text}</span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

// Всплывающий «+N XP», праздничные окна достижений и нового уровня
function GlobalEvents() {
  const [floats, setFloats] = useState([]);
  useEffect(() => {
    const offXp = on('xp', (n) => {
      const id = Math.random();
      setFloats((f) => [...f, { id, n }]);
      setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1300);
      const xp = getState().xp;
      const now = playerLevel(xp).level;
      if (now > playerLevel(xp - n).level) celebrate({ type: 'level', id: now });
    });
    const offAch = on('achievement', (id) => celebrate({ type: 'ach', id }));
    return () => { offXp(); offAch(); };
  }, []);
  return (
    <div className="xp-floats" aria-hidden="true">
      <AnimatePresence>
        {floats.map((f) => (
          <motion.div key={f.id} className="xp-float" initial={{ opacity: 0, y: 10, scale: 0.9 }} animate={{ opacity: 1, y: -24, scale: 1 }} exit={{ opacity: 0, y: -48 }} transition={{ duration: 0.5 }}>
            +{f.n} XP
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Корневой каркас ---------- */
export function Root() {
  const s = useApplySettings();
  const matches = useMatches();
  const outlet = useOutlet();
  // Когда скачались уроки NeoDeo Plus, страницы монтируются заново и показывают их
  const tick = usePremium().tick;
  const layoutKey = `${matches[1]?.id || 'root'}:${tick}`;
  const reduced = s.motion === 'reduced' ? 'always' : s.motion === 'full' ? 'never' : 'user';
  return (
    <MotionConfig reducedMotion={reduced}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={layoutKey} className="layout-fade" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.25 } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
          {outlet}
        </motion.div>
      </AnimatePresence>
      <Toasts />
      <GlobalEvents />
      <Celebration />
    </MotionConfig>
  );
}

function AnimatedOutlet() {
  const location = useLocation();
  const outlet = useOutlet();
  return (
    <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo({ top: 0, behavior: 'instant' })}>
      <motion.div key={location.pathname} className="page" {...PAGE}>
        {outlet}
      </motion.div>
    </AnimatePresence>
  );
}

function Logo() {
  return (
    <Link to="/" className="logo" aria-label={t('NeoDeo — на главную')}>
      <span className="logo-mark">N</span>
      <span className="logo-text">Neo<b>Deo</b></span>
    </Link>
  );
}

export { Avatar };

function Stats() {
  const streak = useStore(currentStreak);
  const xp = useStore((s) => s.xp);
  return (
    <div className="mini-stats">
      <span className={cx('chip chip-streak', streak > 0 && 'lit')} title={t('Дней подряд')}><Flame size={15} />{streak}</span>
      <span className="chip chip-xp" title={t('Опыт')}><Sparkles size={15} />{xp}</span>
    </div>
  );
}

export function MainLayout() {
  const due = useStore((s) => dueIds(s).length);
  const unfinished = useStore(laterCount);
  const { user, profile } = useAuth();
  const name = profile?.username || null;
  const social = socialTotal(useSocialCounts());
  const myXp = useStore((s) => s.xp);
  const rewards = useStore(rewardsWaiting);
  const plus = !!usePremium().info?.active;
  useEnsureQuests();
  const { pathname } = useLocation();
  useEffect(() => { const id = SEEN_BY_PATH[pathname]; if (id) markSeen(id); }, [pathname]);
  // Пока человек вошёл в аккаунт, сообщаем серверу «я в сети»
  useEffect(() => {
    if (!user) return undefined;
    startPresence();
    return () => stopPresence();
  }, [user]);
  return (
    <div className="app">
      <aside className="sidebar">
        <Logo />
        <div className="lang-row"><LangSwitch /><UiLangMenu compact /></div>
        <nav className="side-nav" aria-label={t('Основное меню')}>
          {NAV.map(({ to, label, icon: Icon, end, badge, isNew }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('side-link', isActive && 'active')}>
              <Icon size={19} strokeWidth={2} />
              <span>{label}</span>
              {isNew && <NewBadge id={isNew} />}
              {badge === 'due' && due > 0 && <span className="badge">{due > 99 ? '99+' : due}</span>}
              {badge === 'later' && unfinished > 0 && <span className="badge badge-soft">{unfinished}</span>}
              {badge === 'social' && social > 0 && <span className="badge badge-hot">{social}</span>}
              {badge === 'rewards' && rewards > 0 && <span className="badge badge-gift" title={t('Награды ждут на главной')}>🎁 {rewards}</span>}
              {badge === 'plus' && plus && <span className="badge badge-soft">✓</span>}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <Stats />
          <NavLink to="/profile" className={({ isActive }) => cx('side-user', isActive && 'active')}>
            {user && name ? <Avatar name={name} avatar={profile?.avatar} xp={myXp} /> : <span className="avatar avatar-guest"><CircleUser size={18} /></span>}
            <span className="side-user-name">{user && name ? name : t('Гость')}<small>{user ? t('Профиль') : t('Войти или создать аккаунт')}</small></span>
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => cx('side-link', isActive && 'active')}>
            <Settings size={19} /><span>{t('Настройки')}</span>
          </NavLink>
        </div>
      </aside>

      <header className="topbar">
        <Logo />
        <LangSwitch compact withUi />
        <Stats />
        <Link to="/settings" className="icon-btn icon-btn-sm" aria-label={t('Настройки')}><Settings size={18} /></Link>
      </header>

      <main className="main" id="main">
        <AnimatedOutlet />
      </main>

      <nav className="tabbar" aria-label={t('Нижнее меню')}>
        {TABS.map(({ to, label, short, icon: Icon, end, badge, isNew }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('tab', isActive && 'active')}>
            <span className="tab-icon">
              <Icon size={22} strokeWidth={2} />
              {badge === 'due' && due > 0 && <span className="badge badge-dot">{due > 99 ? '99+' : due}</span>}
              {badge === 'social' && social > 0 && <span className="badge badge-dot badge-hot">{social}</span>}
              {badge === 'rewards' && rewards > 0 && <span className="badge badge-dot badge-gift">{rewards}</span>}
              {isNew && !(badge === 'social' && social > 0) && <NewBadge id={isNew} dot />}
            </span>
            <span className="tab-label">{to === '/profile' && !user ? t('Войти') : short || label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

// Режим концентрации: упражнения без меню
export function FocusLayout() {
  return (
    <div className="focus">
      <AnimatedOutlet />
    </div>
  );
}

export function BareLayout() {
  return <div className="bare"><AnimatedOutlet /></div>;
}

// Перенаправление на онбординг при первом визите
export function useOnboardingGate() {
  const onboarded = useStore((s) => s.onboarded);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    if (!onboarded && pathname === '/') navigate('/welcome', { replace: true });
  }, [onboarded, pathname, navigate]);
}
