// Каркас приложения: боковое меню, верхняя и нижняя панели, плавные переходы
import { useEffect, useState } from 'react';
import { Avatar } from './Avatar.jsx';
import { NavLink, Link, useLocation, useMatches, useOutlet, useNavigate } from 'react-router';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  House, BookOpen, Repeat2, Puzzle, BookText, Music, Target, Trophy, Settings, Flame, Sparkles, CircleUser, ChevronDown, Check, Hourglass,
} from 'lucide-react';
import { useStore, currentStreak, dueIds, on, laterCount } from '../lib/store.js';
import { useAuth } from '../lib/auth.jsx';
import { useToasts, toast, dismiss } from '../lib/toast.js';
import { configureSpeech } from '../lib/speech.js';
import { ACHIEVEMENTS } from '../data/index.js';
import { COURSES, COURSE, LANG } from '../data/course.js';
import { switchLanguage } from '../lib/store.js';
import { cx } from '../lib/utils.js';

const NAV = [
  { to: '/', label: 'Главная', icon: House, end: true },
  { to: '/learn', label: 'Курс', icon: BookOpen },
  { to: '/review', label: 'Повторение', icon: Repeat2, badge: 'due' },
  { to: '/unfinished', label: 'Незаконченное', icon: Hourglass, badge: 'later' },
  { to: '/grammar', label: 'Грамматика', icon: Puzzle },
  { to: '/texts', label: 'Тексты', icon: BookText },
  ...(COURSE.music ? [{ to: '/music', label: 'Музыка', icon: Music }] : []),
  { to: '/challenge', label: 'Вызов дня', icon: Target },
  { to: '/leaders', label: 'Рейтинг', icon: Trophy },
];
const TABS = [NAV[0], NAV[1], NAV[2], NAV.find((n) => n.to === '/leaders'), { to: '/profile', label: 'Профиль', icon: CircleUser }];

// Переключатель изучаемого языка
function LangSwitch({ compact }) {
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
      <button type="button" className="lang-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} title="Изучаемый язык">
        <span className="lang-flag" aria-hidden="true">{COURSE.flag}</span>
        {!compact && <span>{COURSE.name}</span>}
        <ChevronDown size={15} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="lang-menu" role="menu" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
            {Object.values(COURSES).map((c) => (
              <button key={c.id} type="button" role="menuitemradio" aria-checked={c.id === LANG} className={cx('lang-opt', c.id === LANG && 'on')} onClick={() => { setOpen(false); switchLanguage(c.id); }}>
                <span className="lang-flag" aria-hidden="true">{c.flag}</span>{c.name}
                {c.id === LANG && <Check size={15} />}
              </button>
            ))}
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

// Всплывающий «+N XP» и уведомления о достижениях
function GlobalEvents() {
  const [floats, setFloats] = useState([]);
  useEffect(() => {
    const offXp = on('xp', (n) => {
      const id = Math.random();
      setFloats((f) => [...f, { id, n }]);
      setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1300);
    });
    const offAch = on('achievement', (id) => {
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      if (a) toast(`Достижение: ${a.title}`, { kind: 'success', icon: a.icon, ms: 4200 });
    });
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
  const layoutKey = matches[1]?.id || 'root';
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
    <Link to="/" className="logo" aria-label="NeoDeo — на главную">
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
      <span className={cx('chip chip-streak', streak > 0 && 'lit')} title="Дней подряд"><Flame size={15} />{streak}</span>
      <span className="chip chip-xp" title="Опыт"><Sparkles size={15} />{xp}</span>
    </div>
  );
}

export function MainLayout() {
  const due = useStore((s) => dueIds(s).length);
  const unfinished = useStore(laterCount);
  const { user, profile } = useAuth();
  const name = profile?.username || null;
  return (
    <div className="app">
      <aside className="sidebar">
        <Logo />
        <LangSwitch />
        <nav className="side-nav" aria-label="Основное меню">
          {NAV.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('side-link', isActive && 'active')}>
              <Icon size={19} strokeWidth={2} />
              <span>{label}</span>
              {badge === 'due' && due > 0 && <span className="badge">{due > 99 ? '99+' : due}</span>}
              {badge === 'later' && unfinished > 0 && <span className="badge badge-soft">{unfinished}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <Stats />
          <NavLink to="/profile" className={({ isActive }) => cx('side-user', isActive && 'active')}>
            {user && name ? <Avatar name={name} avatar={profile?.avatar} /> : <span className="avatar avatar-guest"><CircleUser size={18} /></span>}
            <span className="side-user-name">{user && name ? name : 'Гость'}<small>{user ? 'Профиль' : 'Войти или создать аккаунт'}</small></span>
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => cx('side-link', isActive && 'active')}>
            <Settings size={19} /><span>Настройки</span>
          </NavLink>
        </div>
      </aside>

      <header className="topbar">
        <Logo />
        <LangSwitch compact />
        <Stats />
        <Link to="/settings" className="icon-btn icon-btn-sm" aria-label="Настройки"><Settings size={18} /></Link>
      </header>

      <main className="main" id="main">
        <AnimatedOutlet />
      </main>

      <nav className="tabbar" aria-label="Нижнее меню">
        {TABS.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('tab', isActive && 'active')}>
            <span className="tab-icon">
              <Icon size={22} strokeWidth={2} />
              {badge === 'due' && due > 0 && <span className="badge badge-dot">{due > 99 ? '99+' : due}</span>}
            </span>
            <span className="tab-label">{to === '/profile' && !user ? 'Войти' : label}</span>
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
