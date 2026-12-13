import type { TFunction } from 'i18next';

import { elapsedSince } from './location-model';

/** "Updated just now", "Updated 6 min ago", "Updated 2 h ago": each a whole sentence of its own. */
export function updatedText(recordedAt: string, now: Date, t: TFunction): string {
  const elapsed = elapsedSince(recordedAt, now);
  switch (elapsed.kind) {
    case 'now':
      return t('location.updated.now');
    case 'minutes':
      return t('location.updated.minutes', { count: elapsed.count });
    case 'hours':
      return t('location.updated.hours', { count: elapsed.count });
    case 'days':
      return t('location.updated.days', { count: elapsed.count });
  }
}
