export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radii = {
  sm: 6,
  md: 10,
  lg: 14,
  full: 999,
} as const;

/** Smallest comfortable touch target on both platforms. */
export const minTouchTarget = 48;

/** Keeps line length readable on tablets and wide windows. */
export const maxContentWidth = 560;

export type SpacingToken = keyof typeof spacing;
