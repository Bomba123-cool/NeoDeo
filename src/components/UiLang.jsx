// Выбор языка сайта (объяснений): русский, украинский, английский.
// Названия языков пишутся на самих языках и не переводятся.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { UI, UI_LANGS, UI_LANG, t } from '../i18n/index.js';
import { switchUi } from '../lib/store.js';
import { Segmented } from './ui.jsx';
import { cx } from '../lib/utils.js';
import { IS_APP } from '../lib/app.js';

const LIST = Object.values(UI_LANGS);
const TITLE = IS_APP ? t('Язык приложения') : t('Язык сайта');

// Кнопки-переключатель (настройки, первый экран)
export function UiLangChoice({ className, onPick }) {
  return (
    <Segmented
      className={className}
      label={TITLE}
      value={UI}
      onChange={(v) => { onPick?.(v); switchUi(v, window.location.hash); }}
      options={LIST.map((l) => ({ value: l.id, label: <><span aria-hidden="true">{l.flag}</span> <span lang={l.id}>{l.name}</span></> }))}
    />
  );
}

// Пункты меню «Язык сайта» (здесь и в общем меню верхней панели на телефоне)
export function UiLangOptions({ onPick }) {
  return (
    <>
      <span className="lang-menu-title muted small">{TITLE}</span>
      {LIST.map((l) => (
        <button key={l.id} type="button" role="menuitemradio" aria-checked={l.id === UI} lang={l.id} className={cx('lang-opt', l.id === UI && 'on')}
          onClick={() => { onPick?.(); switchUi(l.id, window.location.hash); }}>
          <span className="lang-flag" aria-hidden="true">{l.flag}</span>{l.name}
          {l.id === UI && <Check size={15} />}
        </button>
      ))}
    </>
  );
}

// Выпадающее меню в боковой панели
export function UiLangMenu({ compact }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!e.target.closest('.ui-lang')) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className={cx('lang-switch ui-lang', compact && 'compact')}>
      <button type="button" className="lang-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        title={TITLE} aria-label={`${TITLE}: ${UI_LANG.name}`}>
        <Languages size={16} aria-hidden="true" />
        <span>{compact ? UI_LANG.short : UI_LANG.name}</span>
        <ChevronDown size={15} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="lang-menu" role="menu" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
            <UiLangOptions onPick={() => setOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
