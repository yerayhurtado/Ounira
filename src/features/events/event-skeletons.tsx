import { StyleSheet, View } from 'react-native';

import { Bone, RowBone, Skeleton, SkeletonCard, TextBone } from '@/components/ui';
import { colors, spacing } from '@/theme';

/** The events of a day before they are known: two rows of the day's list. */
export function EventRowsSkeleton() {
  return (
    <Skeleton style={styles.list}>
      {(['58%', '44%'] as const).map((title) => (
        <SkeletonCard key={title} style={styles.eventRow}>
          <RowBone title={title} caption="36%" />
        </SkeletonCard>
      ))}
    </Skeleton>
  );
}

/** The people of an event while the family's names load. */
export function PeopleSkeleton() {
  return (
    <Skeleton style={styles.people}>
      <RowBone title="42%" caption="28%" />
      <RowBone title="50%" caption="24%" />
    </Skeleton>
  );
}

/** An event's page before the event is known: what, when and where, the answer, the people. */
export function EventDetailSkeleton() {
  return (
    <Skeleton style={styles.sections}>
      <View style={styles.summary}>
        <TextBone variant="display" width="78%" />
        {(['62%', '44%'] as const).map((width) => (
          <View key={width} style={styles.fact}>
            <Bone size={20} />
            <View style={styles.fill}>
              <TextBone width={width} />
            </View>
          </View>
        ))}
      </View>
      <View style={styles.section}>
        <TextBone variant="heading" width="34%" />
        <View style={styles.answers}>
          {[0, 1, 2].map((answer) => (
            <Bone key={answer} height={48} radius={24} style={styles.fill} />
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <TextBone variant="heading" width="28%" />
        <View style={styles.people}>
          <RowBone title="42%" caption="28%" />
          <RowBone title="50%" caption="24%" />
          <RowBone title="38%" caption="30%" />
        </View>
      </View>
    </Skeleton>
  );
}

/** The event form before it can be filled in: the name, then the rows of choices. */
export function EventFormSkeleton() {
  return (
    <Skeleton style={styles.sections}>
      <View style={styles.section}>
        <TextBone variant="display" width="66%" />
        <TextBone width="48%" />
      </View>
      <SkeletonCard>
        <RowBone square size={36} title="30%" caption="52%" />
        <RowBone square size={36} title="26%" caption="44%" />
        <RowBone square size={36} title="34%" caption="38%" />
      </SkeletonCard>
      <View style={styles.section}>
        <TextBone variant="heading" width="40%" />
        <View style={styles.answers}>
          {[0, 1, 2, 3].map((person) => (
            <Bone key={person} size={56} />
          ))}
        </View>
      </View>
      <Bone height={96} radius={20} />
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  eventRow: {
    padding: spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.skeleton,
  },
  people: {
    gap: spacing.lg,
  },
  sections: {
    gap: spacing.xl,
  },
  summary: {
    gap: spacing.sm,
  },
  section: {
    gap: spacing.md,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  answers: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  fill: {
    flex: 1,
  },
});
