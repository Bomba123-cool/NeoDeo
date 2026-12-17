// Проверка полей форм (те же правила продублированы в базе данных)
import { t } from '../i18n/index.js';

export const USERNAME_RE = /^[A-Za-z0-9_.А-Яа-яЁё-]{3,20}$/;
const RESERVED = ['admin', 'administrator', 'root', 'support', 'neodeo', 'moderator', 'system', 'null', 'undefined', 'help', 'info', 'staff'];

export function checkUsername(v) {
  const s = v.trim();
  if (s.length < 3) return t('Минимум 3 символа.');
  if (s.length > 20) return t('Максимум 20 символов.');
  if (!USERNAME_RE.test(s)) return t('Только буквы, цифры и символы _ . -');
  if (RESERVED.includes(s.toLowerCase())) return t('Это имя зарезервировано.');
  return '';
}

export function checkEmail(v) {
  const s = v.trim();
  if (!s) return t('Укажите почту.');
  if (s.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return t('Проверьте адрес почты.');
  return '';
}

const COMMON = ['password', 'wachtwoord', 'qwerty', '12345678', '123456789', '1234567890', '11111111', 'iloveyou', 'parol123', 'qwertyui', 'neodeo123', 'abc12345', 'password1'];

// Оценка надёжности пароля: 0 — очень слабый … 4 — отличный
export function passwordScore(pw) {
  if (!pw) return { score: 0, label: '', ok: false, tips: [] };
  const tips = [];
  let score = 0;
  if (pw.length >= 8) score++; else tips.push(t('не короче 8 символов'));
  if (pw.length >= 12) score++;
  if (/[a-zа-яё]/.test(pw) && /[A-ZА-ЯЁ]/.test(pw)) score++; else tips.push(t('строчные и заглавные буквы'));
  if (/\d/.test(pw)) score += 0.5; else tips.push(t('цифры'));
  if (/[^A-Za-zА-Яа-яЁё0-9]/.test(pw)) score += 0.5;
  if (COMMON.includes(pw.toLowerCase()) || /^(.)\1+$/.test(pw)) {
    return { score: 0, ok: false, label: t('Слишком распространённый пароль'), tips: [] };
  }
  score = Math.min(4, Math.floor(score));
  const ok = pw.length >= 8 && score >= 2 && /[A-Za-zА-Яа-яЁё]/.test(pw) && /\d/.test(pw);
  return { score, ok, label: [t('Очень слабый'), t('Слабый'), t('Средний'), t('Надёжный'), t('Отличный')][score], tips };
}
