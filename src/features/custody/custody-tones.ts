import { colors } from '@/theme';

/**
 * A different look for each adult, so that a week or a month reads at a glance. The
 * same adult has the same tone wherever custody is drawn: it follows their place among
 * the family's adults. A tone never stands alone: a letter or a name says who.
 */
// The first two are as far apart as the palette allows: most families that share
// custody have two adults, and on a calendar the mark is only a few points wide.
const tones = [colors.brand, colors.warning, colors.info, colors.textSecondary] as const;

export function custodyTone(index: number): string {
  return tones[((index % tones.length) + tones.length) % tones.length] ?? colors.brand;
}
