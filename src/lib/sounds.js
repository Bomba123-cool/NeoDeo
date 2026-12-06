// Короткие звуки ответов (WebAudio, без файлов)
import { getState } from './store.js';

let ctx;
function tone(freqs, { dur = 0.12, type = 'sine', gap = 0.07, vol = 0.07 } = {}) {
  if (!getState().settings.sounds) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    freqs.forEach((f, i) => {
      const t = ctx.currentTime + i * gap;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    });
  } catch { /* звук недоступен */ }
}

export const sfx = {
  ok: () => tone([660, 880], { dur: 0.14 }),
  bad: () => tone([220, 180], { type: 'triangle', dur: 0.18, gap: 0.09 }),
  done: () => tone([523, 659, 784, 1047], { dur: 0.2, gap: 0.09 }),
  tap: () => tone([440], { dur: 0.05, vol: 0.03 }),
};
