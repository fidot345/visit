import { qualityLevels, qualitySwitch } from '../config/quality.ts';

export type QualityLevel = keyof typeof qualityLevels;

const levels = Object.keys(qualityLevels) as [QualityLevel, ...QualityLevel[]];

/**
 * Returns a function that takes the seconds of every frame and answers which level to draw at. One slow
 * frame changes nothing, a slow device gets a lower level in a few seconds. A level that has turned
 * out to be too much twice is not tried again, so the picture does not switch back and forth.
 */
export function watchQuality(): (delta: number) => QualityLevel {
  const { warmUp, window, badFps, badWindows, goodFps, goodWindows } = qualitySwitch;
  let warmUpLeft: number = warmUp;
  let seconds = 0;
  let frames = 0;
  let bad = 0;
  let good = 0;
  let current = 0;
  let best = 0;
  let hasRaised = false;

  const moveTo = (index: number) => {
    hasRaised = index < current;
    current = index;
    bad = 0;
    good = 0;
  };

  const judge = (fps: number) => {
    bad = fps < badFps ? bad + 1 : 0;
    good = fps >= goodFps ? good + 1 : 0;
    if (bad >= badWindows && current < levels.length - 1) {
      if (hasRaised) best = current + 1;
      moveTo(current + 1);
    } else if (good >= goodWindows && current > best) {
      moveTo(current - 1);
    }
  };

  return (delta) => {
    if (warmUpLeft > 0) {
      warmUpLeft -= delta;
    } else if (delta > 0) {
      seconds += delta;
      frames += 1;
      if (seconds >= window) {
        judge(frames / seconds);
        seconds = 0;
        frames = 0;
      }
    }
    return levels[current] ?? levels[0];
  };
}
