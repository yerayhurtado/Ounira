import { getCalendars } from 'expo-localization';

/** IANA timezone of the device, such as `Europe/Madrid`, when the platform reports one. */
export function getDeviceTimezone(): string | null {
  return getCalendars()[0]?.timeZone ?? null;
}

/**
 * The day a week starts on where the person lives: 0 is Sunday, 1 is Monday. Falls
 * back to Monday, the start of the week in all three launch languages' home regions.
 */
export function getFirstWeekday(): number {
  const first = getCalendars()[0]?.firstWeekday;
  // The platform counts from 1 (Sunday) to 7 (Saturday).
  return typeof first === 'number' && first >= 1 && first <= 7 ? first - 1 : 1;
}
