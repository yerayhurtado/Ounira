export const supportedLanguages = ['es', 'ca', 'en'] as const;

export type AppLanguage = (typeof supportedLanguages)[number];

/** Used when none of the device languages is supported. Matches the `profiles.locale` default. */
export const fallbackLanguage: AppLanguage = 'en';

/** Each language is named in itself, so the names are the same in every locale. */
export const languageNames: Record<AppLanguage, string> = {
  es: 'Español',
  ca: 'Català',
  en: 'English',
};

export function isAppLanguage(value: string | null | undefined): value is AppLanguage {
  return supportedLanguages.some((language) => language === value);
}

/**
 * Picks the first supported language from the device's ordered preferences,
 * so someone with Catalan first and Spanish second gets Catalan.
 */
export function resolveLanguage(
  preferredLanguageCodes: readonly (string | null | undefined)[],
): AppLanguage {
  return preferredLanguageCodes.find(isAppLanguage) ?? fallbackLanguage;
}
