// Аватарка: своё фото, готовая картинка или первая буква имени
import { useState } from 'react';
import { avatarUrl } from '../lib/backend.js';
import { AVATAR } from '../data/avatars.js';
import { cx } from '../lib/utils.js';
import { playerLevel } from '../lib/levels.js';

function AvatarView({ name, avatar, size, className }) {
  const [broken, setBroken] = useState(false);
  const dim = { width: size, height: size };
  const url = !broken && avatarUrl(avatar);
  if (url) {
    return <img className={cx('avatar avatar-img', className)} src={url} alt="" width={size} height={size} style={dim} loading="lazy" decoding="async" onError={() => setBroken(true)} />;
  }
  const preset = typeof avatar === 'string' && avatar.startsWith('p:') ? AVATAR[avatar.slice(2)] : null;
  if (preset) {
    return <span className={cx('avatar avatar-preset', className)} style={{ '--h': preset.h, ...dim, fontSize: size * 0.54 }} aria-hidden="true">{preset.e}</span>;
  }
  const ch = [...(name || '?')][0].toUpperCase();
  const hue = [...(name || '?')].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 360, 0);
  return <span className={cx('avatar', className)} style={{ '--h': hue, ...dim, fontSize: size * 0.42 }} aria-hidden="true">{ch}</span>;
}

// xp — общий опыт: по нему рисуется рамка уровня; online — зелёная точка (true) или серая (false)
export function Avatar({ name, avatar = null, size = 32, className, xp = null, online = null }) {
  // key сбрасывает «битое» фото, когда аватарка меняется
  const view = <AvatarView key={avatar || ''} name={name} avatar={avatar} size={size} className={className} />;
  const frame = xp != null ? playerLevel(xp).frame : null;
  if (!frame && online == null) return view;
  return (
    <span className={cx('avatar-wrap', frame && `frame frame-${frame.id}`)} style={{ '--s': `${size}px` }}>
      {view}
      {online != null && <span className={cx('presence-dot', online && 'on')} aria-hidden="true" />}
    </span>
  );
}
