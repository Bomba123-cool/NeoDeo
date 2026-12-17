// Подключить в начале Node-скрипта, который импортирует src/data/index.js:
// подменяет виртуальные модули Vite (virtual:neodeo-course/<язык>) на scripts/lib/virtual-course.mjs.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(spec, ctx, next) {
    const m = spec.match(/^virtual:neodeo-(?:course|pack)\/((?:nl|en)(?:-(?:uk|en))?)$/);
    if (m) return { url: new URL(`./virtual-course.mjs?lang=${m[1]}`, import.meta.url).href, shortCircuit: true };
    return next(spec, ctx);
  },
});
