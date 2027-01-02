import { devices, expect, type Locator, type Page, test } from '@playwright/test';
import { liquid, trail } from '../src/config/background.ts';

interface Place {
  readonly x: number;
  readonly y: number;
}

/** Red, green, blue and opacity of the canvas under the cursor right after it has been drawn. */
type Pixel = readonly [number, number, number, number];

declare global {
  interface Window {
    /** The picture on the canvas stops, so a screenshot can take its time. */
    isFrozen: boolean;
    pixelUnder: (place: Place) => Pixel;
  }
}

const projects = [
  { path: '/work/vanta-cruiser', site: 'https://vanta-cruiser.vercel.app/' },
  { path: '/work/tannrieder', site: 'https://schr1.vercel.app/' },
];
const over = /background--over/;
/** The canvas shows the copy of the page. The haze alone is never that dense. */
const opaque = 255;

const canvasOf = (page: Page) => page.locator('canvas.background');
const coverOf = (page: Page) => page.locator('.gallery__photo');
const textOf = (page: Page) => page.locator('.info__description');

async function openProject(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await expect(canvasOf(page)).toHaveClass(over);
}

async function centreOf(element: Locator): Promise<Place> {
  const box = await element.boundingBox();
  if (!box) throw new Error('The element is not on the page');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Comes to the place from the left, as a hand does. */
async function sweepTo(page: Page, { x, y }: Place): Promise<void> {
  await page.mouse.move(x - 200, y + 20);
  await page.mouse.move(x, y, { steps: 12 });
}

/** What is on the canvas in the given places. It can be read only in the frame in which it is drawn. */
const pixelsNow = (page: Page, places: readonly Place[], isLast = false) =>
  page.evaluate(
    ({ places, isLast }) =>
      new Promise<Pixel[]>((done) => {
        // The page has asked for this frame earlier, so the canvas is already drawn.
        requestAnimationFrame(() => {
          window.isFrozen = isLast;
          done(places.map(window.pixelUnder));
        });
      }),
    { places, isLast },
  );

/** Stops the picture while the trail is under the cursor and reads the canvas there. */
async function freezeAt(page: Page, place: Place, read: readonly Place[] = [place]) {
  await sweepTo(page, place);
  return pixelsNow(page, read, true);
}

/** The next frame, whoever asks for it, lets all the others go on. */
const unfreeze = (page: Page) =>
  page.evaluate(() => {
    window.isFrozen = false;
    requestAnimationFrame(() => undefined);
  });

/**
 * The end of the sweep to the place, no wider than the trail: how much its neighbouring pixels differ,
 * and the picture.
 */
async function lookAt(page: Page, { x, y }: Place) {
  const clip = { x: x - 90, y: y - 12, width: 100, height: 30 };
  const shot = await page.screenshot({ clip });
  const sharpness = await page.evaluate(async (picture) => {
    const bytes = Uint8Array.from(atob(picture), (char) => char.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
    if (!context) throw new Error('No 2D context');
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    let sum = 0;
    for (let index = 4; index < data.length; index += 4) {
      // Squares: a soft slope counts for much less than an edge of the same height.
      if ((index / 4) % image.width > 0) sum += ((data[index] ?? 0) - (data[index - 4] ?? 0)) ** 2;
    }
    return sum / (data.length / 4);
  }, shot.toString('base64'));
  return { shot, sharpness };
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.isFrozen = false;
    const request = window.requestAnimationFrame.bind(window);
    const waiting: FrameRequestCallback[] = [];
    window.requestAnimationFrame = (callback) =>
      request((now) => {
        if (window.isFrozen) waiting.push(callback);
        else callback(now);
        if (!window.isFrozen) for (const late of waiting.splice(0)) late(now);
      });
    window.pixelUnder = ({ x, y }) => {
      const canvas = document.querySelector<HTMLCanvasElement>('canvas.background');
      const copy = new OffscreenCanvas(1, 1).getContext('2d');
      if (!canvas || !copy) throw new Error('No canvas');
      const ratio = canvas.width / innerWidth;
      copy.drawImage(canvas, -Math.round(x * ratio), -Math.round(y * ratio));
      const [red = 0, green = 0, blue = 0, opacity = 0] = copy.getImageData(0, 0, 1, 1).data;
      return [red, green, blue, opacity];
    };
  });
  page.on('pageerror', (error) => {
    throw error;
  });
});

for (const { path, site } of projects) {
  test(`${path}: the photo and the text blur under the mouse and get sharp again`, async ({
    page,
  }) => {
    await openProject(page, path);

    for (const element of [coverOf(page), textOf(page)]) {
      const place = await centreOf(element);
      const before = await lookAt(page, place);

      await freezeAt(page, place);
      const during = await lookAt(page, place);
      expect(during.sharpness).toBeLessThan(0.5 * before.sharpness);

      await unfreeze(page);
      // The mouse stands still. The blur fades together with the trail.
      await page.waitForTimeout(trail.fade * 1000);
      const after = await lookAt(page, place);
      expect(after.sharpness).toBeGreaterThan(0.9 * before.sharpness);
      if (element === coverOf(page)) expect(after.shot.equals(before.shot)).toBe(true);
    }
  });

  test(`${path}: the blur is as wide as the trail`, async ({ page }) => {
    await openProject(page, path);
    const { x, y } = await centreOf(coverOf(page));
    const aside = [-trail.radius - 10, -40, 0, 40, trail.radius + 10];
    const pixels = await freezeAt(
      page,
      { x, y },
      aside.map((down) => ({ x: x - 40, y: y + down })),
    );
    expect(pixels.map(([, , , opacity]) => opacity === opaque)).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
  });

  test(`${path}: the blur begins under the cursor while it moves fast`, async ({ page }) => {
    await openProject(page, path);
    const { y } = await centreOf(coverOf(page));
    await page.mouse.move(60, y);
    for (let x = 160; x <= 560; x += 100) {
      // Read in the first frame that knows about the move.
      const pixel = page.evaluate(
        (place) =>
          new Promise<Pixel>((done) => {
            addEventListener(
              'pointermove',
              () => {
                requestAnimationFrame(() => {
                  done(window.pixelUnder(place));
                });
              },
              { once: true },
            );
          }),
        { x: x - 2, y },
      );
      await page.mouse.move(x, y);
      expect((await pixel)[3], `the copy of the page at ${x.toString()} px`).toBe(opaque);
    }
  });

  test(`${path}: Visit site, the last link and Close are clickable through the blur`, async ({
    page,
  }) => {
    // The website itself must not be asked for anything by the tests.
    await page.context().route(`${site}**`, (route) => route.fulfill({ body: 'Live' }));
    await openProject(page, path);
    /** Clicks where the cursor is, like a person: whatever lies on top gets the click. */
    const clickThroughBlur = async (link: Locator) => {
      await link.scrollIntoViewIfNeeded();
      const place = await centreOf(link);
      await sweepTo(page, place);
      await expect.poll(async () => (await pixelsNow(page, [place]))[0]?.[3]).toBeGreaterThan(0);
      await page.mouse.click(place.x, place.y);
    };

    const popup = page.waitForEvent('popup');
    await clickThroughBlur(page.getByRole('link', { name: 'Visit site', exact: true }));
    await expect(await popup).toHaveURL(site);
    await (await popup).close();
    await expect(page).toHaveURL(path);

    await clickThroughBlur(page.locator('.gallery__next'));
    await expect(page).not.toHaveURL(path);
    await page.goBack();
    await expect(canvasOf(page)).toHaveClass(over);

    await clickThroughBlur(page.getByRole('link', { name: 'Close', exact: true }));
    await expect(page).toHaveURL('/#work');
    await expect(page.locator('.card').first()).toBeInViewport({ ratio: 1 });
  });
}

test('the copy of the page is the same as the page', async ({ page }) => {
  // The same site, only the copy is neither blurred nor bent.
  const numbers = new RegExp(`blur:${liquid.blur.toString()},bend:${liquid.bend.toString()}`);
  let isChanged = false;
  await page.route('**/assets/*.js', async (route) => {
    const response = await route.fetch();
    const code = await response.text();
    isChanged ||= numbers.test(code);
    const body = code.replace(numbers, 'blur:0,bend:0');
    await route.fulfill({ response, body });
  });

  for (const { path } of projects) {
    for (const scroll of [0, 300]) {
      await openProject(page, path);
      expect(isChanged).toBe(true);
      await page.evaluate((scroll) => {
        window.scrollTo(0, scroll);
      }, scroll);
      await page.waitForTimeout(200);
      const before = (await page.screenshot()).toString('base64');
      for (const y of [60, 150, 240, 330, 420, 510, 600, 690]) {
        await page.mouse.move(5, y);
        await page.mouse.move(1270, y, { steps: 6 });
      }
      await freezeAt(page, { x: 640, y: 360 });
      const after = (await page.screenshot()).toString('base64');

      const different = await page.evaluate(
        async (pictures) => {
          const [first, second] = await Promise.all(
            pictures.map(async (picture) => {
              const bytes = Uint8Array.from(atob(picture), (char) => char.charCodeAt(0));
              const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
              const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
              if (!context) throw new Error('No 2D context');
              context.drawImage(image, 0, 0);
              return context.getImageData(0, 0, image.width, image.height).data;
            }),
          );
          if (!first || !second) throw new Error('Two pictures are expected');
          // Dots and haze are fainter than this, a letter in a wrong place is not.
          return first.filter((value, index) => Math.abs(value - (second[index] ?? 0)) > 120)
            .length;
        },
        [before, after],
      );
      // A few pixels of the round corners. A text that is one pixel aside gives thousands.
      expect(different, `${path} at ${scroll.toString()} px`).toBeLessThan(300);
    }
  }
});

test('the blur follows the page when it scrolls', async ({ page }) => {
  await openProject(page, '/work/tannrieder');
  const grey = page.locator('.gallery__place').nth(2);
  await grey.scrollIntoViewIfNeeded();
  const place = await centreOf(grey);

  // Inside of a grey place there is nothing to blur: its colour comes only from the copy.
  expect(await freezeAt(page, place)).toEqual([[0x6b, 0x6b, 0x6b, opaque]]);
});

test('Close gets its line under the blur too', async ({ page }) => {
  const close = page.getByRole('link', { name: 'Close', exact: true });
  /** The brightest place a little under the text, where the blurred line has to be. */
  const shadeUnderText = async (hasLine: boolean) => {
    await openProject(page, '/work/tannrieder');
    const content = '.header a { text-decoration: none !important; }';
    if (!hasLine) await page.addStyleTag({ content });
    const place = await centreOf(close);
    const line = [11, 13, 15, 17].map((down) => ({ x: place.x, y: place.y + down }));
    return Math.max(...(await freezeAt(page, place, line)).map(([red]) => red));
  };

  // The same blur over the same text, and only the line is missing.
  const without = await shadeUnderText(false);
  await expect(close).toHaveCSS('text-decoration-line', 'none');
  const withLine = await shadeUnderText(true);
  await expect(close).toHaveCSS('text-decoration-line', 'underline');
  expect(withLine).toBeGreaterThan(without + 20);
});

test('a text stays as it is while it is being selected', async ({ page }) => {
  await openProject(page, '/work/tannrieder');
  const place = await centreOf(textOf(page));
  await textOf(page).selectText();
  await sweepTo(page, place);
  await page.waitForTimeout(liquid.calm * 5000);
  expect((await freezeAt(page, place))[0]?.[3]).toBeLessThan(opaque);
});

test('nothing blurs on the home page', async ({ page }) => {
  await page.goto('/#work');
  await expect(canvasOf(page)).toHaveAttribute('data-quality', 'high');
  await page.waitForTimeout(1500);
  const place = await centreOf(page.locator('.card__cover').first());
  const before = await lookAt(page, place);

  await freezeAt(page, place);
  expect((await lookAt(page, place)).shot.equals(before.shot)).toBe(true);
  await expect(canvasOf(page)).not.toHaveClass(over);
});

test('nothing blurs when animations are turned off', async ({ page }) => {
  await page.goto('/work/tannrieder');
  await expect(canvasOf(page)).toHaveClass(over);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(canvasOf(page)).not.toHaveClass(over);

  await page.reload();
  await page.waitForTimeout(1800);
  const place = await centreOf(coverOf(page));
  const before = await lookAt(page, place);
  await sweepTo(page, place);
  expect((await lookAt(page, place)).shot.equals(before.shot)).toBe(true);
  await expect(canvasOf(page)).not.toHaveClass(over);
});

test('a slow device keeps its pages sharp', async ({ page }) => {
  await page.addInitScript(() => {
    const work = () => {
      const end = performance.now() + 30;
      while (performance.now() < end);
      requestAnimationFrame(work);
    };
    requestAnimationFrame(work);
  });
  await page.goto('/work/tannrieder');
  await expect(canvasOf(page)).toHaveAttribute('data-quality', 'low', { timeout: 20_000 });
  await expect(canvasOf(page)).not.toHaveClass(over);
});

test.describe('on a phone', () => {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  for (const { path } of projects) {
    test(`nothing blurs on ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(canvasOf(page)).toBeVisible();
      await page.waitForTimeout(1800);
      await coverOf(page).scrollIntoViewIfNeeded();
      const place = await centreOf(coverOf(page));
      const before = await lookAt(page, place);

      await page.touchscreen.tap(place.x, place.y);
      await sweepTo(page, place);
      expect((await lookAt(page, place)).shot.equals(before.shot)).toBe(true);
      await expect(canvasOf(page)).not.toHaveClass(over);
    });
  }
});
