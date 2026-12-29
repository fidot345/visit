/**
 * How the code of the first screen gathers into the M while the page scrolls.
 * Slower or faster: change `flightScreens`. Softer or sharper after a turn of the wheel: `smoothing`.
 */
export const assembly = {
  /** Scroll distances in screen heights: the flight itself, then the finished M standing still. */
  flightScreens: 2.2,
  holdScreens: 0.6,
  /** Seconds by which the picture trails the scroll. It comes to rest in 8 to 12 times as long. */
  smoothing: 0.125,
  /** Part of the flight that is too small to see: closer than this the movement ends. */
  settled: 0.0001,
  /** Part of the flight between the start of the first symbol and the last: 0 means all at once. */
  wave: 0.4,
  /** The wave runs from left to right. How much later it comes to the bottom of the screen. */
  waveTilt: 0.35,
  /** Part of the wave that is random, so its front is not a straight line. */
  waveScatter: 0.2,
  /** How far a path bends sideways, as a share of its length. */
  bend: 0.12,
  /** Pictures of a symbol between grey code and white M. More is smoother but starts the page later. */
  tintSteps: 12,
  /** Part of the flight during which the hint at the bottom fades out. */
  hintFade: 0.2,
} as const;

/** Seconds for which "Copied" stays under the address on the last screen. */
export const copiedTime = 2;

/** The big M in the centre: its height as a share of the screen, if the width allows it. */
export const markHeight = 0.7;

export interface MarkVariant {
  /** Symbols in the M for one symbol in the code. The rows of the M follow from it. */
  readonly share: number;
  /** Width of a full-size symbol as a share of its height. */
  readonly aspect: number;
  /** Space between symbols as a share of their height. */
  readonly gap: number;
  /** How many times a small symbol may grow to fill its place. */
  readonly stretch: number;
  /** Extra thickness of the strokes as a share of the symbol height. */
  readonly weight: number;
}

export const markVariants = {
  large: { share: 0.5, aspect: 0.68, gap: 0.12, stretch: 1.4, weight: 0.03 },
  medium: { share: 1, aspect: 0.68, gap: 0.12, stretch: 1.4, weight: 0.05 },
  small: { share: 1.6, aspect: 0.68, gap: 0.12, stretch: 1.4, weight: 0.05 },
} as const satisfies Record<string, MarkVariant>;
