/**
 * Raw brand palette. Do not import this from components: use the semantic
 * `colors` tokens below so a value can change in one place.
 */
const palette = {
  forest: '#145B35',
  deepForest: '#104A2D',
  sage: '#E5EEE7',
  offWhite: '#F8F8F4',
  white: '#FFFFFF',
  charcoal: '#202622',
  // Darkened from the suggested #68736B, which fell below 4.5:1 on the muted and sage surfaces.
  slate: '#5E6961',
  mist: '#E4E8E3',
  stone: '#7F8A82',
  mutedSurface: '#F0F3EF',

  green: '#1A6B3E',
  greenTint: '#E4F2E9',
  amber: '#855600',
  amberTint: '#FBF1DC',
  red: '#A63226',
  redPressed: '#8C2A20',
  redTint: '#FBEAE7',
  teal: '#1B6570',
  tealTint: '#E3F1F3',
} as const;

export const colors = {
  background: palette.offWhite,
  surface: palette.white,
  surfaceMuted: palette.mutedSurface,
  surfaceBrandSubtle: palette.sage,

  text: palette.charcoal,
  textSecondary: palette.slate,
  textOnBrand: palette.white,
  /** Supporting copy on a brand-colored background. */
  textOnBrandSecondary: palette.sage,
  textOnDestructive: palette.white,

  brand: palette.forest,
  brandPressed: palette.deepForest,

  /** Decorative separators only. Too faint to mark the edge of a control. */
  border: palette.mist,
  /** Edges of interactive controls such as inputs (at least 3:1 on surfaces). */
  borderStrong: palette.stone,
  focus: palette.forest,

  success: palette.green,
  successSurface: palette.greenTint,
  warning: palette.amber,
  warningSurface: palette.amberTint,
  error: palette.red,
  errorPressed: palette.redPressed,
  errorSurface: palette.redTint,
  info: palette.teal,
  infoSurface: palette.tealTint,
} as const;

export type ColorToken = keyof typeof colors;
