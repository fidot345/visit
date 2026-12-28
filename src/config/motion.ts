/** How the code of the first screen gathers into the M while the page scrolls. */
export const assembly = {
  /** Scroll distances in screen heights: the flight itself, then the finished M standing still. */
  flightScreens: 0.9,
  holdScreens: 0.3,
  /** Part of the flight during which symbols keep leaving the code: 0 means all at once. */
  spread: 0.4,
  /** How far a path bends sideways, as a share of its length. */
  bend: 0.12,
} as const;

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
