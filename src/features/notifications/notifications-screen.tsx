import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, ErrorState, RowBone, Skeleton, SkeletonCard } from '@/components/ui';
import { useActiveFamily } from '@/features/families/active-family-provider';
import { useNow } from '@/features/location/use-now';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

import {
  categoryOf,
  destinationOf,
  type AppNotification,
  type NotificationCategory,
} from './notification-model';
import { describeAge, describeNotification } from './notification-text';
import { useMarkRead, useNotificationPreferences, useNotifications } from './use-notifications';
import { usePushPermission } from './use-push';

const icons: Record<NotificationCategory, keyof typeof Ionicons.glyphMap> = {
  events: 'calendar-outline',
  responses: 'checkmark-circle-outline',
  location: 'location-outline',
  wellbeing: 'heart-outline',
  medication: 'medkit-outline',
  family: 'people-outline',
};

/**
 * What the person has been told: what they have not read yet first, then the rest.
 * Tapping one marks it as read and goes to what it is about, in the family it belongs to.
 */
export function NotificationsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const notifications = useNotifications();
  const markRead = useMarkRead();
  const { families, activeFamily, selectFamily } = useActiveFamily();
  const now = useNow(true);
  const { permission, ask } = usePushPermission();
  const wantsPush = useNotificationPreferences().data?.push === true;

  if (notifications.data === undefined) {
    return (
      <Screen scroll hasHeader>
        {notifications.isError ? (
          <ErrorState
            error={notifications.error}
            retrying={notifications.isFetching}
            onRetry={() => void notifications.refetch()}
          />
        ) : (
          <NotificationsSkeleton />
        )}
      </Screen>
    );
  }

  const unread = notifications.data.filter((item) => item.readAt === null);
  const read = notifications.data.filter((item) => item.readAt !== null);

  function open(item: AppNotification) {
    if (item.readAt === null) {
      markRead.mutate([item.id]);
    }
    const destination = destinationOf(item);
    if (destination === null) {
      return;
    }
    if (item.familyId !== null && item.familyId !== activeFamily?.id) {
      // News of a family the person has left leads nowhere.
      if (!families.some((family) => family.id === item.familyId)) {
        return;
      }
      selectFamily(item.familyId);
    }
    switch (destination.screen) {
      case 'event':
        router.push({ pathname: '/event/[eventId]', params: { eventId: destination.eventId } });
        return;
      case 'member':
        router.push({ pathname: '/member/[userId]', params: { userId: destination.userId } });
        return;
      case 'location':
        router.navigate('/location');
        return;
      case 'home':
        router.navigate('/');
        return;
      case 'medication':
        router.push('/medication');
        return;
      case 'family':
        router.navigate('/family');
        return;
      case 'custody':
        router.push('/custody');
    }
  }

  const familyName = (item: AppNotification) =>
    families.length > 1
      ? (families.find((family) => family.id === item.familyId)?.name ?? null)
      : null;

  const group = (title: string, items: AppNotification[]) =>
    items.length === 0 ? null : (
      <View style={styles.group}>
        <AppText variant="heading">{title}</AppText>
        <View style={styles.card}>
          {items.map((item, index) => (
            <NotificationRow
              key={item.id}
              item={item}
              first={index === 0}
              now={now}
              familyName={familyName(item)}
              onPress={() => open(item)}
            />
          ))}
        </View>
      </View>
    );

  return (
    <Screen scroll hasHeader>
      {notifications.data.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyMark}>
            <Ionicons name="notifications-outline" size={28} color={colors.brand} />
          </View>
          <AppText variant="heading" style={styles.centered}>
            {t('notifications.empty.title')}
          </AppText>
          <AppText color="textSecondary" style={styles.centered}>
            {t('notifications.empty.body')}
          </AppText>
        </View>
      ) : (
        <View style={styles.list}>
          {group(t('notifications.new'), unread)}
          {unread.length > 0 ? (
            <Button
              label={t('notifications.markAllRead')}
              variant="secondary"
              icon="checkmark-done"
              loading={markRead.isPending && markRead.variables === undefined}
              onPress={() => markRead.mutate(undefined)}
            />
          ) : null}
          {group(unread.length > 0 ? t('notifications.earlier') : t('notifications.all'), read)}
        </View>
      )}
      {permission === 'undetermined' && wantsPush ? (
        <View style={styles.offer}>
          <AppText variant="bodyStrong">{t('notifications.push.offerTitle')}</AppText>
          <AppText variant="caption" color="textSecondary">
            {t('notifications.push.offerBody')}
          </AppText>
          <Button
            label={t('notifications.push.allow')}
            variant="secondary"
            icon="notifications-outline"
            onPress={() => void ask()}
          />
        </View>
      ) : null}
      <Button
        label={t('notifications.choose')}
        variant="tertiary"
        icon="options-outline"
        onPress={() => router.push('/notification-preferences')}
      />
    </Screen>
  );
}

type NotificationRowProps = {
  item: AppNotification;
  first: boolean;
  now: Date;
  /** Shown only to someone who belongs to more than one family. */
  familyName: string | null;
  onPress: () => void;
};

function NotificationRow({ item, first, now, familyName, onPress }: NotificationRowProps) {
  const { t, i18n } = useTranslation();
  const { title, detail } = describeNotification(t, item, i18n.language);
  const age = describeAge(t, item.createdAt, now);
  const isNew = item.readAt === null;
  const leads = destinationOf(item) !== null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        isNew
          ? t('notifications.rowNew', { text: title })
          : t('notifications.rowRead', { text: title })
      }
      accessibilityHint={[detail, age, familyName].filter(Boolean).join('. ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !first && styles.rowDivided, pressed && styles.pressed]}
    >
      <View style={[styles.mark, isNew && styles.markNew]}>
        <Ionicons
          name={icons[categoryOf(item.type)]}
          size={20}
          color={isNew ? colors.textOnBrand : colors.brand}
        />
      </View>
      <View style={styles.text}>
        <AppText variant={isNew ? 'bodyStrong' : 'body'}>{title}</AppText>
        {detail !== null ? (
          <AppText variant="caption" color="textSecondary">
            {detail}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textSecondary">
          {age}
        </AppText>
        {familyName !== null ? (
          <AppText variant="caption" color="brand" numberOfLines={1}>
            {familyName}
          </AppText>
        ) : null}
      </View>
      {leads ? <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} /> : null}
    </Pressable>
  );
}

function NotificationsSkeleton() {
  return (
    <Skeleton>
      <SkeletonCard>
        {(['72%', '58%', '66%', '50%'] as const).map((title) => (
          <RowBone key={title} size={40} title={title} caption="34%" />
        ))}
      </SkeletonCard>
    </Skeleton>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.lg,
  },
  group: {
    gap: spacing.sm,
  },
  card: {
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget,
    padding: spacing.md,
  },
  rowDivided: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  mark: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  /** Not read yet: the mark is filled. The weight of the text says it too. */
  markNew: {
    backgroundColor: colors.brand,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  offer: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  empty: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  emptyMark: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  centered: {
    textAlign: 'center',
  },
});
