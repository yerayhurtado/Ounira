import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, View } from 'react-native';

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
import { useActiveFamily } from '@/features/families/active-family-provider';
import { toAppErrorCode } from '@/lib/errors';
import { openNotificationSettings } from '@/lib/notifications/device-push';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

import { categoriesFor, type NotificationPreferences } from './notification-model';
import { useNotificationPreferences, useSaveNotificationPreferences } from './use-notifications';
import { usePushPermission } from './use-push';

/** Where the person chooses which kinds of news they are told about, and where. */
export function NotificationPreferencesScreen() {
  const { t } = useTranslation();
  const preferences = useNotificationPreferences();
  const save = useSaveNotificationPreferences();
  const kind = useActiveFamily().activeFamily?.kind ?? 'adult';
  const { permission, ask } = usePushPermission();

  if (preferences.data === undefined) {
    return (
      <Screen scroll hasHeader>
        {preferences.isError ? (
          <ErrorState
            error={preferences.error}
            retrying={preferences.isFetching}
            onRetry={() => void preferences.refetch()}
          />
        ) : (
          <Skeleton>
            <SkeletonCard>
              {(['52%', '60%', '38%', '34%'] as const).map((title) => (
                <RowBone key={title} size={32} title={title} caption="80%" />
              ))}
            </SkeletonCard>
          </Skeleton>
        )}
      </Screen>
    );
  }

  const chosen = preferences.data;
  const categories = categoriesFor(kind);
  const change = (key: keyof NotificationPreferences) => (value: boolean) =>
    save.mutate({ ...chosen, [key]: value });

  function changePush(value: boolean) {
    change('push')(value);
    // Turning it on is the moment to ask the phone, if it has not been asked yet.
    if (value && permission === 'undetermined') {
      void ask();
    }
  }
  const refused = chosen.push && (permission === 'denied' || permission === 'blocked');

  return (
    <Screen scroll hasHeader>
      <View style={styles.content}>
        <AppText color="textSecondary">{t('notifications.preferences.intro')}</AppText>
        <View style={styles.card}>
          {categories.map((category, index) => (
            <Choice
              key={category}
              first={index === 0}
              // What an adult hears about others, an elder hears about themselves.
              label={t(
                kind === 'elder' && (category === 'wellbeing' || category === 'medication')
                  ? `notifications.preferences.${category}.labelElder`
                  : `notifications.preferences.${category}.label`,
              )}
              hint={t(
                kind === 'elder' && (category === 'wellbeing' || category === 'medication')
                  ? `notifications.preferences.${category}.hintElder`
                  : `notifications.preferences.${category}.hint`,
              )}
              value={chosen[category]}
              onChange={change(category)}
            />
          ))}
        </View>
        <View style={styles.card}>
          <Choice
            first
            label={t('notifications.preferences.push.label')}
            hint={t('notifications.preferences.push.hint')}
            value={chosen.push}
            onChange={changePush}
          />
        </View>
        {permission === 'unavailable' ? (
          <InlineMessage tone="info">{t('notifications.push.unavailable')}</InlineMessage>
        ) : null}
        {chosen.push && permission === 'undetermined' ? (
          <Button
            label={t('notifications.push.allow')}
            variant="secondary"
            icon="notifications-outline"
            onPress={() => void ask()}
          />
        ) : null}
        {refused ? (
          <>
            <InlineMessage tone="error">{t('notifications.push.blocked')}</InlineMessage>
            <Button
              label={t('notifications.push.openSettings')}
              variant="secondary"
              onPress={() => void openNotificationSettings()}
            />
          </>
        ) : null}
        {save.isError ? (
          <InlineMessage tone="error">{t(`errors.${toAppErrorCode(save.error)}`)}</InlineMessage>
        ) : null}
      </View>
    </Screen>
  );
}

type ChoiceProps = {
  label: string;
  hint: string;
  value: boolean;
  first: boolean;
  onChange: (value: boolean) => void;
};

function Choice({ label, hint, value, first, onChange }: ChoiceProps) {
  return (
    <View style={[styles.row, !first && styles.rowDivided]}>
      <View style={styles.text}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="caption" color="textSecondary">
          {hint}
        </AppText>
      </View>
      <Switch
        accessibilityLabel={label}
        accessibilityHint={hint}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.borderStrong, true: colors.brand }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.borderStrong}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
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
  text: {
    flex: 1,
    gap: 2,
  },
});
