import { getCalendars } from 'expo-localization';

/** IANA timezone of the device, such as `Europe/Madrid`, when the platform reports one. */
export function getDeviceTimezone(): string | null {
  return getCalendars()[0]?.timeZone ?? null;
}
