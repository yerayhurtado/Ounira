import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { colors, spacing } from '@/theme';

import type { FamilyMapProps } from './family-map.types';

export type { FamilyMapProps, MapPerson } from './family-map.types';

/**
 * The web has no map: Ounira is a phone app, and the map is the phone's own. The web
 * build exists for development, so this stands where the map would be and says so.
 */
export function FamilyMap({ style }: FamilyMapProps) {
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
