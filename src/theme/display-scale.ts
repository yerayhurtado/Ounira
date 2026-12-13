import { useSyncExternalStore } from 'react';

/**
 * How large the interface is drawn. 1 is the standard size. An elder's profile uses
 * the comfortable size: every text, button and field grows by the same proportion, on
 * top of whatever text size the person has chosen in their phone's settings.
 *
 * It is one value for the whole app, kept outside the component tree, so that text
 * shown from anywhere (sheets, notices over the screen) follows it without each
 * place having to be told.
 */
export const standardScale = 1;
export const comfortableScale = 1.25;

let current: number = standardScale;
const listeners = new Set<() => void>();

export function setDisplayScale(scale: number): void {
  if (scale !== current) {
    current = scale;
    listeners.forEach((listener) => listener());
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const read = () => current;

/** The scale in use. Components that set sizes themselves multiply them by this. */
export function useDisplayScale(): number {
  return useSyncExternalStore(subscribe, read, read);
}
