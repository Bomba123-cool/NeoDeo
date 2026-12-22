// Сборка для App Store и Google Play (npm run build:app) или обычный сайт.
// В приложении только бесплатные уровни A1–A2: магазины не разрешают показывать
// в нём подписку и промокоды, которые продаются в другом месте.
export const IS_APP = typeof __NEODEO_APP__ !== 'undefined' && __NEODEO_APP__;
export const SITE = 'https://neodeo.nl/';
