import { expect, test } from '@playwright/test';

const homeHeading = 'DevByMaxon — Web & 3D Developer';

const pages = [
  { path: '/', heading: homeHeading, links: ['Work', 'Contact'] },
  { path: '/work/vanta-cruiser', heading: 'Vanta Cruiser', links: ['Close'] },
  { path: '/work/tannrieder', heading: 'Tannrieder', links: ['Close'] },
];

for (const javaScriptEnabled of [true, false]) {
  test.describe(`JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, () => {
    test.use({ javaScriptEnabled });

    for (const { path, heading, links } of pages) {
      test(`${path} opens directly`, async ({ page }) => {
        const response = await page.goto(path);
        expect(response?.status()).toBe(200);

        await expect(page.getByRole('heading')).toHaveText([heading]);
        await expect(page.getByRole('navigation').getByRole('link')).toHaveText(links);

        const logo = page.getByRole('banner').getByRole('link', { name: 'DevByMaxon' });
        await expect(logo).toHaveAttribute('href', '/');
        await expect(logo.locator('svg')).toBeVisible();
      });
    }

    for (const name of ['Close', 'DevByMaxon, home page']) {
      test(`"${name}" leads from a project to the home page`, async ({ page }) => {
        await page.goto('/work/vanta-cruiser');
        await page.getByRole('link', { name }).click();

        await expect(page).toHaveURL('/');
        await expect(page.getByRole('heading')).toHaveText([homeHeading]);
      });
    }
  });
}

test('header works from the keyboard and shows focus', async ({ page }) => {
  await page.goto('/work/tannrieder');

  await page.keyboard.press('Tab');
  const logo = page.getByRole('link', { name: 'DevByMaxon, home page' });
  await expect(logo).toBeFocused();
  await expect(logo).toHaveCSS('outline-style', 'solid');

  await page.keyboard.press('Tab');
  const close = page.getByRole('link', { name: 'Close' });
  await expect(close).toBeFocused();
  await expect(close).toHaveCSS('outline-style', 'solid');

  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/');
});

test('pixel font has no blurred edges', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  // The code uses another font, and it shows through the marquee.
  await page.addStyleTag({ content: '.hero__code { visibility: hidden }' });

  const texts = ['.header__nav', '.hero__marquee', '.hero__role', '.hero__scroll'];
  for (const text of texts.map((selector) => page.locator(selector))) {
    const image = (await text.screenshot()).toString('base64');
    const pixels = await page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(await (await fetch(data)).blob());
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
      if (!context) throw new Error('No 2D context');
      context.drawImage(bitmap, 0, 0);
      const { data: rgba } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      const red = rgba.filter((_, index) => index % 4 === 0);
      // Text is #ececec, the background is never lighter than #454545.
      return {
        text: red.filter((value) => value >= 0xea).length,
        blurred: red.filter((value) => value > 0x48 && value < 0xea).length,
      };
    }, `data:image/png;base64,${image}`);

    expect(pixels.text).toBeGreaterThan(0);
    expect(pixels.blurred).toBe(0);
  }
});

test('unknown address is not served as the home page', async ({ page }) => {
  const response = await page.goto('/work/unknown');
  expect(response?.status()).toBe(404);
});
