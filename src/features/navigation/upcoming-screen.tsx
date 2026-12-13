import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText } from '@/components/ui';
import { FamilyTopBar } from '@/features/families/family-top-bar';
import { colors, radii, spacing } from '@/theme';

/**
 * Stands in for a part of the app that is planned but not built. It says so plainly:
 * nothing here is a mock of the real feature.
 */
export function UpcomingScreen({
  icon,
  title,
  body,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
}) {
  return (
    <Screen scroll>
      <FamilyTopBar />
      <View style={styles.notice}>
        <View style={styles.badge}>
          <Ionicons name={icon} size={28} color={colors.brand} />
        </View>
        <AppText variant="title" style={styles.centered}>
          {title}
        </AppText>
        <AppText color="textSecondary" style={styles.centered}>
          {body}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxxl,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceBrandSubtle,
  },
  centered: {
    textAlign: 'center',
  },
});
