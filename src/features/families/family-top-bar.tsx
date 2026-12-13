import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

import { useActiveFamily, useRequiredActiveFamily } from './active-family-provider';
import { FamilySwitcherSheet } from './family-switcher-sheet';
import { AvatarPhoto } from '@/features/profile/avatar-photo';
import { useUnreadCount } from '@/features/notifications/use-notifications';
import { useProfile } from '@/features/profile/use-profile';

/**
 * Sits at the top of every tab: which family is being shown, a way to switch,
 * and the way into the person's own account.
 */
export function FamilyTopBar() {
  const { t } = useTranslation();
  const router = useRouter();
  const family = useRequiredActiveFamily();
  const { families, selectFamily } = useActiveFamily();
  const [switching, setSwitching] = useState(false);
  const profile = useProfile();
  const unread = useUnreadCount().data ?? 0;

  const leaveTo = (path: '/create-family' | '/join-family') => () => {
    setSwitching(false);
    router.push(path);
  };

  return (
    <View style={styles.bar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('families.switcher.label', { name: family.name })}
        accessibilityHint={t('families.switcher.hint')}
        accessibilityState={{ expanded: switching }}
        onPress={() => setSwitching(true)}
        style={({ pressed }) => [styles.switcher, pressed && styles.pressed]}
      >
        <AppText variant="title" numberOfLines={1} style={styles.name}>
          {family.name}
        </AppText>
        <Ionicons name="chevron-down" size={18} color={colors.brand} />
      </Pressable>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            unread > 0 ? t('notifications.openUnread', { count: unread }) : t('notifications.open')
          }
          onPress={() => router.push('/notifications')}
          style={styles.account}
        >
          {({ pressed }) => (
            <View style={[styles.accountMark, styles.bell, pressed && styles.accountPressed]}>
              <Ionicons name="notifications-outline" size={20} color={colors.brand} />
              {unread > 0 ? (
                <View style={styles.badge}>
                  <AppText
                    variant="caption"
                    color="textOnBrand"
                    maxDisplayScale={1}
                    style={styles.badgeText}
                  >
                    {unread > 9 ? t('notifications.many') : String(unread)}
                  </AppText>
                </View>
              ) : null}
            </View>
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.openAccount')}
          onPress={() => router.push('/account')}
          style={styles.account}
        >
          {({ pressed }) => (
            <View style={[styles.accountMark, pressed && styles.accountPressed]}>
              <Ionicons name="person" size={20} color={colors.brand} />
              <AvatarPhoto path={profile.data?.avatarPath} />
            </View>
          )}
        </Pressable>
      </View>
      <FamilySwitcherSheet
        visible={switching}
        families={families}
        activeFamilyId={family.id}
        onSelect={(familyId) => {
          selectFamily(familyId);
          setSwitching(false);
        }}
        onCreate={leaveTo('/create-family')}
        onJoin={leaveTo('/join-family')}
        onClose={() => setSwitching(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    // Pulls the touch areas out so their content lines up with the page margin.
    marginHorizontal: -spacing.sm,
    marginBottom: spacing.lg,
  },
  switcher: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  name: {
    flexShrink: 1,
  },
  account: {
    width: minTouchTarget,
    height: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  /** The count sits on the edge of the bell, so nothing may be cut there. */
  bell: {
    overflow: 'visible',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.background,
    backgroundColor: colors.brand,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 14,
  },
  accountMark: {
    overflow: 'hidden',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  accountPressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
});
