import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

/**
 * Whether this device has already been through the welcome screens. It is a device
 * preference, not account data, so it lives in local storage and survives sign-out.
 */
const storageKey = 'ounira.introSeen';

type IntroState = 'unknown' | 'pending' | 'seen';
export type IntroDestination = '/sign-in' | '/sign-up';

let state: IntroState = 'unknown';
let loading = false;
let destination: IntroDestination | null = null;
const listeners = new Set<() => void>();

function setState(next: IntroState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function load() {
  if (loading || state !== 'unknown') {
    return;
  }
  loading = true;
  AsyncStorage.getItem(storageKey)
    .then((value) => setState(value === 'true' ? 'seen' : 'pending'))
    // If storage is unreadable, showing the welcome again is the harmless outcome.
    .catch(() => setState('pending'));
}

/**
 * Ends the welcome. The sign-in screens only become reachable once it is marked as
 * seen, so the chosen destination is kept here for the layout to act on afterwards.
 */
export function markIntroSeen(next: IntroDestination) {
  destination = next;
  setState('seen');
  void AsyncStorage.setItem(storageKey, 'true').catch(() => undefined);
}

/**
 * Shows the welcome again on this device. Used in development to review those
 * screens without clearing the app's data.
 */
export function replayIntro() {
  destination = null;
  setState('pending');
  void AsyncStorage.removeItem(storageKey).catch(() => undefined);
}

/** Returns where the person asked to go when they finished the welcome, once. */
export function takeIntroDestination(): IntroDestination | null {
  const next = destination;
  destination = null;
  return next;
}

export function useIntroState(): IntroState {
  useEffect(load, []);
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => 'unknown' as const,
  );
}
