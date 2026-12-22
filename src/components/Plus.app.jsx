// Замена Plus.jsx в сборке приложения (подключает vite.config.js): подписки здесь нет,
// закрытых карточек тоже — в курсе только A1–A2.
import { Link } from 'react-router';
import { Lock } from 'lucide-react';
import { Empty } from './ui.jsx';
import { t } from '../i18n/index.js';

const none = () => null;
export const PLUS_NAME = '';
export const usePlus = () => ({ plus: false, waiting: false, open: false, status: 'idle', info: null, tick: 0 });
export { none as PlusChip, none as PlusBanner, none as LockedTopicCard, none as LockedRow, none as LockedTextCard };

// Например, друг вызвал с сайта на дуэль уровня B1
export function PlusGate() {
  return (
    <Empty icon={<Lock size={34} />} title={t('Этого уровня в приложении нет')} text={t('Здесь можно заниматься на уровнях A1 и A2.')}>
      <Link to="/learn" className="btn btn-primary">{t('К курсу')}</Link>
    </Empty>
  );
}
