export type Size = { width: number; height: number };

/** A point in a picture as fractions of its width and height, from the top left. */
export type FocalPoint = { x: number; y: number };

export type Rect = { left: number; top: number; width: number; height: number };

/**
 * Where to draw a picture so it covers a frame, like `resizeMode="cover"`, but
 * keeping `focus` as close to `target` as the picture's edges allow. A plain centered
 * cover cuts heads off when the frame is much wider or taller than the picture.
 *
 * @param aspect width of the picture divided by its height
 * @param target where in the frame the focal point should land, in points from the
 * frame's top left. Defaults to the middle of the frame.
 */
export function coverRect(
  frame: Size,
  aspect: number,
  focus: FocalPoint,
  target: { x: number; y: number } = { x: frame.width / 2, y: frame.height / 2 },
): Rect {
  const widthBound = frame.width / frame.height > aspect;
  const width = widthBound ? frame.width : frame.height * aspect;
  const height = widthBound ? frame.width / aspect : frame.height;
  return {
    left: clamp(target.x - width * focus.x, frame.width - width, 0),
    top: clamp(target.y - height * focus.y, frame.height - height, 0),
    width,
    height,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
