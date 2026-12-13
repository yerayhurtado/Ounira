import { StyleSheet, View } from 'react-native';

import { radii } from '@/theme';

/**
 * The air behind a page: a few very soft sage shapes resting in the corners, so the
 * off-white reads as a place and not as a blank sheet. Purely decorative, never
 * strong enough to sit behind text as anything but a tint.
 */
export function Backdrop({ belowHeader = false }: { belowHeader?: boolean }) {
  return (
    <View style={styles.fill} pointerEvents="none" aria-hidden>
      {/* Under a navigation header the shapes start lower, so the header does not slice them. */}
      <View style={[styles.shape, styles.topLarge, belowHeader && styles.topLargeLow]} />
      <View style={[styles.shape, styles.topSmall, belowHeader && styles.topSmallLow]} />
      <View style={[styles.shape, styles.bottom]} />
    </View>
  );
}

const tint = (alpha: number) => `rgba(120, 180, 140, ${alpha})`;

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  shape: {
    position: 'absolute',
    borderRadius: radii.full,
  },
  topLarge: {
    width: 420,
    height: 420,
    top: -190,
    right: -170,
    backgroundColor: tint(0.08),
    backgroundImage: `linear-gradient(200deg, ${tint(0.17)} 0%, ${tint(0.02)} 80%)`,
  },
  topLargeLow: {
    top: 24,
    right: -230,
  },
  topSmallLow: {
    top: 300,
  },
  topSmall: {
    width: 240,
    height: 240,
    top: 70,
    right: -150,
    backgroundColor: tint(0.06),
    backgroundImage: `linear-gradient(240deg, ${tint(0.14)} 0%, ${tint(0.02)} 85%)`,
  },
  bottom: {
    width: 460,
    height: 460,
    bottom: -280,
    left: -200,
    backgroundColor: tint(0.07),
    backgroundImage: `linear-gradient(20deg, ${tint(0.16)} 0%, ${tint(0.02)} 80%)`,
  },
});
