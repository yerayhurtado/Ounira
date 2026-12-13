import { useTranslation } from 'react-i18next';

import { UpcomingScreen } from '@/features/navigation/upcoming-screen';

export default function Tasks() {
  const { t } = useTranslation();
  return (
    <UpcomingScreen
      icon="checkbox-outline"
      title={t('upcoming.tasks.title')}
      body={t('upcoming.tasks.body')}
    />
  );
}
