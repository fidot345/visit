import { expect, type Locator, test } from '@playwright/test';

const screens = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1366, height: 768 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 360, height: 740 },
];

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('The element is not on the screen');
  return { left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height };
}

for (const { width, height } of screens) {
  test(`first screen fits into ${width.toString()}×${height.toString()}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    const pageSize = await page.evaluate(() => {
      const { scrollWidth, scrollHeight } = document.documentElement;
      return { width: scrollWidth, height: scrollHeight };
    });
    expect(pageSize).toEqual({ width, height });

    const logo = await boxOf(page.locator('.header__logo'));
    const code = await boxOf(page.locator('.hero__code'));
    const marquee = await boxOf(page.locator('.hero__marquee'));
    const row = await boxOf(page.locator('.hero__marquee > span'));
    const role = await boxOf(page.locator('.hero__role'));
    const scroll = await boxOf(page.locator('.hero__scroll'));

    // The code is in the centre and touches neither the header nor the screen edges.
    expect(Math.abs((code.left + code.right) / 2 - width / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs((code.top + code.bottom) / 2 - height / 2)).toBeLessThanOrEqual(1);
    expect(code.left).toBeGreaterThanOrEqual(0);
    expect(code.top).toBeGreaterThan(logo.bottom);

    // The marquee lies over the code in the lower third and runs past both screen edges.
    expect(marquee.top).toBeLessThan(code.bottom);
    expect((marquee.top + marquee.bottom) / 2).toBeGreaterThan((height * 2) / 3);
    expect(row.left).toBeLessThan(0);
    expect(row.right).toBeGreaterThan(width);

    // The role is on the right, the hint is at the bottom, nothing overlaps them.
    expect(role.right).toBe(width);
    expect(role.left).toBeGreaterThanOrEqual(scroll.right);
    expect(scroll.bottom).toBe(height);
    if (width >= 1024) expect(role.left).toBeGreaterThan(code.right);

    const fontSize = await page
      .locator('.hero__marquee')
      .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(fontSize % 9).toBe(0);
  });
}

test('code is grey and its keywords are white', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('.hero__code')).toHaveCSS('color', 'rgb(180, 180, 180)');
  const keyword = page.locator('.code__keyword', { hasText: 'interface' });
  await expect(keyword).toBeVisible();
  await expect(keyword).toHaveCSS('color', 'rgb(236, 236, 236)');
});

test('screen readers get the heading instead of the code', async ({ page }) => {
  await page.goto('/');

  expect(await page.getByRole('main').ariaSnapshot()).toBe(
    '- main:\n  - heading "DevByMaxon — Web & 3D Developer" [level=1]',
  );
});

test('header links stay clickable above the first screen', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Work' }).click();
  await expect(page).toHaveURL('/#work');
});
