// Базовые элементы интерфейса
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Volume2, Snail, X } from 'lucide-react';
import { speak, canSpeak } from '../lib/speech.js';
import { splitArticle, cx } from '../lib/utils.js';
import { LANG } from '../data/course.js';
import { t } from '../i18n/index.js';

// Слово с подсвеченным артиклем: de — синий, het — оранжевый
export function Nl({ text, className }) {
  const { art, rest } = splitArticle(text);
  return (
    <span className={cx('nl', className)} lang={LANG}>
      {art && <span className={`art art-${art}`}>{art}</span>}
      {art && ' '}
      {rest}
    </span>
  );
}

export function SpeakButton({ text, slow = false, size = 'md', label, className, autoFocus }) {
  const [on, setOn] = useState(false);
  if (!canSpeak) return null;
  const Icon = slow ? Snail : Volume2;
  return (
    <button
      type="button"
      className={cx('icon-btn', `icon-btn-${size}`, on && 'speaking', className)}
      aria-label={label || (slow ? t('Произнести медленно') : t('Произнести'))}
      title={slow ? t('Медленно') : t('Послушать')}
      autoFocus={autoFocus}
      onClick={async (e) => {
        e.stopPropagation();
        setOn(true);
        await speak(text, { slow });
        setOn(false);
      }}
    >
      <Icon size={size === 'lg' ? 26 : size === 'sm' ? 16 : 20} strokeWidth={2.2} />
    </button>
  );
}

export function Ring({ value = 0, size = 64, stroke = 7, children, className, track = true }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className={cx('ring', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {track && <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="ring-track" />}
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className="ring-value"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children != null && <div className="ring-center">{children}</div>}
    </div>
  );
}

export function Bar({ value = 0, className, tone }) {
  return (
    <div className={cx('bar', tone && `bar-${tone}`, className)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <motion.span initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} transition={{ duration: 0.6, ease: [0.2, 0.7, 0.2, 1] }} />
    </div>
  );
}

export function Segmented({ options, value, onChange, label, className, size }) {
  const id = useId();
  return (
    <div className={cx('seg', size && `seg-${size}`, className)} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className={cx('seg-item', value === o.value && 'active')}
          onClick={() => onChange(o.value)}
        >
          {value === o.value && <motion.span layoutId={`seg-${id}`} className="seg-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <span className="seg-label">{o.icon}{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={cx('switch', checked && 'on')}
      onClick={() => onChange(!checked)}
    >
      <motion.span className="switch-knob" layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} />
    </button>
  );
}

// Безопасная мини-разметка: **жирный** (без HTML)
export function Rich({ text }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p));
}

export function LevelBadge({ level, className }) {
  if (!level) return null;
  return <span className={cx('lvl', `lvl-${level}`, className)}>{level}</span>;
}

export function PageHeader({ title, subtitle, back, actions, eyebrow }) {
  return (
    <header className="page-head">
      {back && (
        <Link to={back} className="back-link"><ArrowLeft size={18} /> {t('Назад')}</Link>
      )}
      <div className="page-head-row">
        <div>
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1>{title}</h1>
          {subtitle && <p className="page-sub">{subtitle}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
    </header>
  );
}

export function Empty({ icon, title, text, children, page }) {
  const H = page ? 'h1' : 'h3'; // page — пустое состояние занимает всю страницу и служит её заголовком
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <H className={page ? 'as-h3' : undefined}>{title}</H>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

export function Spinner({ label = t('Загрузка…') }) {
  return <div className="spinner" role="status" aria-label={label}><span /></div>;
}

export function Modal({ open, onClose, title, children, actions }) {
  const ref = useRef(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape') { close.current?.(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      // Tab ходит по кругу внутри окна и не уходит на страницу под ним
      const list = [...ref.current.querySelectorAll('a[href], button, input, select, textarea, [tabindex="0"]')].filter((el) => !el.disabled && el.offsetParent);
      const first = list[0], last = list[list.length - 1], at = document.activeElement;
      if (!first) { e.preventDefault(); return; }
      if (!ref.current.contains(at) || (e.shiftKey ? at === first || at === ref.current : at === last)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    };
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      if (before?.isConnected) before.focus?.({ preventScroll: true });
    };
  }, [open]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div
            className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}
            initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2 }}
          >
            <button type="button" className="icon-btn icon-btn-sm modal-x" onClick={onClose} aria-label={t('Закрыть')}><X size={16} /></button>
            {title && <h3>{title}</h3>}
            <div className="modal-body">{children}</div>
            {actions && <div className="modal-actions">{actions}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Лёгкое конфетти из CSS-частиц
export function Confetti({ count = 26 }) {
  const [parts] = useState(() => Array.from({ length: count }, (_, i) => ({
    i, x: (Math.random() - 0.5) * 520, y: -120 - Math.random() * 220, r: Math.random() * 540 - 270,
    d: Math.random() * 0.2, c: i % 5,
  })));
  return (
    <div className="confetti" aria-hidden="true">
      {parts.map((p) => (
        <motion.span
          key={p.i}
          className={`cf cf-${p.c}`}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 380], opacity: [1, 1, 0], rotate: p.r }}
          transition={{ duration: 1.6, delay: p.d, ease: 'easeOut' }}
        />
      ))}
    </div>
  );
}

export function Kbd({ children }) { return <kbd className="kbd">{children}</kbd>; }
