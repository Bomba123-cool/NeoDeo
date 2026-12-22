// Возможности телефона в приложении (Capacitor): голос, микрофон, кнопка «Назад», ссылки, файлы
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

export const isNative = Capacitor.isNativePlatform();
const IOS = Capacitor.getPlatform() === 'ios';
const quiet = () => {};

/* ---------- Ссылки и файлы ---------- */
// Внешние страницы открываются поверх приложения, а не вместо него
export function openOutside(url) {
  if (!/^https:\/\//.test(url)) return;
  Browser.open({ url }).catch(quiet);
}
// Скачать файл в приложении нельзя — предлагаем сохранить или отправить его через меню «Поделиться»
export const shareFile = !isNative ? null : async (name, text) => {
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  try { await Share.share({ title: name, files: [uri] }); } catch (e) { if (!/cancel/i.test(e?.message || '')) throw e; }
};

/* ---------- Запуск ---------- */
// До Chromium 140 Android оставляет под часами тёмную полосу (фон окна) — на ней нужны светлые значки
const chromium = Number(navigator.userAgent.match(/Chrome\/(\d+)/)?.[1]);
const darkBars = !IOS && chromium < 140;
export function setBarsTheme(theme) {
  if (!isNative) return;
  SystemBars.setStyle({ style: darkBars || theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(quiet);
}

export function startNative() {
  document.documentElement.classList.add('is-app');
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || !/^https?:$/.test(a.protocol) || a.origin === location.origin) return;
    e.preventDefault();
    openOutside(a.href);
  });
  if (!isNative) return;
  // Кнопка «Назад» на Android: закрыть окно → предыдущий экран → свернуть приложение
  App.addListener('backButton', ({ canGoBack }) => {
    if (document.querySelector('[role="dialog"]')) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    } else if (canGoBack && !/^#?\/?$/.test(location.hash)) window.history.back();
    else App.minimizeApp().catch(quiet);
  });
  // Озвучка не должна продолжаться, когда приложение свернули
  App.addListener('pause', () => { TextToSpeech.stop().catch(quiet); });
  requestAnimationFrame(() => setTimeout(() => SplashScreen.hide().catch(quiet), 80));
}

/* ---------- Голос и микрофон ---------- */
const fail = (code) => Object.assign(new Error(code || 'speech'), { code });

// Android: система сама замечает конец фразы и возвращает варианты или ошибку
async function listenAndroid(lang) {
  try {
    const { matches } = await SpeechRecognition.start({ language: lang, maxResults: 4, partialResults: false, popup: false });
    return matches || [];
  } catch (e) {
    const m = String(e?.message || '');
    if (/no match|no speech/i.test(m)) return [];
    if (/permission/i.test(m)) throw fail('not-allowed');
    if (/network|server/i.test(m)) throw fail('network');
    if (/not available|unavailable/i.test(m)) throw fail('service-not-allowed');
    throw fail();
  }
}

// iPhone: конец фразы определяем сами — по тишине после последнего услышанного слова
const FIRST_WORD_MS = 7000, SILENCE_MS = 1600, FINAL_MS = 700;
function listenIos(lang, onInterim) {
  let finish;
  const done = new Promise((resolve, reject) => {
    let heard = [];
    let timer = null;
    let closing = false;
    const subs = [];
    const end = (err) => {
      clearTimeout(timer);
      subs.forEach((s) => s.remove());
      if (err) reject(err); else resolve(heard);
    };
    finish = () => {
      if (closing) return;
      closing = true;
      clearTimeout(timer);
      SpeechRecognition.stop().catch(quiet);
      timer = setTimeout(end, FINAL_MS);   // ждём последнюю, уточнённую запись
    };
    (async () => {
      subs.push(await SpeechRecognition.addListener('partialResults', ({ matches }) => {
        if (!matches?.length || !matches[0]) return;
        heard = matches;
        onInterim?.(matches[0]);
        if (!closing) { clearTimeout(timer); timer = setTimeout(finish, SILENCE_MS); }
      }));
      subs.push(await SpeechRecognition.addListener('listeningState', ({ status }) => { if (status === 'stopped') finish(); }));
      timer = setTimeout(finish, FIRST_WORD_MS);
      await SpeechRecognition.start({ language: lang, maxResults: 4, partialResults: true, popup: false });
    })().catch((e) => { closing = true; end(fail(/permission|denied/i.test(e?.message || '') ? 'not-allowed' : undefined)); });
  });
  return { done, finish: () => finish() };
}

export const nativeSpeech = !isNative ? null : {
  async canRecognize() {
    try { return (await SpeechRecognition.available()).available; } catch { return false; }
  },
  // Голоса нужного языка; index — номер в общем списке, по нему телефон выбирает голос
  // Сразу после запуска голосовой движок Android ещё не готов и отвечает ошибкой — спрашиваем снова
  async voices(prefix) {
    let voices = [];
    for (let i = 0; i < 6 && !voices.length; i++) {
      if (i) await new Promise((r) => { setTimeout(r, i * 500); });
      try { ({ voices } = await TextToSpeech.getSupportedVoices()); } catch { voices = []; }
    }
    return voices.map((v, index) => ({ ...v, index })).filter((v) => v.lang?.toLowerCase().replace('_', '-').startsWith(prefix));
  },
  speak: ({ text, lang, rate, voice }) => TextToSpeech.speak({ text, lang, rate, category: 'playback', ...(voice == null ? {} : { voice }) }),
  stop() { TextToSpeech.stop().catch(quiet); },
  recognize({ lang, onInterim }) {
    let stop = quiet;
    let stopped = false;
    const promise = (async () => {
      const { speechRecognition } = await SpeechRecognition.requestPermissions();
      if (speechRecognition !== 'granted') throw fail('not-allowed');
      if (stopped) return [];
      if (IOS) {
        const session = listenIos(lang, onInterim);
        stop = session.finish;
        return session.done;
      }
      stop = () => { SpeechRecognition.stop().catch(quiet); };
      return listenAndroid(lang);
    })();
    return { promise, stop: () => { stopped = true; stop(); } };
  },
};
