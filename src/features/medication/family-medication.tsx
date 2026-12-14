import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, minTouchTarget, shadows, spacing } from '@/theme';

import { needsAttention, type PersonMedication } from './medication-model';
import { Face } from './medication-parts';
import { summaryText } from './medication-text';

/**
 * What the adults see on Home: each person the family keeps medicines for, and the
 * one thing worth knowing about their medication right now.
 */
export function FamilyMedication({
  people,
  onOpen,
}: {
  people: readonly PersonMedication[];
  /** Opens the person the row is about. */
  onOpen: (userId: string) => void;
}) {
  const { t, i18n } = useTranslation();

  return (
    <View style={styles.card}>
      {people.map(({ member, summary }, index) => {
        const status = summaryText(summary, 'family', i18n.language, t);
        const attention = needsAttention(summary);
        return (
          <Pressable
            key={member.userId}
            accessibilityRole="button"
            accessibilityLabel={t('medication.family.row', { name: member.displayName, status })}
            onPress={() => onOpen(member.userId)}
            style={({ pressed }) => [
              styles.row,
              index > 0 && styles.rowDivider,
              pressed && styles.pressed,
            ]}
          >
            <Face member={member} />
            <View style={styles.text}>
              <AppText variant="bodyStrong" numberOfLines={1}>
                {member.displayName}
              </AppText>
              <AppText
                variant="label"
                color={
                  summary.kind === 'skipped'
                    ? 'error'
                    : attention
                      ? 'warning'
                      : summary.kind === 'done'
                        ? 'success'
                        : 'textSecondary'
                }
              >
                {status}
              </AppText>
            </View>
            <Ionicons
              name={attention ? 'alert-circle' : 'chevron-forward'}
              size={attention ? 22 : 18}
              color={
                summary.kind === 'skipped'
                  ? colors.error
                  : attention
                    ? colors.warning
                    : colors.textSecondary
              }
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
});
