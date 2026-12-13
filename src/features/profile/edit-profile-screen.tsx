import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import {
  AppText,
  BottomSheet,
  Button,
  ErrorState,
  InlineMessage,
  SheetOption,
  TextField,
  useFeedback,
} from '@/components/ui';
import { useSignedInUser } from '@/features/auth/session-provider';
import { toAppErrorCode } from '@/lib/errors';
import { pickSquarePhoto, type PhotoSource } from '@/lib/media/photo';
import { fieldIssueMessage } from '@/lib/validation/field-issue-message';
import { validateDisplayName } from '@/lib/validation/rules';
import { colors, gradients, radii, shadows, spacing } from '@/theme';

import type { Profile } from './profile-repository';
import { AvatarPhoto } from './avatar-photo';
import { useChangeAvatar, useProfile, useUpdateProfile } from './use-profile';
import { EditProfileSkeleton } from './profile-skeletons';

/** Where the person changes how the people of their families see them. */
export function EditProfileScreen() {
  const profile = useProfile();

  if (profile.data === undefined) {
    return (
      <Screen scroll hasHeader>
        {profile.isError ? (
          <ErrorState
            error={profile.error}
            retrying={profile.isFetching}
            onRetry={() => void profile.refetch()}
          />
        ) : (
          <EditProfileSkeleton />
        )}
      </Screen>
    );
  }
  return <EditProfile profile={profile.data} />;
}

function EditProfile({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const router = useRouter();
  const feedback = useFeedback();
  const { email } = useSignedInUser();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const save = useUpdateProfile();
  const photo = useChangeAvatar();
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  // The photo just chosen, shown at once while it is on its way to the server.
  const [preview, setPreview] = useState<string>();
  // What went wrong before anything was sent: no camera permission, or a photo the
  // phone could not hand over.
  const [pickIssue, setPickIssue] = useState<'camera' | 'unknown' | null>(null);
  const photoAction = t(profile.avatarPath !== null ? 'account.photo.change' : 'account.photo.add');
  const photoIssue = pickIssue ?? (photo.isError ? toAppErrorCode(photo.error) : null);

  async function choosePhoto(source: PhotoSource) {
    setChoosingPhoto(false);
    setPickIssue(null);
    photo.reset();
    const picked = await pickSquarePhoto(source).catch(() => null);
    if (picked === null) {
      setPickIssue('unknown');
      return;
    }
    if (picked.status === 'denied') {
      setPickIssue('camera');
      return;
    }
    if (picked.status === 'cancelled') {
      return;
    }
    setPreview(picked.photo.uri);
    photo.mutate(picked.photo.base64, {
      onSuccess: () => feedback.notify(t('account.photo.saved')),
    });
  }

  function removePhoto() {
    setChoosingPhoto(false);
    setPickIssue(null);
    photo.mutate(null, { onSuccess: () => feedback.notify(t('account.photo.removed')) });
  }

  const issue = validateDisplayName(displayName);
  const changed = displayName.trim() !== profile.displayName;

  function handleSave() {
    if (issue !== null || !changed) {
      return;
    }
    save.mutate(
      { displayName },
      {
        onSuccess: () => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/account');
          }
          feedback.notify(t('account.nameSaved'));
        },
      },
    );
  }

  return (
    <Screen
      scroll
      hasHeader
      footer={
        <>
          {save.isError ? (
            <InlineMessage tone="error">{t(`errors.${toAppErrorCode(save.error)}`)}</InlineMessage>
          ) : null}
          <Button
            label={t('common.save')}
            icon="checkmark"
            disabled={!changed || issue !== null}
            loading={save.isPending}
            onPress={handleSave}
          />
        </>
      }
    >
      <View style={styles.sections}>
        <View style={styles.photo}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={photoAction}
            accessibilityState={{ busy: photo.isPending }}
            disabled={photo.isPending}
            onPress={() => setChoosingPhoto(true)}
            style={({ pressed }) => pressed && styles.pressed}
          >
            {/* The initial changes as the name is written, the way others will see it. */}
            <View style={styles.face}>
              <AppText variant="display" color="textOnBrand">
                {displayName.trim().charAt(0).toLocaleUpperCase() || '·'}
              </AppText>
              <AvatarPhoto
                path={profile.avatarPath}
                localUri={photo.isPending ? preview : undefined}
              />
              {photo.isPending ? (
                <View style={styles.saving}>
                  <ActivityIndicator color={colors.textOnBrand} />
                </View>
              ) : null}
            </View>
            <View style={styles.camera}>
              <Ionicons name="camera" size={18} color={colors.brand} />
            </View>
          </Pressable>
          <Button
            label={photoAction}
            variant="secondary"
            disabled={photo.isPending}
            onPress={() => setChoosingPhoto(true)}
          />
          <AppText variant="caption" color="textSecondary" style={styles.centered}>
            {t('account.photo.whoSees')}
          </AppText>
          {photoIssue !== null ? (
            <InlineMessage tone="error">
              {photoIssue === 'camera'
                ? t('account.photo.cameraDenied')
                : t(`errors.${photoIssue}`)}
            </InlineMessage>
          ) : null}
          {photoIssue === 'camera' ? (
            <Button
              label={t('account.photo.openSettings')}
              variant="secondary"
              onPress={() => void Linking.openSettings()}
            />
          ) : null}
        </View>

        <View style={styles.card}>
          <TextField
            label={t('account.name')}
            helper={t('account.nameHelper')}
            value={displayName}
            onChangeText={(value) => {
              setDisplayName(value);
              save.reset();
            }}
            error={changed ? fieldIssueMessage(t, issue) : undefined}
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="done"
            onSubmitEditing={handleSave}
          />
        </View>

        {email !== null ? (
          <View style={styles.card}>
            <AppText variant="caption" color="textSecondary">
              {t('account.email')}
            </AppText>
            <AppText variant="bodyStrong">{email}</AppText>
            <AppText variant="caption" color="textSecondary">
              {t('account.emailHelper')}
            </AppText>
          </View>
        ) : null}
      </View>
      <BottomSheet
        visible={choosingPhoto}
        title={t('account.photo.title')}
        closeLabel={t('common.close')}
        onClose={() => setChoosingPhoto(false)}
      >
        {Platform.OS !== 'web' ? (
          <SheetOption
            icon="camera-outline"
            label={t('account.photo.camera')}
            onPress={() => void choosePhoto('camera')}
          />
        ) : null}
        <SheetOption
          icon="images-outline"
          label={t('account.photo.library')}
          onPress={() => void choosePhoto('library')}
        />
        {profile.avatarPath !== null ? (
          <SheetOption
            icon="trash-outline"
            label={t('account.photo.remove')}
            onPress={removePhoto}
          />
        ) : null}
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.xl,
  },
  photo: {
    alignItems: 'center',
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.85,
  },
  centered: {
    textAlign: 'center',
  },
  saving: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.scrim,
  },
  /** A small camera on the edge of the face: this can be changed. */
  camera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 2,
    borderColor: colors.background,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
  face: {
    overflow: 'hidden',
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.brand,
    backgroundImage: gradients.brand,
    boxShadow: shadows.raised,
  },
  card: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
});
