import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/screen';

import { useRequiredActiveFamily } from './active-family-provider';
import { FamilyNameForm } from './family-name-form';
import { useRenameFamily } from './use-families';

export function RenameFamilyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const family = useRequiredActiveFamily();
  const renameFamily = useRenameFamily(family.id);

  return (
    <Screen scroll hasHeader>
      <FamilyNameForm
        initialName={family.name}
        submitLabel={t('common.save')}
        pending={renameFamily.isPending}
        error={renameFamily.error}
        onSubmit={(name) => renameFamily.mutate(name, { onSuccess: () => router.back() })}
      />
    </Screen>
  );
}
