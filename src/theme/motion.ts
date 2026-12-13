import { Easing } from 'react-native';

/**
 * Ounira's motion is calm and deliberate: things arrive with a soft deceleration and
 * settle without bouncing. Three durations cover almost every case.
 */
export const duration = {
  quick: 180,
  standard: 320,
  slow: 440,
} as const;

export const easing = {
  /** Default for anything that moves while staying on screen. */
  standard: Easing.bezier(0.4, 0, 0.2, 1),
  /** Entrances: fast start, gentle landing. */
  enter: Easing.bezier(0.05, 0.7, 0.1, 1),
  /** Exits: gentle start, quick departure. */
  exit: Easing.bezier(0.3, 0, 1, 1),
  /** A restrained overshoot, reserved for moments of success. */
  settle: Easing.bezier(0.34, 1.3, 0.64, 1),
} as const;
