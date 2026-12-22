// Профиль: статистика, календарь занятий, достижения
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Settings, LogOut, Flame, BookOpen, Sparkles, Target, Crown, UserPlus, LogIn, Camera } from 'lucide-react';
import { useStore, knownCount, currentStreak } from '../lib/store.js';
import { useAuth } from '../lib/auth.jsx';
import { accountsEnabled } from '../lib/backend.js';
import { ACHIEVEMENTS, GOALS, GRAMMAR, TEXTS, CATALOG, packInstalled } from '../data/index.js';
import { PageHeader, LevelBadge, Bar } from '../components/ui.jsx';
import { FrameTile } from '../components/HomeExtras.jsx';
import { NewBadge } from '../components/NewBadge.jsx';
import { playerLevel, levelStart, FRAMES, TITLES } from '../lib/levels.js';
import { Avatar } from '../components/Avatar.jsx';
import { AvatarPicker } from '../components/AvatarPicker.jsx';
import { addDays, today, cx, plural } from '../lib/utils.js';
import { toast } from '../lib/toast.js';
import { usePremium } from '../lib/premium.js';
import { t } from '../i18n/index.js';
import { IS_APP } from '../lib/app.js';

function Heatmap({ daily, goal }) {
  const now = today();
  const dow = (new Date().getDay() + 6) % 7;
  const start = addDays(now, -(7 * 15 + dow));
  const days = Array.from({ length: 7 * 16 }, (_, i) => addDays(start, i)).filter((d) => d <= now);
  const lvl = (xp) => (!xp ? 0 : xp < goal * 0.5 ? 1 : xp < goal ? 2 : xp < goal * 2 ? 3 : 4);
  const active = days.filter((d) => daily[d]).length;
  return (
    <div className="card heat-card">
      <div className="row between"><h3>{t('Активность')}</h3><span className="muted small">{t('{days} дн. за 16 недель', { days: active })}</span></div>
      <div className="heatmap" role="img" aria-label={t('Календарь занятий')}>
        {days.map((d) => <span key={d} className={`hm l${lvl(daily[d])}`} title={`${d}: ${daily[d] || 0} XP`} />)}
      </div>
      <div className="hm-legend muted small">{t('Меньше')} <span className="hm l0" /><span className="hm l1" /><span className="hm l2" /><span className="hm l3" /><span className="hm l4" /> {t('Больше')}</div>
    </div>
  );
}

// Уровень профиля растёт с опытом и открывает звания и рамки для аватарки
function LevelCard({ xp, name, avatar }) {
  const lv = playerLevel(xp);
  return (
    <motion.section className="card level-big" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
      <div className="level-big-head">
        <span className="lvl-badge lvl-badge-lg">{lv.level}</span>
        <div className="grow">
          <span className="eyebrow">{t('Уровень профиля')} <NewBadge id="levels" /></span>
          <h3>{lv.title}</h3>
          <Bar value={lv.progress} />
          <p className="muted small">{t('{xp} XP · до {next}-го уровня ещё {left} XP', { xp, next: lv.level + 1, left: lv.left })}</p>
        </div>
      </div>
      <h4 className="level-sub">{t('Рамки для аватарки')}</h4>
      <div className="frames">
        {FRAMES.map((f) => (
          <FrameTile key={f.id} frame={f} unlocked={lv.level >= f.level}
            preview={<Avatar name={name || t('Вы')} avatar={name ? avatar : null} size={48} xp={levelStart(f.level)} />} />
        ))}
      </div>
      <h4 className="level-sub">{t('Звания')}</h4>
      <div className="titles">
        {TITLES.map(([l, title]) => <span key={l} className={cx('tag title-tag', lv.level >= l ? 'on' : 'off')}>{title} <small>{t('{level} ур.', { level: l })}</small></span>)}
      </div>
      <p className="muted small">{t('Рамку видят друзья и все в рейтинге. Опыт дают упражнения, повторение, задания дня, сундуки и победы в дуэлях.')}</p>
    </motion.section>
  );
}

export default function Profile() {
  const s = useStore();
  const plus = !!usePremium().info?.active;
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const streak = currentStreak(s);
  const acc = s.stats.answers ? Math.round((s.stats.correct / s.stats.answers) * 100) : 0;
  const goals = GOALS.filter((g) => s.profile.goals.includes(g.id));
  const name = profile?.username;
  const [picker, setPicker] = useState(false);

  const out = async () => {
    await signOut();
    toast(t('Вы вышли из аккаунта'));
    navigate('/');
  };

  return (
    <div>
      <PageHeader title={t('Профиль')} actions={<Link to="/settings" className="btn btn-secondary"><Settings size={16} /> {t('Настройки')}</Link>} />
      <motion.div className="card profile-head" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        {user && name ? (
          <button type="button" className="avatar-edit" onClick={() => setPicker(true)} aria-label={t('Сменить аватарку')} title={t('Сменить аватарку')}>
            <Avatar name={name} avatar={profile?.avatar} size={72} xp={s.xp} />
            <span className="avatar-edit-badge"><Camera size={14} /></span>
          </button>
        ) : <span className="avatar avatar-guest avatar-xl">?</span>}
        <div className="grow">
          <h2>{user && name ? name : t('Гость')}</h2>
          {user ? (
            <p className="muted small">{user.email}{!IS_APP && <> · <Link to="/premium" className={cx('plan', plus && 'plan-plus')}><Crown size={12} /> {plus ? 'NeoDeo Plus' : t('Бесплатный план')}</Link></>}</p>
          ) : (
            <p className="muted small">{t('Прогресс хранится только на этом устройстве.')}</p>
          )}
          <div className="row gap-s wrap mt-s">
            <LevelBadge level={s.profile.level || 'A1'} />
            {goals.map((g) => <span key={g.id} className="tag">{g.icon} {g.title}</span>)}
          </div>
        </div>
        {user ? (
          <button type="button" className="btn btn-ghost" onClick={out}><LogOut size={16} /> {t('Выйти')}</button>
        ) : accountsEnabled ? (
          <div className="col gap-s">
            <Link to="/auth?mode=register" className="btn btn-primary"><UserPlus size={16} /> {t('Создать аккаунт')}</Link>
            <Link to="/auth?mode=login" className="btn btn-ghost"><LogIn size={16} /> {t('Войти')}</Link>
          </div>
        ) : null}
      </motion.div>

      <LevelCard xp={s.xp} name={user && name ? name : null} avatar={profile?.avatar} />

      <div className="stat-grid">
        <div className="card stat-big"><Flame className="c-streak" /><b>{streak}</b><span>{t('{days} подряд', { days: plural(streak, 'день', 'дня', 'дней') })}</span></div>
        <div className="card stat-big"><Sparkles className="c-xp" /><b>{s.xp}</b><span>{t('XP всего')}</span></div>
        <div className="card stat-big"><BookOpen className="c-accent" /><b>{knownCount(s)}</b><span>{t('{words} выучено', { words: plural(knownCount(s), 'слово', 'слова', 'слов') })}</span></div>
        <div className="card stat-big"><Target className="c-ok" /><b>{acc}%</b><span>{t('точность ответов')}</span></div>
      </div>

      <Heatmap daily={s.daily} goal={s.profile.dailyGoal} />
      {user && <AvatarPicker open={picker} onClose={() => setPicker(false)} />}

      <div className="card mini-progress">
        <div><b>{GRAMMAR.filter((g) => s.done[`grammar:${g.id}`]).length}/{GRAMMAR.length + (packInstalled() ? 0 : CATALOG.grammar.length)}</b><span className="muted small">{t('уроков грамматики')}</span></div>
        {!IS_APP && <div><b>{TEXTS.filter((t) => s.done[`text:${t.id}`]).length}/{CATALOG.texts.length}</b><span className="muted small">{t('текстов прочитано')}</span></div>}
        <div><b>{s.stats.exercises}</b><span className="muted small">{t('упражнений')}</span></div>
        <div><b>{s.stats.reviews}</b><span className="muted small">{t('повторений')}</span></div>
        <div><b>×{s.stats.maxCombo || 0}</b><span className="muted small">{t('лучшее комбо')}</span></div>
        <div><b>{s.stats.duelWins || 0}</b><span className="muted small">{t('побед в дуэлях')}</span></div>
      </div>

      <h3 className="section-title">{t('Достижения · {got} из {total}', { got: ACHIEVEMENTS.filter((a) => s.achievements[a.id]).length, total: ACHIEVEMENTS.length })}</h3>
      <div className="ach-grid">
        {ACHIEVEMENTS.map((a, i) => {
          const on = !!s.achievements[a.id];
          return (
            <motion.div key={a.id} className={cx('ach', on && 'on')} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.02 }} title={a.desc}>
              <span className="ach-icon">{a.icon}</span>
              <b>{a.title}</b>
              <span className="muted small">{on ? t('Получено {date}', { date: s.achievements[a.id].split('-').reverse().join('.') }) : a.desc}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
