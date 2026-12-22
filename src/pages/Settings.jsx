// Настройки: оформление, обучение, напоминания, аккаунт и данные
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Sun, Moon, Monitor, Palette, Type, Volume2, Bell, User, Database, Download, Trash2, RotateCcw, KeyRound, Mail, LogOut, Check, ShieldCheck, ImagePlus, X } from 'lucide-react';
import { Avatar } from '../components/Avatar.jsx';
import { AvatarPicker } from '../components/AvatarPicker.jsx';
import { useStore, updateSettings, updateProfile, resetProgress, getState, switchLanguage, DEFAULT_SETTINGS } from '../lib/store.js';
import { COURSES, COURSE, LANG } from '../data/course.js';
import { useAuth } from '../lib/auth.jsx';
import { backend, accountsEnabled, emailReady, humanError } from '../lib/backend.js';
import { PageHeader, Segmented, Switch, Modal, LevelBadge } from '../components/ui.jsx';
import { getVoices, onVoices, speak, canSpeak } from '../lib/speech.js';
import { checkUsername, checkEmail, passwordScore } from '../lib/validate.js';
import { LEVELS, DAILY_GOALS, shownLevel } from '../data/index.js';
import { IS_APP } from '../lib/app.js';
import { shareFile } from '../lib/native.js';
import { toast } from '../lib/toast.js';
import { usePremium } from '../lib/premium.js';
import { cx } from '../lib/utils.js';
import { t, UI } from '../i18n/index.js';
import { UiLangChoice } from '../components/UiLang.jsx';
import { useMfaGate } from '../components/MfaGate.jsx';

const ACCENTS = [
  { id: 'orange', name: t('Оранжевый') }, { id: 'blue', name: t('Синий') }, { id: 'green', name: t('Зелёный') },
  { id: 'violet', name: t('Фиолетовый') }, { id: 'pink', name: t('Розовый') }, { id: 'teal', name: t('Бирюзовый') },
];
const SCALES = [{ value: 0.9, label: 'S' }, { value: 1, label: 'M' }, { value: 1.12, label: 'L' }, { value: 1.25, label: 'XL' }];
const DAYS = [t('Пн'), t('Вт'), t('Ср'), t('Чт'), t('Пт'), t('Сб'), t('Вс')];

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
  return <Switch checked={on} disabled={busy} onChange={change} label={t('Статус в сети')} />;
}

// Кого человек заблокировал; если никого — строки нет
function BlockedRow() {
  const [list, setList] = useState([]);
  useEffect(() => {
    let alive = true;
    backend.blockedList().then((l) => alive && setList(l || [])).catch(() => {});
    return () => { alive = false; };
  }, []);
  const unblock = async (name) => {
    try {
      await backend.unblockUser(name);
      setList((l) => l.filter((x) => x.username !== name));
      toast(t('{name} больше не заблокирован(а)', { name }), { kind: 'success' });
    } catch (e) { toast(humanError(e), { kind: 'error' }); }
  };
  if (!list.length) return null;
  return (
    <Row title={t('Заблокированные')} desc={t('Они не могут звать вас в друзья, и вы не видите их в рейтинге')} wide>
      <div className="row gap-s wrap">
        {list.map((x) => (
          <button key={x.username} type="button" className="btn btn-secondary btn-sm" onClick={() => unblock(x.username)}
            aria-label={t('Разблокировать {name}', { name: x.username })}>{x.username} <X size={15} /></button>
        ))}
      </div>
    </Row>
  );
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
    if (!user || IS_APP) { setIsAdmin(false); return undefined; }
    let alive = true;
    backend.adminStatus().then((st) => alive && setIsAdmin(!!st?.admin)).catch(() => {});
    return () => { alive = false; };
  }, [user]);

  const set = (patch) => updateSettings(patch);
  const exportData = () => {
    const name = `neodeo-${new Date().toISOString().slice(0, 10)}.json`;
    const json = JSON.stringify({ exportedAt: new Date().toISOString(), account: user ? { email: user.email, username: profile?.username } : null, data: getState() }, null, 2);
    if (shareFile) { shareFile(name, json).catch((e) => toast(humanError(e), { kind: 'error' })); return; }
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="settings">
      <PageHeader title={t('Настройки')} subtitle={t('Сделайте NeoDeo удобным для себя. Изменения сохраняются сразу.')} />

      <Section icon={Palette} title={t('Оформление')}>
        <Row title={t('Тема')}>
          <Segmented value={s.theme} onChange={(v) => set({ theme: v })} label={t('Тема')} options={[
            { value: 'light', label: t('Светлая'), icon: <Sun size={15} /> },
            { value: 'dark', label: t('Тёмная'), icon: <Moon size={15} /> },
            { value: 'system', label: t('Авто'), icon: <Monitor size={15} /> },
          ]} />
        </Row>
        <Row title={t('Цвет акцента')}>
          <div className="swatches" role="radiogroup" aria-label={t('Цвет акцента')}>
            {ACCENTS.map((a) => (
              <button key={a.id} type="button" role="radio" aria-checked={s.accent === a.id} aria-label={a.name} title={a.name}
                className={cx('swatch', `sw-${a.id}`, s.accent === a.id && 'on')} onClick={() => set({ accent: a.id })}>
                {s.accent === a.id && <Check size={16} />}
              </button>
            ))}
          </div>
        </Row>
        <Row title={t('Размер текста')} desc={t('Масштаб всего интерфейса')}>
          <Segmented value={SCALES.reduce((b, x) => (Math.abs(x.value - s.textScale) < Math.abs(b.value - s.textScale) ? x : b)).value} onChange={(v) => set({ textScale: v })} label={t('Размер текста')} options={SCALES} />
        </Row>
        <Row title={t('Шрифт')}>
          <Segmented value={s.font} onChange={(v) => set({ font: v })} label={t('Шрифт')} options={[
            { value: 'onest', label: 'Onest' }, { value: 'system', label: t('Системный') }, { value: 'serif', label: t('С засечками') },
          ]} />
        </Row>
        <Row title={t('Углы')}>
          <Segmented value={s.radius} onChange={(v) => set({ radius: v })} label={t('Углы')} options={[{ value: 'soft', label: t('Скруглённые') }, { value: 'sharp', label: t('Строгие') }]} />
        </Row>
        <Row title={t('Плотность')} desc={t('Компактный режим помещает больше на экран')}>
          <Segmented value={s.density} onChange={(v) => set({ density: v })} label={t('Плотность')} options={[{ value: 'normal', label: t('Обычная') }, { value: 'compact', label: t('Компактная') }]} />
        </Row>
        <Row title={t('Анимации')} desc={t('«Как в системе» учитывает настройку «Уменьшить движение»')}>
          <Segmented value={s.motion} onChange={(v) => set({ motion: v })} label={t('Анимации')} options={[
            { value: 'full', label: t('Все') }, { value: 'system', label: t('Как в системе') }, { value: 'reduced', label: t('Минимум') },
          ]} />
        </Row>
      </Section>

      <Section icon={Type} title={t('Обучение')}>
        <Row title={IS_APP ? t('Язык приложения') : t('Язык сайта')} desc={t('Язык меню и объяснений: переводы слов, грамматика, задания')}>
          <UiLangChoice />
        </Row>
        {Object.keys(COURSES).length > 1 && (
        <Row title={t('Изучаемый язык')} desc={t('Прогресс по каждому языку хранится отдельно. Опыт и серия общие')}>
          <Segmented label={t('Изучаемый язык')} value={LANG} onChange={switchLanguage} options={Object.values(COURSES).map((c) => ({ value: c.id, label: `${c.flag} ${c.name}` }))} />
        </Row>
        )}
        <Row title={t('Мой уровень')} desc={t('Подстраивает главную и курс')}>
          <Segmented value={shownLevel(p.level) || 'A1'} onChange={(v) => updateProfile({ level: v })} label={t('Уровень')} options={LEVELS.map((l) => ({ value: l.id, label: l.id }))} />
        </Row>
        <Row title={t('Цель дня')} desc={DAILY_GOALS.find((g) => g.xp === p.dailyGoal)?.desc}>
          <Segmented value={p.dailyGoal} onChange={(v) => updateProfile({ dailyGoal: v })} label={t('Цель дня')} options={DAILY_GOALS.map((g) => ({ value: g.xp, label: `${g.xp} XP` }))} />
        </Row>
        <Row title={t('Длина упражнения')} desc={t('Сколько заданий в одном подходе')}>
          <Segmented value={s.sessionLen} onChange={(v) => set({ sessionLen: v })} label={t('Длина упражнения')} options={[{ value: 6, label: '6' }, { value: 8, label: '8' }, { value: 12, label: '12' }]} />
        </Row>
        {UI !== 'en' && (
        <Row title={t('Произношение русскими буквами')} desc={LANG === 'en' ? t('Подсказка вида [хэллоу] у слов A1') : t('Подсказка вида [худэморхэн] у слов A1')}>
          <Switch checked={s.translit} onChange={(v) => set({ translit: v })} label={t('Транскрипция')} />
        </Row>
        )}
        <Row title={t('Озвучивать автоматически')} desc={t('Слова и фразы звучат сами при показе')}>
          <Switch checked={s.autoplay} onChange={(v) => set({ autoplay: v })} label={t('Автоозвучка')} />
        </Row>
        <Row title={t('Звуки ответов')}>
          <Switch checked={s.sounds} onChange={(v) => set({ sounds: v })} label={t('Звуки')} />
        </Row>
      </Section>

      <Section icon={Volume2} title={t('Голос')}>
        {!canSpeak && <p className="muted small">{t('Ваш браузер не поддерживает озвучку.')}</p>}
        <Row title={t('Скорость речи')} desc={`${s.rate.toFixed(2)}×`}>
          <input type="range" className="range" min="0.6" max="1.2" step="0.05" value={s.rate} onChange={(e) => set({ rate: +e.target.value })} aria-label={t('Скорость речи')} />
        </Row>
        <Row title={t('Голос')} desc={voices.length ? t('Голосов ({lang}): {n}', { lang: (UI === 'en' ? COURSE.name : COURSE.name.toLowerCase()), n: voices.length }) : t('Голоса ({lang}) не найдены — установите их в настройках системы', { lang: (UI === 'en' ? COURSE.name : COURSE.name.toLowerCase()) })}>
          <div className="row gap-s wrap">
            <select className="select" value={s.voice} onChange={(e) => set({ voice: e.target.value })} aria-label={t('Голос')}>
              <option value="">{t('Автоматически')}</option>
              {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}
            </select>
            <button type="button" className="btn btn-secondary" onClick={() => speak(LANG === 'en' ? 'Good morning! How are you today?' : 'Goedemorgen! Hoe gaat het met je?')}>{t('Проверить')}</button>
          </div>
        </Row>
      </Section>

      <Section icon={Bell} title={t('Расписание и напоминания')} id="reminders">
        <Row title={t('Дни занятий')} desc={t('В эти дни мы напомним, если вы ещё не занимались')} wide>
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
        <Row title={t('Время напоминания')} desc={t('Часовой пояс: {tz}', { tz: p.timezone })}>
          <select className="select" value={p.reminderHour} onChange={(e) => updateProfile({ reminderHour: +e.target.value })} aria-label={t('Время напоминания')}>
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
          </select>
        </Row>
        <Row title={t('Напоминания на почту')} desc={!user ? t('Нужен аккаунт') : emailReady ? t('Письма придут на {email}. Отписаться можно в любом письме.', { email: user.email }) : t('Скоро: письма начнут приходить, как только мы подключим почтовый сервис. Настройка сохранится.')}>
          <Switch checked={!!(user && p.emailReminders)} disabled={!user} onChange={(v) => updateProfile({ emailReminders: v })} label={t('Напоминания на почту')} />
        </Row>
      </Section>

      {accountsEnabled && (
        <Section icon={User} title={t('Аккаунт')}>
          {user ? (
            <>
              <Row title={t('Аватарка')} desc={t('Видна всем в рейтинге и профиле')}>
                <button type="button" className="btn btn-secondary" onClick={() => setModal('avatar')}>
                  <Avatar name={profile?.username} avatar={profile?.avatar} size={22} /> <ImagePlus size={16} /> {t('Изменить')}
                </button>
              </Row>
              <Row title={t('Показывать друзьям, что я в сети')} desc={t('Друзья видят «в сети» и когда вы заходили в последний раз. Остальным это не видно никогда')}>
                <OnlineSwitch initial={profile?.showOnline !== false} />
              </Row>
              <BlockedRow />
              <Row title={t('Имя пользователя')} desc={t('Видно в рейтинге')}><AccountField kind="username" initial={profile?.username || ''} onSaved={setUsername} /></Row>
              <Row title={t('Почта')} desc={user.email}><AccountField kind="email" initial="" /></Row>
              <Row title={t('Пароль')}><button type="button" className="btn btn-secondary" onClick={() => setModal('password')}><KeyRound size={16} /> {t('Сменить пароль')}</button></Row>
              {isAdmin && (
                <Row title={t('Админ-панель')} desc={t('Пользователи, блокировка и удаление. Вход с кодом из приложения')}>
                  <Link to="/admin" className="btn btn-secondary"><ShieldCheck size={16} /> {t('Открыть')}</Link>
                </Row>
              )}
              <Row title={t('Выйти из аккаунта')} desc={t('Прогресс останется на сервере')}>
                <button type="button" className="btn btn-ghost" onClick={async () => { await signOut(); navigate('/'); }}><LogOut size={16} /> {t('Выйти')}</button>
              </Row>
            </>
          ) : (
            <Row title={t('Вы не вошли')} desc={t('Создайте бесплатный аккаунт, чтобы сохранить прогресс и попасть в рейтинг')}>
              <Link to="/auth?mode=register" className="btn btn-primary">{t('Создать аккаунт')}</Link>
            </Row>
          )}
        </Section>
      )}

      <Section icon={Database} title={t('Данные')}>
        <Row title={t('Скачать мои данные')} desc={t('Прогресс и настройки в формате JSON')}>
          <button type="button" className="btn btn-secondary" onClick={exportData}><Download size={16} /> {t('Скачать')}</button>
        </Row>
        <Row title={t('Сбросить оформление')} desc={t('Вернуть стандартные настройки')}>
          <button type="button" className="btn btn-ghost" onClick={() => { updateSettings({ ...DEFAULT_SETTINGS, ui: s.ui, uiAt: s.uiAt }); toast(t('Настройки сброшены')); }}><RotateCcw size={16} /> {t('Сбросить')}</button>
        </Row>
        <Row title={t('Сбросить прогресс')} desc={t('Выученные слова, повторения и достижения')}>
          <button type="button" className="btn btn-danger-ghost" onClick={() => setModal('reset')}><RotateCcw size={16} /> {t('Сбросить')}</button>
        </Row>
        {user && (
          <Row title={t('Удалить аккаунт')} desc={t('Навсегда удаляет аккаунт, прогресс и место в рейтинге')}>
            <button type="button" className="btn btn-danger" onClick={() => setModal('delete')}><Trash2 size={16} /> {t('Удалить')}</button>
          </Row>
        )}
      </Section>
      <p className="muted small center"><Link to="/privacy" className="link">{t('Политика конфиденциальности')}</Link> · NeoDeo 2.0</p>

      <Modal open={modal === 'reset'} onClose={() => setModal(null)} title={t('Сбросить прогресс?')}
        actions={<><button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>{t('Отмена')}</button><button type="button" className="btn btn-danger" onClick={() => { resetProgress({ keepXp: !!user }); setModal(null); toast(t('Прогресс сброшен')); }}>{t('Сбросить')}</button></>}>
        <p>{user ? t('Выученные слова, очередь повторения, результаты и достижения будут удалены — и здесь, и в вашем аккаунте. Опыт, серия и место в рейтинге останутся.') : t('Выученные слова, опыт, очередь повторения, результаты и достижения на этом устройстве будут удалены.')} {t('Отменить это действие нельзя.')}</p>
      </Modal>
      <DeleteModal open={modal === 'delete'} onClose={() => setModal(null)} onConfirm={async () => { await deleteAccount(); toast(t('Аккаунт удалён')); navigate('/'); }} />
      <PasswordModal open={modal === 'password'} onClose={() => setModal(null)} />
      {user && <AvatarPicker open={modal === 'avatar'} onClose={() => setModal(null)} />}
    </div>
  );
}

function AccountField({ kind, initial, onSaved }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const mfa = useMfaGate();
  const needCode = kind === 'email' && mfa.need;
  const err = v && v !== initial ? (kind === 'username' ? checkUsername(v) : checkEmail(v)) : '';
  const save = async (e) => {
    e.preventDefault();
    if (err || !v || v === initial || (needCode && !mfa.ready)) return;
    setBusy(true);
    try {
      if (kind === 'username') {
        if (!(await backend.usernameAvailable(v.trim()))) throw new Error('username_taken');
        await backend.saveProfile({ username: v.trim() });
        onSaved?.(v.trim());
        toast(t('Имя изменено'), { kind: 'success' });
      } else {
        await mfa.confirm();
        await backend.updateEmail(v.trim());
        toast(t('Мы отправили письмо для подтверждения нового адреса'), { kind: 'success', ms: 6000 });
        setV('');
      }
    } catch (ex) { toast(humanError(ex), { kind: 'error' }); }
    setBusy(false);
  };
  return (
    <form className="inline-form" onSubmit={save}>
      <input className={cx('input', err && 'invalid')} value={v} onChange={(e) => setV(e.target.value)} placeholder={kind === 'email' ? t('Новая почта') : ''}
        type={kind === 'email' ? 'email' : 'text'} autoComplete={kind === 'email' ? 'email' : 'nickname'} maxLength={kind === 'email' ? 254 : 20} aria-label={kind === 'email' ? t('Новая почта') : t('Имя пользователя')} />
      <button type="submit" className="btn btn-secondary" disabled={!!err || !v || v === initial || busy || (needCode && !mfa.ready)}>{kind === 'email' ? <Mail size={16} /> : null}{t('Сохранить')}</button>
      {err && <span className="field-err">{err}</span>}
      {kind === 'email' && v && v !== initial && mfa.field}
    </form>
  );
}

function PasswordModal({ open, onClose }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const mfa = useMfaGate();
  const sc = passwordScore(pw);
  const submit = async (e) => {
    e.preventDefault();
    if (!sc.ok || pw !== pw2 || !mfa.ready) return;
    setBusy(true);
    try { await mfa.confirm(); await backend.updatePassword(pw); toast(t('Пароль изменён'), { kind: 'success' }); setPw(''); setPw2(''); onClose(); }
    catch (ex) { toast(humanError(ex), { kind: 'error' }); }
    setBusy(false);
  };
  return (
    <Modal open={open} onClose={onClose} title={t('Новый пароль')}>
      <form className="form" onSubmit={submit}>
        <label className="field"><span>{t('Новый пароль')}</span>
          <input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={8} maxLength={72} required />
        </label>
        {pw && <PasswordMeter sc={sc} />}
        <label className="field"><span>{t('Повторите пароль')}</span>
          <input className={cx('input', pw2 && pw2 !== pw && 'invalid')} type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" maxLength={72} required />
        </label>
        {mfa.field}
        <button type="submit" className="btn btn-primary btn-block" disabled={!sc.ok || pw !== pw2 || busy || !mfa.ready}>{t('Сохранить пароль')}</button>
      </form>
    </Modal>
  );
}

export function DeleteModal({ open, onClose, onConfirm }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const sub = usePremium().info?.subscription;
  const paying = sub && ['active', 'trialing', 'past_due'].includes(sub.status) && !sub.cancel_at_period_end;
  return (
    <Modal open={open} onClose={onClose} title={t('Удалить аккаунт навсегда?')}
      actions={<>
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t('Отмена')}</button>
        <button type="button" className="btn btn-danger" disabled={text.trim().toUpperCase() !== t('УДАЛИТЬ') || busy}
          onClick={async () => { setBusy(true); try { await onConfirm(); onClose(); } catch (e) { toast(humanError(e), { kind: 'error' }); } setBusy(false); }}>
          {t('Удалить навсегда')}
        </button>
      </>}>
      <p>{t('Аккаунт, весь прогресс, результаты и место в рейтинге будут удалены без возможности восстановления.')}</p>
      {paying && IS_APP && <p className="field-err">{t('У вас действует подписка, оформленная на сайте neodeo.nl. Удаление аккаунта её не отменяет — сначала отмените её на сайте, иначе списания продолжатся.')}</p>}
      {paying && !IS_APP && <p className="field-err">{t('У вас действует подписка NeoDeo Plus. Удаление аккаунта её не отменяет — сначала отмените подписку на странице {link}, иначе списания продолжатся.', { link: <Link to="/premium" className="link" onClick={onClose}>NeoDeo Plus</Link> })}</p>}
      <label className="field"><span>{t('Введите слово {word} для подтверждения', { word: <b>{t('УДАЛИТЬ')}</b> })}</span>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
      </label>
    </Modal>
  );
}

export function PasswordMeter({ sc }) {
  return (
    <div className="pw-meter" aria-live="polite">
      <div className="pw-bars">{[0, 1, 2, 3].map((i) => <span key={i} className={cx(i < Math.max(1, sc.score) && `on s${sc.score}`)} />)}</div>
      <span className="small">{sc.label}{sc.tips.length ? ` — ${t('добавьте: {tips}', { tips: sc.tips.join(', ') })}` : ''}</span>
    </div>
  );
}

export { LevelBadge };
