// Первым: приём прогресса со старых адресов сайта (до чтения localStorage остальным кодом)
import { moving } from './lib/move-in.js';
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, RouterProvider, Navigate, useNavigate } from 'react-router';
import '@fontsource-variable/onest';
import './styles/app.css';

import { Root, MainLayout, FocusLayout, BareLayout, useOnboardingGate } from './components/Layout.jsx';
import { AuthProvider, useAuth } from './lib/auth.jsx';
import Home from './pages/Home.jsx';
import Learn from './pages/Learn.jsx';
import Topic, { TopicPractice } from './pages/Topic.jsx';
import Practice from './pages/Practice.jsx';
import Step from './pages/Step.jsx';
import Talk from './pages/Talk.jsx';
import { GrammarList, GrammarLesson, GrammarPractice } from './pages/Grammar.jsx';
import { TextList, TextReader, TextQuiz } from './pages/Texts.jsx';
import { MusicList, SongPage, SongPractice } from './pages/Music.jsx';
import Review, { ReviewSession, ReviewPractice } from './pages/Review.jsx';
import Placement from './pages/Placement.jsx';
import Challenge, { ChallengePlay } from './pages/Challenge.jsx';
import Leaders from './pages/Leaders.jsx';
import Profile from './pages/Profile.jsx';
import Settings from './pages/Settings.jsx';
import Unfinished from './pages/Unfinished.jsx';
import Friends from './pages/Friends.jsx';
import { DuelNew, DuelPlay } from './pages/Duel.jsx';
import Auth from './pages/Auth.jsx';
import Admin from './pages/Admin.jsx';
import Premium from './pages/Premium.jsx';
import Onboarding from './pages/Onboarding.jsx';
import { Unsubscribe, Privacy, DeleteAccount, NotFound } from './pages/Misc.jsx';
import { COURSE } from './data/course.js';
import { t } from './i18n/index.js';
import { IS_APP } from './lib/app.js';
import { startNative } from './lib/native.js';

document.title = t('NeoDeo — {course} по-русски', { course: COURSE.acc });

// Защита от встраивания сайта в чужие страницы (clickjacking):
// GitHub Pages не умеет отдавать заголовок X-Frame-Options
if (window.top !== window.self) {
  document.body.textContent = t('NeoDeo нельзя открывать внутри другого сайта.');
  throw new Error('framed');
}

function HomeGate() {
  useOnboardingGate();
  return <Home />;
}

// После перехода по ссылке «сменить пароль» из письма показываем форму нового пароля
function RecoveryWatcher() {
  const { recovery } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (recovery) navigate('/auth?mode=update'); }, [recovery, navigate]);
  return null;
}
function WithWatchers() {
  return <><RecoveryWatcher /><Root /></>;
}

const router = createHashRouter([
  {
    path: '/',
    element: <WithWatchers />,
    children: [
      {
        id: 'main',
        element: <MainLayout />,
        children: [
          { index: true, element: <HomeGate /> },
          { path: 'learn', element: <Learn /> },
          { path: 'topic/:id', element: <Topic /> },
          { path: 'grammar', element: <GrammarList /> },
          { path: 'grammar/:id', element: <GrammarLesson /> },
          ...(IS_APP ? [] : [
            { path: 'texts', element: <TextList /> },
            { path: 'texts/:id', element: <TextReader /> },
            { path: 'music', element: <MusicList /> },
            { path: 'music/:id', element: <SongPage /> },
          ]),
          { path: 'review', element: <Review /> },
          { path: 'unfinished', element: <Unfinished /> },
          { path: 'friends', element: <Friends /> },
          { path: 'challenge', element: <Challenge /> },
          { path: 'leaders', element: <Leaders /> },
          { path: 'profile', element: <Profile /> },
          { path: 'settings', element: <Settings /> },
          { path: 'privacy', element: <Privacy /> },
          { path: 'delete-account', element: <DeleteAccount /> },
          ...(IS_APP ? [] : [
            { path: 'premium', element: <Premium /> },
            { path: 'admin', element: <Admin /> },
          ]),
          { path: '*', element: <NotFound /> },
        ],
      },
      {
        id: 'focus',
        element: <FocusLayout />,
        children: [
          { path: 'topic/:id/:mode', element: <TopicPractice /> },
          { path: 'path/:topic/:step', element: <Step /> },
          { path: 'talk/:id', element: <Talk /> },
          { path: 'practice/:level/:mode', element: <Practice /> },
          { path: 'grammar/:id/practice', element: <GrammarPractice /> },
          ...(IS_APP ? [] : [
            { path: 'texts/:id/quiz', element: <TextQuiz /> },
            { path: 'music/:id/practice', element: <SongPractice /> },
          ]),
          { path: 'review/session', element: <ReviewSession /> },
          { path: 'review/practice', element: <ReviewPractice /> },
          { path: 'test', element: <Placement /> },
          { path: 'challenge/play', element: <ChallengePlay /> },
          { path: 'duel/new/:friend/:level', element: <DuelNew /> },
          { path: 'duel/:id', element: <DuelPlay /> },
        ],
      },
      {
        id: 'bare',
        element: <BareLayout />,
        children: [
          { path: 'welcome', element: <Onboarding /> },
          { path: 'auth', element: <Auth /> },
          { path: 'unsubscribe', element: <Unsubscribe /> },
          { path: 'home', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]);

if (IS_APP) startNative();

// Пока принимается прогресс со старого адреса, приложение не запускаем: после записи страница перезагрузится
if (!moving) createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
