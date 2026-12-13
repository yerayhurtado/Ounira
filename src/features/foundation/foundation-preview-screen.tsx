import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppText, Button, TextField } from '@/components/ui';
import { isAppLanguage, languageNames, supportedLanguages } from '@/lib/i18n';
import { colors, radii, spacing } from '@/theme';

/**
 * Temporary first screen for Phase 0. It exists to prove that tokens, primitives
 * and translations work on a device, and is replaced by sign-in in Phase 1.
 */
export function FoundationPreviewScreen() {
  const { t, i18n } = useTranslation();
  const [name, setName] = useState('');
  const [greetedName, setGreetedName] = useState<string | null>(null);
  const [nameMissing, setNameMissing] = useState(false);

  const activeLanguage = isAppLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : null;

  function handleGreet() {
    const trimmed = name.trim();
    setNameMissing(trimmed === '');
    setGreetedName(trimmed === '' ? null : trimmed);
  }

  return (
    <Screen scroll>
      <View style={styles.sections}>
        <View style={styles.header}>
          {/* The product name is a proper noun and is never translated. */}
          {/* eslint-disable-next-line react/jsx-no-literals */}
          <AppText variant="display">Ounira</AppText>
          <AppText color="textSecondary">{t('brand.tagline')}</AppText>
        </View>

        <View style={styles.notice}>
          <AppText variant="caption" color="info">
            {t('foundation.notice')}
          </AppText>
        </View>

        <View style={styles.section}>
          <AppText variant="heading">{t('foundation.language.title')}</AppText>
          <AppText color="textSecondary">{t('foundation.language.description')}</AppText>
          <View style={styles.stack}>
            {supportedLanguages.map((language) => (
              <Button
                key={language}
                label={languageNames[language]}
                variant={language === activeLanguage ? 'primary' : 'secondary'}
                selected={language === activeLanguage}
                onPress={() => void i18n.changeLanguage(language)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <AppText variant="heading">{t('foundation.greeting.title')}</AppText>
          <TextField
            label={t('foundation.greeting.nameLabel')}
            helper={t('foundation.greeting.nameHelper')}
            error={nameMissing ? t('foundation.greeting.nameRequired') : undefined}
            value={name}
            onChangeText={setName}
            onSubmitEditing={handleGreet}
            autoCapitalize="words"
            autoComplete="given-name"
            returnKeyType="done"
          />
          <Button label={t('foundation.greeting.submit')} onPress={handleGreet} />
          {greetedName !== null ? (
            <AppText variant="bodyStrong" accessibilityLiveRegion="polite">
              {t('foundation.greeting.result', { name: greetedName })}
            </AppText>
          ) : null}
        </View>

        <View style={styles.section}>
          <AppText variant="heading">{t('foundation.buttons.title')}</AppText>
          <View style={styles.stack}>
            <Button label={t('foundation.buttons.secondary')} variant="secondary" onPress={noop} />
            <Button label={t('foundation.buttons.tertiary')} variant="tertiary" onPress={noop} />
            <Button
              label={t('foundation.buttons.destructive')}
              variant="destructive"
              onPress={noop}
            />
            <Button label={t('foundation.buttons.loading')} loading onPress={noop} />
            <Button label={t('foundation.buttons.disabled')} disabled onPress={noop} />
          </View>
        </View>
      </View>
    </Screen>
  );
}

function noop() {}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xxl,
  },
  header: {
    gap: spacing.xs,
  },
  notice: {
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.infoSurface,
  },
  section: {
    gap: spacing.md,
  },
  stack: {
    gap: spacing.sm,
  },
});
