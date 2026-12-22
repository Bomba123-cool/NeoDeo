// Шаг пути: знакомство с новыми словами или проверка темы
import { Navigate, useParams } from 'react-router';
import { Session } from '../exercises/Session.jsx';
import { stepItems, checkItems } from '../exercises/generators.js';
import { findStep, stepsOf, currentStep, CHECK_PASS } from '../lib/path.js';
import { lockedTopic } from '../data/index.js';
import { PlusGate } from '../components/Plus.jsx';
import { getState, markDone } from '../lib/store.js';
import { t } from '../i18n/index.js';

export default function Step() {
  const { topic: id, step: stepId } = useParams();
  const step = findStep(id, stepId);
  if (!step) return lockedTopic(id) ? <PlusGate title={lockedTopic(id).title} /> : <Navigate to="/learn" replace />;
  const { topic } = step;
  const course = `/learn?level=${topic.level}`;
  const check = step.kind === 'check';
  const finish = ({ pct }) => {
    if (!check) markDone(step.key);
    // Проверку можно сдать сразу: тогда вся тема считается пройденной
    else if (pct >= CHECK_PASS) stepsOf(topic).forEach((x) => markDone(x.key));
  };
  return (
    <Session
      key={step.key}
      title={`${topic.icon} ${topic.title} · ${check ? t('Проверка темы') : t('Шаг {n}', { n: Number(step.id) + 1 })}`}
      back={course}
      make={() => (check ? checkItems(topic) : stepItems(step.words))}
      srs
      storeKey={`${topic.id}:${check ? 'check' : `s${step.id}`}`}
      xpPer={5}
      onFinish={finish}
      canRetry={check}
      resultExtra={check ? (r) => (
        <p className={r.pct >= CHECK_PASS ? 'c-ok' : 'muted'}>
          {r.pct >= CHECK_PASS ? t('Тема закрыта!') : t('Чтобы закрыть тему, наберите {pct}%. Ошибки уже ждут вас в повторении.', { pct: CHECK_PASS })}
        </p>
      ) : undefined}
      doneTo={() => currentStep(getState(), topic.level, step.key)?.step.to || course}
      doneLabel={t('Следующий шаг')}
      exitTo={course}
    />
  );
}
