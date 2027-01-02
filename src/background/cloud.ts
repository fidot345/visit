import { cloud } from '../config/background.ts';
import type { Scene } from './renderer.ts';

interface Dot {
  /** Where on its way the dot is at the very beginning, from 0 to 1, and how much it passes a second. */
  readonly start: number;
  readonly speed: number;
  /** Place between the left and the right side of the cloud, from 0 to 1. */
  readonly across: number;
  readonly swayDistance: number;
  readonly swaySpeed: number;
  readonly swayStart: number;
  readonly radius: number;
  readonly opacity: number;
  /** From 0 to 1: how much of its opacity the dot has now. */
  presence: number;
  /** How far the cursor has moved the dot, in pixels, and how fast it goes. */
  x: number;
  y: number;
  speedX: number;
  speedY: number;
}

/** Numbers for one dot in `Cloud.values`: x and y of the centre, radius, opacity. */
export const valuesPerDot = 4;

export interface Cloud {
  readonly values: Float32Array<ArrayBuffer>;
  /** Moves the dots on, writes the visible ones to `values` and returns how many there are. */
  update(
    scene: Pick<Scene, 'width' | 'height' | 'time' | 'delta' | 'pointer' | 'dotShare' | 'isStill'>,
  ): number;
}

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** The same numbers on every visit (mulberry32), so the still picture is always the same. */
function createRandom(): () => number {
  let seed = 0;
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
  };
}

function createDot(random: () => number): Dot {
  const between = ({ min, max }: { min: number; max: number }) => mix(min, max, random());
  const { sideSoftness } = cloud;
  return {
    start: random(),
    speed: 1 / between(cloud.journey),
    across: (random() + sideSoftness * random()) / (1 + sideSoftness),
    swayDistance: between(cloud.swayDistance),
    swaySpeed: (2 * Math.PI) / between(cloud.swaySeconds),
    swayStart: 2 * Math.PI * random(),
    radius: between(cloud.radius),
    // Most dots are faint and only a few are bright.
    opacity: mix(cloud.opacity.min, cloud.opacity.max, random() ** 2),
    presence: 0,
    x: 0,
    y: 0,
    speedX: 0,
    speedY: 0,
  };
}

const topWidth = cloud.top.right - cloud.top.left;
const bottomWidth = cloud.bottom.right - cloud.bottom.left;

/** How far down the cloud a dot is. It slows down where the cloud is wider: that keeps it even. */
function depthAt(way: number): number {
  const square = topWidth ** 2 + (bottomWidth ** 2 - topWidth ** 2) * way;
  return (Math.sqrt(square) - topWidth) / (bottomWidth - topWidth);
}

export const countFor = (width: number, share: number): number =>
  Math.round((width < cloud.phoneWidth ? cloud.phoneCount : cloud.count) * share);

export function createCloud(): Cloud {
  const random = createRandom();
  const dots = Array.from({ length: cloud.count }, () => createDot(random));
  const values = new Float32Array(cloud.count * valuesPerDot);
  const { parting } = cloud;

  return {
    values,
    update({ width, height, time: now, delta, pointer, isStill, dotShare }) {
      const time = isStill ? 0 : now;
      const count = countFor(width, dotShare);
      const fade = isStill ? 1 : delta / cloud.appear;
      const restAway = Math.exp(-delta / parting.away);
      const restBack = Math.exp(-delta / parting.back);
      let index = 0;
      let visible = 0;

      for (const dot of dots) {
        const change = index < count ? fade : -fade;
        dot.presence = Math.min(1, Math.max(0, dot.presence + change));
        index += 1;
        if (dot.presence === 0) continue;

        const way = (dot.start + dot.speed * time) % 1;
        const depth = depthAt(way);
        const left = mix(cloud.top.left, cloud.bottom.left, depth);
        const right = mix(cloud.top.right, cloud.bottom.right, depth);
        const sway = dot.swayStart + dot.swaySpeed * time;
        const x = mix(left, right, dot.across) * width + Math.sin(sway) * dot.swayDistance;
        const y =
          mix(cloud.top.y, cloud.bottom.y, depth) * height + Math.cos(sway) * dot.swayDistance;

        let targetX = 0;
        let targetY = 0;
        if (pointer) {
          const fromX = x - pointer.x;
          const fromY = y - pointer.y;
          const distance = Math.hypot(fromX, fromY);
          if (distance > 0 && distance < parting.radius) {
            const push = (parting.distance * (1 - distance / parting.radius) ** 2) / distance;
            targetX = fromX * push;
            targetY = fromY * push;
          }
        }

        if (isStill) {
          dot.x = dot.y = dot.speedX = dot.speedY = 0;
        } else {
          // A spring that never swings past its goal. The exact solution, so it is the same at any FPS.
          const isPushed = targetX !== 0 || targetY !== 0;
          const stiffness = 1 / (isPushed ? parting.away : parting.back);
          const rest = isPushed ? restAway : restBack;
          const gapX = dot.x - targetX;
          const gapY = dot.y - targetY;
          const pullX = dot.speedX + stiffness * gapX;
          const pullY = dot.speedY + stiffness * gapY;
          dot.x = targetX + (gapX + pullX * delta) * rest;
          dot.y = targetY + (gapY + pullY * delta) * rest;
          dot.speedX = (dot.speedX - stiffness * pullX * delta) * rest;
          dot.speedY = (dot.speedY - stiffness * pullY * delta) * rest;
        }

        const dawn = Math.min(1, way / cloud.dawn);
        values[visible] = x + dot.x;
        values[visible + 1] = y + dot.y;
        values[visible + 2] = dot.radius;
        values[visible + 3] = dot.opacity * dot.presence * dawn;
        visible += valuesPerDot;
      }
      return visible / valuesPerDot;
    },
  };
}
