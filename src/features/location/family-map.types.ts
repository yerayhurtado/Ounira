import type { StyleProp, ViewStyle } from 'react-native';

/** Someone to draw on the map: who they are and where their phone last said it was. */
export type MapPerson = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  /** Radius of uncertainty of the position, when known. */
  accuracyMeters: number | null;
};

export type FamilyMapProps = {
  people: MapPerson[];
  /** The person the map is centred on and draws larger. */
  selectedId?: string;
  onSelect?: (id: string) => void;
  /** `false` for a preview: the map shows everyone and cannot be moved. */
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
};
