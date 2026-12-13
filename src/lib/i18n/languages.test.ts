import { resolveLanguage } from './languages';

describe('resolveLanguage', () => {
  it('uses the first supported language in the device order', () => {
    expect(resolveLanguage(['ca', 'es', 'en'])).toBe('ca');
  });

  it('skips unsupported languages before a supported one', () => {
    expect(resolveLanguage(['fr', 'es'])).toBe('es');
  });

  it('falls back to English when nothing is supported', () => {
    expect(resolveLanguage(['fr', 'de'])).toBe('en');
  });

  it('falls back to English when the device reports no language', () => {
    expect(resolveLanguage([])).toBe('en');
    expect(resolveLanguage([null, undefined])).toBe('en');
  });
});
