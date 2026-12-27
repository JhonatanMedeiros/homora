import type { Browser, Locator, Page } from '@playwright/test';
import { createAccount } from '../support/actions.js';
import { expect, test } from '../support/fixtures.js';

const still = { reducedMotion: 'reduce' } as const;
test.use({ contextOptions: still });

const room = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name},`, 'u') });

/** Brought to the middle first: the phone's bottom bar covers what is merely on screen. */
async function centre(element: Locator) {
  await element.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  const box = (await element.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * The same signed-in browser as a narrow touch screen. A long press and a drag go through the
 * browser's own touch input, which is what decides between them, the menu and scrolling.
 */
async function phone(browser: Browser, page: Page) {
  const context = await browser.newContext({
    ...still,
    viewport: { width: 360, height: 780 },
    hasTouch: true,
    isMobile: true,
    storageState: await page.context().storageState(),
  });
  const screen = await context.newPage();
  await screen.goto(page.url());
  const session = await context.newCDPSession(screen);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === undefined ? [] : [{ x, y: y! }],
    });
  /** One finger from a point, straight up or down, in small steps. */
  const swipe = async (x: number, y: number, by: number) => {
    await touch('touchStart', x, y);
    for (const part of [0.25, 0.5, 0.75, 1])
      // oxlint-disable-next-line eslint/no-await-in-loop -- the moves of one finger come in order
      await touch('touchMove', x, y + by * part);
    await touch('touchEnd');
  };
  return { context, screen, touch, swipe };
}

test('draws a floor with an access point, estimates it and edits it by touch', async ({
  browser,
  page,
}) => {
  await createAccount(page);
  await page.goto('/network/devices');
  await page.getByRole('button', { name: 'Add device' }).click();
  const form = page.getByRole('dialog', { name: 'Add device' });
  await form.getByLabel('Name', { exact: true }).fill('Synthetic AP');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toBeHidden();

  await page.goto('/network/house');
  await page.getByRole('button', { name: 'Add the first room' }).click();
  await room(page, 'Room 1').click();
  await page.getByRole('combobox', { name: 'Equipment to place' }).click();
  await page.getByRole('option', { name: 'Synthetic AP' }).click();
  await page.getByRole('button', { name: 'Place access point' }).click();
  await room(page, 'Room 1').press('Shift+ArrowRight');
  await expect(room(page, 'Room 1')).toHaveAccessibleName(/3\.5 by 3 m/u);
  // Away from the middle, where the access point stands.
  await room(page, 'Room 1').click({ button: 'right', position: { x: 10, y: 10 } });
  await page.getByRole('menuitem', { name: 'Edit measures' }).click();
  await expect(page.getByLabel('Width (m)')).toBeFocused();
  await page.getByRole('button', { name: 'Add room' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: /^Saved$/u })).toBeVisible();

  await page.reload();
  const table = page.getByRole('table', { name: 'Estimate by room' });
  await expect(table.getByRole('row', { name: /Room 1.*-\d+ dBm.*Good/u })).toBeVisible();

  const { context, screen, touch, swipe } = await phone(browser, page);
  try {
    await screen.getByRole('radio', { name: 'Edit plan' }).tap();
    const top = screen.getByLabel('From the top (m)');
    const target = room(screen, 'Room 1');
    const save = screen.getByRole('button', { name: 'Save', exact: true });

    // A long press on a room that is not selected opens its menu and moves nothing.
    let at = await centre(target);
    await touch('touchStart', at.x - 30, at.y + 20);
    await expect(screen.getByRole('menuitem', { name: 'Edit measures' })).toBeVisible();
    await touch('touchEnd');
    await screen.keyboard.press('Escape');
    await expect(screen.getByRole('menu')).toBeHidden();
    await expect(save).toBeDisabled();

    // Letting go of a long press on a wall is no click, which would change its material.
    const wall = screen.getByRole('button', { name: /^Wall between Room 1 and Room 2: Masonry/u });
    at = await centre(wall);
    await touch('touchStart', at.x, at.y);
    await expect(screen.getByRole('menuitemradio', { name: 'Concrete' })).toBeVisible();
    await touch('touchEnd');
    await screen.keyboard.press('Escape');
    await expect(screen.getByRole('menu')).toBeHidden();
    await expect(wall).toBeVisible();
    await expect(save).toBeDisabled();

    // A swipe over a room that is not selected scrolls the page.
    at = await centre(target);
    const before = (await target.boundingBox())!.y;
    await swipe(at.x - 30, at.y + 20, -120);
    await expect.poll(async () => (await target.boundingBox())!.y).toBeLessThan(before - 40);
    await expect(save).toBeDisabled();

    // Selected, it follows the finger: down, clear of the room beside it.
    await target.tap({ position: { x: 10, y: 10 } });
    await expect(top).toHaveValue('0');
    at = await centre(target);
    await swipe(at.x - 30, at.y + 20, 80);
    await expect(top).not.toHaveValue('0');
    await expect(screen.getByRole('menu')).toBeHidden();
    await expect(save).toBeEnabled();

    // Still selected, a long press opens the menu rather than starting a drag.
    const moved = await top.inputValue();
    at = await centre(target);
    await touch('touchStart', at.x - 30, at.y + 20);
    await expect(screen.getByRole('menuitem', { name: 'Edit measures' })).toBeVisible();
    await touch('touchEnd');
    await screen.keyboard.press('Escape');
    await expect(screen.getByRole('menu')).toBeHidden();
    await expect(top).toHaveValue(moved);
  } finally {
    await context.close();
  }
});
