// Упражнения уровня на предложениях
import { Navigate, useParams } from 'react-router';
import { Session } from '../exercises/Session.jsx';
import * as G from '../exercises/generators.js';
import { LEVEL_IDS } from '../data/index.js';
import { LEVEL_MODES } from './Learn.jsx';

const MAKERS = {
  build: G.buildItems, gap: G.gapItems, listen: G.listenSentenceItems,
  dictation: G.dictationItems, translate: G.translateItems, speak: G.speakSentenceItems,
};

export default function Practice() {
  const { level, mode } = useParams();
  if (!LEVEL_IDS.includes(level) || !MAKERS[mode]) return <Navigate to="/learn" replace />;
  const meta = LEVEL_MODES.find((m) => m.id === mode);
  return (
    <Session
      key={`${level}:${mode}`}
      title={`${level} · ${meta.title}`}
      back={`/learn?level=${level}`}
      make={() => MAKERS[mode](level)}
      storeKey={`${level}:${mode}`}
      xpPer={mode === 'translate' || mode === 'dictation' ? 15 : 10}
      doneLabel="К курсу"
    />
  );
}
