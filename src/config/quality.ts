/** What each level of quality draws. The first one is the best and every visit starts with it. */
export const qualityLevels = {
  /**
   * `resolution` is the share of the screen pixels, `dots` is the share of all the dots, `hasWater` is
   * whether the ink behind the mouse flows. Without it the ink is a simple soft trail. `hasLiquid` is
   * whether photos and texts of the project pages blur under it.
   */
  high: { resolution: 1, dots: 1, hasWater: true, hasLiquid: true },
  medium: { resolution: 0.75, dots: 0.6, hasWater: true, hasLiquid: true },
  low: { resolution: 0.5, dots: 0.35, hasWater: false, hasLiquid: false },
} as const;

/** Screens with more pixels than this per CSS pixel get no sharper picture. */
export const maxPixelRatio = 2;

/** When the level changes by itself. */
export const qualitySwitch = {
  /** Seconds after the start that do not count: the page is still loading. */
  warmUp: 1,
  /** Frames are counted over this many seconds. */
  window: 1,
  /** Below this many frames per second a window is bad, and so many bad ones in a row lower the level. */
  badFps: 55,
  badWindows: 2,
  /** From this many frames per second a window is good, and so many good ones in a row raise the level. */
  goodFps: 58,
  goodWindows: 10,
} as const;

/** Seconds. A longer frame is a pause and not a movement, so nothing jumps after it. */
export const longestFrame = 0.1;
