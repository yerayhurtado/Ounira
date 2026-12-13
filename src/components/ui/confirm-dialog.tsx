import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { colors, radii, spacing } from '@/theme';

import { AppText } from './app-text';
import { Button } from './button';
import { InlineMessage } from './inline-message';

export type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Use for actions that take something away, such as removing a person. */
  destructive?: boolean;
  /** The confirmed action is running. Blocks both buttons. */
  loading?: boolean;
  /** Shown inside the dialog when the confirmed action fails, so it can be retried. */
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * Asks before an action that is hard to undo. A real component instead of the system
 * alert so it looks the same on both platforms and can show progress and errors.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  loading = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dismiss = loading ? () => undefined : onCancel;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismiss}>
      <View style={styles.layer}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={dismiss}
          accessible={false}
          importantForAccessibility="no"
        />
        <View style={styles.card} accessibilityViewIsModal accessibilityRole="alert">
          <AppText variant="title">{title}</AppText>
          <AppText color="textSecondary">{message}</AppText>
          {error !== undefined ? <InlineMessage tone="error">{error}</InlineMessage> : null}
          <View style={styles.actions}>
            <Button
              label={confirmLabel}
              variant={destructive ? 'destructive' : 'primary'}
              loading={loading}
              onPress={onConfirm}
            />
            <Button label={cancelLabel} variant="tertiary" disabled={loading} onPress={onCancel} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  layer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  backdrop: {
    backgroundColor: colors.scrim,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    padding: spacing.xl,
    gap: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  actions: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
});
