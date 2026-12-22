// Нео — персонаж NeoDeo: оранжевое облачко реплики из логотипа, у которого появилось лицо
import { cx } from '../lib/utils.js';

const MOUTH = {
  happy: <path d="M50 73q10 10 20 0" />,
  cheer: <path d="M46 69h28q-2 16-14 16t-14-16z" className="neo-open" />,
  sad: <path d="M51 79q9-8 18 0" />,
  think: <path d="M52 76h15" />,
};

export function Neo({ mood = 'happy', size = 96, className }) {
  return (
    <svg className={cx('neo', `neo-${mood}`, className)} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <g className="neo-body">
        <path className="neo-skin" d="M36 16h48c15 0 26 11 26 26v28c0 15-11 26-26 26H52L27 113c-3 2-6 0-5-3l4-17C16 89 10 81 10 70V42c0-15 11-26 26-26z" />
        <path className="neo-shine" d="M26 40c1-7 6-12 13-13" />
        <g className="neo-eyes">
          {mood === 'cheer' ? (
            <path className="neo-line" d="M33 55q7-10 14 0M73 55q7-10 14 0" />
          ) : (
            <>
              <ellipse cx="41" cy="51" rx="9" ry="11" fill="#fff" /><ellipse cx="79" cy="51" rx="9" ry="11" fill="#fff" />
              <circle cx={mood === 'think' ? 44 : 42} cy={mood === 'think' ? 46 : mood === 'sad' ? 55 : 52} r="5" fill="#16171c" />
              <circle cx={mood === 'think' ? 82 : 78} cy={mood === 'think' ? 46 : mood === 'sad' ? 55 : 52} r="5" fill="#16171c" />
            </>
          )}
        </g>
        {mood === 'sad' && <path className="neo-line" d="M31 38l14-5M89 38l-14-5" />}
        <g className="neo-line">{MOUTH[mood] || MOUTH.happy}</g>
      </g>
    </svg>
  );
}
