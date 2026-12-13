import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fontFamily } from '@/theme';

const tabBarHeight = 60;

const tint = (focused: boolean) => (focused ? colors.brand : colors.textSecondary);

export default function TabsLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tint(true),
        tabBarInactiveTintColor: tint(false),
        tabBarStyle: {
          // Room for a 12-point label under the icon; the default bar clips it.
          height: tabBarHeight + insets.bottom,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 16 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ size, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} color={tint(focused)} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="family"
        options={{
          title: t('tabs.family'),
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'people' : 'people-outline'}
              color={tint(focused)}
              size={size}
            />
          ),
        }}
      />
    </Tabs>
  );
}
