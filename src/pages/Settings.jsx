// Настройки: оформление, обучение, напоминания, аккаунт и данные
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Sun, Moon, Monitor, Palette, Type, Volume2, Bell, User, Database, Download, Trash2, RotateCcw, KeyRound, Mail, LogOut, Check, ShieldCheck, ImagePlus } from 'lucide-react';
import { Avatar } from '../components/Avatar.jsx';
import { AvatarPicker } from '../components/AvatarPicker.jsx';
import { useStore, updateSettings, updateProfile, resetProgress, getState, switchLanguage, DEFAULT_SETTINGS } from '../lib/store.js';
import { COURSES, COURSE, LANG } from '../data/course.js';
import { useAuth } from '../lib/auth.jsx';
import { backend, accountsEnabled, emailReady, humanError } from '../lib/backend.js';
import { PageHeader, Segmented, Switch, Modal, LevelBadge } from '../components/ui.jsx';
import { getVoices, onVoices, speak, canSpeak } from '../lib/speech.js';
import { checkUsername, checkEmail, passwordScore } from '../lib/validate.js';
import { LEVELS, DAILY_GOALS } from '../data/index.js';
import { toast } from '../lib/toast.js';
import { usePremium } from '../lib/premium.js';
import { cx } from '../lib/utils.js';

const ACCENTS = [
  { id: 'orange', name: 'Оранжевый' }, { id: 'blue', name: 'Синий' }, { id: 'green', name: 'Зелёный' },
  { id: 'violet', name: 'Фиолетовый' }, { id: 'pink', name: 'Розовый' }, { id: 'teal', name: 'Бирюзовый' },
];
const SCALES = [{ value: 0.9, label: 'S' }, { value: 1, label: 'M' }, { value: 1.12, label: 'L' }, { value: 1.25, label: 'XL' }];
const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function OnlineSwitch({ initial }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => setOn(initial), [initial]);
  const change = async (v) => {
    setOn(v); setBusy(true);
    try { await backend.saveProfile({ showOnline: v }); }
    catch (e) { setOn(!v); toast(humanError(e), { kind: 'error' }); }
    setBusy(false);
  };
  return <Switch checked={on} disabled={busy} onChange={change} label="Статус в сети" />;
}

function Row({ title, desc, children, wide }) {
  return (
    <div className={cx('set-row', wide && 'set-row-wide')}>
      <div className="set-label"><b>{title}</b>{desc && <span className="muted small">{desc}</span>}</div>
      <div className="set-control">{children}</div>
    </div>
  );
}
function Section({ icon: Icon, title, children, id }) {
  return (
    <motion.section id={id} className="card set-section" initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-30px' }} transition={{ duration: 0.3 }}>
      <h2><Icon size={20} /> {title}</h2>
      {children}
    </motion.section>
  );
}

export default function Settings() {
  const s = useStore((st) => st.settings);
  const p = useStore((st) => st.profile);
  const { user, profile, signOut, deleteAccount, setUsername } = useAuth();
  const navigate = useNavigate();
  const [voices, setVoices] = useState(getVoices());
  useEffect(() => onVoices(setVoices), []);
  const [modal, setModal] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    if (!user) { setIsAdmin(false); return undefined; }
    let alive = true;
    backend.adminStatus().then((st) => alive && setIsAdmin(!!st?.admin)).catch(() => {});
    return () => { alive = false; };
  }, [user]);

  const set = (patch) => updateSettings(patch);
  const exportData = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), account: user ? { email: user.email, username: profile?.username } : null, data: getState() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `neodeo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="settings">
      <PageHeader title="Настройки" subtitle="Сделайте NeoDeo удобным для себя. Изменения сохраняются сразу." />

      <Section icon={Palette} title="Оформление">
        <Row title="Тема">
          <Segmented value={s.theme} onChange={(v) => set({ theme: v })} label="Тема" options={[
            { value: 'light', label: 'Светлая', icon: <Sun size={15} /> },
            { value: 'dark', label: 'Тёмная', icon: <Moon size={15} /> },
            { value: 'system', label: 'Авто', icon: <Monitor size={15} /> },
          ]} />
        </Row>
        <Row title="Цвет акцента">
          <div className="swatches" role="radiogroup" aria-label="Цвет акцента">
            {ACCENTS.map((a) => (
              <button key={a.id} type="button" role="radio" aria-checked={s.accent === a.id} aria-label={a.name} title={a.name}
                className={cx('swatch', `sw-${a.id}`, s.accent === a.id && 'on')} onClick={() => set({ accent: a.id })}>
                {s.accent === a.id && <Check size={16} />}
              </button>
            ))}
          </div>
        </Row>
        <Row title="Размер текста" desc="Масштаб всего интерфейса">
          <Segmented value={SCALES.reduce((b, x) => (Math.abs(x.value - s.textScale) < Math.abs(b.value - s.textScale) ? x : b)).value} onChange={(v) => set({ textScale: v })} label="Размер текста" options={SCALES} />
        </Row>
        <Row title="Шрифт">
          <Segmented value={s.font} onChange={(v) => set({ font: v })} label="Шрифт" options={[
            { value: 'onest', label: 'Onest' }, { value: 'system', label: 'Системный' }, { value: 'serif', label: 'С засечками' },
          ]} />
        </Row>
        <Row title="Углы">
          <Segmented value={s.radius} onChange={(v) => set({ radius: v })} label="Углы" options={[{ value: 'soft', label: 'Скруглённые' }, { value: 'sharp', label: 'Строгие' }]} />
        </Row>
        <Row title="Плотность" desc="Компактный режим помещает больше на экран">
          <Segmented value={s.density} onChange={(v) => set({ density: v })} label="Плотность" options={[{ value: 'normal', label: 'Обычная' }, { value: 'compact', label: 'Компактная' }]} />
        </Row>
        <Row title="Анимации" desc="«Как в системе» учитывает настройку «Уменьшить движение»">
          <Segmented value={s.motion} onChange={(v) => set({ motion: v })} label="Анимации" options={[
            { value: 'full', label: 'Все' }, { value: 'system', label: 'Как в системе' }, { value: 'reduced', label: 'Минимум' },
          ]} />
        </Row>
      </Section>

      <Section icon={Type} title="Обучение">
        <Row title="Изучаемый язык" desc="Прогресс по каждому языку хранится отдельно. Опыт и серия общие">
          <Segmented label="Изучаемый язык" value={LANG} onChange={switchLanguage} options={Object.values(COURSES).map((c) => ({ value: c.id, label: `${c.flag} ${c.name}` }))} />
        </Row>
        <Row title="Мой уровень" desc="Подстраивает главную и курс">
          <Segmented value={p.level || 'A1'} onChange={(v) => updateProfile({ level: v })} label="Уровень" options={LEVELS.map((l) => ({ value: l.id, label: l.id }))} />
        </Row>
        <Row title="Цель дня" desc={DAILY_GOALS.find((g) => g.xp === p.dailyGoal)?.desc}>
          <Segmented value={p.dailyGoal} onChange={(v) => updateProfile({ dailyGoal: v })} label="Цель дня" options={DAILY_GOALS.map((g) => ({ value: g.xp, label: `${g.xp} XP` }))} />
        </Row>
        <Row title="Длина упражнения" desc="Сколько заданий в одном подходе">
          <Segmented value={s.sessionLen} onChange={(v) => set({ sessionLen: v })} label="Длина упражнения" options={[{ value: 6, label: '6' }, { value: 8, label: '8' }, { value: 12, label: '12' }]} />
        </Row>
        <Row title="Произношение русскими буквами" desc={LANG === 'en' ? 'Подсказка вида [хэллоу] у слов A1' : 'Подсказка вида [худэморхэн] у слов A1'}>
          <Switch checked={s.translit} onChange={(v) => set({ translit: v })} label="Транскрипция" />
        </Row>
        <Row title="Озвучивать автоматически" desc="Слова и фразы звучат сами при показе">
          <Switch checked={s.autoplay} onChange={(v) => set({ autoplay: v })} label="Автоозвучка" />
        </Row>
        <Row title="Звуки ответов">
          <Switch checked={s.sounds} onChange={(v) => set({ sounds: v })} label="Звуки" />
        </Row>
      </Section>

      <Section icon={Volume2} title="Голос">
        {!canSpeak && <p className="muted small">Ваш браузер не поддерживает озвучку.</p>}
        <Row title="Скорость речи" desc={`${s.rate.toFixed(2)}×`}>
          <input type="range" className="range" min="0.6" max="1.2" step="0.05" value={s.rate} onChange={(e) => set({ rate: +e.target.value })} aria-label="Скорость речи" />
        </Row>
        <Row title="Голос" desc={voices.length ? `Голосов (${COURSE.name.toLowerCase()}): ${voices.length}` : `Голоса (${COURSE.name.toLowerCase()}) не найдены — установите их в настройках системы`}>
          <div className="row gap-s">
            <select className="select" value={s.voice} onChange={(e) => set({ voice: e.target.value })} aria-label="Голос">
              <option value="">Автоматически</option>
              {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
            </select>
            <button type="button" className="btn btn-secondary" onClick={() => speak('Goedemorgen! Hoe gaat het met je?')}>Проверить</button>
          </div>
        </Row>
      </Section>

      <Section icon={Bell} title="Расписание и напоминания" id="reminders">
        <Row title="Дни занятий" desc="В эти дни мы напомним, если вы ещё не занимались" wide>
          <div className="day-chips">
            {DAYS.map((d, i) => {
              const n = i + 1;
              const on = p.studyDays.includes(n);
              return (
                <button key={d} type="button" className={cx('day-chip', on && 'on')} aria-pressed={on}
                  onClick={() => updateProfile({ studyDays: on ? p.studyDays.filter((x) => x !== n) : [...p.studyDays, n].sort() })}>{d}</button>
              );
            })}
          </div>
        </Row>
        <Row title="Время напоминания" desc={`Часовой пояс: ${p.timezone}`}>
          <select className="select" value={p.reminderHour} onChange={(e) => updateProfile({ reminderHour: +e.target.value })} aria-label="Время напоминания">
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
          </select>
        </Row>
        <Row title="Напоминания на почту" desc={!user ? 'Нужен аккаунт' : emailReady ? `Письма придут на ${user.email}. Отписаться можно в любом письме.` : 'Скоро: письма начнут приходить, как только мы подключим почтовый сервис. Настройка сохранится.'}>
          <Switch checked={!!(user && p.emailReminders)} disabled={!user} onChange={(v) => updateProfile({ emailReminders: v })} label="Напоминания на почту" />
        </Row>
      </Section>

      {accountsEnabled && (
        <Section icon={User} title="Аккаунт">
          {user ? (
            <>
              <Row title="Аватарка" desc="Видна всем в рейтинге и профиле">
                <button type="button" className="btn btn-secondary" onClick={() => setModal('avatar')}>
                  <Avatar name={profile?.username} avatar={profile?.avatar} size={22} /> <ImagePlus size={16} /> Изменить
                </button>
              </Row>
              <Row title="Показывать друзьям, что я в сети" desc="Друзья видят «в сети» и когда вы заходили в последний раз. Остальным это не видно никогда">
                <OnlineSwitch initial={profile?.showOnline !== false} />
              </Row>
              <Row title="Имя пользователя" desc="Видно в рейтинге"><AccountField kind="username" initial={profile?.username || ''} onSaved={setUsername} /></Row>
              <Row title="Почта" desc={user.email}><AccountField kind="email" initial="" /></Row>
              <Row title="Пароль"><button type="button" className="btn btn-secondary" onClick={() => setModal('password')}><KeyRound size={16} /> Сменить пароль</button></Row>
              {isAdmin && (
                <Row title="Админ-панель" desc="Пользователи, блокировка и удаление. Вход с кодом из приложения">
                  <Link to="/admin" className="btn btn-secondary"><ShieldCheck size={16} /> Открыть</Link>
                </Row>
              )}
              <Row title="Выйти из аккаунта" desc="Прогресс останется на сервере">
                <button type="button" className="btn btn-ghost" onClick={async () => { await signOut(); navigate('/'); }}><LogOut size={16} /> Выйти</button>
              </Row>
            </>
          ) : (
            <Row title="Вы не вошли" desc="Создайте бесплатный аккаунт, чтобы сохранить прогресс и попасть в рейтинг">
              <Link to="/auth?mode=register" className="btn btn-primary">Создать аккаунт</Link>
            </Row>
          )}
        </Section>
      )}

      <Section icon={Database} title="Данные">
        <Row title="Скачать мои данные" desc="Прогресс и настройки в формате JSON">
          <button type="button" className="btn btn-secondary" onClick={exportData}><Download size={16} /> Скачать</button>
        </Row>
        <Row title="Сбросить оформление" desc="Вернуть стандартные настройки">
          <button type="button" className="btn btn-ghost" onClick={() => { updateSettings(DEFAULT_SETTINGS); toast('Настройки сброшены'); }}><RotateCcw size={16} /> Сбросить</button>
        </Row>
        <Row title="Сбросить прогресс" desc="Выученные слова, повторения и достижения на этом устройстве">
          <button type="button" className="btn btn-danger-ghost" onClick={() => setModal('reset')}><RotateCcw size={16} /> Сбросить</button>
        </Row>
        {user && (
          <Row title="Удалить аккаунт" desc="Навсегда удаляет аккаунт, прогресс и место в рейтинге">
            <button type="button" className="btn btn-danger" onClick={() => setModal('delete')}><Trash2 size={16} /> Удалить</button>
          </Row>
        )}
      </Section>
      <p className="muted small center"><Link to="/privacy" className="link">Политика конфиденциальности</Link> · NeoDeo 2.0</p>

      <Modal open={modal === 'reset'} onClose={() => setModal(null)} title="Сбросить прогресс?"
        actions={<><button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Отмена</button><button type="button" className="btn btn-danger" onClick={() => { resetProgress(); setModal(null); toast('Прогресс на этом устройстве сброшен'); }}>Сбросить</button></>}>
        <p>Выученные слова, очередь повторения, результаты и достижения на этом устройстве будут удалены. {user ? 'Данные в аккаунте снова подтянутся при следующем входе.' : 'Отменить это действие нельзя.'}</p>
      </Modal>
      <DeleteModal open={modal === 'delete'} onClose={() => setModal(null)} onConfirm={async () => { await deleteAccount(); toast('Аккаунт удалён'); navigate('/'); }} />
      <PasswordModal open={modal === 'password'} onClose={() => setModal(null)} />
      {user && <AvatarPicker open={modal === 'avatar'} onClose={() => setModal(null)} />}
    </div>
  );
}

function AccountField({ kind, initial, onSaved }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const err = v && v !== initial ? (kind === 'username' ? checkUsername(v) : checkEmail(v)) : '';
  const save = async (e) => {
    e.preventDefault();
    if (err || !v || v === initial) return;
    setBusy(true);
    try {
      if (kind === 'username') {
        if (!(await backend.usernameAvailable(v.trim()))) throw new Error('username_taken');
        await backend.saveProfile({ username: v.trim() });
        onSaved?.(v.trim());
        toast('Имя изменено', { kind: 'success' });
      } else {
        await backend.updateEmail(v.trim());
        toast('Мы отправили письмо для подтверждения нового адреса', { kind: 'success', ms: 6000 });
        setV('');
      }
    } catch (ex) { toast(humanError(ex), { kind: 'error' }); }
    setBusy(false);
  };
  return (
    <form className="inline-form" onSubmit={save}>
      <input className={cx('input', err && 'invalid')} value={v} onChange={(e) => setV(e.target.value)} placeholder={kind === 'email' ? 'Новая почта' : ''}
        type={kind === 'email' ? 'email' : 'text'} autoComplete={kind === 'email' ? 'email' : 'nickname'} maxLength={kind === 'email' ? 254 : 20} aria-label={kind === 'email' ? 'Новая почта' : 'Имя пользователя'} />
      <button type="submit" className="btn btn-secondary" disabled={!!err || !v || v === initial || busy}>{kind === 'email' ? <Mail size={16} /> : null}Сохранить</button>
      {err && <span className="field-err">{err}</span>}
    </form>
  );
}

function PasswordModal({ open, onClose }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const sc = passwordScore(pw);
  const submit = async (e) => {
    e.preventDefault();
    if (!sc.ok || pw !== pw2) return;
    setBusy(true);
    try { await backend.updatePassword(pw); toast('Пароль изменён', { kind: 'success' }); setPw(''); setPw2(''); onClose(); }
    catch (ex) { toast(humanError(ex), { kind: 'error' }); }
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={onClose} title="Новый пароль">
      <form className="form" onSubmit={submit}>
        <label className="field"><span>Новый пароль</span>
          <input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={8} maxLength={72} required />
        </label>
        {pw && <PasswordMeter sc={sc} />}
        <label className="field"><span>Повторите пароль</span>
          <input className={cx('input', pw2 && pw2 !== pw && 'invalid')} type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" maxLength={72} required />
        </label>
        <button type="submit" className="btn btn-primary btn-block" disabled={!sc.ok || pw !== pw2 || busy}>Сохранить пароль</button>
      </form>
    </Modal>
  );
}

function DeleteModal({ open, onClose, onConfirm }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const sub = usePremium().info?.subscription;
  const paying = sub && ['active', 'trialing', 'past_due'].includes(sub.status) && !sub.cancel_at_period_end;
  return (
    <Modal open={open} onClose={onClose} title="Удалить аккаунт навсегда?"
      actions={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Отмена</button>
        <button type="button" className="btn btn-danger" disabled={text.trim().toUpperCase() !== 'УДАЛИТЬ' || busy}
          onClick={async () => { setBusy(true); try { await onConfirm(); onClose(); } catch (e) { toast(humanError(e), { kind: 'error' }); } setBusy(false); }}>
          Удалить навсегда
        </button>
      </>}>
      <p>Аккаунт, весь прогресс, результаты и место в рейтинге будут удалены без возможности восстановления.</p>
      {paying && <p className="field-err">У вас действует подписка NeoDeo Plus. Удаление аккаунта её не отменяет — сначала отмените подписку на странице <Link to="/premium" className="link" onClick={onClose}>NeoDeo Plus</Link>, иначе списания продолжатся.</p>}
      <label className="field"><span>Введите слово <b>УДАЛИТЬ</b> для подтверждения</span>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
      </label>
    </Modal>
  );
}

export function PasswordMeter({ sc }) {
  return (
    <div className="pw-meter" aria-live="polite">
      <div className="pw-bars">{[0, 1, 2, 3].map((i) => <span key={i} className={cx(i < Math.max(1, sc.score) && `on s${sc.score}`)} />)}</div>
      <span className="small">{sc.label}{sc.tips.length ? ` — добавьте: ${sc.tips.join(', ')}` : ''}</span>
    </div>
  );
}

export { LevelBadge };
