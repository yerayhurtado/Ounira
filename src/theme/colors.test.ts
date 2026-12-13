import { colors, type ColorToken } from './colors';

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const [r = 0, g = 0, b = 0] = channels;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const neutralSurfaces: ColorToken[] = [
  'background',
  'surface',
  'surfaceMuted',
  'surfaceBrandSubtle',
];

/** Foreground/background pairs the components are allowed to combine for text. */
const textPairs: [ColorToken, ColorToken][] = [
  ...neutralSurfaces.flatMap((surface): [ColorToken, ColorToken][] => [
    ['text', surface],
    ['textSecondary', surface],
    ['brand', surface],
  ]),
  ['textOnBrand', 'brand'],
  ['textOnBrand', 'brandPressed'],
  ['textOnBrandSecondary', 'brand'],
  ['textOnDestructive', 'error'],
  ['textOnDestructive', 'errorPressed'],
  ['error', 'background'],
  ['error', 'surface'],
  ['error', 'errorSurface'],
  ['success', 'successSurface'],
  ['warning', 'warningSurface'],
  ['info', 'infoSurface'],
];

/** Non-text edges that identify a control or its focus state. */
const controlPairs: [ColorToken, ColorToken][] = [
  ['borderStrong', 'background'],
  ['borderStrong', 'surface'],
  ['focus', 'background'],
  ['focus', 'surface'],
];

describe('color tokens', () => {
  it.each(textPairs)('%s on %s meets WCAG AA for text (4.5:1)', (foreground, background) => {
    expect(contrastRatio(colors[foreground], colors[background])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(controlPairs)('%s on %s meets WCAG AA for controls (3:1)', (foreground, background) => {
    expect(contrastRatio(colors[foreground], colors[background])).toBeGreaterThanOrEqual(3);
  });
});
