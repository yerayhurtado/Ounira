import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, ErrorState } from '@/components/ui';
import { useRequiredActiveFamily } from '@/features/families/active-family-provider';
import { useFamilyMembers } from '@/features/families/use-families';
import { colors, minTouchTarget, radii, shadows, spacing } from '@/theme';

import { FamilyMap } from './family-map';
import { freshness, mapsUrl, type SharedPosition } from './location-model';
import { updatedText } from './location-text';
import { useFamilyShares } from './use-location';
import { useNow } from './use-now';
import { MapScreenSkeleton } from './location-skeletons';
import { AvatarPhoto } from '@/features/profile/avatar-photo';

/**
 * The map of the people a family looks after, on a screen of its own: the map fills
 * it, and a panel at the bottom says who is selected, how fresh their position is,
 * and offers the way there. With several people, a row of names switches between them.
 */
export function LocationMapScreen({ personId }: { personId?: string }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const family = useRequiredActiveFamily();
  const focused = useIsFocused();
  const members = useFamilyMembers(family.id);
  const shares = useFamilyShares(family.id, focused);
  const now = useNow(focused);
  const [chosenId, setChosenId] = useState(personId);

  if (members.data === undefined || shares.data === undefined) {
    const failed = members.isError ? members : shares.isError ? shares : null;
    if (failed === null) {
      return <MapScreenSkeleton bottomInset={insets.bottom} />;
    }
    return (
      <Screen scroll hasHeader>
        <ErrorState
          error={failed.error}
          retrying={members.isFetching || shares.isFetching}
          onRetry={() => {
            void members.refetch();
            void shares.refetch();
          }}
        />
      </Screen>
    );
  }

  const positions = new Map<string, SharedPosition>(
    shares.data.flatMap((share) =>
      share.position !== null ? [[share.userId, share.position]] : [],
    ),
  );
  // The map is for the adults. The database already gives a child or an elder nobody's
  // position but their own; this keeps the screen from drawing even that.
  const people = (family.kind === 'adult' ? members.data : []).flatMap((member) => {
    const position = positions.get(member.userId);
    return member.kind === 'adult' || position === undefined
      ? []
      : [
          {
            id: member.userId,
            name: member.displayName,
            kind: member.kind,
            avatarPath: member.avatarPath,
            position,
          },
        ];
  });
  const selected = people.find((person) => person.id === chosenId) ?? people[0];

  if (selected === undefined) {
    return (
      <Screen hasHeader>
        <View style={styles.empty}>
          <AppText color="textSecondary" style={styles.centered}>
            {t('location.map.empty')}
          </AppText>
        </View>
      </Screen>
    );
  }

  const age = freshness(selected.position, now);

  return (
    <View style={styles.screen}>
      <FamilyMap
        style={styles.map}
        people={people.map((person) => ({
          id: person.id,
          name: person.name,
          latitude: person.position.latitude,
          longitude: person.position.longitude,
          accuracyMeters: person.position.accuracyMeters,
        }))}
        selectedId={selected.id}
        onSelect={setChosenId}
      />

      <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        {people.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('location.map.choose')}
            contentContainerStyle={styles.people}
          >
            {people.map((person) => {
              const chosen = person.id === selected.id;
              return (
                <Pressable
                  key={person.id}
                  accessibilityRole="radio"
                  accessibilityLabel={person.name}
                  accessibilityState={{ checked: chosen }}
                  onPress={() => setChosenId(person.id)}
                  style={({ pressed }) => [
                    styles.person,
                    chosen && styles.personChosen,
                    pressed && styles.pressed,
                  ]}
                >
                  <AppText variant="label" color={chosen ? 'textOnBrand' : 'text'}>
                    {person.name}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <View style={styles.who}>
          <View style={styles.initial} importantForAccessibility="no" accessibilityElementsHidden>
            <AppText variant="heading" color="textOnBrand">
              {selected.name.trim().charAt(0).toLocaleUpperCase()}
            </AppText>
            <AvatarPhoto path={selected.avatarPath} />
          </View>
          <View style={styles.text}>
            <AppText variant="heading" accessibilityRole="header">
              {selected.name}
            </AppText>
            <AppText variant="caption" color="textSecondary">
              {t(`kinds.${selected.kind}.label`)}
            </AppText>
          </View>
        </View>

        <View style={styles.facts}>
          <View style={styles.status}>
            <View
              style={[
                styles.dot,
                age === 'earlier' && styles.dotEarlier,
                age === 'silent' && styles.dotSilent,
              ]}
            />
            <AppText
              variant="label"
              color={age === 'live' ? 'brand' : age === 'silent' ? 'warning' : 'text'}
            >
              {updatedText(selected.position.recordedAt, now, t)}
            </AppText>
          </View>
          {age === 'silent' ? (
            <AppText variant="caption" color="textSecondary">
              {t('location.member.silentHint')}
            </AppText>
          ) : null}
          {selected.position.accuracyMeters !== null ? (
            <AppText variant="caption" color="textSecondary">
              {t('location.member.accuracy', {
                meters: Math.max(1, Math.round(selected.position.accuracyMeters)),
              })}
            </AppText>
          ) : null}
        </View>

        <Button
          icon="navigate-outline"
          label={t('location.map.directions')}
          accessibilityHint={t('location.map.directionsHint', { name: selected.name })}
          onPress={() =>
            void Linking.openURL(mapsUrl(Platform.OS, selected.position, selected.name))
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  map: {
    flex: 1,
  },
  panel: {
    gap: spacing.lg,
    // Rises over the map's lower edge, so the two read as one screen.
    marginTop: -spacing.xl,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.xl,
    borderTopLeftRadius: radii.lg + spacing.md,
    borderTopRightRadius: radii.lg + spacing.md,
    backgroundColor: colors.surface,
    boxShadow: shadows.raised,
  },
  people: {
    gap: spacing.sm,
  },
  person: {
    minHeight: minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  personChosen: {
    borderColor: colors.brand,
    backgroundColor: colors.brand,
  },
  pressed: {
    opacity: 0.8,
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  initial: {
    overflow: 'hidden',
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  facts: {
    gap: spacing.xxs,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radii.full,
    backgroundColor: colors.brand,
  },
  dotEarlier: {
    backgroundColor: colors.borderStrong,
  },
  dotSilent: {
    backgroundColor: colors.warning,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  centered: {
    textAlign: 'center',
  },
});
