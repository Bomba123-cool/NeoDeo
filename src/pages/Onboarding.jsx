// Первый запуск: цели, уровень, ритм занятий, напоминания и аккаунт
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Sprout, GraduationCap, ListChecks, Bell, Mail, Check } from 'lucide-react';
import { GOALS, DAILY_GOALS, LEVELS, WORDS, GRAMMAR } from '../data/index.js';
import { IS_APP } from '../lib/app.js';
import { useStore, updateProfile, setOnboarded, getState } from '../lib/store.js';
import { currentStep } from '../lib/path.js';
import { accountsEnabled, emailReady } from '../lib/backend.js';
import { useAuth } from '../lib/auth.jsx';
import { RegisterForm } from './Auth.jsx';
import { Switch, LevelBadge } from '../components/ui.jsx';
import { cx, userTimezone } from '../lib/utils.js';
import { COURSE, COURSES, LANG, saveLang } from '../data/course.js';
import { t } from '../i18n/index.js';
import { Neo } from '../components/Neo.jsx';
import { UiLangChoice } from '../components/UiLang.jsx';

const DAYS = [t('Пн'), t('Вт'), t('Ср'), t('Чт'), t('Пт'), t('Сб'), t('Вс')];
const HOURS = [7, 8, 9, 12, 13, 17, 18, 19, 20, 21, 22];

export default function Onboarding() {
  const navigate = useNavigate();
  const p = useStore((s) => s.profile);
  const { user } = useAuth();
  const [params] = useSearchParams();
  // После выбора другого языка страница перезагружается и продолжает со следующего шага
  const [step, setStep] = useState(() => (params.get('lang') === LANG ? 1 : 0));
  const [dir, setDir] = useState(1);
  const [start, setStart] = useState(p.level ? 'pick' : null); // zero | test | pick
  // Список шагов фиксируем при открытии: после регистрации он не должен «прыгать»
  const [steps] = useState(() => ['welcome', 'goals', 'level', 'rhythm', 'remind', ...(accountsEnabled && !user ? ['account'] : [])]);
  const id = steps[step];

  const go = (d) => { setDir(d); setStep((s) => Math.max(0, Math.min(steps.length - 1, s + d))); window.scrollTo({ top: 0 }); };
  const finish = () => {
    if (start === 'zero') updateProfile({ level: 'A1' });
    updateProfile({ timezone: userTimezone() });
    setOnboarded(true);
    // С нуля — сразу первый урок: слова на главной подождут
    const first = start === 'zero' ? currentStep(getState(), 'A1')?.step.to : null;
    navigate(start === 'test' ? '/test' : first || '/', { replace: true });
  };
  const canNext = id === 'goals' ? p.goals.length > 0 : id === 'level' ? !!start && (start !== 'pick' || !!p.level) : id === 'rhythm' ? p.studyDays.length > 0 : true;
  const isLast = step === steps.length - 1;
  const pickLang = (lang) => {
    saveLang(lang);
    if (lang === LANG) { go(1); return; }
    window.location.hash = `#/welcome?lang=${lang}`;
    window.location.reload();
  };

  return (
    <div className="onb">
      <div className="onb-top">
        {step > 0 ? <button type="button" className="icon-btn icon-btn-sm" onClick={() => go(-1)} aria-label={t('Назад')}><ArrowLeft size={18} /></button> : <span />}
        <div className="onb-dots" aria-label={t('Шаг {n} из {total}', { n: step + 1, total: steps.length })}>
          {steps.map((s, i) => <span key={s} className={cx('onb-dot', i <= step && 'on')} />)}
        </div>
        {step > 0 && !isLast ? <button type="button" className="btn btn-ghost btn-sm" onClick={finish}>{t('Пропустить')}</button> : <span />}
      </div>

      <div className="onb-stage">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={id}
            className="onb-step"
            custom={dir}
            initial={{ opacity: 0, x: 40 * dir }}
            animate={{ opacity: 1, x: 0, transition: { duration: 0.32, ease: [0.2, 0.7, 0.2, 1] } }}
            exit={{ opacity: 0, x: -40 * dir, transition: { duration: 0.18 } }}
          >
            {id === 'welcome' && (
              <div className="onb-welcome">
                <div className="onb-ui-lang"><UiLangChoice /></div>
                <motion.div className="onb-neo" initial={{ scale: 0.6, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}><Neo mood="cheer" size={128} /></motion.div>
                <h1>{t('Языки — {accent}', { accent: <span className="accent-text">{IS_APP ? t('с нуля до A2') : t('с нуля до B2')}</span> })}</h1>
                <p className="lead muted">{IS_APP ? t('Слова с картинками, грамматика на русском, произношение и умное повторение. Бесплатно.') : t('Слова с картинками, грамматика на русском, живые тексты, произношение и умное повторение. Бесплатно.')}</p>
                <div className="onb-features">
                  <span>📚 {t('{n}+ слов', { n: Math.floor(WORDS.length / 100) * 100 })}</span><span>🧩 {t('{n} уроков грамматики', { n: GRAMMAR.length })}</span><span>🎧 {t('Аудирование и речь')}</span><span>🔁 {t('Интервальное повторение')}</span>
                </div>
                <h2 className="onb-lang-q">{t('Какой язык будем учить?')}</h2>
                <div className="onb-langs">
                  {Object.values(COURSES).map((c) => (
                    <motion.button key={c.id} type="button" whileTap={{ scale: 0.97 }} className="choice-card onb-lang" onClick={() => pickLang(c.id)}>
                      <span className="onb-lang-flag" aria-hidden="true">{c.flag}</span>
                      <span><b>{c.name}</b><span className="muted small block">{IS_APP ? t('с нуля до A2, на русском') : t('с нуля до B2, на русском')}</span></span>
                      <ArrowRight size={18} />
                    </motion.button>
                  ))}
                </div>
                {accountsEnabled && <p className="small muted">{t('Уже есть аккаунт? {link}', { link: <Link to="/auth?mode=login" className="link" onClick={() => setOnboarded(true)}>{t('Войти')}</Link> })}</p>}
              </div>
            )}

            {id === 'goals' && (
              <>
                <h2>{t('Зачем вы учите {lang}?', { lang: COURSE.acc })}</h2>
                <p className="muted">{t('Можно выбрать несколько — подберём подходящие темы.')}</p>
                <div className="choice-grid">
                  {GOALS.map((g) => {
                    const on = p.goals.includes(g.id);
                    return (
                      <motion.button key={g.id} type="button" whileTap={{ scale: 0.97 }} className={cx('choice-card', on && 'on')} aria-pressed={on}
                        onClick={() => updateProfile({ goals: on ? p.goals.filter((x) => x !== g.id) : [...p.goals, g.id] })}>
                        <span className="choice-emoji">{g.icon}</span>
                        <span><b>{g.title}</b><span className="muted small block">{g.desc}</span></span>
                        <span className="choice-check"><Check size={14} /></span>
                      </motion.button>
                    );
                  })}
                </div>
              </>
            )}

            {id === 'level' && (
              <>
                <h2>{t('Какой у вас уровень?')}</h2>
                <p className="muted">{t('Не уверены — пройдите короткий тест.')}</p>
                <div className="choice-list">
                  <button type="button" className={cx('choice-card', start === 'zero' && 'on')} onClick={() => setStart('zero')}>
                    <span className="choice-emoji"><Sprout size={24} /></span>
                    <span><b>{t('Начинаю с нуля')}</b><span className="muted small block">{t('Начнём с алфавита, приветствий и первых слов')}</span></span>
                  </button>
                  <button type="button" className={cx('choice-card', start === 'test' && 'on')} onClick={() => setStart('test')}>
                    <span className="choice-emoji"><GraduationCap size={24} /></span>
                    <span><b>{t('Немного знаю — пройти тест')}</b><span className="muted small block">{t('3–8 минут, сразу после настройки')}</span></span>
                  </button>
                  <button type="button" className={cx('choice-card', start === 'pick' && 'on')} onClick={() => setStart('pick')}>
                    <span className="choice-emoji"><ListChecks size={24} /></span>
                    <span><b>{t('Знаю свой уровень')}</b><span className="muted small block">{t('Выберите сами')}</span></span>
                  </button>
                </div>
                <AnimatePresence>
                  {start === 'pick' && (
                    <motion.div className="level-pick" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                      {LEVELS.map((l) => (
                        <button key={l.id} type="button" className={cx('level-opt', p.level === l.id && 'on')} onClick={() => updateProfile({ level: l.id })}>
                          <LevelBadge level={l.id} /><b>{l.name}</b>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}

            {id === 'rhythm' && (
              <>
                <h2>{t('Как часто хотите заниматься?')}</h2>
                <p className="muted">{t('Регулярность важнее длительности: 10 минут каждый день лучше, чем час раз в неделю.')}</p>
                <div className="choice-list">
                  {DAILY_GOALS.map((g) => (
                    <button key={g.xp} type="button" className={cx('choice-card row-card', p.dailyGoal === g.xp && 'on')} onClick={() => updateProfile({ dailyGoal: g.xp })}>
                      <span><b>{g.title}</b><span className="muted small block">{g.desc}</span></span>
                      <span className="tag">{g.xp} XP</span>
                    </button>
                  ))}
                </div>
                <h3 className="mt">{t('В какие дни?')}</h3>
                <div className="day-chips">
                  {DAYS.map((d, i) => {
                    const n = i + 1;
                    const on = p.studyDays.includes(n);
                    return <button key={d} type="button" className={cx('day-chip', on && 'on')} aria-pressed={on} onClick={() => updateProfile({ studyDays: on ? p.studyDays.filter((x) => x !== n) : [...p.studyDays, n].sort() })}>{d}</button>;
                  })}
                </div>
              </>
            )}

            {id === 'remind' && (
              <>
                <div className="big-icon"><Bell size={34} /></div>
                <h2>{t('Напоминать о занятиях?')}</h2>
                <p className="muted">{t('Пришлём короткое письмо в выбранное время — только в дни занятий и только если вы ещё не занимались.')}</p>
                <div className="card remind-card">
                  <div className="row between">
                    <span className="row gap-s"><Mail size={18} /> <b>{t('Напоминания на почту')}</b></span>
                    <Switch checked={p.emailReminders} onChange={(v) => updateProfile({ emailReminders: v })} label={t('Напоминания на почту')} />
                  </div>
                  <AnimatePresence>
                    {p.emailReminders && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                        <p className="small muted mt-s">{t('Во сколько?')}</p>
                        <div className="hour-chips">
                          {HOURS.map((h) => <button key={h} type="button" className={cx('day-chip', p.reminderHour === h && 'on')} onClick={() => updateProfile({ reminderHour: h })}>{String(h).padStart(2, '0')}:00</button>)}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                {p.emailReminders && (!accountsEnabled || !emailReady) && <p className="small muted">{t('Письма-напоминания скоро появятся: выбор сохранится, и они начнут приходить автоматически.')}</p>}
                {p.emailReminders && accountsEnabled && !user && <p className="small muted">{t('Для писем понадобится бесплатный аккаунт — создадим его на следующем шаге.')}</p>}
              </>
            )}

            {id === 'account' && (
              <>
                <h2>{t('Создайте бесплатный аккаунт')}</h2>
                <p className="muted">{t('Прогресс сохранится на всех устройствах, появится место в рейтинге и напоминания. Можно и позже.')}</p>
                <RegisterForm compact onDone={finish} />
                <button type="button" className="btn btn-ghost btn-block" onClick={finish}>{t('Продолжить без аккаунта')}</button>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {id !== 'welcome' && id !== 'account' && (
        <div className="onb-foot">
          <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!canNext} onClick={() => (isLast ? finish() : go(1))}>
            {isLast ? (start === 'test' ? t('Перейти к тесту') : t('Начать учиться')) : t('Дальше')} <ArrowRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
