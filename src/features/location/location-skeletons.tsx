import { StyleSheet, View } from 'react-native';

import { Bone, RowBone, Skeleton, SkeletonCard, TextBone } from '@/components/ui';
import { colors, radii, shadows, spacing } from '@/theme';

/** What an adult sees while positions load: the map, then a card per person. */
export function CarerSkeleton() {
  return (
    <Skeleton style={styles.list}>
      <Bone height={238} radius={radii.lg + spacing.xs} style={styles.preview} />
      {(['46%', '54%'] as const).map((name) => (
        <SkeletonCard key={name}>
          <RowBone size={44} title={name} caption="28%" />
          <View style={styles.facts}>
            <TextBone variant="label" width="58%" />
            <TextBone variant="caption" width="40%" />
          </View>
          <Bone height={48} radius={24} />
        </SkeletonCard>
      ))}
    </Skeleton>
  );
}

/** What a child or an elder sees while their own sharing loads: their one card. */
export function OwnSharingSkeleton() {
  return (
    <Skeleton>
      <SkeletonCard style={styles.own}>
        <Bone size={48} />
        <TextBone variant="title" width="70%" />
        <View style={styles.facts}>
          <TextBone />
          <TextBone />
          <TextBone width="55%" />
        </View>
        <Bone height={48} radius={24} />
      </SkeletonCard>
    </Skeleton>
  );
}

/** The full map while positions load: the map's place, and the panel of who is selected. */
export function MapScreenSkeleton({ bottomInset }: { bottomInset: number }) {
  return (
    <Skeleton style={styles.screen}>
      <Bone radius={0} style={styles.map} />
      <View style={[styles.panel, { paddingBottom: Math.max(bottomInset, spacing.lg) }]}>
        <RowBone size={48} title="46%" caption="30%" />
        <View style={styles.facts}>
          <TextBone variant="label" width="52%" />
          <TextBone variant="caption" width="36%" />
        </View>
        <Bone height={48} radius={24} />
      </View>
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  preview: {
    marginBottom: spacing.xs,
  },
  facts: {
    gap: spacing.xxs,
  },
  own: {
    gap: spacing.lg,
    padding: spacing.xl,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  map: {
    flex: 1,
  },
  panel: {
    gap: spacing.lg,
    marginTop: -spacing.xl,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.xl,
    borderTopLeftRadius: radii.lg + spacing.md,
    borderTopRightRadius: radii.lg + spacing.md,
    backgroundColor: colors.surface,
    boxShadow: shadows.raised,
  },
});
