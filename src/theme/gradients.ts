/**
 * The few gradients the app uses, each a short run of neighbouring tones so a surface
 * reads as lit from one side instead of flat. They are for surfaces that carry the
 * most important thing on a screen; ordinary cards stay plain.
 *
 * The stops are listed on their own so the tests can check that text stays readable
 * on every one of them.
 */
export const gradientStops = {
  /** Forest green, lit from the top left and deepening toward the bottom right. */
  brand: ['#23763D', '#165A2B', '#0D3F1D'],
  /** Sage fading toward white: something of the family's that waits for this person. */
  sage: ['#DDEBE0', '#F2F7F3'],
  /** Warm amber fading toward white: something that needs someone. */
  warm: ['#FAEBCB', '#FDF7EA'],
} as const;

export type GradientToken = keyof typeof gradientStops;

const css = (angle: number, stops: readonly string[]) =>
  `linear-gradient(${angle}deg, ${stops
    .map((stop, index) => `${stop} ${Math.round((index / (stops.length - 1)) * 100)}%`)
    .join(', ')})`;

/** Ready for the `backgroundImage` style. */
export const gradients: Record<GradientToken, string> = {
  brand: css(150, gradientStops.brand),
  sage: css(160, gradientStops.sage),
  warm: css(160, gradientStops.warm),
};
