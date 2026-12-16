// Подписка NeoDeo Plus: замки на платных уроках и призывы оформить подписку
import { Link } from 'react-router';
import { Crown, Lock } from 'lucide-react';
import { usePremium } from '../lib/premium.js';
import { packInstalled } from '../data/index.js';
import { LANG } from '../data/course.js';
import { Spinner, Empty } from './ui.jsx';
import { cx } from '../lib/utils.js';

export const PLUS_NAME = 'NeoDeo Plus';

// plus — подписка действует; waiting — подписка есть, но уроки ещё скачиваются
export function usePlus() {
  const p = usePremium();
  const plus = !!p.info?.active;
  return { plus, waiting: plus && !packInstalled() && p.status !== 'error', open: packInstalled(), status: p.status, info: p.info, tick: p.tick };
}

export function PlusChip({ className }) {
  return <span className={cx('plus-chip', className)}><Crown size={12} /> Plus</span>;
}

// Полоса-призыв над закрытыми уроками
export function PlusBanner({ title, text }) {
  return (
    <div className="plus-banner">
      <span className="plus-banner-icon"><Crown size={22} /></span>
      <span className="grow">
        <b>{title}</b>
        <span className="muted small block">{text}</span>
      </span>
      <Link to="/premium" className="btn btn-primary btn-sm">Открыть</Link>
    </div>
  );
}

// Закрытые карточки — ведут на страницу подписки
export function LockedTopicCard({ t }) {
  return (
    <Link to="/premium" className="topic-card locked" aria-label={`${t.title} — доступно с ${PLUS_NAME}`}>
      <span className="topic-emoji">{t.icon}</span>
      <span className="topic-text">
        <b>{t.title}</b>
        <span className="muted small" lang={LANG}>{t.nl}</span>
      </span>
      <Lock size={18} className="muted" />
    </Link>
  );
}

export function LockedRow({ icon, title, sub }) {
  return (
    <Link to="/premium" className="list-row locked">
      <span className="step-num"><Lock size={14} /></span>
      {icon && <span className="lesson-emoji">{icon}</span>}
      <span className="grow"><b>{title}</b>{sub && <span className="muted small block">{sub}</span>}</span>
      <PlusChip />
    </Link>
  );
}

export function LockedTextCard({ t }) {
  return (
    <Link to="/premium" className="text-card locked">
      <span className="text-emoji">{t.icon}</span>
      <b>{t.title}</b>
      {t.nl && <span className="muted small" lang={LANG}>{t.nl}</span>}
      <span className="tag"><Lock size={12} /> {t.kind === 'dialog' ? 'Диалог' : t.kind === 'song' ? 'Песня' : 'Текст'}</span>
    </Link>
  );
}

// Для страниц урока: урок есть в курсе, но закрыт (или ещё скачивается)
export function PlusGate({ title }) {
  const { waiting } = usePlus();
  if (waiting) return <Spinner label="Загружаем уроки NeoDeo Plus…" />;
  return (
    <Empty icon={<Crown size={34} />} title={title ? `«${title}» — урок ${PLUS_NAME}` : `Урок ${PLUS_NAME}`} text="Уровни B1–B2, тексты, диалоги и песни открываются с подпиской.">
      <Link to="/premium" className="btn btn-primary">Подробнее о подписке</Link>
    </Empty>
  );
}
