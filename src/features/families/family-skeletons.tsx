import { StyleSheet, View } from 'react-native';

import { Bone, RowBone, Skeleton, TextBone } from '@/components/ui';
import { colors, radii, spacing } from '@/theme';

const rosterRows = [
  { title: '52%', caption: '22%' },
  { title: '40%', caption: '18%' },
  { title: '46%', caption: '34%' },
] as const;

/** The people of a family before they are known: the roster with three rows. */
export function RosterSkeleton() {
  return (
    <Skeleton style={styles.roster}>
      {rosterRows.map((row, index) => (
        <RowBone
          key={row.title}
          title={row.title}
          caption={row.caption}
          style={[styles.row, index > 0 && styles.divider]}
        />
      ))}
    </Skeleton>
  );
}

/** The pending invitations before they are known. */
export function InvitationsSkeleton() {
  return (
    <Skeleton style={styles.invitation}>
      <View style={styles.text}>
        <TextBone variant="bodyStrong" width="38%" />
        <TextBone variant="caption" width="62%" />
      </View>
      <Bone width={92} height={40} radius={20} />
    </Skeleton>
  );
}

/** A member's page before the member is known: who, then their role and their profile. */
export function MemberSkeleton() {
  return (
    <Skeleton style={styles.sections}>
      <View style={styles.text}>
        <TextBone variant="display" width="60%" />
        <TextBone width="36%" />
      </View>
      {(['22%', '26%'] as const).map((heading) => (
        <View key={heading} style={styles.section}>
          <TextBone variant="heading" width={heading} />
          {[0, 1, 2].map((choice) => (
            <Bone key={choice} height={76} radius={radii.lg} />
          ))}
        </View>
      ))}
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  roster: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  invitation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  sections: {
    gap: spacing.xxl,
  },
  section: {
    gap: spacing.md,
  },
});
