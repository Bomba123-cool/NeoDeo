// Код из приложения перед сменой пароля или почты.
// Если на аккаунте включена двухэтапная проверка, Supabase меняет пароль и почту
// только в сессии, подтверждённой кодом (aal2). Вход по ссылке из письма такой сессии не даёт.
import { useEffect, useState } from 'react';
import { backend } from '../lib/backend.js';
import { t } from '../i18n/index.js';

export function useMfaGate() {
  const [factorId, setFactorId] = useState(null);
  const [code, setCode] = useState('');
  useEffect(() => {
    let live = true;
    Promise.resolve()
      .then(() => backend.mfaState())
      .then((st) => { if (live && st?.factor && st.level !== 'aal2') setFactorId(st.factor.id); })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  const need = !!factorId;
  return {
    need,
    ready: !need || /^\d{6}$/.test(code),
    // Вызывать перед updatePassword / updateEmail
    async confirm() {
      if (!need) return;
      await backend.mfaVerify(factorId, code);
      setFactorId(null);
    },
    field: need ? (
      <label className="field"><span>{t('Код из приложения')}</span>
        <input className="input" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="123456"
          value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required />
        <small className="muted">{t('На аккаунте включена защита: введите 6 цифр из приложения для кодов.')}</small>
      </label>
    ) : null,
  };
}
