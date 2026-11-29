// The game's own cursors: the bronze arrow on the page, the gauntlet over a
// creature on the map, the I-beam in a text box.

import type { Locator } from '@playwright/test';
import { expect, test } from '../support/fixtures.ts';
import { screenOf } from '../support/map.ts';
import { GM, atTable } from '../support/table.ts';

const cursorOf = (at: Locator) => at.evaluate((e) => getComputedStyle(e).cursor);

test('the page, the map and the text boxes show the themed cursors', async ({ page }) => {
  await atTable(page, GM);
  expect(await cursorOf(page.locator('body'))).toContain('/art/cursors/default.svg');
  const p = await screenOf(page, 650, 650);
  await page.mouse.move(p.x, p.y);
  await expect.poll(() => cursorOf(page.locator('canvas').first())).toContain('/art/cursors/pointer.svg');
  await expect
    .poll(async () => (await page.locator('canvas').first().getAttribute('style')) ?? '')
    .toContain('var(--cursor-pointer)');
  expect(await cursorOf(page.getByRole('textbox', { name: 'Message or /r 1d20' }))).toContain('/art/cursors/text.svg');
});
