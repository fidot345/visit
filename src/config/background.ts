/** Seconds in which the live background replaces the CSS gradient after the page has opened. */
export const backgroundAppear = 1.2;

/**
 * The cloud of dots behind the content.
 * Slower or faster: change `journey`. How wide the dots part around the cursor: `parting`.
 */
export const cloud = {
  /** Dots at the best quality on a computer, and on screens narrower than `phoneWidth` pixels. */
  count: 4000,
  phoneCount: 1200,
  phoneWidth: 768,
  /** Where the cloud begins and ends, in shares of the screen. It gets wider down and to the right. */
  top: { y: 0.3, left: 0.32, right: 0.45 },
  bottom: { y: 1.04, left: 0.37, right: 0.98 },
  /** How soft its sides are: 0 is a hard edge, 1 has dots in the middle more often than anywhere. */
  sideSoftness: 0.35,
  /** Seconds a dot takes from the beginning of the cloud to its end. Every dot has its own time. */
  journey: { min: 110, max: 220 },
  /** On its way a dot sways by so many pixels, once in so many seconds. */
  swayDistance: { min: 3, max: 10 },
  swaySeconds: { min: 12, max: 26 },
  /** Part of the way on which a dot comes out of the dark. */
  dawn: 0.35,
  /** Pixels from the centre of a dot to where it is noticeably fainter. */
  radius: { min: 0.55, max: 0.85 },
  opacity: { min: 0.1, max: 0.42 },
  /** Seconds in which dots appear on the page or fade out when the quality gets lower. */
  appear: 1.5,
  /** Dots closer to the cursor than `radius` move away, the closest ones by `distance` pixels. */
  parting: {
    radius: 180,
    distance: 75,
    /** Seconds of smoothing on the way out and back. A dot comes to rest in 5 to 6 times as long. */
    away: 0.14,
    back: 0.45,
  },
} as const;
