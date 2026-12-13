import { createContext, use, useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useAnimatedValue, useNativeDriver, useReduceMotion } from '@/lib/motion/entrance';
import {
  colors,
  radii,
  shadows,
  spacing,
  typography,
  useDisplayScale,
  type TypographyVariant,
} from '@/theme';

/** How faint the shapes get at the low point of a breath. */
const faintest = 0.55;
const breath = 850;

const Pulse = createContext<Animated.Value | null>(null);

/**
 * The outline of a screen whose content is on its way: the same blocks in the same
 * places, so nothing jumps when the content lands. Everything inside breathes
 * together, slowly; with "reduce motion" on it stays still.
 *
 * To a screen reader the whole outline is one thing that says "Loading".
 */
export function Skeleton({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const pulse = useAnimatedValue(1);

  useEffect(() => {
    if (reduceMotion !== false) {
      return;
    }
    const step = (toValue: number) =>
      Animated.timing(pulse, {
        toValue,
        duration: breath,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver,
      });
    const loop = Animated.loop(Animated.sequence([step(faintest), step(1)]));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, pulse]);

  return (
    <Pulse value={pulse}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t('common.loading')}
        aria-busy
        style={style}
      >
        {children}
      </View>
    </Pulse>
  );
}

export type BoneProps = {
  width?: DimensionValue;
  height?: DimensionValue;
  /** Corner radius. A `circle` is given by `size` instead. */
  radius?: number;
  /** A round shape of this diameter: a face, an icon. */
  size?: number;
  style?: StyleProp<ViewStyle>;
};

/** One block of an outline: a button, a picture, a face. */
export function Bone({ width, height, radius = radii.md, size, style }: BoneProps) {
  const pulse = use(Pulse);
  return (
    <Animated.View
      style={[
        styles.bone,
        size !== undefined
          ? { width: size, height: size, borderRadius: radii.full }
          : { width, height, borderRadius: radius },
        pulse !== null && { opacity: pulse },
        style,
      ]}
    />
  );
}

/**
 * A line of text that has not arrived: as tall as a line of that kind of text at the
 * person's print size, so the real words take exactly its place.
 */
export function TextBone({
  variant = 'body',
  width = '100%',
}: {
  variant?: TypographyVariant;
  width?: DimensionValue;
}) {
  const scale = useDisplayScale();
  const { fontSize, lineHeight } = typography[variant];
  return (
    <View style={[styles.line, { height: lineHeight * scale }]}>
      <Bone width={width} height={Math.round(fontSize * scale * 0.72)} radius={radii.full} />
    </View>
  );
}

/** Two lines next to a round shape: a person, an event, a row of a menu. */
export function RowBone({
  size = 40,
  square = false,
  title = '50%',
  caption = '32%',
  style,
}: {
  size?: number;
  /** A rounded square instead of a circle: the mark of a menu row. */
  square?: boolean;
  title?: DimensionValue;
  caption?: DimensionValue;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.row, style]}>
      {square ? <Bone width={size} height={size} radius={14} /> : <Bone size={size} />}
      <View style={styles.rowText}>
        <TextBone variant="bodyStrong" width={title} />
        <TextBone variant="caption" width={caption} />
      </View>
    </View>
  );
}

/** The white card content sits on, already in place while its content loads. */
export function SkeletonCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  bone: {
    backgroundColor: colors.skeleton,
  },
  line: {
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: spacing.xxs,
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.surface,
    boxShadow: shadows.card,
  },
});
