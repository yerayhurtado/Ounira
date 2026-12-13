import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { fallbackLanguage, resolveLanguage } from './languages';
import ca from './locales/ca.json';
import en from './locales/en.json';
import es from './locales/es.json';

export const resources = {
  en: { translation: en },
  es: { translation: es },
  ca: { translation: ca },
} as const;

// Resources are bundled, so initialization completes synchronously.
// eslint-disable-next-line import/no-named-as-default-member -- `use` must be called on the shared instance
void i18n.use(initReactI18next).init({
  resources,
  lng: resolveLanguage(getLocales().map((locale) => locale.languageCode)),
  fallbackLng: fallbackLanguage,
  interpolation: {
    // React already escapes rendered values.
    escapeValue: false,
  },
});

export default i18n;
export {
  fallbackLanguage,
  isAppLanguage,
  languageNames,
  resolveLanguage,
  supportedLanguages,
  type AppLanguage,
} from './languages';
