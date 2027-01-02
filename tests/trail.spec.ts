import { devices, expect, type Page, test } from '@playwright/test';
import { trail } from '../src/config/background.ts';

declare global {
  interface Window {
    /** How many times the page has drawn on something that is not the screen: only the trail does. */
    trailDraws: number;
    /** The most such draws in one frame. */
    trailDrawsAtOnce: number;
    /** Places in the memory of the graphics card that the trail has taken. */
    trailSheets: number;
    /** What the trail looked like in every frame in which the cursor was in a new place. */
    trailHeads: Head[];
    /** Compares the background with what it was when this was called for the first time. */
    trailChange: () => Change;
  }
}

/** How the trail has changed the background, which has no dots here. */
interface Change {
  /** The most that a pixel has got darker and lighter, from 0 to 255. */
  readonly darker: number;
  readonly lighter: number;
  /** Pixels that have changed by at least a half of the most. */
  readonly area: number;
}

/** How much the picture has changed since there was no ink, from 0 to 255. */
interface Head {
  readonly x: number;
  readonly underCursor: number;
  readonly aheadOfCursor: number;
}

const paths = ['/', '/work/vanta-cruiser', '/work/tannrieder'];
/** The ink itself and the new stroke. The water takes many more. */
const simpleDraws = 2;
/** Seconds after the mouse has stopped in which every sign of the trail has to be gone. */
const goneAfter = 1.8;
/** Across the middle of the screen at 1280×720. */
const from = { x: 500, y: 500 };
const to = { x: 1100, y: 560 };

const canvasOf = (page: Page) => page.locator('canvas.background');

async function openPage(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(canvasOf(page)).toHaveAttribute('data-quality', 'high');
}

/** On a project page the canvas first gets a copy of the page, which blurs under the mouse. */
async function expectReady(page: Page, path: string): Promise<void> {
  if (path !== '/') await expect(canvasOf(page)).toHaveClass(/background--over/);
}

/** Leaves only the background: photos and texts would be measured together with the ink. */
async function hideContent(page: Page): Promise<void> {
  await page.addStyleTag({ content: 'main { visibility: hidden; }' });
}

async function sweep(page: Page): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.move(to.x, to.y, { steps: 25 });
}

/** What the trail has drawn while the test did something. */
async function trailDuring(page: Page, action: () => Promise<void>) {
  const read = () => page.evaluate(() => window.trailDraws);
  await page.evaluate(() => (window.trailDrawsAtOnce = 0));
  const before = await read();
  await action();
  return {
    draws: (await read()) - before,
    atOnce: await page.evaluate(() => window.trailDrawsAtOnce),
  };
}

const drawsDuring = async (page: Page, wait: number) =>
  (await trailDuring(page, () => page.waitForTimeout(wait))).draws;

/** The darkest and the lightest row of a narrow band across the middle of the sweep, from 0 to 255. */
async function bandOf(page: Page) {
  const clip = { x: 780, y: 400, width: 40, height: 260 };
  const picture = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(
    async ({ picture, width, height }) => {
      const bytes = Uint8Array.from(atob(picture), (char) => char.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const context = new OffscreenCanvas(width, height).getContext('2d');
      if (!context) throw new Error('No 2D context');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, width, height);
      // The median of a row does not see the dots.
      const rows = Array.from({ length: height }, (_, y) => {
        const row = Array.from({ length: width }, (_, x) => data[4 * (y * width + x)] ?? 0);
        return row.sort((a, b) => a - b)[width / 2] ?? 0;
      });
      return { darkest: Math.min(...rows), lightest: Math.max(...rows) };
    },
    { picture, width: clip.width, height: clip.height },
  );
}

/**
 * Looks at the background in every frame right after it has been drawn: a screenshot takes longer, and
 * the cursor would wait for the ink. `ahead` is how far before the cursor there should be no ink yet.
 */
const watchHeads = (page: Page, ahead: number) =>
  page.evaluate((ahead) => {
    const gl = document.querySelector<HTMLCanvasElement>('canvas.background')?.getContext('webgl2');
    if (!gl) throw new Error('No WebGL');
    const size = 9;
    const pixels = new Uint8Array(4 * size * size);
    const shadeAt = (x: number, y: number) => {
      const ratio = gl.drawingBufferWidth / innerWidth;
      const left = Math.round(x * ratio - size / 2);
      const bottom = Math.round((innerHeight - y) * ratio - size / 2);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(left, bottom, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      // The median does not see the dots.
      const shades = pixels.filter((_, index) => index % 4 === 0).sort();
      return shades[Math.floor(shades.length / 2)] ?? 0;
    };

    let cursor: { x: number; y: number } | null = null;
    addEventListener('pointermove', ({ clientX: x, clientY: y }) => (cursor = { x, y }));
    const clean = new Map<number, number>();
    window.trailHeads = [];
    const look = () => {
      // The page has asked for this frame earlier, so the background is already drawn.
      requestAnimationFrame(look);
      if (!cursor) return;
      const { x, y } = cursor;
      if (clean.size === 0) {
        for (let place = 0; place < innerWidth; place += 1) clean.set(place, shadeAt(place, y));
      }
      if (window.trailHeads.at(-1)?.x === x) return;
      const changeAt = (place: number) =>
        Math.abs(shadeAt(place, y) - (clean.get(Math.round(place)) ?? 0));
      window.trailHeads.push({
        x,
        underCursor: changeAt(x),
        aheadOfCursor: changeAt(x + ahead),
      });
    };
    requestAnimationFrame(look);
  }, ahead);

/** The dots float by themselves, so without them the same background is the same in every pixel. */
const hideDots = (page: Page) =>
  page.addInitScript(() => {
    const context = WebGL2RenderingContext.prototype;
    const draw = Reflect.get(context, 'drawArrays');
    context.drawArrays = function (...call) {
      if (call[0] !== this.POINTS) draw.apply(this, call);
    };

    let clean: Uint8Array | null = null;
    window.trailChange = () => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas.background');
      const gl = canvas?.getContext('webgl2');
      if (!gl) throw new Error('No WebGL');
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      const pixels = new Uint8Array(4 * width * height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      clean ??= pixels;
      // Everything is grey, so one colour is enough.
      const counts = new Map<number, number>();
      for (let index = 0; index < pixels.length; index += 4) {
        const change = (pixels[index] ?? 0) - (clean[index] ?? 0);
        if (change !== 0) counts.set(change, (counts.get(change) ?? 0) + 1);
      }
      const changes = [...counts.keys()];
      const darker = Math.max(0, ...changes.map((change) => -change));
      const lighter = Math.max(0, ...changes);
      const half = Math.max(darker, lighter) / 2;
      const area = [...counts].reduce(
        (sum, [change, count]) => (Math.abs(change) >= half ? sum + count : sum),
        0,
      );
      return { darker, lighter, area };
    };
  });

/** Can be read only in the frame in which the background is drawn. */
const changeNow = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Change>((done) => {
        // The page has asked for this frame earlier, so the background is already drawn.
        requestAnimationFrame(() => {
          done(window.trailChange());
        });
      }),
  );

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.trailDraws = 0;
    window.trailDrawsAtOnce = 0;
    window.trailSheets = 0;
    let isOnScreen = true;
    let atOnce = 0;
    let frame: unknown = null;
    const context = WebGL2RenderingContext.prototype;
    const draw = Reflect.get(context, 'drawArrays');
    const bind = Reflect.get(context, 'bindFramebuffer');
    const create = Reflect.get(context, 'createFramebuffer');
    context.createFramebuffer = function () {
      window.trailSheets += 1;
      return create.call(this);
    };
    context.bindFramebuffer = function (target, framebuffer) {
      isOnScreen = framebuffer === null;
      bind.call(this, target, framebuffer);
    };
    context.drawArrays = function (...call) {
      if (!isOnScreen) {
        // This time is the same during a whole frame.
        const now = document.timeline.currentTime;
        atOnce = now === frame ? atOnce + 1 : 1;
        frame = now;
        window.trailDraws += 1;
        window.trailDrawsAtOnce = Math.max(window.trailDrawsAtOnce, atOnce);
      }
      draw.apply(this, call);
    };
  });
  page.on('pageerror', (error) => {
    throw error;
  });
});

for (const path of paths) {
  test(`${path}: ink flows after the mouse and the computing stops when it is gone`, async ({
    page,
  }) => {
    await openPage(page, path);
    await expectReady(page, path);
    expect(await drawsDuring(page, 300)).toBe(0);

    const moving = await trailDuring(page, () => sweep(page));
    expect(moving.draws).toBeGreaterThan(0);
    expect(moving.atOnce).toBeGreaterThan(simpleDraws);
    // The mouse stands still, but the ink is still there.
    expect(await drawsDuring(page, 300)).toBeGreaterThan(0);

    await page.waitForTimeout((trail.fade + 0.7) * 1000);
    expect(await drawsDuring(page, 500)).toBe(0);

    expect((await trailDuring(page, () => sweep(page))).draws).toBeGreaterThan(0);
  });
}

for (const path of paths) {
  test(`${path}: the trail begins under the cursor while it moves fast`, async ({ page }) => {
    await openPage(page, path);
    await hideContent(page);
    // The live background has come in.
    await page.waitForTimeout(1500);
    await expectReady(page, path);
    await watchHeads(page, 3 * trail.radius);
    await page.mouse.move(100, 500);
    await expect.poll(() => page.evaluate(() => window.trailHeads.length)).toBe(1);
    // About 100 pixels in a frame: this is how fast a hand can throw the mouse across the screen.
    await page.mouse.move(1000, 500, { steps: 9 });

    await expect.poll(() => page.evaluate(() => window.trailHeads.at(-1)?.x)).toBe(1000);
    // In the first place there is only the cursor: the ink begins when it moves.
    const heads = (await page.evaluate(() => window.trailHeads)).slice(1);
    expect(heads.length).toBeGreaterThan(3);
    for (const { x, underCursor, aheadOfCursor } of heads) {
      expect(underCursor, `ink under the cursor at ${x.toString()} px`).toBeGreaterThan(15);
      expect(aheadOfCursor, `no ink ahead of the cursor at ${x.toString()} px`).toBeLessThan(5);
    }
  });
}

for (const path of paths) {
  test(`${path}: soon after the mouse has stopped the page is the same as before`, async ({
    page,
  }) => {
    await hideDots(page);
    await openPage(page, path);
    // The live background has come in.
    await page.waitForTimeout(1500);
    await expectReady(page, path);
    const before = await page.screenshot();
    await changeNow(page);

    await sweep(page);
    const { darker, lighter } = await changeNow(page);
    expect(Math.max(darker, lighter)).toBeGreaterThan(20);

    await page.waitForTimeout(goneAfter * 1000);
    expect(await changeNow(page)).toEqual({ darker: 0, lighter: 0, area: 0 });
    expect((await page.screenshot()).equals(before)).toBe(true);
  });

  test(`${path}: the trail is thin`, async ({ page }) => {
    await hideDots(page);
    await openPage(page, path);
    await hideContent(page);
    await page.waitForTimeout(1500);
    await expectReady(page, path);
    await changeNow(page);

    await sweep(page);
    const { area } = await changeNow(page);
    // The mean width of its dense part in pixels. It was from 125 to 165 when the radius was 50.
    const width = area / Math.hypot(to.x - from.x, to.y - from.y);
    expect(width).toBeGreaterThan(40);
    expect(width).toBeLessThan(85);
  });
}

test('the light edge does not outlive the ink', async ({ page }) => {
  await hideDots(page);
  await openPage(page, '/');
  await hideContent(page);
  await page.waitForTimeout(1500);
  await changeNow(page);

  await sweep(page);
  const fresh = await changeNow(page);
  expect(fresh.lighter).toBeGreaterThan(8);

  const looks: Change[] = [];
  await expect
    .poll(
      async () => {
        const look = await changeNow(page);
        looks.push(look);
        return look.darker + look.lighter;
      },
      { intervals: [50], timeout: trail.fade * 2000 },
    )
    .toBe(0);
  const fading = looks.filter(({ darker, lighter }) => darker < 15 && darker + lighter > 0);
  expect(fading.length).toBeGreaterThan(3);
  for (const { darker, lighter } of fading) expect(lighter).toBeLessThanOrEqual(0.5 * darker + 1);
});

test('the ink is black with a light edge and leaves nothing behind', async ({ page }) => {
  await hideDots(page);
  await openPage(page, '/');
  await hideContent(page);
  // The live background has come in.
  await page.waitForTimeout(1500);
  const clean = await bandOf(page);

  await sweep(page);
  await expect.poll(async () => (await bandOf(page)).darkest).toBeLessThan(clean.darkest / 2);
  expect((await bandOf(page)).lightest).toBeGreaterThan(clean.lightest);

  await page.waitForTimeout(trail.fade * 1000);
  const after = await bandOf(page);
  expect(Math.abs(after.darkest - clean.darkest)).toBeLessThanOrEqual(2);
  expect(Math.abs(after.lightest - clean.lightest)).toBeLessThanOrEqual(2);
});

for (const path of paths.slice(1)) {
  test(`${path}: on black the trail is a dark grey haze and leaves nothing behind`, async ({
    page,
  }) => {
    await hideDots(page);
    await openPage(page, path);
    await hideContent(page);
    await page.waitForTimeout(1500);
    // Black, apart from the noise of the gradient.
    const clean = await bandOf(page);
    expect(clean.lightest).toBeLessThanOrEqual(4);

    await sweep(page);
    await expect.poll(async () => (await bandOf(page)).lightest).toBeGreaterThan(30);
    // It is darker than any text over it and has no bright edge.
    expect((await bandOf(page)).lightest).toBeLessThanOrEqual(0x33);

    await page.waitForTimeout(trail.fade * 1000);
    expect((await bandOf(page)).lightest).toBeLessThanOrEqual(clean.lightest + 2);
  });
}

test('the menu and the widgets are clickable through the ink', async ({ page }) => {
  /** Clicks where the cursor is, like a person: whatever lies on top gets the click. */
  const clickThroughInk = async (selector: string) => {
    const box = await page.locator(selector).first().boundingBox();
    if (!box) throw new Error(`No ${selector} on the screen`);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const { draws } = await trailDuring(page, async () => {
      await page.mouse.move(x - 150, y + 60);
      await page.mouse.move(x, y, { steps: 15 });
    });
    expect(draws).toBeGreaterThan(0);
    await page.mouse.click(x, y);
  };

  await openPage(page, '/');
  await clickThroughInk('.header__link[href*="work"]');
  await expect(page).toHaveURL('/#work');
  for (const part of ['.card__cover', '.card__name']) {
    await clickThroughInk(part);
    await expect(page).toHaveURL('/work/vanta-cruiser');
    await expect(canvasOf(page)).toBeVisible();
    await clickThroughInk('.header__link');
    await expect(page).toHaveURL('/#work');
    await expect(canvasOf(page)).toBeVisible();
  }
});

test('the ink goes on after the window has changed its size', async ({ page }) => {
  await openPage(page, '/work/vanta-cruiser');
  await sweep(page);
  await page.setViewportSize({ width: 1000, height: 640 });
  await expect(canvasOf(page)).toHaveAttribute('width', '1000');
  expect((await trailDuring(page, () => sweep(page))).draws).toBeGreaterThan(0);
});

test('there is no trail when animations are turned off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/vanta-cruiser');
  await expect(canvasOf(page)).toBeVisible();
  await sweep(page);
  expect(await drawsDuring(page, 300)).toBe(0);
  expect(await page.evaluate(() => window.trailSheets)).toBe(0);

  // The setting works at once in both directions.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect
    .poll(async () => (await trailDuring(page, () => sweep(page))).draws)
    .toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await trailDuring(page, () => sweep(page))).draws).toBe(0);
});

test('there is no trail without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/work/vanta-cruiser');
  await sweep(page);
  await expect(canvasOf(page)).toHaveCount(0);
  expect(await drawsDuring(page, 300)).toBe(0);
});

test('a card that cannot compute ink still shows the background', async ({ page }) => {
  await page.addInitScript(() => {
    const context = WebGL2RenderingContext.prototype;
    context.getExtension = () => null;
  });
  await openPage(page, '/work/vanta-cruiser');
  await sweep(page);
  await expect(canvasOf(page)).toBeVisible();
  expect(await page.evaluate(() => window.trailDraws)).toBe(0);
});

test('a slow device gets a simple soft trail', async ({ page }) => {
  await page.addInitScript(() => {
    const work = () => {
      const end = performance.now() + 30;
      while (performance.now() < end);
      requestAnimationFrame(work);
    };
    requestAnimationFrame(work);
  });
  await page.goto('/');
  await hideContent(page);
  await expect(canvasOf(page)).toHaveAttribute('data-quality', 'low', { timeout: 20_000 });

  const { draws, atOnce } = await trailDuring(page, () => sweep(page));
  expect(draws).toBeGreaterThan(0);
  expect(atOnce).toBeLessThanOrEqual(simpleDraws);
  await expect.poll(async () => (await bandOf(page)).darkest).toBeLessThan(25);
});

test.describe('on a phone', () => {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  test('there is no trail', async ({ page }) => {
    await openPage(page, '/');
    await page.touchscreen.tap(200, 500);
    await sweep(page);
    expect(await drawsDuring(page, 300)).toBe(0);
    expect(await page.evaluate(() => window.trailSheets)).toBe(0);
  });
});
