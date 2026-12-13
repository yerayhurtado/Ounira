import { fadeFrom, fadeInto } from './fade';

describe('fadeInto', () => {
  it('goes from fully transparent to the solid color, top to bottom', () => {
    const fade = fadeInto('#165A2B');

    expect(fade.startsWith('linear-gradient(to bottom, rgba(22, 90, 43, 0.000) 0%')).toBe(true);
    expect(fade.endsWith('rgba(22, 90, 43, 1.000) 100%)')).toBe(true);
  });

  it('only ever gets more opaque on the way down', () => {
    const alphas = [...fadeInto('#F7F6F1').matchAll(/, ([0-9.]+)\) \d+%/g)].map((match) =>
      Number(match[1]),
    );

    expect(alphas.length).toBeGreaterThan(4);
    expect(alphas).toEqual([...alphas].sort((a, b) => a - b));
  });

  it('refuses anything that is not a six-digit hex color', () => {
    expect(() => fadeInto('green')).toThrow();
    expect(() => fadeInto('#fff')).toThrow();
  });
});

describe('fadeFrom', () => {
  it('starts at the given strength and ends fully transparent', () => {
    const fade = fadeFrom('#1E2422', 0.5);

    expect(fade.startsWith('linear-gradient(to bottom, rgba(30, 36, 34, 0.500) 0%')).toBe(true);
    expect(fade.endsWith('rgba(30, 36, 34, 0.000) 100%)')).toBe(true);
  });
});
