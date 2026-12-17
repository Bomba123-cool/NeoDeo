// Выбор аватарки: своё фото (обрезается и сжимается в браузере) или готовая картинка
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Check } from 'lucide-react';
import { Modal } from './ui.jsx';
import { Avatar } from './Avatar.jsx';
import { AVATARS } from '../data/avatars.js';
import { backend, humanError } from '../lib/backend.js';
import { useAuth } from '../lib/auth.jsx';
import { toAvatarJpeg } from '../lib/image.js';
import { toast } from '../lib/toast.js';
import { cx } from '../lib/utils.js';
import { t } from '../i18n/index.js';

export function AvatarPicker({ open, onClose }) {
  const { profile, setAvatar } = useAuth();
  const current = profile?.avatar || null;
  // choice: { kind: 'photo', blob, url } | { kind: 'preset', value } | { kind: 'none' } | null (без изменений)
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef(null);

  useEffect(() => { if (!open) { setChoice(null); setErr(''); } }, [open]);
  useEffect(() => () => { if (choice?.url) URL.revokeObjectURL(choice.url); }, [choice]);

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErr('');
    try {
      const blob = await toAvatarJpeg(file);
      setChoice({ kind: 'photo', blob, url: URL.createObjectURL(blob) });
    } catch (x) { setErr(humanError(x)); }
  };

  const save = async () => {
    if (!choice) { onClose(); return; }
    setBusy(true); setErr('');
    try {
      let value;
      if (choice.kind === 'photo') value = await backend.uploadAvatar(choice.blob, current);
      else value = await backend.setAvatar(choice.kind === 'preset' ? choice.value : null);
      setAvatar(value);
      toast(value ? t('Аватарка обновлена') : t('Аватарка убрана'));
      onClose();
    } catch (x) { setErr(humanError(x)); } finally { setBusy(false); }
  };

  const previewValue = choice?.kind === 'preset' ? choice.value : choice?.kind === 'none' ? null : current;
  const selected = choice?.kind === 'preset' ? choice.value : !choice ? current : null;

  return (
    <Modal open={open} onClose={busy ? undefined : onClose} title={t('Аватарка')}
      actions={<>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>{t('Отмена')}</button>
        <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !choice}>{busy ? t('Сохраняем…') : t('Сохранить')}</button>
      </>}>
      <div className="ap-head">
        {choice?.kind === 'photo'
          ? <img className="avatar avatar-img ap-preview" src={choice.url} alt={t('Новое фото')} width={96} height={96} />
          : <Avatar name={profile?.username} avatar={previewValue} size={96} className="ap-preview" />}
        <div className="col gap-s">
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()} disabled={busy}><ImagePlus size={16} /> {t('Загрузить фото')}</button>
          {(current || choice) && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setChoice({ kind: 'none' })} disabled={busy}><Trash2 size={14} /> {t('Без аватарки')}</button>
          )}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile} />
        </div>
      </div>
      <p className="muted small">{t('Аватарку видят все в рейтинге и в вашем профиле. Фото обрежется до квадрата. Не загружайте чужие и неприличные фото: администратор может их удалить.')}</p>
      <div className="ap-grid" role="radiogroup" aria-label={t('Готовые аватарки')}>
        {AVATARS.map((a) => {
          const v = `p:${a.id}`;
          const on = selected === v;
          return (
            <button key={a.id} type="button" role="radio" aria-checked={on} aria-label={t('Картинка {emoji}', { emoji: a.e })} className={cx('ap-item', on && 'on')}
              onClick={() => setChoice({ kind: 'preset', value: v })} disabled={busy}>
              <Avatar avatar={v} size={44} />
              {on && <span className="ap-check"><Check size={12} strokeWidth={3} /></span>}
            </button>
          );
        })}
      </div>
      {err && <p className="field-err" role="alert">{err}</p>}
    </Modal>
  );
}
