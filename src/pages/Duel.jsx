// Дуэль с другом: создать (сыграть первым) или ответить на вызов
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router';
import { Swords, Languages } from 'lucide-react';
import { Session, SessionTop } from '../exercises/Session.jsx';
import { duelItems } from '../exercises/generators.js';
import { backend, humanError } from '../lib/backend.js';
import { addXP, bumpStat, switchLanguage, claimOnce } from '../lib/store.js';
import { refreshSocial, DUEL_WIN_XP as WIN_BONUS } from '../lib/social.js';
import { useAuth } from '../lib/auth.jsx';
import { Spinner } from '../components/ui.jsx';
import { COURSES, LANG } from '../data/course.js';
import { LEVEL_IDS, isFreeLevel, packInstalled } from '../data/index.js';
import { PlusGate } from '../components/Plus.jsx';
import { fmtTime } from '../lib/utils.js';
import { t } from '../i18n/index.js';

const newSeed = () => (crypto.getRandomValues(new Uint32Array(1))[0] % 2000000000) + 1;

// Пока проверяется вход в аккаунт (после перезагрузки страницы)
function Waiting() {
  return (
    <div className="session">
      <SessionTop title={t('Дуэль')} onClose={() => history.back()} value={0} />
      <div className="session-body center"><Spinner /></div>
    </div>
  );
}

export function DuelNew() {
  const { friend, level } = useParams();
  const [q] = useSearchParams();
  const name = q.get('name') || t('друг');
  const { user, ready } = useAuth();
  const seed = useRef(newSeed()).current;
  const [sent, setSent] = useState(null); // null | 'sending' | 'ok' | текст ошибки
  if (!ready) return <Waiting />;
  if (!user) return <Navigate to="/friends" replace />;
  if (!LEVEL_IDS.includes(level)) return <Navigate to="/friends" replace />;
  if (!isFreeLevel(level) && !packInstalled()) return <PlusGate title={t('Дуэль уровня {level}', { level })} />;

  return (
    <Session
      title={t('Дуэль с {name}', { name })}
      back="/friends"
      make={() => duelItems(seed, level)}
      timer
      retryMistakes={false}
      later={false}
      canRetry={false}
      doneTo="/friends"
      doneLabel={t('К друзьям')}
      onFinish={async (r) => {
        setSent('sending');
        try {
          await backend.duelCreate({ friend, lang: LANG, level, seed, score: r.correct, ms: Math.max(5000, Math.round(r.ms)) });
          bumpStat('duels');
          setSent('ok');
          refreshSocial();
        } catch (e) { setSent(humanError(e)); }
      }}
      resultExtra={() => (
        <div className="duel-note">
          {sent === 'sending' ? <p className="small muted">{t('Отправляем вызов…')}</p>
            : sent === 'ok' ? <p><Swords size={16} /> {t('Вызов отправлен {name}. У друга 48 часов, чтобы ответить. Результат появится в «Вызове друзьям».', { name: <b>{name}</b> })}</p>
              : <p className="small c-bad">{sent}</p>}
        </div>
      )}
    />
  );
}

export function DuelPlay() {
  const { id } = useParams();
  const { user, ready } = useAuth();
  const [duel, setDuel] = useState(undefined);
  const [err, setErr] = useState('');
  const [outcome, setOutcome] = useState(null);

  useEffect(() => {
    if (!user) return;
    backend.duelsList()
      .then((d) => setDuel(d.incoming.find((x) => x.id === id) || null))
      .catch((e) => setErr(humanError(e)));
  }, [id, user]);

  if (!ready) return <Waiting />;
  if (!user) return <Navigate to="/friends" replace />;
  if (err || duel === null || duel === undefined) {
    return (
      <div className="session">
        <SessionTop title={t('Дуэль')} onClose={() => history.back()} value={0} />
        <div className="session-body center">
          {err ? <p className="muted">{err}</p>
            : duel === undefined ? <Spinner />
              : <><p className="muted">{t('Эта дуэль уже сыграна, отменена или время вышло.')}</p><Link to="/friends" className="btn btn-primary">{t('К друзьям')}</Link></>}
        </div>
      </div>
    );
  }

  // Дуэль на другом языке — предлагаем переключить курс
  if (duel.lang !== LANG) {
    const c = COURSES[duel.lang];
    return (
      <div className="session">
        <SessionTop title={t('Дуэль с {name}', { name: duel.username })} onClose={() => history.back()} value={0} />
        <div className="session-body center">
          <div className="duel-lang">
            <span className="duel-lang-icon"><Languages size={34} /></span>
            <h2>{t('Дуэль {lang}', { lang: c?.prep || '' })}</h2>
            <p className="muted">{t('{name} бросил(а) вызов {lang}. Чтобы сыграть, переключитесь на этот курс. Ваш прогресс в каждом языке сохраняется отдельно.', { name: duel.username, lang: c?.prep ?? '' })}</p>
            <div className="row gap-s center wrap">
              <Link to="/friends" className="btn btn-secondary">{t('Позже')}</Link>
              <button type="button" className="btn btn-primary" onClick={() => switchLanguage(duel.lang, `#/duel/${duel.id}`)}>{c?.flag} {t('Переключиться и играть')}</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isFreeLevel(duel.level) && !packInstalled()) return <PlusGate title={t('Дуэль уровня {level}', { level: duel.level })} />;

  return (
    <Session
      title={t('Дуэль с {name}', { name: duel.username })}
      back="/friends"
      make={() => duelItems(duel.seed, duel.level)}
      timer
      retryMistakes={false}
      later={false}
      canRetry={false}
      doneTo="/friends"
      doneLabel={t('К друзьям')}
      onFinish={async (r) => {
        try {
          const res = await backend.duelPlay(duel.id, r.correct, Math.max(5000, Math.round(r.ms)));
          setOutcome(res);
          bumpStat('duels');
          if (res.result === 'win' && claimOnce(`duel:${duel.id}`)) { addXP(WIN_BONUS); bumpStat('duelWins'); }
          refreshSocial();
        } catch (e) { setOutcome({ error: humanError(e) }); }
      }}
      resultExtra={(r) => (
        <div className="duel-note">
          {!outcome ? <p className="small muted">{t('Сравниваем результаты…')}</p>
            : outcome.error ? <p className="small c-bad">{outcome.error}</p>
              : (
                <div className={`duel-result duel-${outcome.result}`}>
                  <div className="duel-big">{outcome.result === 'win' ? t('🏆 Победа!') : outcome.result === 'loss' ? t('💪 В этот раз не повезло') : t('🤝 Ничья')}</div>
                  <div className="duel-score">
                    <div><span>{t('Вы')}</span><b>{r.correct}/10</b><small>{fmtTime(r.ms)}</small></div>
                    <div className="duel-vs">vs</div>
                    <div><span>{duel.username}</span><b>{outcome.their_score}/10</b><small>{fmtTime(outcome.their_ms)}</small></div>
                  </div>
                  {outcome.result === 'win' && <p className="small c-ok">{t('+{xp} XP за победу', { xp: WIN_BONUS })}</p>}
                </div>
              )}
        </div>
      )}
    />
  );
}
