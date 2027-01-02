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

/**
 * Black ink that follows the mouse between the gradient and the dots.
 * Larger: change `radius`, and in the same way `spread` (as its square), the speeds of the water and
 * `water.radius`. Longer: `fade`. Brighter edge: `rim`. Livelier: `push` and `fastest`.
 */
export const trail = {
  /** Pixels from the middle of a fresh stroke to where it is noticeably weaker. */
  radius: 25,
  /** A stroke is a row of blots: by how much of the radius they differ, and how long they are. */
  uneven: 0.45,
  unevenLength: 48,
  /** Seconds in which ink disappears without a rest. Nothing is seen after about 1.6 of them. */
  fade: 2.3,
  /** How it does so: near 0 evenly, larger is faster at first and softer at the end. */
  fadeBend: 1.5,
  /** How much ink a stroke leaves: 1 is a grey line, from 3 it is black at once. */
  flow: 3,
  /** How black the ink is at its thickest, from 0 to 1. */
  darkness: 0.86,
  /** Ink thinner than `from` is not seen, thicker than `to` is as black as it gets. */
  visible: { from: 0.04, to: 0.62 },
  /**
   * Light along the edge of the ink. It comes from the upper left: `shade` is how much of it gets to
   * the other side. Ink from `from` to `to` counts as the edge, the light is strongest at `peak`. It
   * fades together with the ink next to it, so a spot that is almost gone has no outline.
   */
  rim: { brightness: 0.13, shade: 0.35, from: 0.01, peak: 0.09, to: 0.4 },
  /** A move of the cursor shorter than this many pixels leaves no ink until it adds up to more. */
  shortest: 0.5,
  /** How fast ink spreads in still water, in square pixels per second. */
  spread: 150,
  /** Slow currents that draw the edge of the ink into tongues: their size in pixels and speed. */
  currents: { size: 48, speed: 21 },
  /** The water under the ink. The low level of quality has none, so its ink stays where it is. */
  water: {
    /** Share of the speed of the cursor that the water takes over, and the limit in pixels a second. */
    push: 0.11,
    fastest: 130,
    /** How strongly it is pushed aside, as a share of the push ahead, and how often. */
    sway: 1.3,
    swayLength: 55,
    /** How wide the cursor stirs the water, in pixels. */
    radius: 30,
    /** Seconds in which the water loses most of its speed. */
    slowdown: 0.8,
    /** Rounds in which the water finds its way around itself. More is more exact and slower. */
    rounds: 8,
  },
  /** Pixels of the page in one cell of the picture of the ink and in one cell of the water. */
  inkCell: 4,
  waterCell: 10,
} as const;

/**
 * Photos and texts of the project pages under a fresh trail: they blur and bend like in water.
 * Softer: change `blur`. Livelier: `bend` and `drag`. Longer: lower `fresh`.
 */
export const liquid = {
  /** Ink thinner than `from` does nothing to the page, and from `to` the effect is at its most. */
  fresh: { from: 0.25, to: 0.8 },
  /** How far the picture blurs, in pixels. */
  blur: 7,
  /** How far the edge of the trail bends the picture, in pixels. */
  bend: 13,
  /** For how many seconds of its way the water drags the picture along. */
  drag: 0.1,
  /** Seconds in which the effect gives way to a text that is being selected. */
  calm: 0.1,
} as const;
