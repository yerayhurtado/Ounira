import type { NativeStackNavigationOptions } from 'expo-router';

import { colors, fontFamily } from '@/theme';

/** Shared look for screens that show a navigation header. */
export const stackHeaderOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.background },
  headerTintColor: colors.brand,
  headerTitleStyle: { fontFamily: fontFamily.semibold, color: colors.text },
  headerShadowVisible: false,
  headerTitleAlign: 'center',
  headerBackButtonDisplayMode: 'minimal',
  contentStyle: { backgroundColor: colors.background },
};
