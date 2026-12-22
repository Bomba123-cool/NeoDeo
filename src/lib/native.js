// Возможности телефона. На сайте их нет — здесь пустые заглушки.
// В сборке приложения вместо этого файла подключается native.app.js (см. vite.config.js).
export const isNative = false;
export const nativeSpeech = null;
export const startNative = () => {};
export const setBarsTheme = () => {};
export const openOutside = (url) => { window.open(url, '_blank', 'noopener'); };
export const shareFile = null;
