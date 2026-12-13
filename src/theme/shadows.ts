/**
 * Soft shadows, tinted with the brand's green so a raised surface sits in the same
 * light as the page under it. Two strengths are enough: a card resting on the page,
 * and the one thing on a screen that stands above everything else.
 *
 * Values for the `boxShadow` style.
 */
export const shadows = {
  card: '0 1px 2px rgba(20, 60, 34, 0.05), 0 10px 24px rgba(20, 60, 34, 0.07)',
  raised: '0 16px 32px rgba(13, 63, 29, 0.24), 0 2px 6px rgba(13, 63, 29, 0.16)',
} as const;
