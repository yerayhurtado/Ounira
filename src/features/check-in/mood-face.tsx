import { StyleSheet, View } from 'react-native';

import { colors, type ColorToken } from '@/theme';

import type { Mood } from './check-in-model';

/** The color each answer is drawn in. The word next to the face carries the meaning. */
export const moodTones: Record<Mood, { text: ColorToken; surface: ColorToken }> = {
  good: { text: 'success', surface: 'successSurface' },
  okay: { text: 'warning', surface: 'warningSurface' },
  bad: { text: 'error', surface: 'errorSurface' },
};

/**
 * A face for an answer, drawn here so that it looks the same on every phone, which an
 * emoji does not. Decoration only: it is hidden from screen readers and always sits
 * next to the word.
 */
export function MoodFace({
  mood,
  size = 40,
  color,
}: {
  mood: Mood;
  size?: number;
  color?: ColorToken;
}) {
  const ink = colors[color ?? moodTones[mood].text];
  const stroke = Math.max(2, Math.round(size / 15));
  const eye = Math.max(3, Math.round(size / 9));
  const mouthWidth = Math.round(size * 0.44);
  // The part of a circle that shows: enough for a curve, not for a grin.
  const mouthHeight = Math.round(mouthWidth * 0.34);

  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.face,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: stroke,
          borderColor: ink,
        },
      ]}
    >
      <View style={[styles.eyes, { gap: Math.round(size * 0.2), marginBottom: size * 0.1 }]}>
        <View style={{ width: eye, height: eye, borderRadius: eye / 2, backgroundColor: ink }} />
        <View style={{ width: eye, height: eye, borderRadius: eye / 2, backgroundColor: ink }} />
      </View>
      {mood === 'okay' ? (
        <View
          style={{
            width: mouthWidth,
            height: stroke,
            marginVertical: (mouthHeight - stroke) / 2,
            borderRadius: stroke / 2,
            backgroundColor: ink,
          }}
        />
      ) : (
        <View style={[styles.mouth, { width: mouthWidth, height: mouthHeight }]}>
          <View
            style={[
              styles.curve,
              {
                width: mouthWidth,
                height: mouthWidth,
                borderRadius: mouthWidth / 2,
                borderWidth: stroke,
                borderColor: ink,
              },
              mood === 'good' ? { bottom: 0 } : { top: 0 },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyes: {
    flexDirection: 'row',
  },
  mouth: {
    overflow: 'hidden',
  },
  curve: {
    position: 'absolute',
    left: 0,
  },
});
