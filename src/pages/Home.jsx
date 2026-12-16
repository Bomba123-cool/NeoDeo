// Главная: цель дня, серия, что учить дальше
import { Link } from 'react-router';
import { motion } from 'motion/react';
import { Flame, Repeat2, ArrowRight, Target, BookOpen, Puzzle, BookText, Music, Trophy, GraduationCap, Hourglass, Swords, Crown } from 'lucide-react';
import { useStore, todayXP, currentStreak, dueIds, knownCount, laterCount } from '../lib/store.js';
import { useAuth } from '../lib/auth.jsx';
import { Ring, Bar, LevelBadge } from '../components/ui.jsx';
import { TOPICS, topicsOf, grammarOf, textsOf, levelInfo, ACHIEVEMENTS, WORDS, CATALOG, isFreeLevel, packInstalled } from '../data/index.js';
import { LockedTopicCard } from '../components/Plus.jsx';
import { greeting, pl, plural, addDays, today, cx } from '../lib/utils.js';
import { accountsEnabled } from '../lib/backend.js';
import { LANG, COURSE } from '../data/course.js';
import { QuestsCard, ChestCard, ChestHint, LevelStat, WhatsNew } from '../components/HomeExtras.jsx';
import { NewBadge } from '../components/NewBadge.jsx';

const stagger = { animate: { transition: { staggerChildren: 0.05 } } };
const rise = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.2, 0.7, 0.2, 1] } } };

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export function topicProgress(s, t) {
  return t.words.filter((w) => s.known[w.id]).length / t.words.length;
}

function nextStep(s) {
  const level = s.profile.level || 'A1';
  const due = dueIds(s).length;
  if (!isFreeLevel(level) && !packInstalled()) {
    if (due) return { to: '/review', icon: Repeat2, title: `Повторить ${pl(due, 'слово', 'слова', 'слов')}`, text: 'Закрепите изученное.', cta: 'Повторить' };
    return { to: '/premium', icon: Crown, emoji: '👑', title: `Уровень ${level} — в NeoDeo Plus`, text: 'Темы, грамматика, тексты и песни уровней B1–B2 открываются с подпиской. Уровни A1–A2 остаются бесплатными.', cta: 'Подробнее' };
  }
  if (due >= 5) return { to: '/review', icon: Repeat2, title: `Повторить ${pl(due, 'слово', 'слова', 'слов')}`, text: 'Интервальное повторение закрепит слова в долгой памяти.', cta: 'Повторить' };
  const topic = topicsOf(level).find((t) => topicProgress(s, t) < 0.8);
  const lesson = grammarOf(level).find((g) => !s.done[`grammar:${g.id}`]);
  const learned = topic ? topicProgress(s, topic) : 1;
  if (topic && (!lesson || learned < 0.5 || Object.keys(s.done).length % 2 === 1)) {
    return { to: `/topic/${topic.id}/lesson`, icon: BookOpen, emoji: topic.icon, title: topic.title, text: learned ? `Выучено ${Math.round(learned * 100)}% слов темы. Продолжим!` : 'Новая тема: слова, аудирование и письмо.', cta: learned ? 'Продолжить урок' : 'Начать урок' };
  }
  if (lesson) return { to: `/grammar/${lesson.id}`, icon: Puzzle, emoji: lesson.icon, title: lesson.title, text: lesson.summary, cta: 'Открыть урок' };
  const text = textsOf(level).find((t) => !s.done[`text:${t.id}`]);
  if (text) return { to: `/texts/${text.id}`, icon: BookText, emoji: text.icon, title: text.title, text: 'Прочитайте текст и ответьте на вопросы.', cta: 'Читать' };
  if (due) return { to: '/review', icon: Repeat2, title: `Повторить ${pl(due, 'слово', 'слова', 'слов')}`, text: 'Закрепите изученное.', cta: 'Повторить' };
  return { to: '/learn', icon: GraduationCap, title: 'Уровень почти пройден!', text: 'Загляните в курс и выберите следующий уровень.', cta: 'К курсу' };
}

export default function Home() {
  const s = useStore();
  const { user, profile } = useAuth();
  const xpToday = todayXP(s);
  const goal = s.profile.dailyGoal;
  const streak = currentStreak(s);
  const due = dueIds(s).length;
  const unfinished = laterCount(s);
  const known = knownCount(s);
  const level = s.profile.level || 'A1';
  const step = nextStep(s);
  const [nlHi, ruHi] = greeting();
  const name = profile?.username;

  // Неделя: были ли занятия
  const t = today();
  const dow = (new Date().getDay() + 6) % 7;
  const week = WEEKDAYS.map((d, i) => {
    const day = addDays(t, i - dow);
    return { d, active: (s.daily[day] || 0) > 0, today: day === t, future: day > t };
  });

  const levelWords = WORDS.filter((w) => w.level === level);
  const levelPct = levelWords.filter((w) => s.known[w.id]).length / levelWords.length;
  const recent = Object.entries(s.achievements).sort((a, b) => b[1].localeCompare(a[1])).slice(0, 3)
    .map(([id]) => ACHIEVEMENTS.find((a) => a.id === id)).filter(Boolean);
  const StepIcon = step.icon;

  return (
    <motion.div className="home" variants={stagger} initial="initial" animate="animate">
      <motion.section variants={rise} className="hero">
        <div>
          <p className="eyebrow" lang={LANG}>{nlHi}{name ? `, ${name}` : ''}!</p>
          <h1>{ruHi}{name ? `, ${name}` : ''}. <span className="muted">Готовы к новым словам?</span></h1>
        </div>
        {!s.profile.level && (
          <Link to="/test" className="btn btn-secondary"><GraduationCap size={18} /> Узнать свой уровень</Link>
        )}
      </motion.section>

      <ChestCard />
      <WhatsNew />

      <div className="home-grid">
        <motion.section variants={rise} className="card next-card">
          <div className="next-icon">{step.emoji || <StepIcon size={26} />}</div>
          <div className="next-body">
            <span className="eyebrow">Следующий шаг</span>
            <h2>{step.title}</h2>
            <p className="muted">{step.text}</p>
          </div>
          <Link to={step.to} className="btn btn-primary btn-lg">{step.cta} <ArrowRight size={18} /></Link>
        </motion.section>

        <motion.section variants={rise} className="card goal-card">
          <Ring value={xpToday / goal} size={112} stroke={11} className={cx(xpToday >= goal && 'done')}>
            <div className="goal-center"><b>{xpToday}</b><span>из {goal} XP</span></div>
          </Ring>
          <div>
            <h3>Цель дня</h3>
            <p className="muted small">{xpToday >= goal ? 'Выполнено! Можно отдохнуть или продолжить.' : `Ещё ${goal - xpToday} XP до цели.`}</p>
            <div className="week">
              {week.map((w) => (
                <span key={w.d} className={cx('week-day', w.active && 'on', w.today && 'today', w.future && 'future')}>
                  <i>{w.active ? <Flame size={12} /> : null}</i>{w.d}
                </span>
              ))}
            </div>
            <ChestHint />
          </div>
        </motion.section>

        <motion.div variants={rise} className="stat-row">
          <div className="stat"><Flame size={20} className="c-streak" /><b>{streak}</b><span>{plural(streak, 'день', 'дня', 'дней')} подряд</span></div>
          <div className="stat"><BookOpen size={20} className="c-accent" /><b>{known}</b><span>{plural(known, 'слово', 'слова', 'слов')} выучено</span></div>
          <LevelStat />
        </motion.div>

        <motion.div variants={rise} className="quests-wrap"><QuestsCard /></motion.div>

        <motion.section variants={rise} className="card level-card">
          <div className="row between">
            <h3>Ваш уровень <LevelBadge level={level} /></h3>
            <Link to={`/learn?level=${level}`} className="link">Открыть</Link>
          </div>
          <p className="muted small">{levelInfo(level).name} — {levelInfo(level).desc}</p>
          <Bar value={levelPct} />
          <p className="small muted">Выучено {Math.round(levelPct * 100)}% слов уровня</p>
        </motion.section>
      </div>

      <motion.h2 variants={rise} className="section-title">Тренировки</motion.h2>
      <motion.div variants={rise} className="tiles">
        <Link to="/review" className="tile">
          <span className="tile-icon t-blue"><Repeat2 size={22} /></span>
          <b>Повторение</b>
          <span className="muted small">{due ? `${pl(due, 'слово ждёт', 'слова ждут', 'слов ждут')} повторения` : 'Сегодня всё повторено'}</span>
        </Link>
        <Link to="/unfinished" className="tile">
          <span className="tile-icon t-amber"><Hourglass size={22} /></span>
          <b>Незаконченное</b>
          <span className="muted small">{unfinished ? `${pl(unfinished, 'упражнение ждёт', 'упражнения ждут', 'упражнений ждут')} продолжения` : 'Всё доведено до конца'}</span>
        </Link>
        <Link to="/friends" className="tile">
          <span className="tile-icon t-red"><Swords size={22} /></span>
          <b>Вызов друзьям <NewBadge id="friends" /></b>
          <span className="muted small">Дуэли и недельные гонки с друзьями</span>
        </Link>
        <Link to="/challenge" className="tile">
          <span className="tile-icon t-orange"><Target size={22} /></span>
          <b>Вызов дня</b>
          <span className="muted small">10 заданий на время — одинаковые для всех</span>
        </Link>
        <Link to="/grammar" className="tile">
          <span className="tile-icon t-violet"><Puzzle size={22} /></span>
          <b>Грамматика</b>
          <span className="muted small">{grammarOf(level).filter((g) => s.done[`grammar:${g.id}`]).length} из {grammarOf(level).length} уроков уровня {level}</span>
        </Link>
        <Link to="/texts" className="tile">
          <span className="tile-icon t-green"><BookText size={22} /></span>
          <b>Тексты и диалоги</b>
          <span className="muted small">Чтение с озвучкой и вопросами</span>
        </Link>
        {COURSE.music && <Link to="/music" className="tile">
          <span className="tile-icon t-pink"><Music size={22} /></span>
          <b>Музыка</b>
          <span className="muted small">Хиты на нидерландском: слушаем и разбираем слова</span>
        </Link>}
        <Link to="/leaders" className="tile">
          <span className="tile-icon t-gold"><Trophy size={22} /></span>
          <b>Рейтинг</b>
          <span className="muted small">Кто набрал больше всех опыта за неделю</span>
        </Link>
      </motion.div>

      {accountsEnabled && !user && (
        <motion.section variants={rise} className="card cta-card">
          <Trophy size={28} />
          <div>
            <h3>Сохраните прогресс и соревнуйтесь</h3>
            <p className="muted small">Бесплатный аккаунт: синхронизация между устройствами, рейтинг и напоминания на почту.</p>
          </div>
          <Link to="/auth?mode=register" className="btn btn-primary">Создать аккаунт</Link>
        </motion.section>
      )}

      {recent.length > 0 && (
        <motion.section variants={rise}>
          <div className="row between"><h2 className="section-title">Последние достижения</h2><Link to="/profile" className="link">Все</Link></div>
          <div className="ach-row">
            {recent.map((a) => <div key={a.id} className="ach on"><span className="ach-icon">{a.icon}</span><b>{a.title}</b></div>)}
          </div>
        </motion.section>
      )}

      <motion.h2 variants={rise} className="section-title">Темы уровня {level}</motion.h2>
      <motion.div variants={rise} className="topic-grid">
        {topicsOf(level).map((t) => <TopicCard key={t.id} t={t} s={s} />)}
        {!packInstalled() && CATALOG.topics.filter((t) => t.level === level).map((t) => <LockedTopicCard key={t.id} t={t} />)}
      </motion.div>
      <p className="muted small center mt">
        Всего в курсе {TOPICS.length + (packInstalled() ? 0 : CATALOG.topics.length)} тем и {WORDS.length + (packInstalled() ? 0 : CATALOG.topics.reduce((n, t) => n + t.count, 0))} слов.
      </p>
    </motion.div>
  );
}

export function TopicCard({ t, s }) {
  const p = topicProgress(s, t);
  return (
    <Link to={`/topic/${t.id}`} className="topic-card">
      <span className="topic-emoji">{t.icon}</span>
      <span className="topic-text">
        <b>{t.title}</b>
        <span className="muted small" lang={LANG}>{t.nl}</span>
      </span>
      <Ring value={p} size={38} stroke={4}>{p >= 1 ? '✓' : null}</Ring>
    </Link>
  );
}
