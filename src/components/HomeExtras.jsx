// Блоки главной: задания дня, сундук за серию, уровень профиля, «Что нового»
import { useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Gift, X, Lock } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { questList, claimQuest, allQuestsClaimed, chestInfo, openChest, ALL_BONUS } from '../lib/quests.js';
import { playerLevel } from '../lib/levels.js';
import { sfx } from '../lib/sounds.js';
import { Bar, Confetti } from './ui.jsx';
import { NewBadge, markSeen, useLatestUpdate, dismissUpdate } from './NewBadge.jsx';
import { pl, cx } from '../lib/utils.js';
import { t } from '../i18n/index.js';

/* ---------- Задания дня ---------- */
export function QuestsCard() {
  const s = useStore();
  const list = questList(s);
  const all = allQuestsClaimed(s);
  const [party, setParty] = useState(0);
  const [pop, setPop] = useState(null);
  const doneCount = list.filter((q) => q.claimed).length;

  const claim = (id) => {
    markSeen('quests');
    const r = claimQuest(id);
    if (!r) return;
    setPop({ id, xp: r.xp });
    setTimeout(() => setPop((p) => (p?.id === id ? null : p)), 1400);
    if (r.bonus) { sfx.chest(); setParty((n) => n + 1); } else sfx.coin();
  };

  return (
    <section className="card quests-card" onPointerEnter={() => markSeen('quests')}>
      {party > 0 && <Confetti key={party} count={30} />}
      <div className="row between">
        <h3 className="card-title">{t('Задания дня')} <NewBadge id="quests" /></h3>
        <span className="muted small">{all ? t('Новые — завтра') : t('{done} из 3', { done: doneCount })}</span>
      </div>
      <ul className="quests">
        {list.map((q) => (
          <li key={q.id} className={cx('quest', q.done && 'done', q.claimed && 'claimed')}>
            <span className="quest-icon" aria-hidden="true">{q.icon}</span>
            <div className="quest-body">
              <b>{q.text}</b>
              <div className="quest-progress">
                <Bar value={q.value / q.n} tone={q.done ? 'ok' : undefined} />
                <span className="muted small">{q.value}/{q.n}</span>
              </div>
            </div>
            <div className="quest-reward">
              <AnimatePresence>
                {pop?.id === q.id && (
                  <motion.span className="quest-pop" initial={{ opacity: 0, y: 0, scale: 0.8 }} animate={{ opacity: 1, y: -26, scale: 1 }} exit={{ opacity: 0, y: -40 }} transition={{ duration: 0.5 }}>
                    +{pop.xp} XP
                  </motion.span>
                )}
              </AnimatePresence>
              {q.claimed ? <span className="quest-check" aria-label={t('Награда получена')}><Check size={18} /></span>
                : q.done ? (
                  <motion.button type="button" className="btn btn-primary btn-sm quest-claim" onClick={() => claim(q.id)}
                    initial={{ scale: 0.9 }} animate={{ scale: [1, 1.06, 1] }} transition={{ repeat: Infinity, duration: 1.4 }}>
                    <Gift size={15} /> +{q.reward} XP
                  </motion.button>
                ) : <span className="chip chip-soft">+{q.reward} XP</span>}
            </div>
          </li>
        ))}
      </ul>
      <p className={cx('quests-foot small', all && 'c-ok')}>
        {all ? t('Все задания выполнены — бонус +{xp} XP получен!', { xp: ALL_BONUS }) : t('Выполните все три и получите ещё +{xp} XP', { xp: ALL_BONUS })}
      </p>
    </section>
  );
}

/* ---------- Сундук за серию ---------- */
export function ChestCard() {
  const c = chestInfo(useStore());
  const [opened, setOpened] = useState(null); // { xp, days }
  const [shaking, setShaking] = useState(false);
  if (!c.ready && !opened) return null;

  const open = () => {
    if (shaking) return;
    markSeen('chest');
    setShaking(true);
    sfx.tap();
    setTimeout(() => {
      const days = c.days;
      const xp = openChest();
      setShaking(false);
      if (xp) { sfx.chest(); setOpened({ xp, days }); }
    }, 900);
  };

  return (
    <motion.section className={cx('card chest-card', opened && 'is-open')} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      {opened && <Confetti count={40} />}
      <motion.span
        className="chest-emoji" aria-hidden="true"
        animate={shaking ? { rotate: [0, -12, 12, -10, 10, -6, 6, 0], scale: [1, 1.05, 1.1, 1.15] } : opened ? { scale: [1.2, 1], rotate: 0 } : { y: [0, -4, 0] }}
        transition={shaking ? { duration: 0.9 } : opened ? { type: 'spring', stiffness: 300, damping: 10 } : { repeat: Infinity, duration: 1.8 }}
      >
        {opened ? '✨' : '🎁'}
      </motion.span>
      <div className="grow">
        {opened ? (
          <>
            <span className="eyebrow">{t('Сундук открыт')}</span>
            <h3>{t('+{xp} XP за {days} подряд!', { xp: opened.xp, days: pl(opened.days, 'день', 'дня', 'дней') })}</h3>
            <p className="muted small">{t('Следующий сундук — через 7 дней серии. Не прерывайте её!')}</p>
          </>
        ) : (
          <>
            <span className="eyebrow">{t('Награда за серию')} <NewBadge id="chest" /></span>
            <h3>{t('Сундук за {days} подряд', { days: pl(c.days, 'день', 'дня', 'дней') })}</h3>
            <p className="muted small">{t('Внутри случайный опыт: чем длиннее серия, тем богаче сундук.')}</p>
          </>
        )}
      </div>
      {!opened && <button type="button" className="btn btn-primary" onClick={open} disabled={shaking}><Gift size={17} /> {t('Открыть')}</button>}
    </motion.section>
  );
}

// Строка «до сундука N дней» под календарём недели
export function ChestHint() {
  const c = chestInfo(useStore());
  if (c.ready) return null;
  return (
    <p className="chest-hint small muted">
      🎁 {c.streak ? t('Сундук через {days} серии', { days: pl(c.next, 'день', 'дня', 'дней') }) : t('Занимайтесь 7 дней подряд — получите сундук')}
    </p>
  );
}

/* ---------- Уровень профиля ---------- */
export function LevelStat() {
  const xp = useStore((s) => s.xp);
  const lv = playerLevel(xp);
  return (
    <Link to="/profile" className="stat stat-level" title={t('{xp} XP всего · до уровня {next} осталось {left} XP', { xp, next: lv.level + 1, left: lv.left })}>
      <span className="lvl-badge lvl-badge-sm" aria-hidden="true">{lv.level}</span>
      <b>{t('Ур. {level}', { level: lv.level })}</b>
      <Bar value={lv.progress} />
      <span>{lv.title} · {t('ещё {left} XP', { left: lv.left })}</span>
    </Link>
  );
}

/* ---------- Что нового ---------- */
export function WhatsNew() {
  const u = useLatestUpdate();
  if (!u) return null;
  return (
    <motion.section className="card whatsnew" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <button type="button" className="icon-btn icon-btn-sm whatsnew-x" onClick={() => dismissUpdate(u.id)} aria-label={t('Скрыть «Что нового»')}><X size={16} /></button>
      <span className="eyebrow"><span className="new-badge">{t('Новое')}</span> {t('Обновление {date}', { date: u.date })}</span>
      <h3>{u.title}</h3>
      <ul>
        {u.items.map((it) => (
          <li key={it.text}>
            <span aria-hidden="true">{it.icon}</span>
            {it.to ? <Link to={it.to}>{it.text}</Link> : <span>{it.text}</span>}
          </li>
        ))}
      </ul>
    </motion.section>
  );
}

/* ---------- Рамки в профиле ---------- */
export function FrameTile({ frame, unlocked, preview }) {
  return (
    <div className={cx('frame-tile', unlocked ? 'on' : 'off')} title={unlocked ? t('Рамка «{name}» открыта', { name: frame.name }) : t('Откроется на уровне {level}', { level: frame.level })}>
      {preview}
      <b>{frame.name}</b>
      <span className="muted small">{unlocked ? t('Открыта') : <><Lock size={11} /> {t('с {level} уровня', { level: frame.level })}</>}</span>
    </div>
  );
}
