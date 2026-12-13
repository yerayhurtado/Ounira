import { coverRect } from './cover-rect';

describe('coverRect', () => {
  const square = 1;

  it('fills a wide frame and brings the focal point to its middle', () => {
    const rect = coverRect({ width: 400, height: 200 }, square, { x: 0.5, y: 0.3 });

    expect(rect.width).toBe(400);
    expect(rect.height).toBe(400);
    expect(rect.left).toBe(0);
    // The focal point (30% down a 400-tall picture) lands on the frame's middle line.
    expect(rect.top + rect.height * 0.3).toBe(100);
  });

  it('fills a tall frame and brings the focal point to its middle', () => {
    const rect = coverRect({ width: 200, height: 400 }, square, { x: 0.4, y: 0.5 });

    expect(rect.width).toBe(400);
    expect(rect.height).toBe(400);
    expect(rect.top).toBe(0);
    expect(rect.left + rect.width * 0.4).toBe(100);
  });

  it('never leaves a gap when the focal point is near an edge', () => {
    const top = coverRect({ width: 400, height: 200 }, square, { x: 0.5, y: 0 });
    const bottom = coverRect({ width: 400, height: 200 }, square, { x: 0.5, y: 1 });

    expect(top.top).toBe(0);
    expect(bottom.top + bottom.height).toBe(200);
  });

  it('can aim the focal point somewhere other than the middle of the frame', () => {
    const rect = coverRect(
      { width: 400, height: 200 },
      square,
      { x: 0.5, y: 0.5 },
      { x: 200, y: 60 },
    );

    expect(rect.top + rect.height * 0.5).toBe(60);
  });

  it('keeps the proportions of a picture that is not square', () => {
    const rect = coverRect({ width: 300, height: 300 }, 4 / 3, { x: 0.5, y: 0.5 });

    expect(rect.height).toBe(300);
    expect(rect.width).toBe(400);
    expect(rect.left).toBe(-50);
  });
});
