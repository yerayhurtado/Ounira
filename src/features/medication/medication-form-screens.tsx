import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/screen';
import {
  ConfirmDialog,
  ErrorState,
  InlineMessage,
  RowBone,
  Skeleton,
  SkeletonCard,
  useFeedback,
} from '@/components/ui';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { useFamilyMembers } from '@/features/families/use-families';
import { toAppErrorCode } from '@/lib/errors';

import { MedicationForm } from './medication-form';
import {
  canWriteMedication,
  caredFor,
  formFromMedication,
  newMedicationForm,
} from './medication-model';
import { useDeleteMedication, useMedications, useSaveMedication } from './use-medication';

/** Closes a screen that was opened over another, or goes to the medicines when opened by link. */
function leave(router: ReturnType<typeof useRouter>) {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/medication');
  }
}

function Waiting() {
  return (
    <Screen scroll hasHeader>
      <Skeleton>
        <SkeletonCard>
          {(['46%', '58%', '40%'] as const).map((title) => (
            <RowBone key={title} title={title} caption="72%" />
          ))}
        </SkeletonCard>
      </Skeleton>
    </Screen>
  );
}

/** Writing down a new medicine for someone the family looks after. */
export function NewMedicationScreen({ userId }: { userId?: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const feedback = useFeedback();
  const family = useRequiredActiveFamily();
  const members = useFamilyMembers(family.id);
  const save = useSaveMedication(family.id);

  if (!canWriteMedication(family)) {
    return (
      <Screen scroll hasHeader>
        <InlineMessage tone="info">{t('medication.form.notAllowed')}</InlineMessage>
      </Screen>
    );
  }
  if (members.isError) {
    return (
      <Screen scroll hasHeader>
        <ErrorState
          error={members.error}
          retrying={members.isFetching}
          onRetry={() => void members.refetch()}
        />
      </Screen>
    );
  }
  if (members.data === undefined) {
    return <Waiting />;
  }

  const people = caredFor(members.data);
  if (people.length === 0) {
    return (
      <Screen scroll hasHeader>
        <InlineMessage tone="info">{t('medication.family.nobodyBody')}</InlineMessage>
      </Screen>
    );
  }
  // With one person to choose from, or one asked for, the choice is already made.
  const chosen =
    people.find((member) => member.userId === userId)?.userId ??
    (people.length === 1 ? people[0]!.userId : null);

  return (
    <MedicationForm
      initial={newMedicationForm(chosen)}
      people={people}
      submitLabel={t('medication.form.create')}
      pending={save.isPending}
      error={save.error}
      onSubmit={(draft) =>
        save.mutate(
          { id: null, draft },
          {
            onSuccess: () => {
              leave(router);
              feedback.notify(t('medication.form.created'), t('medication.form.createdDetail'));
            },
          },
        )
      }
    />
  );
}

/** Changing a medicine, or deleting it. */
export function EditMedicationScreen({ medicationId }: { medicationId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const feedback = useFeedback();
  const family = useRequiredActiveFamily();
  const members = useFamilyMembers(family.id);
  const medications = useMedications(family.id);
  const save = useSaveMedication(family.id);
  const remove = useDeleteMedication();
  const [deleting, setDeleting] = useState(false);

  const failed = [members, medications].find((query) => query.isError);
  if (failed !== undefined) {
    return (
      <Screen scroll hasHeader>
        <ErrorState
          error={failed.error}
          retrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      </Screen>
    );
  }
  if (members.data === undefined || medications.data === undefined) {
    return <Waiting />;
  }

  const medication = medications.data.find((item) => item.id === medicationId);
  if (medication === undefined || !canWriteMedication(family)) {
    return (
      <Screen scroll hasHeader>
        <InlineMessage tone="info">
          {t(medication === undefined ? 'medication.form.gone' : 'medication.form.notAllowed')}
        </InlineMessage>
      </Screen>
    );
  }

  return (
    <>
      <MedicationForm
        initial={formFromMedication(medication)}
        people={caredFor(members.data)}
        personFixed
        submitLabel={t('common.save')}
        pending={save.isPending}
        error={save.error}
        onSubmit={(draft) =>
          save.mutate(
            { id: medication.id, draft },
            {
              onSuccess: () => {
                leave(router);
                feedback.notify(t('medication.form.saved'));
              },
            },
          )
        }
        onDelete={() => {
          remove.reset();
          setDeleting(true);
        }}
      />
      <ConfirmDialog
        visible={deleting}
        destructive
        title={t('medication.form.deleteTitle', { name: medication.name })}
        message={t('medication.form.deleteMessage')}
        confirmLabel={t('medication.form.delete')}
        cancelLabel={t('common.cancel')}
        loading={remove.isPending}
        error={remove.isError ? t(`errors.${toAppErrorCode(remove.error)}`) : undefined}
        onCancel={() => setDeleting(false)}
        onConfirm={() =>
          remove.mutate(medication.id, {
            onSuccess: () => {
              setDeleting(false);
              leave(router);
              feedback.notify(t('medication.form.deleted'));
            },
          })
        }
      />
    </>
  );
}
