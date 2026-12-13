import { StyleSheet, View } from 'react-native';

import { Bone, RowBone, Skeleton, SkeletonCard, TextBone } from '@/components/ui';
import { spacing } from '@/theme';

/** The day's panel before it is known: the main card, the two counts, the coming days. */
function BoardBones() {
  return (
    <>
      <SkeletonCard style={styles.today}>
        <View style={styles.row}>
          <Bone width={56} height={64} radius={18} />
          <View style={styles.text}>
            <TextBone variant="title" width="75%" />
            <TextBone width="45%" />
          </View>
        </View>
        <Bone height={48} radius={24} />
      </SkeletonCard>

      <View style={styles.stats}>
        {[0, 1].map((stat) => (
          <SkeletonCard key={stat} style={styles.stat}>
            <View style={styles.statTop}>
              <Bone size={36} />
              <Bone width={28} height={30} />
            </View>
            <TextBone variant="label" width="80%" />
          </SkeletonCard>
        ))}
      </View>

      <View style={styles.section}>
        <TextBone variant="title" width="45%" />
        <SkeletonCard>
          <TextBone variant="label" width="35%" />
          <RowBone title="60%" caption="38%" />
          <RowBone title="48%" caption="30%" />
        </SkeletonCard>
      </View>
    </>
  );
}

/** Stands where the Home panel will be, under the greeting. */
export function HomeSkeleton() {
  return (
    <Skeleton style={styles.sections}>
      <BoardBones />
    </Skeleton>
  );
}

/**
 * The first thing a signed-in person sees while the app finds out which families
 * they belong to: the outline of Home, where they are about to land.
 */
export function AppSkeleton() {
  return (
    <Skeleton style={styles.sections}>
      <View style={styles.topBar}>
        <View style={styles.text}>
          <TextBone variant="title" width="45%" />
        </View>
        <Bone size={40} />
      </View>
      <View style={styles.greeting}>
        <TextBone width="50%" />
        <TextBone variant="display" width="72%" />
      </View>
      <BoardBones />
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  greeting: {
    gap: spacing.xxs,
  },
  today: {
    gap: spacing.lg,
    padding: 20,
    borderRadius: 32,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stat: {
    flex: 1,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  section: {
    gap: spacing.md,
  },
});
