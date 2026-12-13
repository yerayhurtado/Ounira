import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { colors, radii, spacing } from '@/theme';

/**
 * The way out of a screen opened over another. Drawn by the app instead of left to
 * the system, so it is there on every platform and in every way a screen can be
 * reached. A screen opened by link, with nothing behind it, goes home.
 */
export function HeaderBack() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      hitSlop={spacing.md}
      onPress={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/');
        }
      }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Ionicons name="chevron-back" size={24} color={colors.brand} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    borderRadius: radii.full,
  },
  pressed: {
    backgroundColor: colors.surfaceBrandSubtle,
  },
});
