/**
 * A top-to-bottom fade from fully transparent to `hex`, for blending a panel into
 * the photograph above it. The stops follow an ease-in-out curve, so neither end of
 * the fade shows as a line the way a straight gradient does.
 *
 * @param hex a six-digit color such as `#165A2B`
 */
export function fadeInto(hex: string): string {
  return gradient(hex, (position) => ease(position));
}

/**
 * The reverse: `hex` at `strength` opacity at the top, fading to nothing. Laid over
 * the top of a photograph, it keeps the status bar and anything written there
 * readable whatever the picture is.
 */
export function fadeFrom(hex: string, strength: number): string {
  return gradient(hex, (position) => strength * ease(1 - position));
}

function gradient(hex: string, alphaAt: (position: number) => number): string {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (match === null) {
    throw new Error(`A fade needs a six-digit hex color, got "${hex}".`);
  }
  const [red, green, blue] = match.slice(1).map((channel) => parseInt(channel, 16));
  const stops = fadePositions.map(
    (position) =>
      `rgba(${red}, ${green}, ${blue}, ${alphaAt(position).toFixed(3)}) ${Math.round(position * 100)}%`,
  );
  return `linear-gradient(to bottom, ${stops.join(', ')})`;
}

function ease(position: number): number {
  return position * position * (3 - 2 * position);
}

const fadePositions = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1];
