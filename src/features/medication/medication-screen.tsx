import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import {
  AppText,
  Button,
  ErrorState,
  InlineMessage,
  RowBone,
  Skeleton,
  SkeletonCard,
} from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { useFamilyMembers } from '@/features/families/use-families';
import { colors, radii, shadows, spacing } from '@/theme';

import { IntakeCard } from './intake-card';
import type { MemberKind } from '@/features/families/types';

import {
  answeredBy,
  awaitsAnswer,
  canWriteMedication,
  caredFor,
  intakesToday,
  medicationBoard,
  type Intake,
  type Medication,
  type PersonMedication,
} from './medication-model';
import { Face, TodayIntakes } from './medication-parts';
import { MedicineRow } from './medicine-row';
import { useIntakes, useMedications } from './use-medication';

/**
 * The family's medicines. An adult sees everyone the family keeps medicines for, how
 * today is going for each, and writes medicines down. A child or an elder sees their
 * own: what is due, how today went, and what they take.
 */
export function MedicationScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const family = useRequiredActiveFamily();
  const { userId } = useSignedInUser();
  const members = useFamilyMembers(family.id);
  const medications = useMedications(family.id);
  const intakes = useIntakes(family.id);
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  const failed = [members, medications, intakes].find((query) => query.isError);
  const ready =
    members.data !== undefined && medications.data !== undefined && intakes.data !== undefined;
  const mayWrite = canWriteMedication(family);
  const people = members.data !== undefined ? caredFor(members.data) : [];
  const add = () => router.push('/medication/new');

  return (
    <Screen
      scroll
      hasHeader
      footer={
        ready && mayWrite && people.length > 0 ? (
          <Button icon="add-circle-outline" label={t('medication.add')} onPress={add} />
        ) : undefined
      }
    >
      {failed !== undefined && !ready ? (
        <ErrorState
          error={failed.error}
          retrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : !ready ? (
        <Skeleton>
          <SkeletonCard>
            {(['46%', '58%', '40%'] as const).map((title) => (
              <RowBone key={title} title={title} caption="72%" />
            ))}
          </SkeletonCard>
        </Skeleton>
      ) : family.kind === 'adult' ? (
        <FamilyView
          board={medicationBoard(members.data, medications.data, intakes.data, now)}
          hasPeople={people.length > 0}
          mayWrite={mayWrite}
          now={now}
          onEdit={(medication) =>
            router.push({
              pathname: '/medication/[medicationId]',
              params: { medicationId: medication.id },
            })
          }
        />
      ) : (
        <OwnView
          familyName={family.name}
          kind={family.kind}
          medications={medications.data.filter((medication) => medication.userId === userId)}
          intakes={intakesToday(intakes.data, userId, now)}
          now={now}
        />
      )}
    </Screen>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyMark}>
        <Ionicons name="medkit-outline" size={28} color={colors.brand} />
      </View>
      <AppText variant="heading" accessibilityRole="header" style={styles.centered}>
        {title}
      </AppText>
      <AppText color="textSecondary" style={styles.centered}>
        {body}
      </AppText>
    </View>
  );
}

function Disclaimer() {
  const { t } = useTranslation();
  return (
    <AppText variant="caption" color="textSecondary" style={styles.centered}>
      {t('medication.disclaimer')}
    </AppText>
  );
}

function FamilyView({
  board,
  hasPeople,
  mayWrite,
  now,
  onEdit,
}: {
  board: PersonMedication[];
  /** Whether the family has anyone to keep medicines for. */
  hasPeople: boolean;
  mayWrite: boolean;
  now: Date;
  onEdit: (medication: Medication) => void;
}) {
  const { t } = useTranslation();

  if (board.length === 0) {
    return (
      <Empty
        title={t(hasPeople ? 'medication.family.emptyTitle' : 'medication.family.nobodyTitle')}
        body={t(
          !hasPeople
            ? 'medication.family.nobodyBody'
            : mayWrite
              ? 'medication.family.emptyBody'
              : 'medication.family.emptyBodyReadOnly',
        )}
      />
    );
  }

  return (
    <View style={styles.sections}>
      {/* A child's medicine is the adults' to give: what is due is asked first. */}
      {mayWrite
        ? board
            .filter(({ member }) => answeredBy(member.kind) === 'adults')
            .flatMap(({ member, medications, today }) =>
              today
                .filter((intake) => awaitsAnswer(intake, now))
                .map((intake) => (
                  <IntakeCard
                    key={intake.id}
                    intake={intake}
                    audience="family"
                    personName={member.displayName}
                    medications={medications}
                  />
                )),
            )
        : null}
      {board.map(({ member, medications, today }) => (
        <View key={member.userId} style={styles.card}>
          <View style={styles.person}>
            <Face member={member} size={44} />
            <View style={styles.fill}>
              <AppText variant="heading" accessibilityRole="header">
                {member.displayName}
              </AppText>
              <AppText variant="caption" color="textSecondary">
                {t(`kinds.${member.kind}.label`)}
              </AppText>
            </View>
          </View>

          <View style={styles.block}>
            <AppText variant="label" color="textSecondary">
              {t('medication.today')}
            </AppText>
            {today.length > 0 ? (
              <TodayIntakes intakes={today} now={now} />
            ) : (
              <AppText color="textSecondary">{t('medication.nothingToday')}</AppText>
            )}
          </View>

          <View style={styles.block}>
            <AppText variant="label" color="textSecondary">
              {t('medication.medicines')}
            </AppText>
            {medications.map((medication) => (
              <MedicineRow
                key={medication.id}
                medication={medication}
                maySayOut={mayWrite}
                mayRestock={mayWrite}
                now={now}
                onEdit={mayWrite ? () => onEdit(medication) : undefined}
              />
            ))}
          </View>
        </View>
      ))}
      <Disclaimer />
    </View>
  );
}

function OwnView({
  familyName,
  kind,
  medications,
  intakes,
  now,
}: {
  familyName: string;
  kind: MemberKind;
  medications: Medication[];
  intakes: Intake[];
  now: Date;
}) {
  const { t } = useTranslation();
  const answers = answeredBy(kind) === 'self';

  if (medications.length === 0) {
    return (
      <Empty
        title={t('medication.own.emptyTitle')}
        body={t('medication.own.emptyBody', { family: familyName })}
      />
    );
  }

  return (
    <View style={styles.sections}>
      {answers ? (
        intakes
          .filter((intake) => awaitsAnswer(intake, now))
          .map((intake) => (
            <IntakeCard key={intake.id} intake={intake} audience="own" medications={medications} />
          ))
      ) : (
        <InlineMessage tone="info">
          {t('medication.own.childNote', { family: familyName })}
        </InlineMessage>
      )}

      <View style={styles.card}>
        <AppText variant="heading" accessibilityRole="header">
          {t('medication.today')}
        </AppText>
        {intakes.length > 0 ? (
          <TodayIntakes intakes={intakes} now={now} />
        ) : (
          <AppText color="textSecondary">{t('medication.nothingToday')}</AppText>
        )}
      </View>

      <View style={styles.card}>
        <AppText variant="heading" accessibilityRole="header">
          {t('medication.own.medicines')}
        </AppText>
        {medications.map((medication) => (
          <MedicineRow
            key={medication.id}
            medication={medication}
            maySayOut={answers}
            mayRestock={answers}
            own
            now={now}
          />
        ))}
      </View>
      <Disclaimer />
    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  card: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  fill: {
    flex: 1,
  },
  block: {
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.lg,
  },
  emptyMark: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  centered: {
    textAlign: 'center',
  },
});
