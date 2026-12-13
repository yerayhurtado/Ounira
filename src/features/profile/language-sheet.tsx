import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, InlineMessage } from '@/components/ui';
import { toAppErrorCode } from '@/lib/errors';
import { languageNames, supportedLanguages, type AppLanguage } from '@/lib/i18n';
import { colors, minTouchTarget, radii, spacing } from '@/theme';

import { useUpdateProfile } from './use-profile';

/** Choosing the app's language. One tap saves it to the profile and closes the sheet. */
export function LanguageSheet({
  visible,
  current,
  onClose,
}: {
  visible: boolean;
  current: AppLanguage;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const save = useUpdateProfile();

  function choose(language: AppLanguage) {
    if (language === current) {
      onClose();
      return;
    }
    // The language is applied only once it is saved, so the app and the profile never disagree.
    save.mutate(
      { locale: language },
      {
        onSuccess: () => {
          void i18n.changeLanguage(language);
          onClose();
        },
      },
    );
  }

  return (
    <BottomSheet
      visible={visible}
      title={t('account.language')}
      closeLabel={t('common.close')}
      onClose={onClose}
    >
      <AppText color="textSecondary">{t('account.languageDescription')}</AppText>
      {save.isError ? (
        <InlineMessage tone="error">{t(`errors.${toAppErrorCode(save.error)}`)}</InlineMessage>
      ) : null}
      <View accessibilityRole="radiogroup" style={styles.list}>
        {supportedLanguages.map((language) => {
          const selected = language === current;
          const saving = save.isPending && save.variables?.locale === language;
          return (
            <Pressable
              key={language}
              accessibilityRole="radio"
              aria-checked={selected}
              disabled={save.isPending}
              onPress={() => choose(language)}
              style={({ pressed }) => [
                styles.option,
                selected && styles.optionSelected,
                pressed && styles.optionPressed,
              ]}
            >
              <AppText variant="bodyStrong" style={styles.name}>
                {languageNames[language]}
              </AppText>
              {saving ? (
                <ActivityIndicator size="small" color={colors.brand} />
              ) : selected ? (
                <Ionicons name="checkmark-circle" size={24} color={colors.brand} />
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: minTouchTarget + spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: {
    borderColor: colors.brand,
    backgroundColor: colors.surfaceBrandSubtle,
  },
  optionPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  name: {
    flex: 1,
  },
});
