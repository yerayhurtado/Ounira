import { supportedLanguages } from './languages';
import ca from './locales/ca.json';
import en from './locales/en.json';
import es from './locales/es.json';

type TranslationTree = { [key: string]: string | TranslationTree };

const locales: Record<(typeof supportedLanguages)[number], TranslationTree> = { en, es, ca };

/** Flattens nested translations to `{ 'a.b.c': 'text' }`. */
function flatten(tree: TranslationTree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((result, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string'
      ? { ...result, [path]: value }
      : { ...result, ...flatten(value, path) };
  }, {});
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1] ?? '').sort();
}

const reference = flatten(en);
const otherLanguages = supportedLanguages.filter((language) => language !== 'en');

describe('translations', () => {
  it.each(otherLanguages)('%s has exactly the same keys as en', (language) => {
    expect(Object.keys(flatten(locales[language])).sort()).toEqual(Object.keys(reference).sort());
  });

  it.each(supportedLanguages)('%s has no empty text', (language) => {
    const empty = Object.entries(flatten(locales[language]))
      .filter(([, text]) => text.trim() === '')
      .map(([key]) => key);
    expect(empty).toEqual([]);
  });

  it.each(otherLanguages)('%s uses the same placeholders as en', (language) => {
    const translated = flatten(locales[language]);
    const mismatched = Object.keys(reference).filter(
      (key) =>
        placeholders(translated[key] ?? '').join() !== placeholders(reference[key] ?? '').join(),
    );
    expect(mismatched).toEqual([]);
  });
});
