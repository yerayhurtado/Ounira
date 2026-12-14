import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmDialog, useFeedback } from '@/components/ui';
import { MenuRow } from '@/features/profile/menu';
import { toAppErrorCode } from '@/lib/errors';

import { useStopCheckIn } from './use-check-in';

/**
 * The line of the account menu where an elder who tells a family how they are can
 * stop doing so. Shown only while it is on: turning it on is offered on Home.
 */
export function CheckInSettingRow({
  familyId,
  familyName,
}: {
  familyId: string;
  familyName: string;
}) {
  const { t } = useTranslation();
  const feedback = useFeedback();
  const stop = useStopCheckIn(familyId);
  const [stopping, setStopping] = useState(false);

  return (
    <>
      <MenuRow
        icon="heart-outline"
        label={t('checkIn.setting.label')}
        hint={t('checkIn.setting.hint', { family: familyName })}
        onPress={() => {
          stop.reset();
          setStopping(true);
        }}
      />
      <ConfirmDialog
        visible={stopping}
        title={t('checkIn.setting.stopTitle')}
        message={t('checkIn.setting.stopMessage', { family: familyName })}
        confirmLabel={t('checkIn.setting.stopConfirm')}
        cancelLabel={t('common.cancel')}
        loading={stop.isPending}
        error={stop.isError ? t(`errors.${toAppErrorCode(stop.error)}`) : undefined}
        onCancel={() => setStopping(false)}
        onConfirm={() =>
          stop.mutate(undefined, {
            onSuccess: () => {
              setStopping(false);
              feedback.notify(t('checkIn.setting.stopped'));
            },
          })
        }
      />
    </>
  );
}
