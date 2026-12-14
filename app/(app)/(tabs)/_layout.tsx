import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ColorValue } from 'react-native';

import { AppTabBar } from '@/components/navigation/app-tab-bar';
import { canEditEvents } from '@/features/events/permissions';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { canWriteMedication } from '@/features/medication/medication-model';
import { canManageInvitations } from '@/features/families/permissions';
import { CreateSheet } from '@/features/navigation/create-sheet';
import { colors } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const icon = (idle: IconName, active: IconName) =>
  function TabIcon({
    focused,
    color,
    size,
  }: {
    focused: boolean;
    color: ColorValue;
    size: number;
  }) {
    return (
      <Ionicons
        name={focused ? active : idle}
        color={typeof color === 'string' ? color : colors.textSecondary}
        size={size}
      />
    );
  };

export default function TabsLayout() {
  const { t } = useTranslation();
  const router = useRouter();
  const family = useRequiredActiveFamily();
  const [creating, setCreating] = useState(false);

  // These decide what is offered. Whether each thing can really be done is the database's call.
  const addEvent = canEditEvents(family)
    ? () => {
        setCreating(false);
        router.push('/event/new');
      }
    : undefined;
  const addMedication = canWriteMedication(family)
    ? () => {
        setCreating(false);
        router.push('/medication/new');
      }
    : undefined;
  const invite = canManageInvitations(family.role)
    ? () => {
        setCreating(false);
        router.push('/invite');
      }
    : undefined;

  return (
    <>
      <Tabs
        tabBar={(props) => (
          <AppTabBar
            {...props}
            createLabel={t('tabs.add')}
            onCreate={
              addEvent !== undefined || addMedication !== undefined || invite !== undefined
                ? () => setCreating(true)
                : undefined
            }
          />
        )}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: t('tabs.home'), tabBarIcon: icon('home-outline', 'home') }}
        />
        <Tabs.Screen
          name="calendar"
          options={{ title: t('tabs.calendar'), tabBarIcon: icon('calendar-outline', 'calendar') }}
        />
        <Tabs.Screen
          name="location"
          options={{ title: t('tabs.location'), tabBarIcon: icon('location-outline', 'location') }}
        />
        <Tabs.Screen
          name="family"
          options={{ title: t('tabs.family'), tabBarIcon: icon('people-outline', 'people') }}
        />
      </Tabs>
      <CreateSheet
        visible={creating}
        onEvent={addEvent}
        onMedication={addMedication}
        onInvite={invite}
        onClose={() => setCreating(false)}
      />
    </>
  );
}
