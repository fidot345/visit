import { expect, type Page, test } from '@playwright/test';

declare global {
  interface Window {
    drawCalls: number;
    isHidden: boolean;
  }
}

const paths = ['/', '/work/vanta-cruiser', '/work/tannrieder'];
const canvasOf = (page: Page) => page.locator('canvas.background');
const drawCallsOf = (page: Page) => page.evaluate(() => window.drawCalls);

/** How many times the page has drawn while the test waited. */
async function drawsDuring(page: Page, wait: number): Promise<number> {
  const before = await drawCallsOf(page);
  await page.waitForTimeout(wait);
  return (await drawCallsOf(page)) - before;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.drawCalls = 0;
    const context = WebGL2RenderingContext.prototype;
    const draw = Reflect.get(context, 'drawArrays');
    context.drawArrays = function (...call) {
      window.drawCalls += 1;
      draw.apply(this, call);
    };
  });
  page.on('pageerror', (error) => {
    throw error;
  });
});

for (const path of paths) {
  test(`${path} has one live background under the content`, async ({ page }) => {
    await page.goto(path);

    const canvas = canvasOf(page);
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveCSS('position', 'fixed');
    await expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
    await expect.poll(() => drawsDuring(page, 200)).toBeGreaterThan(0);
  });
}

test('the background stays in place while the page scrolls', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Work' }).click();

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect(await canvasOf(page).boundingBox()).toEqual({ x: 0, y: 0, width: 1280, height: 720 });
});

test('the background does not catch clicks', async ({ page }) => {
  await page.goto('/');
  await expect(canvasOf(page)).toBeAttached();

  for (const selector of ['.header__home', '.header__link', '.card__cover', '.card__name']) {
    for (const element of await page.locator(selector).all()) {
      await element.scrollIntoViewIfNeeded();
      const isOnTop = await element.evaluate((node) => {
        const { left, top, width, height } = node.getBoundingClientRect();
        const hit = document.elementFromPoint(left + width / 2, top + height / 2);
        return hit !== null && (node.contains(hit) || hit.contains(node));
      });
      expect(isOnTop, selector).toBe(true);
    }
  }

  await page.getByRole('link', { name: 'Work' }).click();
  await expect(page).toHaveURL('/#work');
  await page.getByRole('link', { name: 'Vanta Cruiser' }).click();
  await expect(page).toHaveURL('/work/vanta-cruiser');
});

test('nothing is drawn while the tab is hidden', async ({ page }) => {
  await page.addInitScript(() => {
    window.isHidden = false;
    Object.defineProperty(document, 'hidden', { get: () => window.isHidden });
  });
  await page.goto('/');
  await expect.poll(() => drawsDuring(page, 200)).toBeGreaterThan(0);

  const hide = (isHidden: boolean) =>
    page.evaluate((value) => {
      window.isHidden = value;
      document.dispatchEvent(new Event('visibilitychange'));
    }, isHidden);

  await hide(true);
  expect(await drawsDuring(page, 700)).toBe(0);
  await hide(false);
  await expect.poll(() => drawsDuring(page, 200)).toBeGreaterThan(0);
});

test('the background stands still when animations are turned off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/vanta-cruiser');
  await expect(canvasOf(page)).toBeVisible();
  await expect.poll(() => drawCallsOf(page)).toBeGreaterThan(0);
  await page.evaluate(() => document.fonts.ready);

  const before = await page.screenshot();
  await page.mouse.move(700, 500);
  await page.mouse.move(760, 560, { steps: 5 });
  expect(await drawsDuring(page, 500)).toBe(0);
  expect((await page.screenshot()).equals(before)).toBe(true);

  // The setting works at once in both directions.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => drawsDuring(page, 200)).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => drawsDuring(page, 200)).toBe(0);
});

test('without WebGL there is the CSS gradient and everything works', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');

  await expect(canvasOf(page)).toHaveCount(0);
  const gradient = await page.evaluate(() => {
    const { backgroundImage, position, width } = getComputedStyle(document.body, '::before');
    return { backgroundImage, position, width };
  });
  expect(gradient.backgroundImage).toContain('radial-gradient');
  expect(gradient.backgroundImage).toContain('rgb(69, 69, 69)');
  expect(gradient).toMatchObject({ position: 'fixed', width: '1280px' });

  await page.getByRole('link', { name: 'Vanta Cruiser' }).click();
  await expect(page).toHaveURL('/work/vanta-cruiser');
});

test('the CSS gradient is seen while the graphics card is not available', async ({ page }) => {
  await page.goto('/');
  await expect(canvasOf(page)).toBeVisible();

  const lost = await canvasOf(page).evaluateHandle((canvas: HTMLCanvasElement) => {
    const extension = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('The context cannot be lost');
    extension.loseContext();
    return extension;
  });
  await expect(canvasOf(page)).toBeHidden();
  expect(await drawsDuring(page, 300)).toBe(0);

  await lost.evaluate((extension) => {
    extension.restoreContext();
  });
  await expect(canvasOf(page)).toBeVisible();
  await expect.poll(() => drawsDuring(page, 200)).toBeGreaterThan(0);
});

test('a slow device gets a simpler background by itself', async ({ page }) => {
  await page.addInitScript(() => {
    const work = () => {
      const end = performance.now() + 30;
      while (performance.now() < end);
      requestAnimationFrame(work);
    };
    requestAnimationFrame(work);
  });
  await page.goto('/work/vanta-cruiser');

  const canvas = canvasOf(page);
  await expect(canvas).toHaveAttribute('data-quality', 'high');
  await expect(canvas).toHaveAttribute('data-quality', 'low', { timeout: 20_000 });
  await expect(canvas).toHaveAttribute('width', '640');
});
