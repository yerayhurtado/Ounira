import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, spacing } from '@/theme';

/**
 * Stands where the map would be, and says so, wherever there is no map to draw: on
 * the web, and in an Android build that has not been given its map key yet. Everything
 * around the map (who, when, how to get there) keeps working.
 */
export function MapStandIn({ style }: { style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  return (
    <View style={[styles.stand, style]}>
      <Ionicons name="map-outline" size={32} color={colors.brand} />
      <AppText variant="caption" color="textSecondary" style={styles.centered}>
        {t('location.map.unavailable')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  stand: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  centered: {
    textAlign: 'center',
  },
});
