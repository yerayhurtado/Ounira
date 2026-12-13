import { StyleSheet, View } from 'react-native';

import { Bone, RowBone, Skeleton, SkeletonCard, TextBone } from '@/components/ui';
import { spacing } from '@/theme';

const groups = [
  ['40%', '34%'],
  ['30%', '46%', '38%', '42%'],
] as const;

/** The account page before the profile is known: the profile card, then the menu. */
export function AccountSkeleton() {
  return (
    <Skeleton style={styles.sections}>
      <Bone height={172} radius={32} />
      {groups.map((rows) => (
        <View key={rows.length} style={styles.group}>
          <TextBone variant="label" width="30%" />
          <SkeletonCard style={styles.menu}>
            {rows.map((title) => (
              <RowBone key={title} square title={title} caption="58%" />
            ))}
          </SkeletonCard>
        </View>
      ))}
    </Skeleton>
  );
}

/** The profile form before the profile is known: one field and its button. */
export function EditProfileSkeleton() {
  return (
    <Skeleton style={styles.sections}>
      <View style={styles.group}>
        <TextBone variant="label" width="24%" />
        <Bone height={56} radius={16} />
      </View>
      <Bone height={48} radius={24} />
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  group: {
    gap: spacing.sm,
  },
  menu: {
    gap: spacing.lg,
  },
});
