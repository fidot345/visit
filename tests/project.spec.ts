import { expect, type Locator, type Page, test } from '@playwright/test';

const note = 'Interactive version runs on desktop';

/** The texts are word for word from section 7.1 of docs/BRIEF.md. */
const projects = [
  {
    name: 'Vanta Cruiser',
    path: '/work/vanta-cruiser',
    site: 'https://vanta-cruiser.vercel.app/',
    description:
      'An interactive 3D motorcycle that comes apart as you scroll: 35 parts, each with its own specs. The whole model is built in code.',
    details: [
      'Type: Personal project',
      'Role: 3D, design, development',
      'Tech: Three.js, TypeScript, GSAP',
    ],
    hasNote: true,
    next: { name: 'Schreinerei Tannrieder', path: '/work/tannrieder' },
  },
  {
    name: 'Schreinerei Tannrieder',
    path: '/work/tannrieder',
    site: 'https://schr1.vercel.app/',
    description:
      'A website concept for a German joinery workshop. A wardrobe builds itself from boards as you scroll.',
    details: [
      'Type: Concept, fictional company',
      'Role: Design, development, 3D animation',
      'Tech: Next.js, Three.js',
      'Languages: German, English',
    ],
    hasNote: false,
    next: { name: 'Vanta Cruiser', path: '/work/vanta-cruiser' },
  },
];

const computers = [
  { width: 1920, height: 1080 },
  { width: 1920, height: 700 },
  { width: 1800, height: 900 },
  { width: 1440, height: 900 },
  { width: 1440, height: 700 },
  { width: 1366, height: 768 },
  { width: 1366, height: 700 },
  { width: 1200, height: 700 },
  { width: 1199, height: 700 },
  { width: 1024, height: 700 },
];

const phones = [
  { width: 360, height: 740 },
  { width: 390, height: 664 },
  { width: 768, height: 1024 },
  { width: 1023, height: 768 },
];

const visitLink = (page: Page) => page.getByRole('link', { name: 'Visit site', exact: true });
const nextLink = (page: Page, name: string) => page.getByRole('link', { name, exact: true });

async function open(page: Page, path: string, size: { width: number; height: number }) {
  await page.setViewportSize(size);
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('The element is not on the page');
  const { x, y, width, height } = box;
  return { left: x, top: y, right: x + width, bottom: y + height, width, height };
}

/** Runs the check at the top of the page, in the middle and at the very end, then back at the top. */
async function atEveryScroll(page: Page, check: () => Promise<void>) {
  for (const share of [0, 0.02, 0.5, 1, 0]) {
    await page.evaluate((share) => {
      window.scrollTo(0, share * (document.documentElement.scrollHeight - window.innerHeight));
    }, share);
    await check();
  }
}

for (const { name, path, site, description, details, hasNote, next } of projects) {
  test.describe(name, () => {
    test('the widget opens the page with the name and Close', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('link', { name, exact: true }).click();

      await expect(page).toHaveURL(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
      await expect(page.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole('link', { name: 'Close' })).toBeInViewport({ ratio: 1 });
    });

    for (const javaScriptEnabled of [true, false]) {
      test.describe(`JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, () => {
        test.use({ javaScriptEnabled });

        test('the texts are the ones from the brief', async ({ page }) => {
          await page.goto(path);
          await expect(page.locator('.info__description')).toHaveText(description);
          await expect(page.locator('.info__detail')).toHaveText(details);
          await expect(visitLink(page)).toHaveAttribute('href', site);
        });
      });
    }

    test('Visit site opens the live website in a new tab', async ({ page }) => {
      // The website itself must not be asked for anything by the tests.
      await page.context().route(`${site}**`, (route) => route.fulfill({ body: 'Live' }));
      await page.goto(path);

      const popup = page.waitForEvent('popup');
      await visitLink(page).click();
      await expect(await popup).toHaveURL(site);
      await expect(page).toHaveURL(path);
    });

    test('the cover is uncut and five grey 4:3 places follow it', async ({ page }) => {
      await open(page, path, { width: 1366, height: 768 });

      const photo = page.locator('.gallery').getByRole('img');
      await expect(photo).toHaveCount(1);
      await expect(photo).toHaveAttribute('src', `${path}/cover.webp`);
      await expect(photo).toHaveAttribute('alt', /\S{3}/);
      await expect
        .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
        .toBeGreaterThan(0);
      const natural = await photo.evaluate(
        (image: HTMLImageElement) => image.naturalWidth / image.naturalHeight,
      );

      const places = await page.locator('.gallery__place').all();
      expect(places).toHaveLength(6);
      const grey = await page.evaluate(() => {
        document.body.style.color = 'var(--color-cover)';
        const { color } = getComputedStyle(document.body);
        document.body.style.color = '';
        return color;
      });
      let above = -Infinity;
      for (const [index, place] of places.entries()) {
        const { width, height, top, bottom } = await boxOf(place);
        expect(width / height).toBeCloseTo(index === 0 ? natural : 4 / 3, 2);
        expect(top).toBeGreaterThan(above);
        above = bottom;
        if (index === 0) continue;
        await expect(place).toBeEmpty();
        await expect(place).toHaveCSS('background-color', grey);
      }
      // The picture fills its place, which has the same shape: nothing is cut.
      const [cover] = places;
      if (!cover) throw new Error('No cover');
      expect(await boxOf(photo)).toEqual(await boxOf(cover));
    });

    test('the link after the last photo leads to the other project', async ({ page }) => {
      await page.goto(path);
      const last = await boxOf(page.locator('.gallery__place').last());
      expect((await boxOf(nextLink(page, next.name))).top).toBeGreaterThanOrEqual(last.bottom);

      await nextLink(page, next.name).click();
      await expect(page).toHaveURL(next.path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(next.name);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });

    for (const size of [
      { width: 1366, height: 768 },
      { width: 360, height: 740 },
    ]) {
      test(`Close leads to the widgets, not to the top, at ${size.width.toString()} px`, async ({
        page,
      }) => {
        await open(page, path, size);
        await page.evaluate(() => {
          window.scrollTo(0, document.documentElement.scrollHeight);
        });
        await page.getByRole('link', { name: 'Close' }).click();

        await expect(page).toHaveURL('/#work');
        await expect(page.locator('.card').first()).toBeInViewport({ ratio: 1 });
        await expect(page.locator('.hero')).not.toBeInViewport();
      });
    }

    for (const size of computers) {
      test(`photos scroll on the left, the right block stands still at ${size.width.toString()}×${size.height.toString()}`, async ({
        page,
      }) => {
        await open(page, path, size);

        const title = await boxOf(page.getByRole('heading', { level: 1 }));
        const gallery = await boxOf(page.locator('.gallery'));
        const block = page.locator('.info');
        const start = await boxOf(block);

        const content = title.right - title.left;
        expect(Math.abs(gallery.width / content - 0.65)).toBeLessThan(0.01);
        expect(gallery.left).toBe(title.left);
        expect(start.left).toBeGreaterThan(gallery.right);
        expect(start.right).toBe(title.right);
        expect(start.left % 1).toBe(0);
        expect(gallery.top).toBeGreaterThan(title.bottom);
        expect(start.top).toBe(gallery.top);

        // In the order of the brief, and nothing is hidden inside the block.
        const text = page.locator('.info__text');
        expect((await boxOf(visitLink(page))).top).toBeGreaterThan((await boxOf(text)).bottom);
        expect(await text.evaluate((e) => e.scrollHeight - e.clientHeight)).toBe(0);
        await expect(page.getByText(note)).toBeHidden();

        await atEveryScroll(page, async () => {
          expect(await boxOf(block)).toEqual(start);
          await expect(block).toBeInViewport({ ratio: 1 });
          await expect(visitLink(page)).toBeInViewport({ ratio: 1 });
        });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
      });
    }

    test('Visit site is in sight even on a very low computer screen', async ({ page }) => {
      await open(page, path, { width: 1093, height: 480 });
      await atEveryScroll(page, async () => {
        await expect(visitLink(page)).toBeInViewport({ ratio: 1 });
      });
    });

    for (const size of phones) {
      test(`name, information, photos and a fixed Visit site at ${size.width.toString()}×${size.height.toString()}`, async ({
        page,
      }) => {
        await open(page, path, size);

        const title = await boxOf(page.getByRole('heading', { level: 1 }));
        const text = await boxOf(page.locator('.info__text'));
        const gallery = await boxOf(page.locator('.gallery'));
        expect(text.top).toBeGreaterThan(title.bottom);
        expect(gallery.top).toBeGreaterThan(text.bottom);
        for (const { left, right } of [text, gallery]) {
          expect(left).toBe(title.left);
          expect(right).toBe(title.right);
        }

        const bar = page.locator('.info__visit');
        const start = await boxOf(bar);
        expect(start.bottom).toBe(size.height);
        await atEveryScroll(page, async () => {
          expect(await boxOf(bar)).toEqual(start);
          await expect(visitLink(page)).toBeInViewport({ ratio: 1 });
        });

        await expect(page.getByText(note)).toHaveCount(hasNote ? 1 : 0);
        if (hasNote) {
          const line = await boxOf(page.getByText(note));
          const button = await boxOf(visitLink(page));
          expect(line.right).toBeLessThan(button.left);
          expect(line.top).toBeGreaterThanOrEqual(start.top);
          expect(line.bottom).toBeLessThanOrEqual(start.bottom);
        }

        // The bar does not cover the last link.
        await page.evaluate(() => {
          window.scrollTo(0, document.documentElement.scrollHeight);
        });
        expect((await boxOf(nextLink(page, next.name))).bottom + 6).toBeLessThan(start.top);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
      });
    }

    test('everything works from the keyboard and shows focus', async ({ page }) => {
      await page.goto(path);
      await page.getByRole('link', { name: 'Close' }).focus();

      for (const link of [visitLink(page), nextLink(page, next.name)]) {
        await page.keyboard.press('Tab');
        await expect(link).toBeFocused();
        await expect(link).toHaveCSS('outline-style', 'solid');
        await expect(link).toBeInViewport({ ratio: 1 });
      }
      // The ring around the last link is not cut by the end of the page.
      const { bottom } = await boxOf(nextLink(page, next.name));
      expect(await page.evaluate(() => window.innerHeight)).toBeGreaterThan(bottom + 6);
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(next.path);
    });
  });
}
