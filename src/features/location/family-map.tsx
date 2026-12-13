import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';

import { AppText } from '@/components/ui';
import { colors, radii } from '@/theme';

import type { FamilyMapProps } from './family-map.types';
import { MapStandIn } from './map-stand-in';
import { regionAround } from './location-model';

export type { FamilyMapProps, MapPerson } from './family-map.types';

/** The brand green, thinned out, for the area a position may really be in. */
const accuracyFill = 'rgba(22, 90, 43, 0.12)';
const accuracyEdge = 'rgba(22, 90, 43, 0.35)';

/**
 * On Android the map is Google's, and Google's map refuses to start without the key
 * of the app that shows it: it would take the whole app down with it. Expo Go brings
 * its own key; a build of Ounira has one only once it is set in `app.json`
 * (`android.config.googleMaps.apiKey`). Until then the map's place says so.
 */
const mapCanStart =
  Platform.OS !== 'android' ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Boolean(Constants.expoConfig?.android?.config?.googleMaps?.apiKey);

/**
 * The people a family looks after, on a map: each one a round mark with their
 * initial, where their phone last said it was. The selected person is drawn larger,
 * with the area their position may really be in, and the map moves to them.
 *
 * The map is the phone's own (Apple Maps on iOS, Google Maps on Android). It is told
 * which area to draw, never who is in it, and it does not show where this phone is:
 * the adult looking at the map is not being located.
 */
export function FamilyMap({
  people,
  selectedId,
  onSelect,
  interactive = true,
  style,
}: FamilyMapProps) {
  const map = useRef<MapView>(null);
  const selected = people.find((person) => person.id === selectedId);
  // Where the map opens. After that an interactive map belongs to the person's fingers.
  const [openingRegion] = useState(() =>
    regionAround(selected !== undefined ? [selected] : people),
  );

  // Choosing someone else takes the map to them. A new position of the same person
  // does not: it would pull the map away from wherever the adult has moved it.
  const shownId = useRef(selectedId);
  useEffect(() => {
    if (selected !== undefined && shownId.current !== selected.id) {
      shownId.current = selected.id;
      const region = regionAround([selected]);
      if (region !== null) {
        map.current?.animateToRegion(region, 400);
      }
    }
  }, [selected]);

  const everyone = regionAround(people);
  if (!mapCanStart) {
    return <MapStandIn style={style} />;
  }
  if (openingRegion === null || everyone === null) {
    return <View style={[styles.map, style]} />;
  }

  return (
    <View style={[styles.map, !interactive && styles.still, style]}>
      <MapView
        ref={map}
        style={styles.fill}
        initialRegion={openingRegion}
        // A preview always frames everyone; it has no fingers to follow.
        region={interactive ? undefined : everyone}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
      >
        {selected !== undefined && selected.accuracyMeters !== null ? (
          <Circle
            center={selected}
            radius={selected.accuracyMeters}
            fillColor={accuracyFill}
            strokeColor={accuracyEdge}
            strokeWidth={1}
          />
        ) : null}
        {people.map((person) => {
          const chosen = person.id === selected?.id;
          return (
            <Marker
              key={person.id}
              identifier={person.id}
              coordinate={person}
              title={person.name}
              anchor={{ x: 0.5, y: 0.5 }}
              onPress={() => onSelect?.(person.id)}
            >
              <View style={[styles.mark, chosen && styles.markChosen]}>
                <AppText variant={chosen ? 'heading' : 'bodyStrong'} color="textOnBrand">
                  {person.name.trim().charAt(0).toLocaleUpperCase()}
                </AppText>
              </View>
            </Marker>
          );
        })}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    overflow: 'hidden',
    backgroundColor: colors.surfaceBrandSubtle,
  },
  fill: {
    flex: 1,
  },
  still: {
    pointerEvents: 'none',
  },
  mark: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 3,
    borderColor: colors.surface,
    backgroundColor: colors.brand,
  },
  markChosen: {
    width: 52,
    height: 52,
  },
});
