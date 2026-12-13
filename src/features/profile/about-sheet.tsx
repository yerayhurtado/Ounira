import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { LogoSymbol } from '@/components/brand/logo';
import { AppText, BottomSheet } from '@/components/ui';
import { colors, spacing } from '@/theme';

/** What this app is and which version is installed. */
export function AboutSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const version = Constants.expoConfig?.version;

  return (
    <BottomSheet
      visible={visible}
      title={t('account.rows.about')}
      closeLabel={t('common.close')}
      onClose={onClose}
    >
      <View style={styles.body}>
        {/* The primary symbol carries its own white ground, so it sits on a white tile. */}
        <View style={styles.tile}>
          <LogoSymbol variant="primary" size={96} decorative />
        </View>
        {/* The product's name: a proper noun, never translated. */}
        <AppText variant="title" style={styles.centered}>
          {'Ounira'}
        </AppText>
        <AppText color="textSecondary" style={styles.centered}>
          {t('account.about.body')}
        </AppText>
        {version !== undefined ? (
          <AppText variant="caption" color="textSecondary" style={styles.centered}>
            {t('account.about.version', { version })}
          </AppText>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  tile: {
    padding: spacing.sm,
    borderRadius: 28,
    backgroundColor: colors.surface,
  },
  centered: {
    textAlign: 'center',
  },
});
