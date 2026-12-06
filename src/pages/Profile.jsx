// Профиль: статистика, календарь занятий, достижения
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Settings, LogOut, Flame, BookOpen, Sparkles, Target, Crown, UserPlus, LogIn, Camera } from 'lucide-react';
import { useStore, knownCount, currentStreak } from '../lib/store.js';
import { useAuth } from '../lib/auth.jsx';
import { accountsEnabled } from '../lib/backend.js';
import { ACHIEVEMENTS, GOALS, GRAMMAR, TEXTS } from '../data/index.js';
import { PageHeader, LevelBadge } from '../components/ui.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { AvatarPicker } from '../components/AvatarPicker.jsx';
import { addDays, today, cx, plural } from '../lib/utils.js';
import { toast } from '../lib/toast.js';

function Heatmap({ daily, goal }) {
  const t = today();
  const dow = (new Date().getDay() + 6) % 7;
  const start = addDays(t, -(7 * 15 + dow));
  const days = Array.from({ length: 7 * 16 }, (_, i) => addDays(start, i)).filter((d) => d <= t);
  const lvl = (xp) => (!xp ? 0 : xp < goal * 0.5 ? 1 : xp < goal ? 2 : xp < goal * 2 ? 3 : 4);
  const active = days.filter((d) => daily[d]).length;
  return (
    <div className="card heat-card">
      <div className="row between"><h3>Активность</h3><span className="muted small">{active} дн. за 16 недель</span></div>
      <div className="heatmap" role="img" aria-label="Календарь занятий">
        {days.map((d) => <span key={d} className={`hm l${lvl(daily[d])}`} title={`${d}: ${daily[d] || 0} XP`} />)}
      </div>
      <div className="hm-legend muted small">Меньше <span className="hm l0" /><span className="hm l1" /><span className="hm l2" /><span className="hm l3" /><span className="hm l4" /> Больше</div>
    </div>
  );
}

export default function Profile() {
  const s = useStore();
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const streak = currentStreak(s);
  const acc = s.stats.answers ? Math.round((s.stats.correct / s.stats.answers) * 100) : 0;
  const goals = GOALS.filter((g) => s.profile.goals.includes(g.id));
  const name = profile?.username;
  const [picker, setPicker] = useState(false);

  const out = async () => {
    await signOut();
    toast('Вы вышли из аккаунта');
    navigate('/');
  };

  return (
    <div>
      <PageHeader title="Профиль" actions={<Link to="/settings" className="btn btn-secondary"><Settings size={16} /> Настройки</Link>} />
      <motion.div className="card profile-head" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        {user && name ? (
          <button type="button" className="avatar-edit" onClick={() => setPicker(true)} aria-label="Сменить аватарку" title="Сменить аватарку">
            <Avatar name={name} avatar={profile?.avatar} size={72} />
            <span className="avatar-edit-badge"><Camera size={14} /></span>
          </button>
        ) : <span className="avatar avatar-guest avatar-xl">?</span>}
        <div className="grow">
          <h2>{user && name ? name : 'Гость'}</h2>
          {user ? (
            <p className="muted small">{user.email} · <span className="plan"><Crown size={12} /> Бесплатный план</span></p>
          ) : (
            <p className="muted small">Прогресс хранится только на этом устройстве.</p>
          )}
          <div className="row gap-s wrap mt-s">
            <LevelBadge level={s.profile.level || 'A1'} />
            {goals.map((g) => <span key={g.id} className="tag">{g.icon} {g.title}</span>)}
          </div>
        </div>
        {user ? (
          <button type="button" className="btn btn-ghost" onClick={out}><LogOut size={16} /> Выйти</button>
        ) : accountsEnabled ? (
          <div className="col gap-s">
            <Link to="/auth?mode=register" className="btn btn-primary"><UserPlus size={16} /> Создать аккаунт</Link>
            <Link to="/auth?mode=login" className="btn btn-ghost"><LogIn size={16} /> Войти</Link>
          </div>
        ) : null}
      </motion.div>

      <div className="stat-grid">
        <div className="card stat-big"><Flame className="c-streak" /><b>{streak}</b><span>{plural(streak, 'день', 'дня', 'дней')} подряд</span></div>
        <div className="card stat-big"><Sparkles className="c-xp" /><b>{s.xp}</b><span>XP всего</span></div>
        <div className="card stat-big"><BookOpen className="c-accent" /><b>{knownCount(s)}</b><span>{plural(knownCount(s), 'слово', 'слова', 'слов')} выучено</span></div>
        <div className="card stat-big"><Target className="c-ok" /><b>{acc}%</b><span>точность ответов</span></div>
      </div>

      <Heatmap daily={s.daily} goal={s.profile.dailyGoal} />
      {user && <AvatarPicker open={picker} onClose={() => setPicker(false)} />}

      <div className="card mini-progress">
        <div><b>{GRAMMAR.filter((g) => s.done[`grammar:${g.id}`]).length}/{GRAMMAR.length}</b><span className="muted small">уроков грамматики</span></div>
        <div><b>{TEXTS.filter((t) => s.done[`text:${t.id}`]).length}/{TEXTS.length}</b><span className="muted small">текстов прочитано</span></div>
        <div><b>{s.stats.exercises}</b><span className="muted small">упражнений</span></div>
        <div><b>{s.stats.reviews}</b><span className="muted small">повторений</span></div>
      </div>

      <h3 className="section-title">Достижения · {Object.keys(s.achievements).length} из {ACHIEVEMENTS.length}</h3>
      <div className="ach-grid">
        {ACHIEVEMENTS.map((a, i) => {
          const on = !!s.achievements[a.id];
          return (
            <motion.div key={a.id} className={cx('ach', on && 'on')} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.02 }} title={a.desc}>
              <span className="ach-icon">{a.icon}</span>
              <b>{a.title}</b>
              <span className="muted small">{on ? `Получено ${s.achievements[a.id].split('-').reverse().join('.')}` : a.desc}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
