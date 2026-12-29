import { expect, type Page, test } from '@playwright/test';
import { copiedTime } from '../src/config/motion.ts';

const email = 'devbymaxon@gmail.com';
const github = 'https://github.com/fidot345';

const screens = [
  { width: 1920, height: 1080, titleLines: 1 },
  { width: 1440, height: 900, titleLines: 1 },
  { width: 1366, height: 768, titleLines: 1 },
  { width: 1365, height: 768, titleLines: 1 },
  { width: 1024, height: 768, titleLines: 1 },
  { width: 768, height: 1024, titleLines: 1 },
  { width: 390, height: 844, titleLines: 2 },
  { width: 390, height: 664, titleLines: 2 },
  { width: 360, height: 740, titleLines: 2 },
];

const parts = [
  '.contact__title',
  '.contact__intro',
  '.contact__button',
  '.contact__address',
  '.contact__link',
  '.contact__copyright',
];

const contactLink = (page: Page) =>
  page.getByRole('navigation').getByRole('link', { name: 'Contact' });
const emailLink = (page: Page) => page.getByRole('link', { name: 'Email me', exact: true });
const addressButton = (page: Page) =>
  page.getByRole('button', { name: `Copy ${email}`, exact: true });
const githubLink = (page: Page) => page.getByRole('link', { name: 'GitHub', exact: true });
const statusOf = (page: Page) => page.locator('.contact').getByRole('status');

/** The site itself must not be asked for anything by the tests. */
async function openGithubFrom(page: Page, action: () => Promise<void>) {
  await page.context().route('https://github.com/**', (route) => route.fulfill({ body: 'GitHub' }));
  const popup = page.waitForEvent('popup');
  await action();
  await expect(await popup).toHaveURL(github);
}

async function centreOf(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`No ${selector} on the screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

for (const { width, height, titleLines } of screens) {
  test(`Contact leads to the whole block at ${width.toString()}×${height.toString()}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(emailLink(page)).not.toBeInViewport();

    await contactLink(page).click();
    await expect(page).toHaveURL('/#contact');
    for (const part of parts) await expect(page.locator(part)).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.card').last()).not.toBeInViewport();

    // The last screen of the page takes exactly one screen.
    const block = await page.locator('.contact').evaluate((element) => ({
      height: element.getBoundingClientRect().height,
      below: document.documentElement.scrollHeight - window.scrollY - window.innerHeight,
      pageWidth: document.documentElement.scrollWidth,
    }));
    expect(block.height).toBe(height);
    expect(Math.abs(block.below)).toBeLessThanOrEqual(1);
    expect(block.pageWidth).toBe(width);

    const lines = await page.locator('.contact__title').evaluate((title) => {
      const { lineHeight } = getComputedStyle(title);
      return title.getBoundingClientRect().height / parseFloat(lineHeight);
    });
    expect(lines).toBeCloseTo(titleLines, 1);
  });

  test(`nothing overlaps and the button is round at ${width.toString()}×${height.toString()}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/#contact');
    await page.evaluate(() => document.fonts.ready);

    const boxes = await page.locator(parts.join()).evaluateAll((elements) =>
      elements.map((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return { left, right, top, bottom, width: right - left, height: bottom - top };
      }),
    );
    const [title, intro, button, address, link, copyright] = boxes;
    if (!title || !intro || !button || !address || !link || !copyright) {
      throw new Error('Some part of the block is missing');
    }

    expect(intro.top).toBeGreaterThanOrEqual(title.bottom);
    expect(button.top).toBeGreaterThan(intro.bottom);
    expect(address.top).toBeGreaterThanOrEqual(button.bottom);
    expect(link.top).toBeGreaterThan(address.bottom);
    expect(copyright.left).toBeGreaterThan(link.right);

    expect(button.width).toBe(button.height);
    await expect(page.locator('.contact__button')).toHaveCSS('border-radius', '50%');
    // What is centred starts at a whole pixel: between pixels the font gets uneven.
    for (const { left, right } of [title, intro, button, address]) {
      expect(left % 1).toBe(0);
      expect(Math.abs((left + right) / 2 - width / 2)).toBeLessThanOrEqual(1);
    }
  });
}

for (const javaScriptEnabled of [true, false]) {
  test.describe(`JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, () => {
    test.use({ javaScriptEnabled });

    test('the block has its texts and links', async ({ page }) => {
      await page.goto('/');

      await expect(page.locator('main > section').last()).toHaveClass('contact');
      const block = page.getByRole('region', { name: 'Contact' });
      await expect(block.getByRole('heading')).toHaveText("> let's build something_");
      await expect(
        block.getByText("I'm Max. I build websites and 3D for the browser."),
      ).toBeVisible();
      await expect(block.getByText(email)).toBeVisible();
      await expect(block.getByText('© 2026 DevByMaxon')).toBeVisible();
      await expect(block.getByText('Copied')).toHaveCount(0);

      await expect(block.getByRole('link')).toHaveText(['Email me', 'GitHub']);
      await expect(emailLink(page)).toHaveAttribute('href', `mailto:${email}`);
      await expect(githubLink(page)).toHaveAttribute('href', github);
    });

    test('Contact leads to the block', async ({ page }) => {
      await page.goto('/');
      await contactLink(page).click();
      await expect(page.locator('.contact')).toBeInViewport({ ratio: 0.99 });
    });
  });
}

test('without JavaScript the address is a text, not a button that does nothing', async ({
  browser,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('/#contact');
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(0);
  await page.close();
});

test('screen readers get the title without the signs of the command line', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('.contact__title').ariaSnapshot()).toBe(
    `- heading "let's build something" [level=2]`,
  );
});

test('the button is white with black text', async ({ page }) => {
  await page.goto('/');
  await expect(emailLink(page)).toHaveCSS('background-color', 'rgb(236, 236, 236)');
  await expect(emailLink(page)).toHaveCSS('color', 'rgb(11, 11, 11)');
});

test('GitHub opens in a new tab', async ({ page }) => {
  await page.goto('/');
  await openGithubFrom(page, () => githubLink(page).click());
  await expect(page).toHaveURL('/');
});

test.describe('the address', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('is copied by a click and shows Copied for a while', async ({ page }) => {
    await page.goto('/#contact');
    await expect(statusOf(page)).toBeEmpty();
    const before = await page.locator('.contact__footer').boundingBox();
    const addressBefore = await addressButton(page).boundingBox();

    await addressButton(page).click();
    await expect(statusOf(page)).toHaveText('Copied');
    await expect(statusOf(page)).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(email);

    // Nothing moves, and the address is still there.
    await expect(addressButton(page)).toHaveText(email);
    expect(await addressButton(page).boundingBox()).toEqual(addressBefore);
    expect(await page.locator('.contact__footer').boundingBox()).toEqual(before);

    await expect(statusOf(page)).toBeEmpty({ timeout: (copiedTime + 1) * 1000 });
  });

  test('keeps Copied for the full time after the last click', async ({ page }) => {
    await page.goto('/#contact');
    await addressButton(page).click();
    await expect(statusOf(page)).toHaveText('Copied');
    await page.waitForTimeout(copiedTime * 600);
    await addressButton(page).click();
    await page.waitForTimeout(copiedTime * 600);
    await expect(statusOf(page)).toHaveText('Copied');
  });
});

test('without access to the clipboard the address is selected instead', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('Not allowed'));
  });
  await page.goto('/#contact');
  await addressButton(page).click();

  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(email);
  await expect(statusOf(page)).toBeEmpty();
});

test.describe('from the keyboard', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('everything is reachable in order and works', async ({ page }) => {
    await page.goto('/');
    await page.locator('.card').last().focus();

    for (const target of [emailLink(page), addressButton(page), githubLink(page)]) {
      await page.keyboard.press('Tab');
      await expect(target).toBeFocused();
      await expect(target).toHaveCSS('outline-style', 'solid');
      await expect(target).toBeInViewport({ ratio: 1 });
    }
    await openGithubFrom(page, () => page.keyboard.press('Enter'));

    await page.bringToFront();
    for (const key of ['Enter', 'Space']) {
      await page.evaluate(() => navigator.clipboard.writeText(''));
      await addressButton(page).focus();
      await page.keyboard.press(key);
      await expect(statusOf(page)).toHaveText('Copied');
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(email);
    }

    await contactLink(page).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/#contact');
  });
});

test.describe('through the ink of the mouse', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('everything is clickable', async ({ page }) => {
    await page.goto('/#contact');
    await expect(page.locator('canvas.background')).toHaveAttribute('data-quality', 'high');
    // The letter itself is not opened: that would start the mail program of this computer.
    await page.evaluate(() => {
      document.addEventListener('click', (event) => {
        const link = event.target instanceof Element ? event.target.closest('a') : null;
        if (!link?.href.startsWith('mailto:')) return;
        event.preventDefault();
        document.body.dataset.letter = link.href;
      });
    });

    /** Clicks where the cursor is, like a person: whatever lies on top gets the click. */
    const clickThroughInk = async (selector: string) => {
      const { x, y } = await centreOf(page, selector);
      await page.mouse.move(x - 200, y - 40);
      await page.mouse.move(x, y, { steps: 15 });
      await page.mouse.click(x, y);
    };

    await clickThroughInk('.contact__button');
    await expect(page.locator('body')).toHaveAttribute('data-letter', `mailto:${email}`);
    await clickThroughInk('.contact__address');
    await expect(statusOf(page)).toHaveText('Copied');
    await openGithubFrom(page, () => clickThroughInk('.contact__link'));
  });
});
