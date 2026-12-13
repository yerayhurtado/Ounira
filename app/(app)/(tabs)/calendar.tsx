import { useTranslation } from 'react-i18next';

import { UpcomingScreen } from '@/features/navigation/upcoming-screen';

export default function Calendar() {
  const { t } = useTranslation();
  return (
    <UpcomingScreen
      icon="calendar-outline"
      title={t('upcoming.calendar.title')}
      body={t('upcoming.calendar.body')}
    />
  );
}
