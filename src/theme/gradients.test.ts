import { colors, type ColorToken } from './colors';
import { gradientStops, gradients, type GradientToken } from './gradients';

function relativeLuminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** The text colors each gradient is allowed to carry. */
const textOn: Record<GradientToken, ColorToken[]> = {
  brand: ['textOnBrand', 'textOnBrandSecondary'],
  sage: ['text', 'textSecondary', 'brand'],
  warm: ['text', 'textSecondary', 'warning'],
};

describe('gradients', () => {
  it.each(Object.keys(gradientStops) as GradientToken[])(
    'keeps text readable along the whole %s gradient',
    (name) => {
      for (const stop of gradientStops[name]) {
        for (const text of textOn[name]) {
          expect(contrastRatio(colors[text], stop)).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );

  it('writes each one as a gradient the style system understands', () => {
    expect(gradients.brand).toBe('linear-gradient(150deg, #23763D 0%, #165A2B 50%, #0D3F1D 100%)');
    expect(gradients.sage).toBe('linear-gradient(160deg, #DDEBE0 0%, #F2F7F3 100%)');
  });
});
