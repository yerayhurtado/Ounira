import type { FamilyMapProps } from './family-map.types';
import { MapStandIn } from './map-stand-in';

export type { FamilyMapProps, MapPerson } from './family-map.types';

/**
 * The web has no map: Ounira is a phone app, and the map is the phone's own. The web
 * build exists for development, so this stands where the map would be and says so.
 */
export function FamilyMap({ style }: FamilyMapProps) {
  return <MapStandIn style={style} />;
}
