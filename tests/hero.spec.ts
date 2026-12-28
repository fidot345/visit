import { expect, type Locator, test } from '@playwright/test';

const screens = [
  { width: 1920, height: 1080, columns: 3 },
  { width: 1440, height: 900, columns: 3 },
  { width: 1366, height: 768, columns: 3 },
  { width: 1120, height: 800, columns: 3 },
  { width: 1024, height: 768, columns: 2 },
  { width: 768, height: 1024, columns: 2 },
  { width: 390, height: 844, columns: 1 },
  { width: 390, height: 664, columns: 1 },
  { width: 360, height: 740, columns: 1 },
];

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('The element is not on the screen');
  const { x, y, width, height } = box;
  return { left: x, top: y, right: x + width, bottom: y + height, middle: y + height / 2, height };
}

for (const { width, height, columns } of screens) {
  const isPhone = width < 768;
  const roleInHeader = width >= 1024;
  const gutter = isPhone ? 18 : 36;

  test.describe(`${width.toString()}×${height.toString()}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
    });

    test('the first screen fits without scrolling', async ({ page }) => {
      const pageSize = await page.evaluate(() => {
        const { scrollWidth, scrollHeight } = document.documentElement;
        return { width: scrollWidth, height: scrollHeight };
      });
      expect(pageSize).toEqual({ width, height });
    });

    test('the header is one line of the same text', async ({ page }) => {
      const name = page.locator('.header__name');
      const role = page.locator('.header__role');
      const work = page.getByRole('link', { name: 'Work' });
      const contact = page.getByRole('link', { name: 'Contact' });
      const texts = [name, ...(roleInHeader ? [role] : []), work, contact];

      const mark = await boxOf(page.locator('.header__home svg'));
      const boxes = await Promise.all(texts.map(boxOf));
      let previous = mark;
      for (const box of boxes) {
        expect(box.left).toBeGreaterThan(previous.right);
        expect(Math.abs(box.middle - mark.middle)).toBeLessThanOrEqual(1);
        previous = box;
      }
      expect(mark.left).toBe(gutter);
      expect(previous.right).toBe(width - gutter);
      for (const text of texts) await expect(text).toHaveCSS('font-size', '18px');

      if (roleInHeader) {
        const [workBox, contactBox] = [await boxOf(work), await boxOf(contact)];
        const beforeWork = workBox.left - (await boxOf(role)).right;
        expect(beforeWork).toBeGreaterThan(contactBox.left - workBox.right);
      }
    });

    test('the code fills everything between the header and the hint', async ({ page }) => {
      const visible = page.locator('.hero__column:visible');
      await expect(visible).toHaveCount(columns);

      const boxes = await Promise.all((await visible.all()).map(boxOf));
      const nameBox = await boxOf(page.locator('.header__name'));
      const scrollBox = await boxOf(page.locator('.hero__scroll'));
      const { fontSize, characterWidth } = await visible.first().evaluate((element) => {
        const size = parseFloat(getComputedStyle(element).fontSize);
        return { fontSize: size, characterWidth: size * 0.6 };
      });
      expect(fontSize).toBeGreaterThanOrEqual(isPhone ? 12 : 14);

      // From gutter to gutter, with equal gaps that never let two columns touch.
      expect(Math.abs((boxes.at(0)?.left ?? 0) - gutter)).toBeLessThanOrEqual(1);
      expect(Math.abs((boxes.at(-1)?.right ?? 0) - (width - gutter))).toBeLessThanOrEqual(1);
      const gaps = boxes.slice(1).map((box, index) => box.left - (boxes[index]?.right ?? 0));
      for (const gap of gaps) {
        expect(gap).toBeGreaterThanOrEqual(2 * characterWidth - 1);
        expect(gap).toBeLessThan(width * 0.15);
        expect(Math.abs(gap - (gaps[0] ?? 0))).toBeLessThanOrEqual(1);
      }

      // All columns are equally high and leave no empty band above or below.
      for (const box of boxes) {
        expect(Math.abs(box.height - (boxes[0]?.height ?? 0))).toBeLessThanOrEqual(1);
        expect(box.top).toBeGreaterThanOrEqual(nameBox.bottom);
        expect(box.top - nameBox.bottom).toBeLessThanOrEqual(gutter + 1);
        expect(box.bottom).toBeLessThanOrEqual(scrollBox.top);
        expect(scrollBox.top - box.bottom).toBeLessThanOrEqual(gutter + 1);
      }

      // Lines are neither cut nor wrapped.
      for (const column of await visible.all()) {
        await expect(column).toHaveCSS('white-space', 'pre');
        await expect(column).toHaveCSS('overflow-x', 'visible');
        const fits = await column.evaluate(
          (element) => element.scrollWidth <= Math.ceil(element.getBoundingClientRect().width),
        );
        expect(fits).toBe(true);
      }
    });

    test('the hint is at the bottom, the role is shown once', async ({ page }) => {
      const scroll = await boxOf(page.locator('.hero__scroll'));
      expect(Math.abs(scroll.bottom - (height - gutter))).toBeLessThan(1);

      await expect(page.locator('.header__role')).toBeVisible({ visible: roleInHeader });
      await expect(page.locator('.hero__role')).toBeVisible({ visible: !roleInHeader });

      if (isPhone) expect(scroll.right).toBe(width - gutter);
      else expect(Math.abs((scroll.left + scroll.right) / 2 - width / 2)).toBeLessThanOrEqual(1);

      if (!roleInHeader) {
        const role = await boxOf(page.locator('.hero__role'));
        expect(role.left).toBe(gutter);
        expect(role.right).toBeLessThan(scroll.left);
        expect(role.middle).toBe(scroll.middle);
      }
    });
  });
}

test('code is grey and its keywords are white', async ({ page }) => {
  await page.goto('/');

  for (const column of await page.locator('.hero__column').all()) {
    await expect(column).toHaveCSS('color', 'rgb(180, 180, 180)');
    const keyword = column.locator('.code__keyword', { hasText: 'export' });
    await expect(keyword).toBeVisible();
    await expect(keyword).toHaveCSS('color', 'rgb(236, 236, 236)');
  }
});

test('the role is grey and is not a link', async ({ page }) => {
  await page.goto('/');

  const role = page.locator('.header__role');
  await expect(role).toHaveText('Web & 3D Developer');
  await expect(role).toHaveCSS('color', 'rgb(180, 180, 180)');
  await expect(page.getByRole('link', { name: 'Web & 3D Developer' })).toHaveCount(0);
});

test('screen readers get the heading instead of the code', async ({ page }) => {
  await page.goto('/');

  expect(await page.getByRole('main').ariaSnapshot()).toBe(
    '- main:\n  - heading "DevByMaxon — Web & 3D Developer" [level=1]',
  );
});

test('header links lead to their sections', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Work' }).click();
  await expect(page).toHaveURL('/#work');
});
