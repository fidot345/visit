import { expect, test } from '@playwright/test';

const homeHeadings = [
  'DevByMaxon — Web & 3D Developer',
  'Vanta Cruiser',
  'Schreinerei Tannrieder',
  "> let's build something_",
];

const pages = [
  { path: '/', headings: homeHeadings, links: ['Work', 'Contact'] },
  { path: '/work/vanta-cruiser', headings: ['Vanta Cruiser'], links: ['Close'] },
  { path: '/work/tannrieder', headings: ['Schreinerei Tannrieder'], links: ['Close'] },
];

for (const javaScriptEnabled of [true, false]) {
  test.describe(`JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, () => {
    test.use({ javaScriptEnabled });

    for (const { path, headings, links } of pages) {
      test(`${path} opens directly`, async ({ page }) => {
        const response = await page.goto(path);
        expect(response?.status()).toBe(200);

        await expect(page.getByRole('heading')).toHaveText(headings);
        await expect(page.getByRole('navigation').getByRole('link')).toHaveText(links);

        const logo = page.getByRole('banner').getByRole('link', { name: 'DevByMaxon' });
        await expect(logo).toHaveAttribute('href', '/');
        await expect(logo.locator('svg')).toBeVisible();
        await expect(logo.getByText('DevByMaxon', { exact: true })).toBeVisible();
      });
    }

    for (const { name, url, target } of [
      { name: 'Close', url: '/#work', target: '.work' },
      { name: 'DevByMaxon, home page', url: '/', target: '.hero' },
    ]) {
      test(`"${name}" leads from a project to ${url}`, async ({ page }) => {
        await page.goto('/work/vanta-cruiser');
        await page.getByRole('link', { name }).click();

        await expect(page).toHaveURL(url);
        await expect(page.getByRole('heading')).toHaveText(homeHeadings);
        await expect(page.locator(target)).toBeInViewport({ ratio: 0.99 });
      });
    }
  });
}

for (const { path } of pages) {
  test(`${path} has no sideways scroll at 360 px`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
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
  await expect(page).toHaveURL('/#work');
});

const white = 0xec;
const grey = 0xb4;

const projectTexts = {
  '.project__title': white,
  '.info__description': white,
  '.info__detail:first-child dt': grey,
  '.info__detail:first-child dd': white,
  '.gallery__next': white,
};

for (const { path, width, height, texts } of [
  { path: '/work/vanta-cruiser', width: 1920, height: 1080, texts: projectTexts },
  { path: '/work/tannrieder', width: 1920, height: 1080, texts: projectTexts },
  { path: '/work/vanta-cruiser', width: 1366, height: 768, texts: projectTexts },
  { path: '/work/tannrieder', width: 1366, height: 768, texts: projectTexts },
  {
    path: '/work/vanta-cruiser',
    width: 390,
    height: 800,
    texts: { ...projectTexts, '.info__note': grey },
  },
  {
    path: '/',
    width: 1366,
    height: 800,
    texts: {
      '.header__name': white,
      '.header__role': grey,
      '.header__nav': white,
      '.hero__scroll': white,
      '.card:first-child .card__name': white,
      '.card:last-child .card__name': white,
      '.contact__title': white,
      '.contact__intro': grey,
      '.contact__address': white,
      '.contact__copyright': grey,
    },
  },
  {
    path: '/',
    width: 390,
    height: 800,
    texts: {
      '.header__name': white,
      '.header__nav': white,
      '.hero__role': grey,
      '.hero__scroll': white,
      '.card:first-child .card__name': white,
      '.card:last-child .card__name': white,
      '.contact__title': white,
      '.contact__intro': grey,
      '.contact__address': white,
      '.contact__copyright': grey,
    },
  },
]) {
  test(`pixel font has no blurred edges on ${path} at ${width.toString()} px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    // The dots of the live background are as bright as a blurred edge, so only the gradient is left.
    await page.addStyleTag({ content: '.background { visibility: hidden; }' });

    for (const [selector, color] of Object.entries(texts)) {
      const image = (await page.locator(selector).screenshot()).toString('base64');
      const pixels = await page.evaluate(
        async ({ data, color }) => {
          const bitmap = await createImageBitmap(await (await fetch(data)).blob());
          const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
          if (!context) throw new Error('No 2D context');
          context.drawImage(bitmap, 0, 0);
          const { data: rgba } = context.getImageData(0, 0, bitmap.width, bitmap.height);
          const red = rgba.filter((_, index) => index % 4 === 0);
          // The background is never lighter than #454545.
          return {
            text: red.filter((value) => Math.abs(value - color) <= 2).length,
            blurred: red.filter((value) => value > 0x48 && Math.abs(value - color) > 2).length,
          };
        },
        { data: `data:image/png;base64,${image}`, color },
      );

      expect(pixels.text, selector).toBeGreaterThan(0);
      expect(pixels.blurred, selector).toBe(0);
    }
  });
}

test('the prototype is not in the finished site', async ({ page }) => {
  const response = await page.goto('/prototype-m');
  expect(response?.status()).toBe(404);
});

test('unknown address is not served as the home page', async ({ page }) => {
  const response = await page.goto('/work/unknown');
  expect(response?.status()).toBe(404);
});
