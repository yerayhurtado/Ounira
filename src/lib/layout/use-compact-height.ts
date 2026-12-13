import { useWindowDimensions } from 'react-native';

/** Below this height a screen with a form has to drop what it can do without. */
const compactBelow = 720;

/**
 * Whether the screen is short enough that secondary text should give way, so a form
 * fits without scrolling.
 */
export function useCompactHeight(): boolean {
  return useWindowDimensions().height < compactBelow;
}
