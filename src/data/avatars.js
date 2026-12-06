// Готовые аватарки: эмодзи на цветном фоне (h — оттенок фона)
export const AVATARS = [
  { id: 'fox', e: '🦊', h: 24 }, { id: 'panda', e: '🐼', h: 150 }, { id: 'owl', e: '🦉', h: 32 },
  { id: 'cat', e: '🐱', h: 45 }, { id: 'dog', e: '🐶', h: 205 }, { id: 'rabbit', e: '🐰', h: 330 },
  { id: 'bear', e: '🐻', h: 20 }, { id: 'koala', e: '🐨', h: 190 }, { id: 'frog', e: '🐸', h: 110 },
  { id: 'lion', e: '🦁', h: 40 }, { id: 'tiger', e: '🐯', h: 30 }, { id: 'penguin', e: '🐧', h: 210 },
  { id: 'whale', e: '🐳', h: 200 }, { id: 'octopus', e: '🐙', h: 300 }, { id: 'unicorn', e: '🦄', h: 280 },
  { id: 'bee', e: '🐝', h: 50 }, { id: 'turtle', e: '🐢', h: 130 }, { id: 'hedgehog', e: '🦔', h: 28 },
  { id: 'cow', e: '🐄', h: 100 }, { id: 'duck', e: '🦆', h: 175 },
  { id: 'tulip', e: '🌷', h: 340 }, { id: 'windmill', e: '🏡', h: 15 }, { id: 'bike', e: '🚲', h: 185 },
  { id: 'cheese', e: '🧀', h: 48 }, { id: 'stroopwafel', e: '🧇', h: 35 }, { id: 'boat', e: '⛵', h: 210 },
  { id: 'sun', e: '🌞', h: 45 }, { id: 'rocket', e: '🚀', h: 260 }, { id: 'books', e: '📚', h: 0 },
  { id: 'coffee', e: '☕', h: 25 }, { id: 'music', e: '🎧', h: 270 }, { id: 'art', e: '🎨', h: 320 },
];
export const AVATAR = Object.fromEntries(AVATARS.map((a) => [a.id, a]));
