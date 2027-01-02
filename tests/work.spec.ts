import { expect, type Page, test } from '@playwright/test';

const projects = [
  { name: 'Vanta Cruiser', path: '/work/vanta-cruiser' },
  { name: 'Schreinerei Tannrieder', path: '/work/tannrieder' },
];

const screens = [
  { width: 1920, height: 1080, inRow: true },
  { width: 1920, height: 950, inRow: true },
  { width: 1440, height: 900, inRow: true },
  { width: 1366, height: 768, inRow: true },
  { width: 1365, height: 768, inRow: true },
  { width: 1024, height: 768, inRow: true },
  { width: 768, height: 1024, inRow: false },
  { width: 390, height: 844, inRow: false },
  { width: 360, height: 740, inRow: false },
];

const cardOf = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const scrollOf = (page: Page) => page.evaluate(() => window.scrollY);

/** Sizes on the page, not on the screen: they do not depend on the scroll. */
function measureCards(page: Page) {
  return page.locator('.card').evaluateAll((cards) =>
    cards.map((card) => {
      const boxOf = (element: Element | null) => {
        if (!element) throw new Error('The widget has no such part');
        const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
        const { scrollY } = window;
        return { left, right, top: top + scrollY, bottom: bottom + scrollY, width, height };
      };
      return {
        card: boxOf(card),
        cover: boxOf(card.querySelector('.card__cover')),
        name: boxOf(card.querySelector('.card__name')),
      };
    }),
  );
}

for (const { width, height, inRow } of screens) {
  const gutter = width < 768 ? 18 : 36;

  test(`widgets are ${inRow ? 'side by side' : 'one under another'} at ${width.toString()}×${height.toString()}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    const [first, second, ...others] = await measureCards(page);
    if (!first || !second) throw new Error('Two widgets are expected');
    expect(others).toEqual([]);

    // Both are the same: a 2:1 cover and the name under it in one line.
    for (const { card, cover, name } of [first, second]) {
      expect(cover.width / cover.height).toBeCloseTo(2, 2);
      expect(cover.width).toBeCloseTo(card.width, 1);
      expect(cover.width).toBeCloseTo(first.cover.width, 1);
      expect(cover.top).toBe(card.top);
      expect(name.top).toBeGreaterThan(cover.bottom);
      expect(name.left).toBe(cover.left);
      expect(name.height).toBeLessThanOrEqual(27);
      expect(card.top).toBeGreaterThanOrEqual(height);
    }

    if (inRow) {
      // About 93% of the screen for both together, in the centre and on whole pixels.
      const share = (second.card.right - first.card.left) / width;
      expect(Math.abs(share - 0.93)).toBeLessThan(0.005);
      expect(Math.abs(first.card.left - (width - second.card.right))).toBeLessThanOrEqual(2);
      expect(first.card.left % 1).toBe(0);
      expect(second.card.left % 1).toBe(0);
      expect(second.card.top).toBe(first.card.top);
      expect(second.card.left - first.card.right).toBeCloseTo(gutter, 1);
    } else {
      // From gutter to gutter.
      for (const { card } of [first, second]) {
        expect(card.left).toBe(gutter);
        expect(card.right).toBe(width - gutter);
      }
      // The name is closer to its own cover than to the next widget.
      const beforeName = first.name.top - first.cover.bottom;
      expect(second.card.top - first.card.bottom).toBeGreaterThan(beforeName);
    }

    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBe(width);
  });

  test(`Work leads to the widgets at ${width.toString()}×${height.toString()}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(cardOf(page, 'Vanta Cruiser')).not.toBeInViewport();

    await page.getByRole('link', { name: 'Work' }).click();
    await expect(page).toHaveURL('/#work');
    await expect(cardOf(page, 'Vanta Cruiser')).toBeInViewport({ ratio: 1 });
    if (inRow) await expect(cardOf(page, 'Schreinerei Tannrieder')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.hero')).not.toBeInViewport();
  });
}

test('a widget is a photo and a name, nothing else', async ({ page }) => {
  await page.goto('/');

  const cards = page.locator('.card');
  await expect(cards).toHaveText(projects.map(({ name }) => name));
  for (const card of await cards.all()) {
    await expect(card.locator('> *')).toHaveCount(2);
    await expect(card.locator('.card__cover > *')).toHaveCount(1);
    await expect(card.getByRole('img')).toHaveCount(1);
  }
});

test('photos are loaded, uncut and described', async ({ page }) => {
  await page.goto('/');

  for (const { name, path } of projects) {
    const photo = cardOf(page, name).getByRole('img');
    await expect(photo).toHaveAttribute('src', `${path}/cover.webp`);
    await expect(photo).toHaveAttribute('alt', /\S{3}/);
    // Zero until the picture is loaded. A picture of the same shape as the cover is not cut.
    await expect
      .poll(() =>
        photo.evaluate((image: HTMLImageElement) => image.naturalWidth / image.naturalHeight || 0),
      )
      .toBe(2);
  }
});

test('the cover of Schreinerei is the whole new screenshot on both pages', async ({ page }) => {
  for (const path of ['/', '/work/tannrieder']) {
    await page.goto(path);
    const cover = await page
      .locator('img[src="/work/tannrieder/cover.webp"]')
      .evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        const { naturalWidth: width, naturalHeight: height } = image;
        const context = new OffscreenCanvas(width, height).getContext('2d');
        if (!context) throw new Error('No 2D context');
        context.drawImage(image, 0, 0);
        const [shade] = context.getImageData(20, height - 20, 1, 1).data;
        return { width, height, shade };
      });

    expect(cover).toMatchObject({ width: 1902, height: 951 });
    // The light strip with the last texts is at the bottom. The picture before this one had none.
    expect(cover.shade).toBeGreaterThan(220);
  }
});

test('covers have rounded corners that cut everything inside', async ({ page }) => {
  await page.goto('/');

  const radius = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--card-radius'),
  );
  expect(parseFloat(radius)).toBeGreaterThan(0);
  for (const cover of await page.locator('.card__cover').all()) {
    await expect(cover).toHaveCSS('border-radius', radius);
    await expect(cover).toHaveCSS('overflow', 'hidden');
  }
});

for (const { name, path } of projects) {
  test(`the whole ${name} widget is clickable`, async ({ page }) => {
    for (const part of ['.card__cover', '.card__name']) {
      await page.goto('/');
      await cardOf(page, name).locator(part).click();
      await expect(page).toHaveURL(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    }
  });

  test(`Close and Back lead from ${name} to the widgets`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/');
    await cardOf(page, name).click();
    await expect(page).toHaveURL(path);

    await page.goBack();
    await expect(page).toHaveURL('/');
    await expect.poll(() => scrollOf(page)).toBeGreaterThan(0);
    await expect(cardOf(page, name)).toBeInViewport({ ratio: 1 });

    await cardOf(page, name).click();
    await page.getByRole('link', { name: 'Close' }).click();
    await expect(page).toHaveURL('/#work');
    for (const { name: each } of projects) {
      await expect(cardOf(page, each)).toBeInViewport({ ratio: 1 });
    }
  });
}

test('Back returns to the same place on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await cardOf(page, 'Schreinerei Tannrieder').scrollIntoViewIfNeeded();
  const before = await scrollOf(page);
  expect(before).toBeGreaterThan(0);

  await cardOf(page, 'Schreinerei Tannrieder').click();
  await expect(page).toHaveURL('/work/tannrieder');
  await page.goBack();
  await expect.poll(() => scrollOf(page)).toBe(before);
  await expect(cardOf(page, 'Schreinerei Tannrieder')).toBeInViewport({ ratio: 1 });
});

test('widgets work from the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Contact' }).focus();

  for (const { name } of projects) {
    await page.keyboard.press('Tab');
    const card = cardOf(page, name);
    await expect(card).toBeFocused();
    await expect(card).toHaveCSS('outline-style', 'solid');
    await expect(card).toBeInViewport({ ratio: 1 });
  }

  for (const { name, path } of projects) {
    await page.goto('/');
    await cardOf(page, name).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(path);
  }
});
