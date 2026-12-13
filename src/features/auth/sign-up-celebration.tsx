import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

import { SuccessSheet } from '@/components/ui';

/**
 * Signing up swaps the whole signed-out area for the signed-in one, so the sign-up
 * screen is gone before it could congratulate anyone. This tiny store carries the
 * "an account was just created" fact across that swap.
 */
let pending = false;
const listeners = new Set<() => void>();

function setPending(value: boolean) {
  pending = value;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function requestSignUpCelebration() {
  setPending(true);
}

/** Rendered once in the signed-in area. Shows the confirmation right after sign-up. */
export function SignUpCelebration() {
  const { t } = useTranslation();
  const visible = useSyncExternalStore(
    subscribe,
    () => pending,
    () => false,
  );

  return (
    <SuccessSheet
      visible={visible}
      title={t('auth.signUp.successTitle')}
      message={t('auth.signUp.successBody')}
      actionLabel={t('common.continue')}
      onAction={() => setPending(false)}
    />
  );
}
