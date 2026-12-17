// Музыка: сначала слушаем песню, потом читаем, о чём она, разбираем слова и закрепляем упражнением
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Headphones, ExternalLink, ArrowRight, BookOpenCheck, Check, Lock } from 'lucide-react';
import { SONGS, SONG_BY_ID, CATALOG, lockedSong } from '../data/index.js';
import { usePlus, PlusBanner, PlusGate, PLUS_NAME } from '../components/Plus.jsx';
import { Spinner } from '../components/ui.jsx';
import { useStore, markDone } from '../lib/store.js';
import { PageHeader, SpeakButton, LevelBadge, Nl } from '../components/ui.jsx';
import { Session } from '../exercises/Session.jsx';
import { songItems } from '../exercises/generators.js';
import { cx, pl } from '../lib/utils.js';
import { LANG, COURSE } from '../data/course.js';
import { t } from '../i18n/index.js';

export function MusicList() {
  if (!COURSE.music) return <Navigate to="/" replace />;
  return <MusicListInner />;
}
function MusicListInner() {
  const done = useStore((s) => s.done);
  const passed = SONGS.filter((s) => done[`song:${s.id}`]).length;
  const { open, waiting } = usePlus();
  return (
    <div>
      <PageHeader
        title={t('Музыка')}
        subtitle={t('Учите язык по настоящим хитам: послушайте песню, узнайте, о чём она, разберите слова и закрепите их. Пройдено {done} из {total}.', { done: passed, total: CATALOG.songs.length })}
      />
      {!open && !waiting && <PlusBanner title={t('Музыка — в {plus}', { plus: PLUS_NAME })} text={t('{songs}: о чём они, разбор слов и упражнение по каждой.', { songs: pl(CATALOG.songs.length, 'песня', 'песни', 'песен') })} />}
      {waiting && <Spinner label={t('Загружаем песни…')} />}
      <div className="text-grid">
        {SONGS.map((s, i) => (
          <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03, duration: 0.22 }}>
            <Link to={`/music/${s.id}`} className={cx('text-card song-card', done[`song:${s.id}`] && 'done')}>
              <span className="text-emoji">{s.icon}</span>
              <b lang={LANG}>{s.title}</b>
              <span className="muted small">{s.artist} · {s.year}</span>
              <span className="tag"><LevelBadge level={s.level} /> {pl(s.words.length, 'слово', 'слова', 'слов')}{done[`song:${s.id}`] ? ` · ${t('пройдено')}` : ''}</span>
            </Link>
          </motion.div>
        ))}
        {!open && !waiting && CATALOG.songs.map((s) => (
          <Link key={s.id} to="/premium" className="text-card song-card locked">
            <span className="text-emoji">{s.icon}</span>
            <b lang={LANG}>{s.title}</b>
            <span className="muted small">{s.artist} · {s.year}</span>
            <span className="tag"><Lock size={12} /> <LevelBadge level={s.level} /> {s.theme}</span>
          </Link>
        ))}
      </div>
      <p className="muted small music-note">{t('Тексты песен принадлежат их авторам, поэтому полный текст с переводом открывается на сайте с лицензированными текстами. Видео загружается с YouTube.')}</p>
    </div>
  );
}

function Step({ n, title, open, children }) {
  return (
    <section className={cx('card song-step', !open && 'locked')}>
      <h3 className="song-step-title"><span className="step-num">{open ? n : <Lock size={14} />}</span> {title}</h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }}>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function SongPage() {
  const { id } = useParams();
  const song = COURSE.music ? SONG_BY_ID[id] : null;
  const heardSaved = useStore((s) => !!s.done[`heard:${id}`]);
  const passed = useStore((s) => !!s.done[`song:${id}`]);
  const [heardNow, setHeardNow] = useState(false);
  const [openNote, setOpenNote] = useState(null);
  if (!song) return COURSE.music && lockedSong(id) ? <PlusGate title={lockedSong(id).title} /> : <Navigate to="/music" replace />;
  const heard = heardSaved || heardNow;
  const onHeard = () => { setHeardNow(true); markDone(`heard:${id}`); };

  return (
    <article className="song">
      <PageHeader
        back="/music"
        eyebrow={<><LevelBadge level={song.level} /> {t('Песня')} · {song.year}</>}
        title={<><span className="title-emoji">{song.icon}</span> <span lang={LANG}>{song.title}</span></>}
        subtitle={song.artist}
      />

      <Step n={1} title={t('Послушайте песню')} open>
        <p className="muted small">{t('Сначала просто слушайте, не подглядывая в перевод. Попробуйте уловить знакомые слова: какие-то повторяются в припеве много раз.')}</p>
        <div className="video">
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${song.yt}?rel=0&playsinline=1`}
            title={`${song.artist} — ${song.title}`}
            loading="lazy"
            allow="encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
            allowFullScreen
          />
        </div>
        <div className="song-actions">
          {!heard
            ? <button type="button" className="btn btn-primary" onClick={onHeard}><Headphones size={17} /> {t('Я послушал(а), дальше')}</button>
            : <span className="ok-text"><Check size={16} /> {t('Прослушано')}</span>}
          <a className="btn btn-ghost" href={`https://www.youtube.com/watch?v=${song.yt}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> {t('Открыть на YouTube')}</a>
        </div>
      </Step>

      <Step n={2} title={t('О чём эта песня')} open={heard}>
        <p className="song-about">{song.about}</p>
        <a className="btn btn-secondary" href={song.lyrics} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> {t('Полный текст с переводом')}</a>
        <p className="muted small">{t('Откроется на другом сайте. Перевод там английский. Слушайте ещё раз и следите за текстом.')}</p>
      </Step>

      <Step n={3} title={t('Разбор слов из песни')} open={heard}>
        <p className="muted small">{t('Эти слова звучат в песне. Нажмите на слово, чтобы прочитать пояснение, и на динамик, чтобы услышать произношение.')}</p>
        <div className="song-words">
          {song.words.map(([nl, ru, note], i) => (
            <div key={nl} className={cx('song-word', openNote === i && 'open')}>
              <SpeakButton text={nl} size="sm" />
              <button type="button" className="song-word-main" onClick={() => setOpenNote(openNote === i ? null : i)} aria-expanded={openNote === i}>
                <Nl text={nl} />
                <span className="muted">{ru}</span>
              </button>
              <AnimatePresence initial={false}>
                {openNote === i && note && (
                  <motion.p className="song-word-note" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.18 }}>{note}</motion.p>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </Step>

      {heard && (
        <div className="card practice-cta">
          <div>
            <h3>{passed ? t('Песня пройдена') : t('Закрепите слова')}</h3>
            <p className="muted small">{t('Смысл песни, перевод, слова на слух, написание')}</p>
          </div>
          <Link to={`/music/${song.id}/practice`} className="btn btn-primary btn-lg"><BookOpenCheck size={18} /> {t('Упражнение')} <ArrowRight size={17} /></Link>
        </div>
      )}
    </article>
  );
}

export function SongPractice() {
  const { id } = useParams();
  const song = COURSE.music ? SONG_BY_ID[id] : null;
  if (!song) return COURSE.music && lockedSong(id) ? <PlusGate title={lockedSong(id).title} /> : <Navigate to="/music" replace />;
  return (
    <Session
      title={song.title}
      back={`/music/${id}`}
      make={() => songItems(song, SONGS)}
      storeKey={`song:${id}`}
      xpPer={12}
      onFinish={(r) => { if (r.pct >= 60) markDone(`song:${id}`); }}
      resultExtra={(r) => (r.pct >= 60 ? <p className="ok-text">{t('Песня пройдена ✓')}</p> : <p className="muted small">{t('Перечитайте разбор слов и попробуйте ещё раз.')}</p>)}
      doneLabel={t('К песням')}
      doneTo="/music"
    />
  );
}
