// Картинки для Google Play: снимает экраны приложения и ставит их под короткую подпись.
// Нужен запущенный «npm run dev -- --mode app --port 5174» без Supabase и Playwright в promo/.
// Запуск: node scripts/store-screens.mjs → store/google/<ru|uk|en>/*.png
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;
const { chromium } = createRequire(`${root}promo/`)('playwright');
const BASE = process.env.BASE || 'http://localhost:5174';
const b64 = (p) => readFileSync(root + p).toString('base64');
const FONT = ['cyrillic', 'latin', 'cyrillic-ext', 'latin-ext'].map((s) => `@font-face{font-family:Onest;font-weight:100 900;src:url(data:font/woff2;base64,${b64(`node_modules/@fontsource-variable/onest/files/onest-${s}-wght-normal.woff2`)});unicode-range:${{ cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', latin: 'U+0000-00FF,U+2000-206F,U+20AC', 'cyrillic-ext': 'U+0460-052F', 'latin-ext': 'U+0100-02BA' }[s]}}`).join('');
const LOGO = `data:image/svg+xml;base64,${b64('static/favicon.svg')}`;
const TEXT = {
  ru: { path: 'Учите язык|шаг за шагом', word: 'Сначала покажем,|потом спросим', why: 'Объясним|каждую ошибку', talk: 'Разговоры|из жизни', learn: 'Всегда понятно,|что дальше', grammar: 'Грамматика|простыми словами', cover: 'Нидерландский и английский|с нуля до A2' },
  uk: { path: 'Вивчайте мову|крок за кроком', word: 'Спочатку покажемо,|потім запитаємо', why: 'Пояснимо|кожну помилку', talk: 'Розмови|з життя', learn: 'Завжди зрозуміло,|що далі', grammar: 'Граматика|простими словами', cover: 'Нідерландська й англійська|з нуля до A2' },
  en: { path: 'Learn Dutch|step by step', word: 'First we show,|then we ask', why: 'Every mistake|explained', talk: 'Real-life|conversations', learn: 'Always know|what’s next', grammar: 'Grammar|made simple', cover: 'Learn Dutch|from zero to A2' },
};
const browser = await chromium.launch({ args: ['--mute-audio'] });

async function shoot(ui) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 640 }, deviceScaleFactor: 2.4, colorScheme: 'light', reducedMotion: 'reduce', isMobile: true, hasTouch: true });
  await ctx.addInitScript((ui) => {
    if (localStorage.getItem('neodeo:ui')) return;
    const done = {}; for (const t of ['greetings', 'numbers']) for (const k of [0, 1, 2, 'check']) done[`step:${t}:${k}`] = '2026-12-20';
    const known = {}; for (const t of ['greetings', 'numbers']) for (let i = 0; i < 20; i++) known[`${t}:${i}`] = 1;
    localStorage.setItem('neodeo:ui', ui); localStorage.setItem('neodeo:lang', 'nl');
    localStorage.setItem('neodeo:v3', JSON.stringify({ v: 3, lang: 'nl', onboarded: true, placement: true, xp: 420, done, known, profile: { level: 'A1' }, settings: { ui, uiAt: 1, autoplay: false, sounds: false, theme: 'light' } }));
  }, ui);
  await ctx.clock.setFixedTime(new Date('2026-12-22T10:00:00')); // чтобы на картинке было «Доброе утро»
  const p = await ctx.newPage();
  const go = async (r, sel) => { await p.goto(`${BASE}/#${r}`); await p.waitForSelector(sel); await p.waitForTimeout(900); };
  const out = {};
  const snap = async (k) => { out[k] = (await p.screenshot()).toString('base64'); };
  await go('/', '.neo'); await snap('path');
  await go('/learn', '.unit.open'); await p.evaluate(() => window.scrollTo(0, document.querySelector('.unit.open').getBoundingClientRect().top + scrollY - 90)); await p.waitForTimeout(300); await snap('learn');
  await go('/path/food/0', '.intro'); await snap('word');
  while (!(await p.locator('.pic').count())) { await p.locator('.intro-actions .btn-primary').click(); await p.waitForTimeout(450); }
  const answer = await p.evaluate(async () => { const { TOPIC } = await import('/src/data/index.js'); const nl = [...document.querySelectorAll('.prompt-text')].at(-1).innerText.trim().replace(/\s+/g, ' '); return TOPIC.food.words.find((w) => w.nl === nl).ru; });
  await p.locator('.pic').filter({ hasNotText: answer }).first().click(); await p.waitForTimeout(900); await snap('why');
  await go('/talk/cafe', '.chat');
  const good = await p.evaluate(async () => (await import('/src/data/talks.js')).talkById('cafe').turns[0].good.nl);
  await p.locator('.opt', { hasText: good }).click(); await p.waitForTimeout(300); await p.locator('.chat-answer .btn-primary').click(); await p.waitForTimeout(900); await snap('talk');
  await go('/grammar/articles', 'h1'); await snap('grammar');
  await ctx.close();
  return out;
}

async function compose(ui, shots) {
  const dir = `${root}store/google/${ui}/`; mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1920 } }); const p = await ctx.newPage();
  const lines = (s) => s.split('|').join('<br>');
  let n = 0;
  for (const k of ['path', 'word', 'why', 'talk', 'learn', 'grammar']) {
    const dark = n % 2 === 1;
    await p.setContent(`<style>${FONT}*{box-sizing:border-box}body{margin:0;width:1080px;height:1920px;overflow:hidden;font-family:Onest;background:${dark ? '#16171c' : '#ff6a1a'};color:#fff;display:flex;flex-direction:column;align-items:center}h1{margin:92px 60px 64px;font-size:92px;line-height:1.08;font-weight:800;letter-spacing:-.03em;text-align:center}img{width:936px;border-radius:64px;border:14px solid ${dark ? '#2b2d35' : '#16171c'};display:block}</style><h1>${lines(TEXT[ui][k])}</h1><img src="data:image/png;base64,${shots[k]}">`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
    await p.screenshot({ path: `${dir}${++n}-${k}.png` });
  }
  await p.setViewportSize({ width: 1024, height: 500 });
  await p.setContent(`<style>${FONT}body{margin:0;width:1024px;height:500px;font-family:Onest;background:radial-gradient(circle at 12% 40%,#4a2412,#16171c 62%);color:#fff;display:flex;align-items:center;gap:64px;padding:0 84px;box-sizing:border-box}img{width:270px}b{display:block;font-size:88px;font-weight:800;letter-spacing:-.03em}i{font-style:normal;color:#ff6a1a}span{font-size:34px;line-height:1.35;color:#d5d3dc}</style><img src="${LOGO}"><div><b>Neo<i>Deo</i></b><span>${lines(TEXT[ui].cover)}</span></div>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
  await p.screenshot({ path: `${dir}cover-1024x500.png` });
  await ctx.close();
}

await Promise.all(Object.keys(TEXT).map(async (ui) => compose(ui, await shoot(ui))));
await browser.close();
console.log('✅ Готово: store/google/{ru,uk,en}');
